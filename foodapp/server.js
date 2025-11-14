// server.js
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');               // ✅ ใช้เช็คสถานะ DB
require('dotenv').config();
require('./db');
require('./gridfs');

// โหลดโมเดลที่ job/route ใช้
require('./models/User');
require('./models/Counter');
require('./models/Product');
require('./models/ProductCategory');
require('./models/ProductUnit');
require('./models/ProductStorage');
require('./models/InventoryLot');
require('./models/Notification');                   // ✅ สำคัญสำหรับ notifications
require('./models/LotArchive');

const app = express();

// ----- Middlewares -----
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Static uploads
const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
app.use('/uploads', express.static(UPLOAD_DIR));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

// ----- Routes -----
const { authOptional } = require('./middleware/auth');
app.use('/api/users', require('./routes/users'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/notify', require('./routes/notify'));
app.use('/api/products', require('./routes/products'));
app.use('/api/inventory', require('./routes/inventory'));
app.use('/api/shopping-lists', require('./routes/shoppingList'));
app.use('/api/shopping-list-items', require('./routes/shoppingListItems'));
app.use('/api/categories', require('./routes/productCategories'));
app.use('/api/storages', require('./routes/productStorages'));
app.use('/api/units', require('./routes/productUnits'));
app.use('/api/menus', authOptional, require('./routes/menus'));
app.use('/api/product-images', require('./routes/productImages'));
app.use('/api/consumptions', require('./routes/consumptions'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/archives', require('./routes/archives'));  // << ต้องมี

// ----- Cron jobs (เริ่มหลัง DB พร้อม) -----
const cron = require('node-cron');
const { scanAndNotify } = require('./jobs/notifyLots');

// ดึงโมเดลมาใช้ syncIndexes
const Notification = require('./models/Notification');

mongoose.connection.once('open', async () => {
  console.log('[db] connected — start cron jobs');

  // ✅ ให้ Mongoose sync index เฉพาะตอนสตาร์ต (ช่วยช่วง dev)
  try {
    await Notification.syncIndexes();
    console.log('[notifications] indexes synced');
  } catch (e) {
    console.error('[notifications] syncIndexes failed:', e.message);
  }

  // เฝ้า low stock ทุก 30 นาที
  cron.schedule(
    '*/30 * * * *',
    () => scanAndNotify().catch(err => console.error('[cron 30m]', err)),
    { timezone: 'Asia/Bangkok' }
  );

  // สรุป/ตรวจครบทุกล็อต 00:30 ทุกวัน
  cron.schedule(
    '30 0 * * *',
    () => scanAndNotify().catch(err => console.error('[cron 00:30]', err)),
    { timezone: 'Asia/Bangkok' }
  );

  // ยิงครั้งแรกหลังสตาร์ต (กันหน้าว่าง)
  setTimeout(() => {
    scanAndNotify().catch(err => console.error('[cron boot kick]', err));
  }, 5000);
});

// 404
app.use((req, res) => {
  res.status(404).json({ error: 'Not found', method: req.method, path: req.originalUrl });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

// ----- Start server -----
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
