//model/productStorage.js
const mongoose = require('mongoose');

const productStorageSchema = new mongoose.Schema({
  storage_id:    { type: String, required: true, trim: true },
  user_ref:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  storage_name:  { type: String, required: true, trim: true },
  storage_color: { type: String, default: '#FFFFFF', trim: true },
  storage_detail:{ type: String, default: '', trim: true }, // ตาม ER
  storage_sort:  { type: Number, default: 0 }
}, { timestamps: true });

productStorageSchema.index({ user_ref: 1, storage_id: 1 }, { unique: true });
productStorageSchema.index({ user_ref: 1, storage_name: 1 }, { unique: true });
productStorageSchema.index({ user_ref: 1, storage_sort: 1 });

module.exports = mongoose.model('Product_Storage', productStorageSchema);
