//model/ShoppingListItem.js
const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  item_id: { type: String, required: true, unique: true, trim: true },

  user_ref: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  shopping_list_ref: { type: mongoose.Schema.Types.ObjectId, ref: 'Shopping_Lists', required: true },

  unit_ref: { type: mongoose.Schema.Types.ObjectId, ref: 'Product_Units', required: true },

  item_name:     { type: String, required: true, trim: true },
  item_quantity: { type: Number, default: 1, min: 0 },
  checked:       { type: Boolean, default: false },
  item_sort:     { type: Number, default: 0, min: 0 }
}, { timestamps: true });

itemSchema.index({ shopping_list_ref: 1, item_sort: 1 });
itemSchema.index({ shopping_list_ref: 1, item_name: 1 }, { unique: true });

module.exports = mongoose.model('Shopping_List_Items', itemSchema);
