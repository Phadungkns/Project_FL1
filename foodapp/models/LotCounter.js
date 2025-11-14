const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  user_ref:    { type: mongoose.Schema.Types.ObjectId, required: true },
  product_ref: { type: mongoose.Schema.Types.ObjectId, required: true },
  seq:         { type: Number, default: 0 },
}, { timestamps: true });

schema.index({ user_ref: 1, product_ref: 1 }, { unique: true });

module.exports = mongoose.model('lot_counters', schema);
