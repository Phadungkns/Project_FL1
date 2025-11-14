// routes/consumptions.js
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');

const InventoryLot = require('../models/InventoryLot');
const Consumption = require('../models/ProductConsumption');
const Counter = require('../models/Counter');
const LotArchive = require('../models/LotArchive');

const toOid = (v) =>
  mongoose.Types.ObjectId.isValid(v) ? new mongoose.Types.ObjectId(String(v).trim()) : null;

async function nextSeq(key) {
  const doc = await Counter.findByIdAndUpdate(
    key,
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );
  return doc.seq;
}

/**
 * POST /api/consumptions
 * body: { lot_id, qty, note?, used_at? }
 * - หัก qty_remaining แบบอะตอมมิก
 * - บันทึก consumption record
 */
// routes/consumptions.js (เฉพาะจุดสร้าง)
router.post('/', auth, async (req, res) => {
  try {
    const { lot_id, qty, note, used_at } = req.body; // ข้อมูลจาก body ของคำขอ
    const amount = Number(qty);
    if (!lot_id || !amount || !Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'lot_id & qty > 0 required' });
    }

    const userId = toOid(req.user.id);

    // 1) หักคงเหลือแบบอะตอมมิก
    const lot = await InventoryLot.findOneAndUpdate(
      { user_ref: userId, lot_id: String(lot_id), qty_remaining: { $gte: amount } },
      {
        $inc: { qty_remaining: -amount },
        $set: {
          is_opened: true,
          last_consumed_at: used_at ? new Date(used_at) : new Date(),
        },
      },
      { new: true }
    ).populate('product_ref unit_ref');

    if (!lot) return res.status(400).json({ error: 'not enough qty_remaining or lot not found' });

    // 2) ถ้าคงเหลือหมด ให้ย้ายเข้าถังขยะ + ติดธง autoTrashed
    let autoTrashed = false;
    if (Number(lot.qty_remaining) <= 0 && !lot.is_trashed) {
      const now = new Date();
      await InventoryLot.updateOne(
        { _id: lot._id },
        { $set: { is_trashed: true, trashed_at: now, trashed_reason: 'consumed' } }
      );
      // อัปเดต object ในหน่วยความจำให้ตอบกลับถูกต้อง
      lot.is_trashed = true;
      lot.trashed_at = now;
      lot.trashed_reason = 'consumed';
      autoTrashed = true;

      //  บันทึก/อัปเดต LotArchive สำหรับกรณี consumed
      const qtyTotal = Number(lot.qty_total || 0);
      const qtyRemain = Number(lot.qty_remaining || 0); // ตรงนี้ควรเป็น 0 แล้ว
      const price = Number(lot.price || 0);
      const wasted = (qtyTotal > 0 && qtyRemain > 0 && price > 0) ? (price / qtyTotal) * qtyRemain : 0;

      await LotArchive.updateOne(
        { user_ref: lot.user_ref, lot_id: lot.lot_id },
        {
          $set: {
            user_ref: lot.user_ref,
            product_ref: lot.product_ref,
            lot_id: lot.lot_id,
            lot_no: lot.lot_no,
            unit_ref: lot.unit_ref,

            qty_total: qtyTotal,
            qty_remaining_at_trash: qtyRemain,            // 0 เมื่อ consumed
            qty_consumed: Math.max(0, qtyTotal - qtyRemain),

            trashed_reason: 'consumed',
            trashed_at: lot.trashed_at,

            best_before: lot.best_before,
            purchase_date: lot.purchase_date,
            opened_date: lot.opened_date,

            price,
            wasted_value_estimate: wasted,                // จะเป็น 0 เมื่อ consumed

            product_name_snap: lot.product_ref?.product_name || '',
            product_cover_image_snap: lot.product_ref?.cover_image || '',

            status: 'trashed',
          },
          $setOnInsert: { createdAt: new Date() }
        },
        { upsert: true }
      );
    }

    // 3) สร้าง consumption record
    const idNum = await nextSeq('consumption');
    const consumption = await Consumption.create({// สร้างเอกสารใหม่
      consumption_id: `C${String(idNum).padStart(4, '0')}`,
      lot_ref: lot._id,
      product_ref: lot.product_ref,
      user_ref: userId,
      quantity_used: amount,
      qty_remaining_after: Number(lot.qty_remaining),
      unit_ref: lot.unit_ref?._id || null,
      note: note || '',
      ...(used_at ? { used_at: new Date(used_at) } : {}),
      // snapshots
      product_name_snap: lot.product_ref?.product_name || '',
      lot_human_id_snap: lot.lot_id || '',
      lot_no_snap: lot.lot_no ?? null,
      product_cover_image_snap: lot.product_ref?.cover_image || '',
    });

    return res.json({
      ok: true,
      lot,
      consumption,
      autoTrashed,                 // ใช้บนแอป
      trashedReason: autoTrashed ? 'consumed' : null
    });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
});



/**
 * GET /api/consumptions
 * ล่าสุด 100 รายการของผู้ใช้
 */
router.get('/', auth, async (req, res) => {
  try {
    const userId = toOid(req.user.id);
    if (!userId) return res.status(401).json({ error: 'invalid user' });

    const list = await Consumption.find({ user_ref: userId })// ค้นหาเอกสารหลายรายการ
      .sort({ createdAt: -1 })
      .limit(100);

    return res.json(list);
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
});

router.get('/history', auth, async (req, res) => {
  try {
    const userId = toOid(req.user.id);
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit || '20', 10)));
    const skip = (page - 1) * limit;

    const match = { user_ref: userId };
    if (req.query.product_id) match.product_ref = toOid(req.query.product_id);
    if (req.query.lot_id) match.lot_human_id_snap = String(req.query.lot_id);
    if (req.query.from || req.query.to) {
      match.used_at = {};
      if (req.query.from) match.used_at.$gte = new Date(req.query.from);
      if (req.query.to) match.used_at.$lte = new Date(req.query.to);
    }

    const pipeline = [
      { $match: match },// ขั้นตอน $match: กรองเอกสาร
      { $sort: { used_at: -1, _id: -1 } },// ขั้นตอน $sort: เรียงลำดับ
      { $skip: skip },
      { $limit: limit },

      // เติม unit
      { $lookup: { from: 'product_units', localField: 'unit_ref', foreignField: '_id', as: 'unit' } },
      { $unwind: { path: '$unit', preserveNullAndEmptyArrays: true } },

      // เติม product (หมวด/ภาพ)
      { $lookup: { from: 'products', localField: 'product_ref', foreignField: '_id', as: 'product' } },
      { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },

      // เติม category
      { $lookup: { from: 'product_categories', localField: 'product.category_ref', foreignField: '_id', as: 'category' } },
      { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },

      // เติม lot (สำหรับเปิดดู alert detail)
      { $lookup: { from: 'inventory_lots', localField: 'lot_ref', foreignField: '_id', as: 'lot' } },
      { $unwind: { path: '$lot', preserveNullAndEmptyArrays: true } },

      {
        $project: {// ขั้นตอน $project: เลือก/ปรับฟิลด์
          consumption_id: 1, used_at: 1, note: 1,
          quantity_used: 1, qty_remaining_after: 1,
          product: {
            _id: '$product._id', product_id: '$product.product_id',
            name: '$product.product_name',
            cover_image: '$product.cover_image'
          },
          category: { _id: '$category._id', name: '$category.category_name', color: '$category.category_color' },
          lot: { lot_id: '$lot.lot_id', lot_no: '$lot.lot_no', best_before: '$lot.best_before' },
          unit_name: '$unit.unit_name',
          // fallbacks จาก snapshot เผื่อของจริงถูกลบ
          product_name_snap: 1, lot_human_id_snap: 1, lot_no_snap: 1, product_cover_image_snap: 1
        }
      }
    ];

    const [rows, total] = await Promise.all([
      Consumption.aggregate(pipeline),
      Consumption.countDocuments(match)
    ]);

    res.json({ data: rows, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });// ส่งคำตอบกลับเป็น JSON
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ========== RESTORE A CONSUMPTION ==========
router.post('/:id/restore', auth, async (req, res) => {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const userId = toOid(req.user.id);
      const id = String(req.params.id || '').trim();

      // หา consumption จาก consumption_id (human) หรือ _id (ObjectId)
      const cond = { user_ref: userId };
      if (mongoose.Types.ObjectId.isValid(id)) {
        cond._id = new mongoose.Types.ObjectId(id);
      } else {
        cond.consumption_id = id;
      }

      const cons = await Consumption.findOne(cond).session(session); // ค้นหาเอกสารหนึ่งรายการตามเงื่อนไข
      if (!cons) return res.status(404).json({ error: 'consumption not found' });

      // หา lot ที่เกี่ยวข้อง
      const lot = await InventoryLot.findOne({ _id: cons.lot_ref, user_ref: userId }).session(session); // ค้นหาเอกสารหนึ่งรายการตามเงื่อนไข
      if (!lot) return res.status(404).json({ error: 'lot not found' });

      const amount = Number(cons.quantity_used || 0);
      if (!Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({ error: 'invalid amount to restore' });
      }

      // กันไม่ให้เกิน qty_total (เพื่อคง invariant)
      const space = Math.max(0, Number(lot.qty_total ?? 0) - Number(lot.qty_remaining ?? 0));
      if (amount > space) {
        // มีการบริโภคอื่นตามหลัง ทำให้คืนเต็มจำนวนไม่ได้
        return res.status(409).json({
          error: 'LOT_NO_SPACE_TO_RESTORE',
          message: 'ไม่สามารถกู้คืนรายการนี้ได้ เพราะจำนวนคงเหลือจะเกินปริมาณรวมของล็อต (มีการบริโภคอื่นภายหลัง)',
          availableToRestore: space
        });
      }

      // อัปเดตล็อต
      lot.qty_remaining = Number(lot.qty_remaining || 0) + amount;
      // ถ้าคืนเต็ม = กลับเป็นยังไม่เปิดใช้งานอีกครั้ง (optional)
      if (lot.qty_remaining >= Number(lot.qty_total || 0)) {
        lot.qty_remaining = Number(lot.qty_total || 0);
        lot.is_opened = false;
      }
      await lot.save({ session });

      // ลบ consumption record นี้ไปเลย (เพราะกู้คืนทั้งรายการ)
      await Consumption.deleteOne({ _id: cons._id }).session(session);

      res.json({
        ok: true,
        restored: amount,
        lot: {
          lot_id: lot.lot_id,
          qty_total: lot.qty_total,
          qty_remaining: lot.qty_remaining,
          is_opened: lot.is_opened
        }
      });
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  } finally {
    session.endSession();
  }
});

// ลบประวัติการบริโภคแบบถาวร (ไม่คืนสต็อก)
router.delete('/:id', auth, async (req, res) => {
  try {
    const userId = toOid(req.user.id);
    const id = String(req.params.id || '').trim();
    if (!id) return res.status(400).json({ error: 'invalid id' });

    const cond = { user_ref: userId };
    if (mongoose.Types.ObjectId.isValid(id)) cond._id = new mongoose.Types.ObjectId(id);
    else cond.consumption_id = id;

    const c = await Consumption.findOne(cond);// ค้นหาเอกสารหนึ่งรายการตามเงื่อนไข
    if (!c) return res.status(404).json({ error: 'consumption not found' });

    // ไม่คืนสต็อกโดยตั้งใจ: เพียงลบประวัติออกเท่านั้น
    await Consumption.deleteOne({ _id: c._id, user_ref: userId });

    return res.json({ ok: true });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
});

module.exports = router;
