// routes/products.js
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Product = require('../models/Product');
const auth = require('../middleware/auth'); // ต้องมี token
const InventoryLot = require('../models/InventoryLot');

// escape regex (กันชื่อมี . * + ? ฯลฯ) ที่เพิ่มใหม่มา
const escapeRegExp = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ===== helpers =====
const toOid = (v) =>
  mongoose.Types.ObjectId.isValid(v) ? new mongoose.Types.ObjectId(String(v).trim()) : null;

// ต้องยืนยันตัวตนทุก endpoint
router.use(auth);

// NEW: GET /api/products/suggest?name=...
router.get('/suggest', async (req, res) => {
  try {
    const name = (req.query.name || '').trim();
    if (!name) return res.json([]);

    const userId = toOid(req.user.id);
    const items = await Product.find({
      user_ref: userId,
      product_name: { $regex: escapeRegExp(name), $options: 'i' },
    })
      .populate('default_unit_ref', 'unit_name')
      .populate('category_ref', 'category_name')
      .sort({ createdAt: -1 })
      .limit(5);

    const out = items.map(p => ({
      _id: String(p._id),
      product_id: p.product_id,
      product_name: p.product_name,
      category: p.category_ref ? { id: String(p.category_ref._id), name: p.category_ref.category_name } : null,
      default_unit: p.default_unit_ref ? { id: String(p.default_unit_ref._id), name: p.default_unit_ref.unit_name } : null,
      cover_image: p.cover_image || null,
    }));
    res.json({ data: out });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
//

// =============== GET: list products ===============
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit || '20', 10)));

    const q = { user_ref: toOid(req.user.id) };
    if (search) {
      q.$or = [
        { product_name: { $regex: String(search), $options: 'i' } },
        { product_id: { $regex: String(search), $options: 'i' } }
      ];
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Product.find(q)
        .populate('category_ref default_unit_ref threshold_unit_ref user_ref', 'category_name unit_name user_name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Product.countDocuments(q)
    ]);

    res.json({ data: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const normalizeName = (s = '') => s.toLowerCase().replace(/\s+/g, ' ').trim();

// =============== POST: create (JSON) ===============
// หมายเหตุ: รูปภาพให้ไปอัปโหลดที่ /api/product-images/upload แล้วไฟล์นั้นจะอัปเดต cover_image ให้เองเมื่อเลือก primary
router.post('/', async (req, res) => {
  try {
    const { product_name, product_id } = req.body;
    if (!product_name) return res.status(400).json({ error: 'product_name เป็นฟิลด์บังคับ' });

    const userId = toOid(req.user.id);
    const nameNorm = normalizeName(product_name);

    // เปิด reuse
    const reuse = req.query.reuseIfNameExists === '1' || req.query.reuseIfNameExists === 'true';
    if (reuse) {
      const exist = await Product.findOne({
        user_ref: userId,
        // จับแบบ normalize: ให้ DB หาชื่อแบบ case-insensitive + ช่องว่างคงที่
        product_name: { $regex: `^${escapeRegExp(product_name.trim())}$`, $options: 'i' }
      });
      if (exist) {
        return res.json({
          id: String(exist._id),
          product_name: exist.product_name,
          product_id: exist.product_id,
          category_ref: exist.category_ref,
          default_unit_ref: exist.default_unit_ref,
          threshold_unit_ref: exist.threshold_unit_ref,
          cover_image: exist.cover_image,
          createdAt: exist.createdAt,
          updatedAt: exist.updatedAt,
          reused: true,
        });
      }
    }

    // map *_id
    const payload = {
      ...req.body,
      user_ref: userId,
      product_id: (product_id || `P${Date.now()}`).trim(),
      product_name: product_name.trim(), // เก็บชื่อสวย ๆ
    };
    if (payload.category_id) {
      const id = toOid(payload.category_id); if (!id) return res.status(400).json({ error: 'invalid category_id' });
      payload.category_ref = id; delete payload.category_id;
    }
    if (payload.default_unit_id) {
      const id = toOid(payload.default_unit_id); if (!id) return res.status(400).json({ error: 'invalid default_unit_id' });
      payload.default_unit_ref = id; delete payload.default_unit_id;
    }
    if (payload.threshold_unit_id) {
      const id = toOid(payload.threshold_unit_id); if (!id) return res.status(400).json({ error: 'invalid threshold_unit_id' });
      payload.threshold_unit_ref = id; delete payload.threshold_unit_id;
    }

    const doc = await Product.create(payload);
    res.status(201).json({
      id: String(doc._id),
      product_name: doc.product_name,
      product_id: doc.product_id,
      category_ref: doc.category_ref,
      default_unit_ref: doc.default_unit_ref,
      threshold_unit_ref: doc.threshold_unit_ref,
      cover_image: doc.cover_image,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      reused: false,
    });
  } catch (e) {
    if (e && e.code === 11000) return res.status(409).json({ error: 'Duplicate key', key: e.keyValue });
    res.status(400).json({ error: e.message });
  }
});

// =============== GET: get one product (owner only) ===============
router.get('/:id', async (req, res) => {
  try {
    const _id = toOid(req.params.id);
    if (!_id) return res.status(400).json({ error: 'invalid id' });

    const doc = await Product.findOne({ _id, user_ref: toOid(req.user.id) })
      .populate('category_ref default_unit_ref threshold_unit_ref', 'category_name unit_name');

    if (!doc) return res.status(404).json({ error: 'Not found' });
    res.json(doc);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// =============== PUT: update one product (owner only) ===============
// =============== PUT: update one product (owner only) ===============
router.put('/:id', async (req, res) => {
  try {
    const _id = toOid(req.params.id);
    if (!_id) return res.status(400).json({ error: 'invalid id' });

    const userId = toOid(req.user.id);
    const doc = await Product.findOne({ _id, user_ref: userId });
    if (!doc) return res.status(404).json({ error: 'Not found' });

    const payload = { ...req.body };

    // map *_id (string) -> *_ref (ObjectId)
    if (payload.category_id) {
      const id = toOid(payload.category_id);
      if (!id) return res.status(400).json({ error: 'invalid category_id' });
      payload.category_ref = id;
      delete payload.category_id;
    }
    if (payload.default_unit_id) {
      const id = toOid(payload.default_unit_id);
      if (!id) return res.status(400).json({ error: 'invalid default_unit_id' });
      payload.default_unit_ref = id;
      delete payload.default_unit_id;
    }
    if (payload.threshold_unit_id) {
      const id = toOid(payload.threshold_unit_id);
      if (!id) return res.status(400).json({ error: 'invalid threshold_unit_id' });
      payload.threshold_unit_ref = id;
      delete payload.threshold_unit_id;
    }

    const allowed = new Set([
      'product_name',
      'price',
      'category_ref',
      'default_unit_ref',
      'threshold_unit_ref',
      'cover_image',
      'default_expiry_notice_days_before',
      'after_opening_notice_days',
      'low_stock_type',
      'low_stock_threshold'
    ]);

    // ----- NEW: ตรวจจับการเปลี่ยน category ที่จะกระทบทุกลอต -----
    // ----- NEW: ตรวจจับการเปลี่ยน category ที่จะกระทบทุกลอต -----
    const wantChangeCategory =
      'category_ref' in payload &&
      payload.category_ref &&
      String(payload.category_ref) !== String(doc.category_ref || '');

    if (wantChangeCategory) {
      const confirm = ['1', 'true', 1, true].includes(req.query.confirmCascade);
      // อ่าน excludeLotId จาก query และนับเฉพาะ “ล็อตอื่น”
      const excludeLotId = req.query.excludeLotId ? String(req.query.excludeLotId) : null;

      const countFilter = { user_ref: userId, product_ref: doc._id };
      if (excludeLotId) countFilter.lot_id = { $ne: excludeLotId };

      const lotsAffected = await InventoryLot.countDocuments(countFilter);

      // ถ้าอยาก “ง่าย ๆ” ไม่ต้อง exclude ให้ใช้เงื่อนไข lotsAffected > 1 แทน
      if (lotsAffected > 0 && !confirm) {
        return res.status(409).json({
          error: 'CASCADING_CATEGORY_CHANGE',
          message: 'การเปลี่ยนหมวดหมู่สินค้าจะมีผลกับทุกรายการ (ทุกล็อต) ของสินค้านี้',
          lotsAffected,
          hint: 'ส่ง ?confirmCascade=1 เพื่อยืนยันการเปลี่ยนหมวดหมู่'
        });
      }
    }
    // --------------------------------------------------------------

    // --------------------------------------------------------------

    for (const k of Object.keys(payload)) {
      if (allowed.has(k)) doc[k] = payload[k];
    }

    await doc.save();
    return res.json({
      ...doc.toObject(),
      ...(wantChangeCategory ? { cascade: { categoryChanged: true } } : {})
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});


module.exports = router;
