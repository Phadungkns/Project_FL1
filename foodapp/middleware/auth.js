// middleware/auth.js
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');

/** ดึงข้อมูล user จาก payload (ถ้าต้อง) แล้วแนบเป็น req.user */
async function buildReqUserFromPayload(payload) {
  // พยายามอ่าน id จากหลาย field
  let rawId = payload.id || payload._id || payload.sub;
  let idStr = rawId ? String(rawId) : null;

  // ถ้าไม่มี ObjectId ที่ valid → ลองหา user จากอีเมล
  if (!idStr || !mongoose.Types.ObjectId.isValid(idStr)) {
    if (!payload.user_email) return null;
    const u = await User.findOne({ user_email: payload.user_email })
                        .select('_id user_email user_name user_role');
    if (!u) return null;
    return { id: String(u._id), user_email: u.user_email, user_name: u.user_name, role: u.user_role };
  }

  // มี id ที่ใช้ได้อยู่แล้ว
  return {
    id: idStr,
    user_email: payload.user_email,
    user_name: payload.user_name,
    role: payload.user_role || payload.role,
  };
}

/** อ่าน token จาก header ได้ทั้ง Bearer / x-access-token */
function extractToken(req) {
  const header = req.headers['authorization'] || '';
  if (/^Bearer\s+/i.test(header)) return header.replace(/^Bearer\s+/i, '').trim();
  if (req.headers['x-access-token']) return String(req.headers['x-access-token']).trim();
  return null;
}

/** บังคับต้องมี token */
async function authRequired(req, res, next) {
  if (req.method === 'OPTIONS') return next();  // เรียก next() ไปยัง middleware/handler ถัดไป

  const token = extractToken(req);
  if (!token) return res.status(401).json({ error: 'No token provided' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'devsecret');
    const u = await buildReqUserFromPayload(payload);
    if (!u) return res.status(401).json({ error: 'Invalid token: user not found' });
    req.user = u;
    next();
  } catch (e) {
    return res.status(403).json({ error: 'Token invalid or expired' });
  }
}

/** ไม่บังคับ token (มีให้ก็ตรวจและแนบ req.user; ไม่มีก็ผ่าน) */
async function authOptional(req, res, next) {
  if (req.method === 'OPTIONS') return next();

  const token = extractToken(req);
  if (!token) return next(); // ไม่มี token ก็ปล่อยผ่าน

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'devsecret'); // ตรวจสอบโทเคน JWT
    const u = await buildReqUserFromPayload(payload);
    if (u) req.user = u; // แนบถ้าหาเจอ
    return next();
  } catch (e) {
    // มี token แต่ใช้ไม่ได้ → ถือว่าไม่ผ่าน (จะเปลี่ยนเป็น next() ก็ได้ตามนโยบาย)
    return res.status(403).json({ error: 'Token invalid or expired' });
  }
}
// ---- Backward-compatible exports ----
// default export เป็น middleware (เทียบเท่า authRequired)
function defaultAuth(req, res, next) {
  return authRequired(req, res, next);
}
// ผูก alias เผื่อมีที่ไหนเรียกชื่ออื่น
defaultAuth.required = authRequired;
defaultAuth.optional = authOptional;
defaultAuth.authRequired = authRequired;
defaultAuth.authOptional = authOptional;

module.exports = defaultAuth;                  // require('../middleware/auth') -> function
module.exports.authRequired = authRequired;    // ยัง destructure ได้
module.exports.authOptional = authOptional;    // ยัง destructure ได้
