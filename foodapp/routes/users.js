// routes/users.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const User = require('../models/User');

// POST /api/users/register
router.post('/register', async (req, res) => {
  try {
    const { user_name, user_email, user_password, user_role } = req.body;


    // validate
    if (!user_name || !user_email || !user_password) {
      return res.status(400).json({ error: 'user_name, user_email และ user_password เป็นฟิลด์บังคับ' });
    }

    const email = String(user_email).toLowerCase().trim();

    // duplicate email?
    const exists = await User.findOne({ user_email: email });
    if (exists) return res.status(409).json({ error: 'อีเมลนี้ถูกใช้งานแล้ว' });

    // hash password
    const hashed = await bcrypt.hash(user_password, 10);

    // create (ไม่รับ user_id จาก client — โมเดลจะ gen อัตโนมัติ)
    const user = await User.create({
      user_name: user_name?.trim() || '',
      user_email: email,
      user_password: hashed,
      user_role: user_role || 'user'
    });

    // response: ซ่อนรหัสผ่าน และส่ง id/user_id กลับ
    res.status(201).json({
      id: user.id,                // แปลงจาก _id (มาจาก toJSON ในโมเดล)
      user_id: user.user_id,      // เช่น U0001 (มาจาก pre('save'))
      user_name: user.user_name,
      user_email: user.user_email,
      user_role: user.user_role,
      createdAt: user.createdAt
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ error: 'ข้อมูลซ้ำ (duplicate key)', key: err.keyValue });
    }
    res.status(400).json({ error: err.message });
  }
});

// GET /api/users
router.get('/', async (_req, res) => {
  try {
    // ไม่คืนรหัสผ่าน
    const users = await User.find().select('-user_password').sort({ createdAt: 1 }).lean();
    // เติม id จาก _id เพื่อให้ frontend ใช้ง่าย หากไม่ได้ตั้ง toJSON ที่โมเดล
    const data = users.map(u => ({ ...u, id: u._id, _id: undefined }));
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
