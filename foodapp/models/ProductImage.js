//model/ProductImage.js
const mongoose = require('mongoose');

const productImageSchema = new mongoose.Schema({
  image_id: { type: String, required: true, trim: true },
  product_ref: { type: mongoose.Schema.Types.ObjectId, ref: 'Products', required: true },
  user_ref: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  cloud_public_id: { type: String, required: true, trim: true },
  order: { type: Number, default: 0 },
  image_url: { type: String, required: true, trim: true },
  image_primary: { type: Boolean, default: false }
}, { timestamps: true });

productImageSchema.index({ user_ref: 1, image_id: 1 }, { unique: true });
productImageSchema.index({ product_ref: 1, image_primary: 1 });

module.exports = mongoose.model('Product_Image', productImageSchema);
