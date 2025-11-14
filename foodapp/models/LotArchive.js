const mongoose = require('mongoose');

const LotArchiveSchema = new mongoose.Schema({
  user_ref: { type: mongoose.Schema.Types.ObjectId, index: true, required: true },
  product_ref: { type: mongoose.Schema.Types.ObjectId, index: true },

  lot_id: String,              // human id
  lot_no: Number,              // running-per-product
  unit_ref: mongoose.Schema.Types.ObjectId,

  // ปริมาณ
  qty_total: Number,
  qty_consumed: Number,
  qty_remaining_at_trash: Number,

  // เหตุผล/เวลา
  trashed_reason: { type: String, enum: ['expired','consumed','manual','other'] },
  trashed_at: { type: Date, index: true },

  // วันสำคัญ
  best_before: Date,
  purchase_date: Date,
  opened_date: Date,

  // มูลค่า
  price: Number,
  wasted_value_estimate: Number, // (price/qty_total) * qty_remaining_at_trash

  // snapshot กันข้อมูลเปลี่ยน/โดนลบ
  product_name_snap: String,
  product_cover_image_snap: String,

  // สถานะของรายการในถัง
  status: { type: String, enum: ['trashed','restored','deleted'], default: 'trashed', index: true },
  restored_at: Date,
  deleted_at: Date,
}, { timestamps: true });

LotArchiveSchema.index({ user_ref: 1, trashed_at: -1 });
LotArchiveSchema.index({ user_ref: 1, status: 1, trashed_reason: 1 });

module.exports = mongoose.model('LotArchive', LotArchiveSchema);
