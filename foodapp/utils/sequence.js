//u
const Counter = require('../models/Counter');

/** ดึงเลขถัดไปแบบ atomic (สร้างเอกสารถ้ายังไม่มี) */
async function nextNumber(key) {
    const doc = await Counter.findOneAndUpdate(
        { _id: key },
        { $inc: { seq: 1 } },
        { new: true, upsert: true }
    );
    return doc.seq;
}

/** แปลงเป็นรหัส n หลัก เช่น 4 หลัก => "0001" */
function pad(n, width = 4) {
    return String(n).padStart(width, '0');
}

module.exports = { nextNumber, pad };
