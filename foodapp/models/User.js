// models/User.js
const mongoose = require('mongoose');
const Counter = require('./Counter'); // ✅ ใช้ตัวนับ

const userSchema = new mongoose.Schema({
  // _id ของ MongoDB จะมีให้อัตโนมัติ
  user_id: { type: String, unique: true, trim: true }, // ❌ เอา required ออก
  user_name: { type: String, required: true, trim: true },
  user_email:{ type: String, required: true, unique: true, lowercase: true, trim: true },
  user_password: { type: String, required: true },
  user_role: { type: String, enum: ['user','admin'], default: 'user' }
}, { timestamps: true });

// ✅ gen เช่น U0001, U0002, ...
userSchema.pre('save', async function(next) {
  if (this.isNew && !this.user_id) {
    const c = await Counter.findOneAndUpdate(
      { _id: 'user' },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );
    this.user_id = `U${String(c.seq).padStart(4, '0')}`;
  }
  next();
});

// (อุปกรณ์เสริม) คืน id แทน _id ให้ frontend ใช้ง่าย
userSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (_, ret) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.user_password; // ปลอดภัยเพิ่มขึ้น
  }
});

module.exports = mongoose.model('User', userSchema);
