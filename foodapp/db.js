// db.js
const mongoose = require('mongoose');

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/foodapp';

// ไม่ต้องส่ง useNewUrlParser / useUnifiedTopology แล้ว
mongoose.connect(uri);

const db = mongoose.connection;
db.on('error', err => console.error('MongoDB error:', err));
db.once('open', () => console.log('MongoDB connected'));

module.exports = mongoose;
