// routes/shoppingListItem.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const mongoose = require('mongoose');

const ShoppingList = require('../models/ShoppingList');
const ShoppingListItem = require('../models/ShoppingListItem');
const ProductUnit = require('../models/ProductUnit');

const toOid = (v) => mongoose.Types.ObjectId.isValid(v) ? new mongoose.Types.ObjectId(String(v)) : null;

router.use(auth);

// GET by human-readable list id
router.get('/by-list-id/:shopping_list_id', async (req, res) => {
  try {
    const list = await ShoppingList.findOne({
      user_ref: toOid(req.user.id),
      shopping_list_id: req.params.shopping_list_id
    });
    if (!list) return res.status(404).json({ error: 'list not found' });

    const items = await ShoppingListItem.find({
      shopping_list_ref: list._id, user_ref: toOid(req.user.id)
    })
      .sort({ item_sort: 1, createdAt: 1 })
      .populate('unit_ref', 'unit_id unit_name');

    res.json(items);
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// (optional) GET by list _id (object id ที่รู้แน่)
router.get('/by-list-oid/:list_oid', async (req, res) => {
  try {
    const list = await ShoppingList.findOne({
      _id: toOid(req.params.list_oid),
      user_ref: toOid(req.user.id)
    });
    if (!list) return res.status(404).json({ error: 'list not found' });

    const items = await ShoppingListItem.find({
      shopping_list_ref: list._id, user_ref: toOid(req.user.id)
    })
      .sort({ item_sort: 1, createdAt: 1 })
      .populate('unit_ref', 'unit_id unit_name');

    res.json(items);
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// POST item
router.post('/', async (req, res) => {
  try {
    let { shopping_list_id, shopping_list_ref, item_id, item_name, item_quantity, unit_id } = req.body || {};

    const list = shopping_list_ref
      ? await ShoppingList.findOne({ _id: toOid(shopping_list_ref), user_ref: toOid(req.user.id) })
      : await ShoppingList.findOne({ user_ref: toOid(req.user.id), shopping_list_id });

    if (!list) return res.status(404).json({ error: 'list not found' });

    const unit = await ProductUnit.findOne({ user_ref: toOid(req.user.id), unit_id });
    if (!unit) return res.status(404).json({ error: 'unit not found' });

    if (!item_id) item_id = `it-${Date.now().toString(36).slice(-7)}`;

    const item = await ShoppingListItem.create({
      item_id,
      user_ref: toOid(req.user.id),
      shopping_list_ref: list._id,
      unit_ref: unit._id,
      item_name,
      item_quantity: Number.isFinite(Number(item_quantity)) ? Number(item_quantity) : 1
    });

    res.status(201).json(item);
  } catch (e) {
    if (e?.code === 11000) {
      // ชน unique index { shopping_list_ref, item_name }
      return res.status(409).json({ error: 'item_name already exists in this list' });
    }
    res.status(400).json({ error: e.message });
  }
});

// PATCH item
router.patch('/:id', async (req, res) => {
  try {
    const _id = toOid(req.params.id);
    if (!_id) return res.status(400).json({ error: 'invalid id' });

    const allowed = new Set(['item_name', 'item_quantity', 'checked', 'unit_id', 'item_sort']);
    const update = {};
    for (const k of Object.keys(req.body || {})) if (allowed.has(k)) update[k] = req.body[k];

    if (update.unit_id) {
      const u = await ProductUnit.findOne({ user_ref: toOid(req.user.id), unit_id: update.unit_id });
      if (!u) return res.status(404).json({ error: 'unit not found' });
      update.unit_ref = u._id;
      delete update.unit_id;
    }

    const item = await ShoppingListItem.findOneAndUpdate(
      { _id, user_ref: toOid(req.user.id) },
      { $set: update },
      { new: true, runValidators: true }   // << สำคัญ ใส่ runValidators
    ).populate('unit_ref','unit_id unit_name');

    if (!item) return res.status(404).json({ error: 'item not found' });
    res.json(item);
  } catch (e) {
    if (e?.code === 11000) {
      return res.status(409).json({ error: 'item_name already exists in this list' });
    }
    res.status(400).json({ error: e.message });
  }
});


// DELETE item
router.delete('/:id', async (req, res) => {
  try {
    const _id = toOid(req.params.id);
    if (!_id) return res.status(400).json({ error: 'invalid id' });

    const del = await ShoppingListItem.findOneAndDelete({ _id, user_ref: toOid(req.user.id) });
    if (!del) return res.status(404).json({ error: 'item not found' });
    res.json({ ok: true });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

router.post('/bulk', async (req, res) => {
  try {
    const { shopping_list_id, items } = req.body || {};
    if (!shopping_list_id || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'shopping_list_id and items[] required' });
    }

    // ตรวจสอบว่าลิสต์ปลายทางเป็นของ user นี้จริง
    const list = await ShoppingList.findOne({
      user_ref: toOid(req.user.id),
      shopping_list_id
    });
    if (!list) return res.status(404).json({ error: 'destination list not found' });

    // เตรียมแปลง unit_id -> unit_ref
    // เรารับ items เป็น { item_name, item_quantity, unit_id, checked?, item_sort? }
    const unitIds = [...new Set(items.map(it => it.unit_id).filter(Boolean))];
    const units = await ProductUnit.find({
      user_ref: toOid(req.user.id),
      unit_id: { $in: unitIds }
    }).select('_id unit_id');

    const unitMap = new Map(units.map(u => [u.unit_id, u._id]));

    const docs = items.map((it, idx) => ({
      item_id: `it-${Date.now().toString(36).slice(-7)}-${idx}`,
      user_ref: toOid(req.user.id),
      shopping_list_ref: list._id,
      unit_ref: unitMap.get(it.unit_id),
      item_name: it.item_name,
      item_quantity: Number.isFinite(Number(it.item_quantity)) ? Number(it.item_quantity) : 1,
      checked: !!it.checked,
      item_sort: Number.isFinite(Number(it.item_sort)) ? Number(it.item_sort) : idx
    }));

    // validate unit_ref
    for (const d of docs) {
      if (!d.unit_ref) {
        return res.status(400).json({ error: `unit not found for some items` });
      }
    }

    const created = await ShoppingListItem.insertMany(docs, { ordered: false });
    res.status(201).json({ ok: true, count: created.length });
  } catch (e) {
    if (e?.code === 11000) {
      return res.status(409).json({ error: 'some item_name are duplicated in this list' });
    }
    res.status(400).json({ error: e.message });
  }
});

module.exports = router;
