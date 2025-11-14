//model/ProduCtcategory.js
const mongoose = require('mongoose');

const productCategorySchema = new mongoose.Schema({
  category_id:   { type: String, required: true, trim: true }, // unique ภายใน user
  user_ref:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  category_name: { type: String, required: true, trim: true },
  category_color:{ type: String, default: '#FFFFFF', trim: true },
  category_sort: { type: Number, default: 0 }
}, { timestamps: true });

productCategorySchema.index({ user_ref: 1, category_id: 1 }, { unique: true });
productCategorySchema.index({ user_ref: 1, category_name: 1 }, { unique: true });
productCategorySchema.index({ user_ref: 1, category_sort: 1 });

module.exports = mongoose.model('Product_Categories', productCategorySchema);
