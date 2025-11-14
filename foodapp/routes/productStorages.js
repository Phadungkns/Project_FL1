// routes/productStorages.js
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const ProductStorage = require('../models/ProductStorage');
const InventoryLot = require('../models/InventoryLot');  // ← เพิ่ม
let Product;
try { Product = require('../models/Product'); } catch { /* เผื่อโปรเจกต์คุณไม่ได้เก็บ storage ใน Product */ }

const toOid = (v) =>
  mongoose.Types.ObjectId.isValid(v) ? new mongoose.Types.ObjectId(String(v).trim()) : null;

// ใช้ auth ทุก endpoint เพื่อให้มี req.user.id
router.use(auth);

// GET /api/storages
router.get('/', async (req, res) => {
  try {
    const items = await ProductStorage
      .find({ user_ref: toOid(req.user.id) })
      .sort({ storage_sort: 1, storage_name: 1 });
    res.json(items);
  } catch (e) {
    console.error('[storages:list]', e);
    res.status(500).json({ error: e.message || 'Failed to fetch storages' });
  }
});

// POST /api/storages
router.post('/', async (req, res) => {
  try {
    let { storage_id, storage_name, storage_color, storage_detail, storage_sort } = req.body || {};
    if (!storage_name) {
      return res.status(400).json({ error: 'storage_name เป็นฟิลด์บังคับ' });
    }
    // auto-gen storage_id ถ้าไม่ส่งมา
    if (!storage_id) {
      const base = String(storage_name).trim().toLowerCase()
        .replace(/[^a-z0-9ก-๙\s-]/gi, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .slice(0, 32) || 'stg';
      storage_id = `${base}-${Date.now().toString(36).slice(-5)}`;
    }

    const doc = await ProductStorage.create({
      storage_id: String(storage_id).trim(),
      storage_name: String(storage_name).trim(),
      storage_color: storage_color || '#FFFFFF',
      storage_detail: storage_detail || '',
      storage_sort: Number.isFinite(storage_sort) ? storage_sort : 0,
      user_ref: toOid(req.user.id)
    });

    res.status(201).json(doc);
  } catch (e) {
    console.error('[storages:create]', e); // ดูรายละเอียดที่ server console
    if (e && e.code === 11000) {
      return res.status(409).json({ error: 'Duplicate storage (id/name already exists for this user)' });
    }
    res.status(400).json({ error: e.message || 'Failed to create storage' });
  }
});

// PUT /api/storages/:id
router.put('/:id', async (req, res) => {
  try {
    const _id = toOid(req.params.id);
    if (!_id) return res.status(400).json({ error: 'invalid id' });

    const doc = await ProductStorage.findOne({ _id, user_ref: toOid(req.user.id) });
    if (!doc) return res.status(404).json({ error: 'Not found' });

    const allowed = new Set(['storage_name', 'storage_color', 'storage_detail', 'storage_sort']);
    for (const k of Object.keys(req.body || {})) {
      if (allowed.has(k)) doc[k] = req.body[k];
    }
    await doc.save();
    res.json(doc);
  } catch (e) {
    console.error('[storages:update]', e);
    if (e && e.code === 11000) return res.status(409).json({ error: 'Duplicate storage' });
    res.status(400).json({ error: e.message || 'Failed to update storage' });
  }
});

// DELETE /api/storages/:id
router.delete('/:id', async (req, res) => {
  try {
    const _id = toOid(req.params.id);
    if (!_id) return res.status(400).json({ error: 'invalid id' });

    const userId = toOid(req.user.id);

    // นับการใช้งาน
    const [lotsUsing, productsUsing] = await Promise.all([
      InventoryLot.countDocuments({ user_ref: userId, storage_ref: _id }),
      Product ? Product.countDocuments({ user_ref: userId, storage_ref: _id }) : Promise.resolve(0),
    ]);
    const total = lotsUsing + productsUsing;
    if (total > 0) {
      return res.status(409).json({
        error: 'มีรายการที่ใช้งานที่เก็บนี้อยู่ ไม่สามารถลบได้',
        inUse: { lots: lotsUsing, products: productsUsing, total }
      });
    }

    const del = await ProductStorage.findOneAndDelete({ _id, user_ref: userId });
    if (!del) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  } catch (e) {
    console.error('[storages:delete]', e);
    res.status(400).json({ error: e.message || 'Failed to delete storage' });
  }
});

module.exports = router;
