// routes/auth.js
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const router = express.Router();
const User = require('../models/User');

router.post('/login', async (req, res) => {
  try {
    const { user_email, user_password } = req.body || {};

    if (!user_email || !user_password) {
      return res.status(400).json({ error: 'Email และ Password เป็นฟิลด์บังคับ' });
    }

    // ทำอีเมลให้เป็นตัวพิมพ์เล็ก + ตัดช่องว่าง
    const email = String(user_email).toLowerCase().trim();

    // หา user ตามอีเมล
    const user = await User.findOne({ user_email: email });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    // ตรวจรหัสผ่าน
    const ok = await bcrypt.compare(user_password, user.user_password);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    // ✅ เซ็น JWT โดยใช้ฟิลด์ชื่อ "id" เป็น ObjectId string
    const token = jwt.sign(
      {
        id: user._id.toString(),
        user_email: user.user_email,
        user_name: user.user_name,
        user_role: user.user_role,
      },
      process.env.JWT_SECRET || 'devsecret',
      { expiresIn: '7d' }
    );

    // ✅ ส่ง _id ออกมาด้วยให้ client เก็บไว้ใช้
    res.json({
      token,
      user: {
        id: user._id.toString(),
        user_id: user.user_id,       // รหัสภายใน (ถ้ามี)
        user_email: user.user_email,
        user_name: user.user_name
      }
    });
  } catch (e) {
    console.error('Login error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
