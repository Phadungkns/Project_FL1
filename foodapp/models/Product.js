//model/Product.js
const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  product_id: { type: String, required: true, trim: true }, // unique ภายใน user
  user_ref:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

  category_ref:       { type: mongoose.Schema.Types.ObjectId, ref: 'Product_Categories', default: null },
  default_unit_ref:   { type: mongoose.Schema.Types.ObjectId, ref: 'Product_Units', default: null },
  threshold_unit_ref: { type: mongoose.Schema.Types.ObjectId, ref: 'Product_Units', default: null },

  // รูปแบบ ER: ใช้ตารางภาพ + cover_image (URL)
  image_id:    { type: String, default: null },
  cover_image: { type: String, default: null },

  product_name: { type: String, required: true, trim: true },
  price:        { type: Number, default: 0 },

  default_expiry_notice_days_before: { type: Number, default: 3, min: 0 },
  after_opening_notice_days:         { type: Number, default: 0, min: 0 },
  low_stock_type:                    { type: String, enum: ['qty','percent'], default: 'qty' },
  low_stock_threshold:               { type: Number, default: 0, min: 0 }
}, { timestamps: true });

productSchema.index({ user_ref: 1, product_id: 1 }, { unique: true });
productSchema.index({ user_ref: 1, product_name: 1 });

productSchema.set('toJSON', {
  virtuals: true, versionKey: false,
  transform: (_, ret) => { ret.id = ret._id; delete ret._id; }
});

module.exports = mongoose.model('Products', productSchema);
