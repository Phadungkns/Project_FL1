const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  notifications_id: { type: String, required: true, trim: true },
  user_ref:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  product_ref:{ type: mongoose.Schema.Types.ObjectId, ref: 'Products' },
  lot_ref:    { type: mongoose.Schema.Types.ObjectId, ref: 'inventory_lots' },
  not_type:   { type: String, enum: ['expiry','low_stock','system'], required: true },
  not_title:  { type: String, required: true, trim: true },
  not_message:{ type: String, required: true, trim: true },
  not_is_read:{ type: Boolean, default: false },
  not_created_at: { type: Date, default: Date.now },
  not_read_at:    { type: Date },
  // e.g. 'expiry:L1234:2025-10-01', 'low:L1234', 'afterOpen:L1234:2025-10-02'
  not_dedup_key: { type: String, trim: true },
}, { timestamps: true });

notificationSchema.index({ user_ref: 1, notifications_id: 1 }, { unique: true });
notificationSchema.index({ user_ref: 1, not_is_read: 1, createdAt: -1 });

//  กันซ้ำด้วย dedup key (บางเรคคอร์ดอาจไม่มีค่า จึงใส่ sparse)
notificationSchema.index({ user_ref: 1, not_dedup_key: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('notifications', notificationSchema);
