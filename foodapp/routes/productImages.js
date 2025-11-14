//router/productImage.js
// router/productImage.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const { v2: cloudinary } = require('cloudinary');
const auth = require('../middleware/auth');

const Product = require('../models/Product');
const ProductImage = require('../models/ProductImage');
const mongoose = require('mongoose');

const toOid = (v) =>
  mongoose.Types.ObjectId.isValid(v) ? new mongoose.Types.ObjectId(String(v).trim()) : null;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

const MAX_EXTRAS = 3; // ไม่รวมรูปหลัก

// =========================================
// POST /api/product-images/upload
// form-data: { image, product_id, image_id, image_primary? }
// =========================================
router.post('/upload', auth, upload.single('image'), async (req, res) => {
  try {
    const { product_id, image_id } = req.body;
    let { image_primary = false } = req.body;

    if (!req.file || !product_id || !image_id) {
      return res.status(400).json({ error: 'image, product_id, image_id required' });
    }

    const product = await Product.findOne({
      user_ref: toOid(req.user.id),
      product_id: String(product_id),
    });
    if (!product) return res.status(404).json({ error: 'Product not found' });

    // มีรูปหลักอยู่แล้วไหม
    const hasPrimary = !!(await ProductImage.findOne({
      product_ref: product._id,
      image_primary: true,
    }).select('_id'));

    const wantPrimary = String(image_primary).toLowerCase() === 'true';
    // ถ้ายังไม่มีหลัก → ตั้งอัตโนมัติ
    let makePrimary = wantPrimary || !hasPrimary;

    // ถ้ามีหลักแล้ว และครั้งนี้ไม่ตั้งหลัก → ตรวจจำนวนรูปเพิ่มเติม
    if (hasPrimary && !makePrimary) {
      const extrasCount = await ProductImage.countDocuments({
        product_ref: product._id,
        image_primary: false,
      });
      if (extrasCount >= MAX_EXTRAS) {
        return res
          .status(409)
          .json({ error: 'MAX_EXTRA_IMAGES', message: 'รูปเพิ่มเติมได้สูงสุด 3 รูป' });
      }
    }

    // อัปโหลด Cloudinary
    const uploadResult = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: `foodapp/${product.product_id}` },
        (err, result) => (err ? reject(err) : resolve(result))
      );
      stream.end(req.file.buffer);
    });

    // หา order ถัดไป
    const maxOrderDoc = await ProductImage.findOne({ product_ref: product._id })
      .sort({ order: -1 })
      .select('order');
    const nextOrder = (maxOrderDoc?.order || 0) + 1;

    // บันทึกรูป
    const img = await ProductImage.create({
      image_id,
      image_url: uploadResult.secure_url,
      cloud_public_id: uploadResult.public_id,
      image_primary: makePrimary,
      product_ref: product._id,
      user_ref: toOid(req.user.id),
      order: nextOrder,
    });

    // ถ้าตั้งเป็นหลัก → ปลดรูปหลักเก่า + sync product
    if (makePrimary) {
      await ProductImage.updateMany(
        { product_ref: product._id, _id: { $ne: img._id } },
        { $set: { image_primary: false } }
      );
      product.cover_image = img.image_url;
      product.image_id = img.image_id;
      await product.save();
    }

    // อัปเดตสถิติภาพ
    const stats = await ProductImage.aggregate([
      { $match: { product_ref: product._id } },
      { $group: { _id: null, cnt: { $sum: 1 }, last: { $max: '$createdAt' } } },
    ]);
    const { cnt = 0, last = null } = stats[0] || {};
    product.images_count = cnt;
    product.last_image_at = last;
    await product.save();

    res.json({ ok: true, image: img });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// =========================================
// GET /api/product-images/:product_id
// เรียง: รูปหลัก → order → createdAt desc
// =========================================
router.get('/:product_id', auth, async (req, res) => {
  const product = await Product.findOne({
    user_ref: toOid(req.user.id),
    product_id: String(req.params.product_id),
  });
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const images = await ProductImage.find({ product_ref: product._id }).sort({
    image_primary: -1,
    order: 1,
    createdAt: -1,
  });
  res.json(images);
});

// ---------- handler ตั้งรูปหลัก ใช้ซ้ำทั้ง POST/PATCH ----------
async function setPrimaryHandler(req, res) {
  const { product_id, image_id } = req.params;

  const product = await Product.findOne({
    user_ref: toOid(req.user.id),
    product_id: String(product_id),
  });
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const img = await ProductImage.findOne({
    product_ref: product._id,
    image_id: String(image_id),
  });
  if (!img) return res.status(404).json({ error: 'Image not found' });

  await ProductImage.updateMany(
    { product_ref: product._id },
    { $set: { image_primary: false } }
  );
  img.image_primary = true;
  await img.save();

  product.cover_image = img.image_url;
  product.image_id = img.image_id;
  await product.save();

  res.json({ ok: true });
}

// =========================================
// ตั้งรูปหลัก (รองรับทั้ง POST และ PATCH)
// =========================================
router.post('/:product_id/primary/:image_id', auth, setPrimaryHandler);
router.patch('/:product_id/primary/:image_id', auth, setPrimaryHandler);

// =========================================
// DELETE /api/product-images/:product_id/:image_id
// ลบรูป และถ้าเป็นรูปหลัก → ตั้งรูปหลักใหม่ตามลำดับ
// =========================================
router.delete('/:product_id/:image_id', auth, async (req, res) => {
  const userId = toOid(req.user.id);
  const { product_id, image_id } = req.params;

  const product = await Product.findOne({
    user_ref: userId,
    product_id: String(product_id),
  });
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const img = await ProductImage.findOne({
    product_ref: product._id,
    image_id: String(image_id),
  });
  if (!img) return res.status(404).json({ error: 'Image not found' });

  try { await cloudinary.uploader.destroy(img.cloud_public_id); } catch {}

  await img.deleteOne();

  if (product.image_id === image_id) {
    const next = await ProductImage.findOne({ product_ref: product._id }).sort({
      image_primary: -1,
      order: 1,
      createdAt: -1,
    });
    if (next) {
      await ProductImage.updateMany(
        { product_ref: product._id },
        { $set: { image_primary: false } }
      );
      next.image_primary = true;
      await next.save();
      product.cover_image = next.image_url;
      product.image_id = next.image_id;
    } else {
      product.cover_image = null;
      product.image_id = null;
    }
    await product.save();
  }

  const stats = await ProductImage.aggregate([
    { $match: { product_ref: product._id } },
    { $group: { _id: null, cnt: { $sum: 1 }, last: { $max: '$createdAt' } } },
  ]);
  const { cnt = 0, last = null } = stats[0] || {};
  product.images_count = cnt;
  product.last_image_at = last;
  await product.save();

  res.json({ ok: true });
});

// =========================================
// PATCH /api/product-images/:product_id/reorder
// body: { order: [{ image_id, order }, ...] }
// =========================================
router.patch('/:product_id/reorder', auth, async (req, res) => {
  const userId = toOid(req.user.id);
  const { product_id } = req.params;
  const { order = [] } = req.body;

  const product = await Product.findOne({
    user_ref: userId,
    product_id: String(product_id),
  });
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const ops = order.map((o) => ({
    updateOne: {
      filter: { product_ref: product._id, image_id: String(o.image_id) },
      update: { $set: { order: Number(o.order) || 0 } },
    },
  }));
  if (ops.length) await ProductImage.bulkWrite(ops);

  const images = await ProductImage.find({ product_ref: product._id }).sort({
    image_primary: -1,
    order: 1,
    createdAt: -1,
  });
  res.json({ ok: true, images });
});

module.exports = router;


