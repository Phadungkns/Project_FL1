// routes/productUnits.js
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const ProductUnit = require('../models/ProductUnit');
const Product = require('../models/Product');
const InventoryLot = require('../models/InventoryLot');

const toOid = (v) =>
  mongoose.Types.ObjectId.isValid(v) ? new mongoose.Types.ObjectId(String(v).trim()) : null;

router.use(auth);

// GET /api/units
router.get('/', async (req, res) => {
  try {
    const items = await ProductUnit
      .find({ user_ref: toOid(req.user.id) })
      .sort({ unit_sort: 1, unit_name: 1 });
    res.json(items);
  } catch (e) {
    console.error('[units:list]', e);
    res.status(500).json({ error: e.message || 'Failed to fetch units' });
  }
});

// POST /api/units
router.post('/', async (req, res) => {
  try {
    let { unit_id, unit_name, unit_sort } = req.body || {};
    if (!unit_name) {
      return res.status(400).json({ error: 'unit_name เป็นฟิลด์บังคับ' });
    }
    if (!unit_id) {
      const base = String(unit_name).trim().toLowerCase()
        .replace(/[^a-z0-9ก-๙\s-]/gi, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .slice(0, 32) || 'unit';
      unit_id = `${base}-${Date.now().toString(36).slice(-5)}`;
    }

    const doc = await ProductUnit.create({
      unit_id: String(unit_id).trim(),
      unit_name: String(unit_name).trim(),
      unit_sort: Number.isFinite(unit_sort) ? unit_sort : 0,
      user_ref: toOid(req.user.id)
    });

    res.status(201).json(doc);
  } catch (e) {
    console.error('[units:create]', e); // << ดู error จริงที่ console
    if (e && e.code === 11000) {
      return res.status(409).json({ error: 'Duplicate unit (id/name already exists for this user)' });
    }
    res.status(400).json({ error: e.message || 'Failed to create unit' });
  }
});

// PUT /api/units/:id
router.put('/:id', async (req, res) => {
  try {
    const _id = toOid(req.params.id);
    if (!_id) return res.status(400).json({ error: 'invalid id' });

    const doc = await ProductUnit.findOne({ _id, user_ref: toOid(req.user.id) });
    if (!doc) return res.status(404).json({ error: 'Not found' });

    const allowed = new Set(['unit_name', 'unit_sort']);
    for (const k of Object.keys(req.body || {})) {
      if (allowed.has(k)) doc[k] = req.body[k];
    }
    await doc.save();
    res.json(doc);
  } catch (e) {
    console.error('[units:update]', e);
    if (e && e.code === 11000) return res.status(409).json({ error: 'Duplicate unit' });
    res.status(400).json({ error: e.message || 'Failed to update unit' });
  }
});

// DELETE /api/units/:id
router.delete('/:id', async (req, res) => {
  try {
    const _id = toOid(req.params.id);
    if (!_id) return res.status(400).json({ error: 'invalid id' });

    const userId = toOid(req.user.id);
    // 1) มีใครใช้อยู่ไหม?
    const [prodUsingDefault, prodUsingThreshold, lotsUsing] = await Promise.all([
      Product.countDocuments({ user_ref: userId, default_unit_ref: _id }),
      Product.countDocuments({ user_ref: userId, threshold_unit_ref: _id }),
      InventoryLot.countDocuments({ user_ref: userId, unit_ref: _id }),
    ]);

    const inUseTotal = prodUsingDefault + prodUsingThreshold + lotsUsing;
    if (inUseTotal > 0) {
      return res.status(409).json({
        error: 'มีรายการที่ใช้งานหน่วยนี้อยู่ ไม่สามารถลบได้',
        inUse: {
          products_default: prodUsingDefault,
          products_threshold: prodUsingThreshold,
          lots: lotsUsing,
          total: inUseTotal,
        },
      });
    }
    // 2) ไม่มีใครใช้ → ลบได้
    const del = await ProductUnit.findOneAndDelete({ _id, user_ref: userId });
    if (!del) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  } catch (e) {
    console.error('[units:delete]', e);
    res.status(400).json({ error: e.message || 'Failed to delete unit' });
  }
});

module.exports = router;
