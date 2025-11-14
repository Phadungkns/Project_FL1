// routes/notifications.js
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');

const Notification = require('../models/Notification');
const Counter = require('../models/Counter');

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

// helper: หาเอกสารได้ทั้งจาก Mongo _id หรือ notifications_id (N0001)
async function findByAnyId(anyId, userId) {
  const asOid = toOid(anyId);
  if (asOid) {
    const byOid = await Notification.findOne({ _id: asOid, user_ref: userId });
    if (byOid) return byOid;
  }
  return Notification.findOne({ notifications_id: String(anyId), user_ref: userId });
}

// ต้องยืนยันตัวตนทุก endpoint
router.use(auth);

// ========== CREATE (manual test) ==========
router.post('/', async (req, res) => {
  const { not_type, not_title, not_message } = req.body || {};
  if (!not_type || !not_title || !not_message) {
    return res.status(400).json({ error: 'type/title/message required' });
  }
  const idNum = await nextSeq('notification');
  const notif = await Notification.create({
    notifications_id: `N${String(idNum).padStart(4, '0')}`,
    user_ref: toOid(req.user.id),
    not_type,
    not_title,
    not_message,
    not_is_read: false,
    not_created_at: new Date()
  });
  res.json(notif);
});

// ========== LIST (paged + filters) ==========
router.get('/', async (req, res) => {
  const userId = toOid(req.user.id);
  const page  = Math.max(1, parseInt(req.query.page  || '1', 10));
  const limit = Math.max(1, Math.min(100, parseInt(req.query.limit || '30', 10)));
  const skip  = (page - 1) * limit;

  const q = { user_ref: userId };
  if (req.query.status === 'unread') q.not_is_read = false;
  if (req.query.type) q.not_type = req.query.type; // expiry | low_stock | system

  const [items, total] = await Promise.all([
    Notification.find(q)
      .sort({ not_created_at: -1, createdAt: -1 })
      .skip(skip).limit(limit).lean(),
    Notification.countDocuments(q)
  ]);

  res.json({
    data: items,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  });
});


// ========== MARK READ (รับได้ทั้ง _id และ notifications_id) ==========
router.post('/:id/read', async (req, res) => {
  const n = await findByAnyId(req.params.id, toOid(req.user.id));
  if (!n) return res.status(404).json({ error: 'Not found' });
  n.not_is_read = true;
  n.not_read_at = new Date();
  await n.save();
  res.json({ ok: true });
});

// ========== DELETE (รับได้ทั้ง _id และ notifications_id) ==========
router.delete('/:id', async (req, res) => {
  const n = await findByAnyId(req.params.id, toOid(req.user.id));
  if (!n) return res.status(404).json({ error: 'Not found' });
  await n.deleteOne();
  res.json({ ok: true });
});

// GET /api/notifications/count
router.get('/count', async (req, res) => {
  const userId = toOid(req.user.id);
  const unread = await Notification.countDocuments({ user_ref: userId, not_is_read: false });
  res.json({ unread });
});

// POST /api/notifications/read-all
router.post('/read-all', async (req, res) => {
  const userId = toOid(req.user.id);
  await Notification.updateMany(
    { user_ref: userId, not_is_read: false },
    { $set: { not_is_read: true, not_read_at: new Date() } }
  );
  res.json({ ok: true });
});

module.exports = router;
