// routes/productCategories.js
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');

const ProductCategory = require('../models/ProductCategory');
const Product = require('../models/Product');   // ← เพิ่ม

const toOid = (v) =>
  mongoose.Types.ObjectId.isValid(v) ? new mongoose.Types.ObjectId(String(v).trim()) : null;

// ต้องยืนยันตัวตนทุก endpoint และใช้ user_ref
router.use(auth);

// GET /api/categories  (รองรับ search เล็กน้อย)
router.get('/', async (req, res) => {
  try {
    const q = { user_ref: toOid(req.user.id) };
    if (req.query.search) {
      q.category_name = { $regex: String(req.query.search), $options: 'i' };
    }
    const items = await ProductCategory.find(q).sort({ category_sort: 1, category_name: 1 });
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to fetch categories' });
  }
});

// POST /api/categories
router.post('/', async (req, res) => {
  try {
    let { category_id, category_name, category_color, category_sort } = req.body || {};
    if (!category_name) {
      return res.status(400).json({ error: 'category_name เป็นฟิลด์บังคับ' });
    }
    if (!category_id) {
      const base = String(category_name).trim().toLowerCase()
        .replace(/[^a-z0-9ก-๙\s-]/gi, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .slice(0, 32) || 'cat';
      category_id = `${base}-${Date.now().toString(36).slice(-5)}`;
    }

    const doc = await ProductCategory.create({
      category_id: String(category_id).trim(),
      category_name: String(category_name).trim(),
      category_color: category_color || '#FFFFFF',
      category_sort: Number.isFinite(category_sort) ? category_sort : 0,
      user_ref: toOid(req.user.id)
    });

    res.status(201).json(doc);
  } catch (e) {
    // duplicate key ของ unique index (user_ref + category_id / category_name)
    if (e && e.code === 11000) {
      return res.status(409).json({ error: 'Duplicate category (id/name already exists for this user)' });
    }
    res.status(400).json({ error: e.message || 'Failed to create category' });
  }
});

// PUT /api/categories/:id  (id = _id ของเอกสาร)
router.put('/:id', async (req, res) => {
  try {
    const _id = toOid(req.params.id);
    if (!_id) return res.status(400).json({ error: 'invalid id' });

    const doc = await ProductCategory.findOne({ _id, user_ref: toOid(req.user.id) });
    if (!doc) return res.status(404).json({ error: 'Not found' });

    const allowed = new Set(['category_name', 'category_color', 'category_sort']);
    for (const k of Object.keys(req.body || {})) {
      if (allowed.has(k)) doc[k] = req.body[k];
    }
    await doc.save();
    res.json(doc);
  } catch (e) {
    if (e && e.code === 11000) {
      return res.status(409).json({ error: 'Duplicate category' });
    }
    res.status(400).json({ error: e.message || 'Failed to update category' });
  }
});

// DELETE /api/categories/:id
router.delete('/:id', async (req, res) => {
  try {
    const _id = toOid(req.params.id);
    if (!_id) return res.status(400).json({ error: 'invalid id' });

    const userId = toOid(req.user.id);

    // มีสินค้าใช้อยู่ไหม?
    const productsUsing = await Product.countDocuments({
      user_ref: userId,
      category_ref: _id,
    });

    if (productsUsing > 0) {
      return res.status(409).json({
        error: 'มีสินค้าที่ใช้งานหมวดหมู่นี้อยู่ ไม่สามารถลบได้',
        inUse: { products: productsUsing, total: productsUsing },
      });
    }

    const del = await ProductCategory.findOneAndDelete({ _id, user_ref: userId });
    if (!del) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message || 'Failed to delete category' });
  }
});

module.exports = router;
