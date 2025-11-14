// routes/archives.js
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const LotArchive = require('../models/LotArchive');

const toOid = v => mongoose.Types.ObjectId.isValid(v) ? new mongoose.Types.ObjectId(String(v).trim()) : null;

router.use(auth);

// GET /api/archives
router.get('/', async (req, res) => {
  try {
    const userId = toOid(req.user.id);
    const { status='trashed', reason, from, to, page=1, limit=50 } = req.query;

    const q = { user_ref: userId };
    if (status) q.status = status;
    if (reason) q.trashed_reason = reason;
    if (from || to) q.trashed_at = {
      ...(from ? { $gte: new Date(from) } : {}),
      ...(to   ? { $lte: new Date(to) }   : {}),
    };

    const skip = (Number(page)-1) * Number(limit);
    const [items, total] = await Promise.all([
      LotArchive.find(q).sort({ trashed_at: -1 }).skip(skip).limit(Number(limit)),
      LotArchive.countDocuments(q)
    ]);
    res.json({ data: items, pagination: { page:Number(page), limit:Number(limit), total, pages: Math.ceil(total/limit) } });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// GET /api/archives/stats/overview
router.get('/stats/overview', async (req, res) => {
  try {
    const userId = toOid(req.user.id);
    const { from, to, status = 'trashed', excludeReasons } = req.query;
    const match = { user_ref: userId };
    match.status = (status === 'all') ? { $in: ['trashed','deleted'] } : status;
    if (from || to) match.trashed_at = {
      ...(from ? { $gte: new Date(from) } : {}),
      ...(to   ? { $lte: new Date(to) }   : {}),
    };
    if (excludeReasons) {
      const list = String(excludeReasons).split(',').map(s => s.trim()).filter(Boolean);
      if (list.length) match.trashed_reason = { $nin: list };
    }

    const [kpi] = await LotArchive.aggregate([
      { $match: match },
      { $group: {
          _id: null,
          lots: { $sum: 1 },
          qty_wasted: { $sum: '$qty_remaining_at_trash' },
          value_wasted: { $sum: '$wasted_value_estimate' }
      }}
    ]);

    const reasons = await LotArchive.aggregate([
      { $match: match },
      { $group: {
        _id: '$trashed_reason',
        lots: { $sum: 1 },
        qty: { $sum: '$qty_remaining_at_trash' },
        value: { $sum: '$wasted_value_estimate' }
      }},
      { $sort: { lots: -1 } }
    ]);

    res.json({ kpi: kpi || { lots:0, qty_wasted:0, value_wasted:0 }, reasons });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

module.exports = router;
