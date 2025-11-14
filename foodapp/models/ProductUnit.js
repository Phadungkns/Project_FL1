//model/ProductUnit.js
const mongoose = require('mongoose');

const productUnitSchema = new mongoose.Schema({
  unit_id:   { type: String, required: true, trim: true },
  user_ref:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  unit_name: { type: String, required: true, trim: true },
  unit_sort: { type: Number, default: 0 }
}, { timestamps: true });

productUnitSchema.index({ user_ref: 1, unit_id: 1 }, { unique: true });
productUnitSchema.index({ user_ref: 1, unit_name: 1 }, { unique: true });
productUnitSchema.index({ user_ref: 1, unit_sort: 1 });

module.exports = mongoose.model('Product_Units', productUnitSchema);
