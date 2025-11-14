// routes/notify.js (ย่อเฉพาะส่วนสำคัญสำหรับ ObjectId+ref)
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const InventoryLot = require('../models/InventoryLot');

router.get('/reminder', async (req, res) => {
  try {
    const days = Number(req.query.days || 1);
    const now = new Date();
    const until = new Date(now); until.setDate(until.getDate() + days);

    const q = { best_before: { $lte: until } };
    if (req.query.user_id) q.user_ref = new mongoose.Types.ObjectId(req.query.user_id);

    const expiring = await InventoryLot.find(q).populate('product_ref', 'product_name product_id').sort({ best_before: 1 });

    const reminders = expiring.map(l => {
      const dateStr = new Date(l.best_before).toLocaleDateString();
      return `Reminder: '${l.product_ref?.product_name || l.product_ref?.product_id}' expires on ${dateStr}.`;
    });

    res.json({ count: reminders.length, reminders });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
module.exports = router;
