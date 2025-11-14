// models/ShoppingList.js
const mongoose = require('mongoose');

const listSchema = new mongoose.Schema({
  shopping_list_id: { type: String, required: true, trim: true },
  user_ref: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  list_name: { type: String, required: true, trim: true },
  list_name_norm: { type: String, required: true, trim: true },
  created_on: { type: Date, default: Date.now },
  status: { type: Boolean, default: false },
  purchased_at: { type: Date, default: null }
}, { timestamps: true, autoIndex: true }); // ✅ เปิดเฉพาะ schema นี้

function normalizeName(name='') {
  return String(name).toLowerCase().trim().replace(/\s+/g, ' ');
}

// คำนวณตอน create/save
listSchema.pre('validate', function(next){
  if (this.isModified('list_name') || this.isNew) {
    this.list_name_norm = normalizeName(this.list_name);
  }
  next();
});

// ✅ คำนวณตอน update ด้วย (สำคัญมาก เพราะ pre('validate') ไม่ทำงานกับ FOU)
listSchema.pre('findOneAndUpdate', function(next){
  const update = this.getUpdate() || {};
  const $set = update.$set || update;
  if ($set && typeof $set.list_name === 'string') {
    $set.list_name_norm = normalizeName($set.list_name);
    // ให้แน่ใจว่าอยู่ใน $set
    this.setUpdate({ ...update, $set: { ...$set } });
  }
  next();
});

listSchema.index({ user_ref: 1, createdAt: -1 });
listSchema.index({ user_ref: 1, status: 1 });
listSchema.index({ user_ref: 1, purchased_at: -1 });
listSchema.index({ user_ref: 1, list_name_norm: 1 }, { unique: true }); // ✅ กันซ้ำชื่อ (normalize) ต่อ user
listSchema.index({ user_ref: 1, shopping_list_id: 1 }, { unique: true });

module.exports = mongoose.model('Shopping_Lists', listSchema);
