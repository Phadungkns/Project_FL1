// jobs/notifyLots.js
const mongoose = require('mongoose');
const InventoryLot = require('../models/InventoryLot');
const Notification = require('../models/Notification');
const Counter = require('../models/Counter');

async function nextSeq(key) {
  const doc = await Counter.findByIdAndUpdate(
    key,
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );
  return doc.seq;
}

// ===== helpers (โซนเวลาไทย + inclusive ให้ตรงกับ UI) =====
const TZ = 'Asia/Bangkok';
const DAY_MS = 86400000;

// end-of-day (23:59:59) ในเวลาไทย
function endOfDayTH(d) {
  const dt = new Date(d);
  // ปาดให้เหลือปี/เดือน/วันในเวลาไทย แล้วบวกเวลาจนสิ้นวันไทย
  const ymd = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(dt);                         // 'YYYY-MM-DD'
  return new Date(`${ymd}T23:59:59+07:00`); // ตีค่าเป็นสิ้นวันไทย
}

// นับ “เหลือกี่วัน” แบบเดียวกับ UI (รวมวันหมดอายุ)
function daysLeftInclusive(bestBefore) {
  if (!bestBefore) return null;
  const now = new Date();
  const end = endOfDayTH(bestBefore);
  return Math.ceil((end - now) / DAY_MS);
}

// นับ “ผ่านมากี่วันหลังเปิด” แบบ inclusive เหมือนกัน (เปิดวันไหน = วันที่ 0)
function daysSinceOpenInclusive(openedAt) {
  if (!openedAt) return null;
  const endToday = endOfDayTH(new Date());
  const openNoonTH = (() => {
    const ymd = new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(new Date(openedAt));
    return new Date(`${ymd}T12:00:00+07:00`);
  })();
  return Math.floor((endToday - openNoonTH) / DAY_MS);
}

// กันซ้ำสองชั้น: เช็คก่อน + ยอมรับ unique index
async function createNotifIfNotExists({ user_ref, lot, type, title, message, dedupKey }) {
  const exists = await Notification.exists({ user_ref, not_dedup_key: dedupKey });
  if (exists) return;

  try {
    const idNum = await nextSeq('notification');
    await Notification.create({
      notifications_id: `N${String(idNum).padStart(4, '0')}`,
      user_ref,
      product_ref: lot.product_ref,
      lot_ref: lot._id,
      not_type: type,
      not_title: title,
      not_message: message,
      not_is_read: false,
      not_created_at: new Date(),
      not_dedup_key: dedupKey
    });
  } catch (e) {
    if (e?.code !== 11000) throw e; // กัน race
  }
}

async function scanAndNotify() {
  const lots = await InventoryLot.find(
    { is_trashed: { $ne: true } },   // ✅ กรองล็อตที่อยู่ในถังขยะออก
    {
      user_ref: 1, product_ref: 1,
      lot_id: 1, best_before: 1, last_consumed_at: 1,
      qty_total: 1, qty_remaining: 1,
      expiry_notify_enabled: 1, expiry_notice_days_before: 1,
      after_opening_notify_enabled: 1, after_opening_notice_days: 1,
      low_stock_notify_enabled: 1, low_stock_threshold: 1
    }
  ).populate('product_ref', 'product_name');

  for (const lot of lots) {
    const user = lot.user_ref;
    const productName = lot.product_ref?.product_name || 'สินค้า';
    const lotHuman = lot.lot_id;

    // A) ก่อนหมดอายุ — ใช้ daysLeftInclusive ให้ตรงกับ UI
    if (lot.expiry_notify_enabled && lot.best_before != null && Number.isFinite(lot.expiry_notice_days_before)) {
      const left = daysLeftInclusive(lot.best_before);

      console.log('[EXPIRY]', lotHuman, {
        best_before: lot.best_before,
        notice_days: lot.expiry_notice_days_before,
        days_left: left
      });

      if (left === Number(lot.expiry_notice_days_before)) {
        await createNotifIfNotExists({
          user_ref: user,
          lot,
          type: 'expiry',
          title: `ใกล้หมดอายุ - ${productName}`,
          message: `ล็อต ${lotHuman} จะหมดอายุในอีก ${lot.expiry_notice_days_before} วัน`,
          // ผูกกับวัน “วันนี้” ทางอ้อมด้วยข้อความ + คีย์
          dedupKey: `expiry:${lotHuman}:${left}`, // พอพรุ่งนี้ left เปลี่ยน คีย์ก็เปลี่ยนเอง
        });
      }
    }

    // B) ครบกำหนดหลังเปิด — เทียบจำนวนวันที่ผ่านไปหลังเปิดแบบเดียวกัน
    if (lot.after_opening_notify_enabled && lot.last_consumed_at && Number.isFinite(lot.after_opening_notice_days)) {
      const since = daysSinceOpenInclusive(lot.last_consumed_at);

      console.log('[AFTER_OPEN]', lotHuman, {
        last_consumed_at: lot.last_consumed_at,
        notice_days: lot.after_opening_notice_days,
        days_since_open: since
      });

      if (since === Number(lot.after_opening_notice_days)) {
        await createNotifIfNotExists({
          user_ref: user,
          lot,
          type: 'system',
          title: `ครบกำหนดหลังเปิด - ${productName}`,
          message: `ล็อต ${lotHuman} ครบกำหนดหลังเปิดใช้งาน ${lot.after_opening_notice_days} วัน`,
          dedupKey: `afterOpen:${lotHuman}:${since}`,
        });
      }
    }

    // C) สต็อกต่ำ — ทันทีเมื่อต่ำกว่าหรือเท่ากับเกณฑ์
    if (lot.low_stock_notify_enabled && Number.isFinite(lot.low_stock_threshold)) {
      if (Number(lot.qty_remaining || 0) <= Number(lot.low_stock_threshold || 0)) {
        await createNotifIfNotExists({
          user_ref: user,
          lot,
          type: 'low_stock',
          title: `สต็อกต่ำ - ${productName}`,
          message: `ล็อต ${lotHuman} คงเหลือ ${lot.qty_remaining}/${lot.qty_total}`,
          dedupKey: `low:${lotHuman}`, // แจ้งครั้งเดียวจนกว่าจะเด้งกลับ
        });
      } else {
        // ถ้าต้องการปลดล็อกพอกลับมาเกิน threshold:
        // await Notification.deleteMany({ user_ref: user, not_dedup_key: `low:${lotHuman}` });
      }
    }
  }
}

module.exports = { scanAndNotify };
