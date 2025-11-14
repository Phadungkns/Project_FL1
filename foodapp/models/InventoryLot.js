// models/InventoryLot.js
const mongoose = require('mongoose');

const inventoryLotSchema = new mongoose.Schema({
  lot_id:     { type: String, required: true, trim: true },
  lot_no:     { type: Number, default: null, min: 1 },   // เลขลำดับคงที่ต่อสินค้า

  product_ref:{ type: mongoose.Schema.Types.ObjectId, ref: 'Products', required: true },
  user_ref:   { type: mongoose.Schema.Types.ObjectId, ref: 'User',     required: true },

  storage_ref:{ type: mongoose.Schema.Types.ObjectId, ref: 'Product_Storage', required: true },
  unit_ref:   { type: mongoose.Schema.Types.ObjectId, ref: 'Product_Units',   required: true },

  purchase_date: Date,
  best_before:   { type: Date, required: true },
  opened_date:   Date,

  comment: { type: String, default: '' },

  price:         { type: Number, default: 0, min: 0 },
  qty_total:     { type: Number, default: 0, min: 0 },
  qty_remaining: { type: Number, default: 0, min: 0 },

  is_opened: { type: Boolean, default: false },

  // แจ้งเตือน
  expiry_notify_enabled:           { type: Boolean, default: true },
  expiry_notice_days_before:       { type: Number, default: 3, min: 0 },
  after_opening_notify_enabled:    { type: Boolean, default: false },
  after_opening_notice_days:       { type: Number, default: 0, min: 0 },

  low_stock_notify_enabled:        { type: Boolean, default: false },
  low_stock_type:                  { type: String, enum: ['qty','percent'], default: 'qty' },
  low_stock_threshold:             { type: Number, default: 0, min: 0 },
  low_stock_unit_id:               { type: String, default: null },
  low_stock_last_notified_at:      { type: Date },
  low_stock_snooze_until:          { type: Date },

  next_notify_at:   { type: Date },
  last_notified_at: { type: Date },

  // ---- ถังขยะ (ใหม่) ----
  is_trashed:      { type: Boolean, default: false },
  trashed_at:      { type: Date },
  trashed_reason:  { type: String, enum: ['consumed', 'expired', 'manual'], default: null },
}, { timestamps: true });

inventoryLotSchema.index({ user_ref: 1, lot_id: 1 }, { unique: true });
// บังคับไม่ให้ lot_no ซ้ำใน scope (user, product) เฉพาะเอกสารที่มี lot_no เท่านั้น
inventoryLotSchema.index(
  { user_ref: 1, product_ref: 1, lot_no: 1 },
  { unique: true, partialFilterExpression: { lot_no: { $type: 'number' } } }
);
inventoryLotSchema.index({ best_before: 1 });
inventoryLotSchema.index({ user_ref: 1, best_before: 1 });
inventoryLotSchema.index({ product_ref: 1 });
inventoryLotSchema.index({ next_notify_at: 1 });
inventoryLotSchema.index({ is_trashed: 1, trashed_at: -1 }); // สำหรับหน้า Trash

module.exports = mongoose.model('inventory_lots', inventoryLotSchema);
