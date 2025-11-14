// routes/inventory.js
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

const auth = require('../middleware/auth');

const InventoryLot = require('../models/InventoryLot');
const Product = require('../models/Product');
const ProductStorage = require('../models/ProductStorage');
const ProductUnit = require('../models/ProductUnit');
const LotCounter = require('../models/LotCounter');
const LotArchive = require('../models/LotArchive');

// routes/inventory.js (ส่วนบนไฟล์)
const toOid = (v) => mongoose.Types.ObjectId.isValid(v) ? new mongoose.Types.ObjectId(String(v).trim()) : null;

async function nextLotNo(userId, productId) {
  const doc = await LotCounter.findOneAndUpdate(
    { user_ref: userId, product_ref: productId },
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );
  return doc.seq;
}

async function findByEitherId(Model, userId, val, humanField) {
  // val เป็นได้ทั้ง ObjectId (24hex) หรือ human id (เช่น 'P123','kg','FRIDGE')
  if (!val) return null;
  if (mongoose.Types.ObjectId.isValid(val)) {
    return Model.findOne({ _id: toOid(val), user_ref: userId });// ค้นหาเอกสารหนึ่งรายการ
  }
  const q = { user_ref: userId };
  q[humanField] = String(val);
  return Model.findOne(q);// ค้นหาเอกสารหนึ่งรายการ
}

// ====== Archive helpers (วางหลัง findByEitherId) ======
function _endOfToday() {
  const d = new Date();
  d.setHours(23,59,59,999);
  return d;
}

function _detectReason(lot) {
  const expired = lot.best_before && new Date(lot.best_before) < _endOfToday();
  const consumed = Number(lot.qty_remaining ?? 0) === 0;
  return expired ? 'expired' : (consumed ? 'consumed' : 'manual');
}

function _calcWastedValue(price, qty_total, qty_remain) {
  const pt = Number(price) || 0;
  const qt = Number(qty_total) || 0;
  const qr = Number(qty_remain) || 0;
  if (pt <= 0 || qt <= 0 || qr <= 0) return 0;
  return (pt / qt) * qr;
}

async function _upsertArchiveFromLot(lot, status='trashed', extra={}) {
  if (status === 'trashed') {
    // เขียน snapshot เต็มครั้งแรก (หรือ sync ใหม่ถ้าย้ายซ้ำ)
    const base = {
      user_ref: lot.user_ref,
      product_ref: lot.product_ref,
      lot_id: lot.lot_id,
      lot_no: lot.lot_no,
      unit_ref: lot.unit_ref,

      qty_total: Number(lot.qty_total || 0),
      qty_remaining_at_trash: Number(lot.qty_remaining || 0),
      qty_consumed: Math.max(0, Number(lot.qty_total || 0) - Number(lot.qty_remaining || 0)),

      trashed_reason: _detectReason(lot),
      trashed_at: lot.trashed_at || new Date(),
      best_before: lot.best_before,
      purchase_date: lot.purchase_date,
      opened_date: lot.opened_date,

      price: Number(lot.price || 0),

      product_name_snap: lot.product_ref?.product_name || lot.product_name_snap || undefined,
      product_cover_image_snap: lot.product_ref?.cover_image || lot.product_cover_image_snap || undefined,
    };

    const wasted = _calcWastedValue(base.price, base.qty_total, base.qty_remaining_at_trash);

    await LotArchive.updateOne(
      { user_ref: lot.user_ref, lot_id: lot.lot_id },
      {
        $set: {
          ...base,
          wasted_value_estimate: wasted,
          status: 'trashed',
          ...extra,
        },
        $setOnInsert: { createdAt: new Date() }
      },
      { upsert: true }
    );
    return;
  }

  // โหมดอื่น: อัปเดตสถานะอย่างเดียว (ไม่แก้ snapshot เดิม)
  const patch = { status };
  if (status === 'restored') patch.restored_at = new Date();
  if (status === 'deleted')  patch.deleted_at  = new Date();
  Object.assign(patch, extra || {});

  await LotArchive.updateOne(
    { user_ref: lot.user_ref, lot_id: lot.lot_id },
    { $set: patch }
  );
}


// ต้องยืนยันตัวตนทุก endpoint
router.use(auth);

// === TRASH LIST ===
router.get('/trash', async (req, res) => {
  try {
    const userId = toOid(req.user.id);
    const items = await InventoryLot.find({ user_ref: userId, is_trashed: true })
      .populate('product_ref', 'product_name cover_image category_ref')
      .populate('storage_ref', 'storage_name')
      .populate('unit_ref', 'unit_name')
      .sort({ trashed_at: -1, updatedAt: -1 });
    res.json({ data: items });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// === TRASH (manual) ===
router.post('/:lot_id/trash', async (req, res) => {
  try {
    const userId = toOid(req.user.id);

    // ✅ เปลี่ยนการหา lot: populate product_ref เพื่อ snapshot ชื่อ/รูป
    const lot = await InventoryLot.findOne({ user_ref: userId, lot_id: String(req.params.lot_id) }) 
      .populate('product_ref','product_name cover_image');
    if (!lot) return res.status(404).json({ error: 'lot not found' });

    const endOfToday = new Date(); endOfToday.setHours(23, 59, 59, 999);
    const isExpired = lot.best_before && new Date(lot.best_before) < endOfToday;
    const isConsumed = Number(lot.qty_remaining ?? 0) === 0;
    const reason = isExpired ? 'expired' : (isConsumed ? 'consumed' : 'manual');

    if (lot.is_trashed) {
      // ย้ายซ้ำ: sync เหตุผลและ archive ให้ถูกต้อง
      let needSave = false;
      if (lot.trashed_reason !== reason) { lot.trashed_reason = reason; needSave = true; }
      if (needSave) await lot.save();

      // ✅ อัปเดต archive ให้สถานะคงเป็น trashed เสมอ
      await _upsertArchiveFromLot(lot, 'trashed');
      return res.json({ ok: true, reason: lot.trashed_reason });
    }

    // ย้ายครั้งแรก
    lot.is_trashed = true;
    lot.trashed_at = new Date();
    lot.trashed_reason = reason;
    await lot.save();

    // ✅ เขียน/อัปเดต archive
    await _upsertArchiveFromLot(lot, 'trashed');

    return res.json({ ok: true, reason: lot.trashed_reason });
  } catch (e) { res.status(400).json({ error: e.message }); }
});


// === RESTORE ===
router.post('/:lot_id/restore', async (req, res) => {
  try {
    const userId = toOid(req.user.id);
    const { qty_remaining, reenable_notifications } = req.body || {};
    const lot = await InventoryLot.findOne({
      user_ref: userId,
      lot_id: String(req.params.lot_id),
      is_trashed: true
    })
    .populate('product_ref','product_name cover_image'); // ✅ เพื่อ snapshot หากยังไม่มี

    if (!lot) return res.status(404).json({ error: 'lot not found in trash' });

    const newRemain = Number(qty_remaining);
    if (Number.isFinite(newRemain) && newRemain >= 0) {
      lot.qty_remaining = newRemain;
      const curTotal = Number(lot.qty_total || 0);
      if (!Number.isFinite(curTotal) || newRemain > curTotal) {
        lot.qty_total = newRemain;
      }
      lot.is_opened = newRemain < Number(lot.qty_total || 0);
    }

    if (reenable_notifications === true) {
      lot.expiry_notify_enabled = true;
      if (!Number.isFinite(lot.expiry_notice_days_before)) lot.expiry_notice_days_before = 3;
      lot.after_opening_notify_enabled = false;
      lot.after_opening_notice_days = lot.after_opening_notice_days ?? 0;
      lot.low_stock_notify_enabled = !!lot.low_stock_notify_enabled;
    }

    lot.is_trashed = false;
    lot.trashed_at = null;
    lot.trashed_reason = null;

    await lot.save();

    // ✅ อัปเดต archive -> restored
    await _upsertArchiveFromLot(lot, 'restored');

    res.json({ ok: true, lot });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

/**
 * POST /api/inventory
 * body: { lot_id, product_id, storage_id, unit_id, purchase_date, best_before, opened_date, comment, price, qty_total }
 * แปลง *_id เป็น *_ref ให้ตาม ER
 */
router.post('/', async (req, res) => {
  try {
    const {
      lot_id, product_id, storage_id, unit_id,
      purchase_date, best_before, opened_date,
      comment, price, qty_total,

      // ====== เพิ่มรับค่าพวก notification ======
      expiry_notify_enabled,
      expiry_notice_days_before,
      after_opening_notify_enabled,
      after_opening_notice_days,
      low_stock_notify_enabled,
      low_stock_type,
      low_stock_threshold,
      low_stock_unit_id,
    } = req.body;

    if (!lot_id || !product_id || !storage_id || !unit_id || !best_before) {
      return res.status(400).json({ error: 'lot_id, product_id, storage_id, unit_id, best_before required' });
    }

    const userId = toOid(req.user.id);

    const product = await findByEitherId(Product, userId, product_id, 'product_id');
    if (!product) return res.status(404).json({ error: 'product not found' });

    const storage = await findByEitherId(ProductStorage, userId, storage_id, 'storage_id');
    if (!storage) return res.status(404).json({ error: 'storage not found' });

    const unit = await findByEitherId(ProductUnit, userId, unit_id, 'unit_id');
    if (!unit) return res.status(404).json({ error: 'unit not found' });

    // helper number-safe
    const toNum = (x) => (x === '' || x == null ? undefined : Number(x));

    // ออกเลข lot_no คงที่ใน scope (user, product)
    const lot_no = await nextLotNo(userId, product._id);
    const payload = {
      lot_id,
      product_ref: product._id,
      user_ref: userId,
      storage_ref: storage._id,
      unit_ref: unit._id,
      purchase_date: purchase_date || null,
      best_before,
      opened_date: opened_date || null,
      comment: comment || '',
      price: Number(price) || 0,
      qty_total: Number(qty_total) || 0,
      qty_remaining: Number(qty_total) || 0,
      // ------- notifications (ใหม่) -------
      expiry_notify_enabled: typeof expiry_notify_enabled === 'boolean'
        ? expiry_notify_enabled
        : undefined, // ถ้าไม่ส่งมา ปล่อยให้ใช้ default ของ schema
      after_opening_notify_enabled: typeof after_opening_notify_enabled === 'boolean'
        ? after_opening_notify_enabled
        : undefined,
      low_stock_notify_enabled: typeof low_stock_notify_enabled === 'boolean'
        ? low_stock_notify_enabled
        : undefined,
      low_stock_type: ['qty', 'percent'].includes(low_stock_type) ? low_stock_type : undefined,
      low_stock_threshold: toNum(low_stock_threshold),
      low_stock_unit_id: low_stock_unit_id ?? null,
      lot_no,
    };

    // ถ้า enable แต่ไม่ส่งจำนวนวัน ให้ fallback จาก product
    if (payload.expiry_notify_enabled === true) {
      payload.expiry_notice_days_before =
        toNum(expiry_notice_days_before) ??
        (product.default_expiry_notice_days_before ?? 3);
    } else if (typeof expiry_notice_days_before !== 'undefined') {
      payload.expiry_notice_days_before = toNum(expiry_notice_days_before);
    }

    if (payload.after_opening_notify_enabled === true) {
      payload.after_opening_notice_days =
        toNum(after_opening_notice_days) ??
        (product.after_opening_notice_days ?? 0);
    } else if (typeof after_opening_notice_days !== 'undefined') {
      payload.after_opening_notice_days = toNum(after_opening_notice_days);
    }

    const lot = await InventoryLot.create(payload); //บันทึก
    res.status(201).json(lot);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

/**
 * GET /api/inventory
 * query: product_id? (optional)
 */
router.get('/', async (req, res) => {
  try {
    const userId = toOid(req.user.id);
    const q = { user_ref: userId, is_trashed: { $ne: true } };
    if (req.query.product_id) {
      const product = await Product.findOne({ user_ref: userId, product_id: String(req.query.product_id) });
      if (!product) return res.json([]); // ไม่เจอสินค้า → ว่าง
      q.product_ref = product._id;
    }
    const lots = await InventoryLot.find(q)
      .populate({
        path: 'product_ref',
        select: 'product_id product_name cover_image category_ref',
        populate: { path: 'category_ref', select: 'category_name category_color' }
      })
      .populate('storage_ref', 'storage_id storage_name')
      .populate('unit_ref', 'unit_id unit_name')
      .sort({ best_before: 1, createdAt: -1 });
    res.json(lots);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

/**
 * GET /api/inventory/:lot_id
 */
router.get('/:lot_id', async (req, res) => {
  try {
    const userId = toOid(req.user.id);
    const lot = await InventoryLot.findOne({ user_ref: userId, lot_id: String(req.params.lot_id) })
      .populate('product_ref', 'product_id product_name cover_image')
      .populate('storage_ref', 'storage_id storage_name')
      .populate('unit_ref', 'unit_id unit_name');
    if (!lot) return res.status(404).json({ error: 'lot not found' });
    res.json(lot);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

/**
 * PUT /api/inventory/:lot_id
 * อนุญาตแก้บางฟิลด์ของ lot
 */
router.put('/:lot_id', async (req, res) => {
  try {
    const userId = toOid(req.user.id);
    const lot = await InventoryLot.findOne({ user_ref: userId, lot_id: String(req.params.lot_id) });
    if (!lot) return res.status(404).json({ error: 'lot not found' });

    // จด snapshot ก่อนแก้
    const before = {
      qty_total: Number(lot.qty_total ?? 0),
      qty_remaining: Number(lot.qty_remaining ?? 0),
    };

    const payload = { ...req.body };
    delete payload.lot_no; // ไม่อนุญาตให้แก้เลขล็อตถาวร
    const preserveConsumed = ['1', 'true', 1, true].includes(req.query.preserve_consumed);

    // ===== ล็อกการแก้จำนวนหลังมีการบริโภค =====
    const alreadyUsed = Number(lot.qty_remaining ?? 0) < Number(lot.qty_total ?? 0);

    // 1) ถ้าเริ่มบริโภคแล้ว ห้ามแก้ qty_total (ยกเว้นส่งค่าเท่าเดิม -> no-op)
    if (alreadyUsed && 'qty_total' in payload) {
      const newTotal = Number(payload.qty_total);
      const oldTotal = Number(lot.qty_total ?? 0);
      if (Number.isFinite(newTotal) && newTotal !== oldTotal) {
        return res.status(409).json({
          error: 'QTY_LOCKED_AFTER_CONSUMPTION',
          message: 'มีการบริโภคไปบางส่วนแล้ว ไม่อนุญาตให้แก้ไขปริมาณรวมของลอตนี้',
        });
      }
      delete payload.qty_total; // ป้องกันทับค่าเดิม
    }

    // 2) กันการแก้ qty_remaining ตรงๆ หลังเริ่มบริโภค (ต้องตัดสต็อกผ่าน /consumptions เท่านั้น)
    if (alreadyUsed && 'qty_remaining' in payload) {
      delete payload.qty_remaining;
    }

    // ถ้าจะย้ายคลัง/หน่วยใหม่: รับ storage_id / unit_id แล้ว map เป็น *_ref
    if (payload.storage_id) {
      const storage = await findByEitherId(ProductStorage, userId, payload.storage_id, 'storage_id');
      if (!storage) return res.status(404).json({ error: 'storage not found' });
      lot.storage_ref = storage._id;
      delete payload.storage_id;
    }
    if (payload.unit_id) {
      const unit = await findByEitherId(ProductUnit, userId, payload.unit_id, 'unit_id');
      if (!unit) return res.status(404).json({ error: 'unit not found' });

      const isSameUnit = String(unit._id) === String(lot.unit_ref);
      if (!isSameUnit) {

        // บล็อกเฉพาะกรณี "เปลี่ยนหน่วยจริง" และมีการใช้ไปแล้ว
        if (alreadyUsed) {
          return res.status(409).json({
            error: 'UNIT_LOCKED_AFTER_CONSUMPTION',
            message: 'มีการบริโภคไปบางส่วนแล้ว ไม่อนุญาตให้เปลี่ยนหน่วย กรุณาปิดลอตและสร้างใหม่',
          });
        }
        lot.unit_ref = unit._id;
      }
      delete payload.unit_id;
    }

    // รักษาปริมาณที่ใช้ไป: new_remaining = max(new_total - consumed, 0)
    if (!alreadyUsed && preserveConsumed && 'qty_total' in payload && !('qty_remaining' in payload)) {
      const consumed = Math.max(0, before.qty_total - before.qty_remaining);
      const newTotal = Number(payload.qty_total);
      lot.qty_remaining = Math.max(0, newTotal - consumed);
    }

    const allowed = new Set([
      'purchase_date', 'best_before', 'opened_date', 'comment',
      'price', 'qty_total', 'qty_remaining', 'is_opened',
      'expiry_notify_enabled', 'expiry_notice_days_before',
      'after_opening_notify_enabled', 'after_opening_notice_days',
      'low_stock_notify_enabled', 'low_stock_type', 'low_stock_threshold',
      'low_stock_unit_id', 'low_stock_last_notified_at', 'low_stock_snooze_until',
      'next_notify_at', 'last_notified_at'
    ]);

    const NUM_FIELDS = new Set([
      'expiry_notice_days_before',
      'after_opening_notice_days',
      'low_stock_threshold',
      'price',
      'qty_total',
      'qty_remaining'
    ]);

    for (const k of Object.keys(payload)) {
      if (allowed.has(k)) {
        const v = payload[k];
        if (NUM_FIELDS.has(k)) {
          if (v === '' || v === null || v === undefined) continue; // อย่า overwrite เป็น 0
          lot[k] = Number(v);
        } else {
          lot[k] = v;
        }
      }
    }


    if (payload.expiry_notify_enabled === true &&
      (payload.expiry_notice_days_before === undefined || payload.expiry_notice_days_before === '')) {
      const p = await Product.findById(lot.product_ref).select('default_expiry_notice_days_before');
      lot.expiry_notice_days_before = p?.default_expiry_notice_days_before ?? 3;
    }

    if (payload.after_opening_notify_enabled === true &&
      (payload.after_opening_notice_days === undefined || payload.after_opening_notice_days === '')) {
      const p = await Product.findById(lot.product_ref).select('after_opening_notice_days');
      lot.after_opening_notice_days = p?.after_opening_notice_days ?? 0;
    }

    await lot.save();
    res.json(lot);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

/**
 * DELETE /api/inventory/:lot_id
 */
router.delete('/:lot_id', async (req, res) => {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const userId = toOid(req.user.id);
      const lotId = String(req.params.lot_id);

      const lot = await InventoryLot.findOne({ user_ref: userId, lot_id: lotId }).session(session);
      if (!lot) return res.status(404).json({ error: 'lot not found' });

      const productId = lot.product_ref;

      await InventoryLot.deleteOne({ _id: lot._id }).session(session);

      const remaining = await InventoryLot.countDocuments({ user_ref: userId, product_ref: productId }).session(session);

      let productDeleted = false;
      const qflag = req.query.deleteEmptyProduct;
      const alsoDeleteProduct = (qflag === undefined)
        ? true
        : (qflag === '1' || qflag === 'true' || qflag === 1 || qflag === true);

      if (alsoDeleteProduct && remaining === 0) {
        const result = await Product.deleteOne({ _id: productId, user_ref: userId }).session(session);
        productDeleted = result.deletedCount === 1;
      }

      // ✅ Mark archive เป็น deleted (เก็บสถิติไว้)
      await LotArchive.updateOne(
        { user_ref: userId, lot_id: lotId },
        { $set: { status: 'deleted', deleted_at: new Date() } }
      ).catch(() => { /* เงียบถ้าไม่มี archive (เช่นเคยลบทันทีไม่ผ่านถัง) */ });

      res.json({ ok: true, productDeleted, remainingLots: remaining });
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  } finally {
    session.endSession();
  }
});

module.exports = router;
