// models/ProductConsumption.js
const mongoose = require('mongoose');

const productConsumptionSchema = new mongoose.Schema({
  consumption_id: { type: String, required: true, trim: true },
  lot_ref:   { type: mongoose.Schema.Types.ObjectId, ref: 'inventory_lots', required: true },
  product_ref:{ type: mongoose.Schema.Types.ObjectId, ref: 'Products', required: true },  // NEW
  user_ref:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

  // ปริมาณที่ใช้
  quantity_used: { type: Number, required: true, min: 0 },
  qty_remaining_after: { type: Number, required: true, min: 0 }, // NEW: คงเหลือ “หลังตัด” เพื่อโชว์ทันที

  unit_ref: { type: mongoose.Schema.Types.ObjectId, ref: 'Product_Units' }, // NEW (สแนปช็อตตอนนั้น)
  used_at:  { type: Date, default: Date.now },
  note:     { type: String, default: '', trim: true },

  // สแนปช็อตเพื่อ UI (ลด join)
  product_name_snap: { type: String, default: '' },
  lot_human_id_snap: { type: String, default: '' },
  product_cover_image_snap: { type: String, default: '' },
}, { timestamps: true });

productConsumptionSchema.index({ user_ref: 1, consumption_id: 1 }, { unique: true });
productConsumptionSchema.index({ user_ref: 1, used_at: -1 });       // NEW: เรียงตามเวลาที่ใช้
productConsumptionSchema.index({ lot_ref: 1, used_at: -1 });
productConsumptionSchema.index({ product_ref: 1, used_at: -1 });

module.exports = mongoose.model('Product_Consumption', productConsumptionSchema);
