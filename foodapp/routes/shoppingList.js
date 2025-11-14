// routes/shoppingList.js
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const ShoppingList = require('../models/ShoppingList');
const ShoppingListItem = require('../models/ShoppingListItem'); // ใช้ลบ cascade

router.use(auth);
const toOid = (v) =>
  mongoose.Types.ObjectId.isValid(v) ? new mongoose.Types.ObjectId(String(v)) : null;

const genListId = (name = 'list') => {
  const base = String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9ก-๙\s-]/gi, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 24) || 'list';
  return `${base}-${Date.now().toString(36).slice(-5)}`;
};

// แปลง dd/mm/(พ.ศ.)yyyy → Date (ค.ศ.)
const parseThaiDate = (dStr) => {
  if (!dStr) return null;
  const [dd, mm, yyyyRaw] = String(dStr).split('/');
  let yyyy = parseInt(yyyyRaw, 10);
  if (yyyy > 2400) yyyy -= 543;
  const js = new Date(Date.UTC(yyyy, parseInt(mm, 10) - 1, parseInt(dd, 10), 0, 0, 0));
  return isNaN(js.getTime()) ? null : js;
};

/**  ซิงก์อินเด็กซ์เฉพาะคอลเลกชันนี้ (ครั้งเดียวตอนโหลดไฟล์) */
(async () => {
  try {
    await mongoose.connection.asPromise(); // รอให้เชื่อมต่อ Mongo เสร็จ
    await ShoppingList.syncIndexes();
    console.log('[ShoppingList] indexes synced');
  } catch (e) {
    console.error('[ShoppingList] syncIndexes error:', e.message);
  }
})();

// POST /api/shopping-lists
router.post('/', async (req, res) => {
  try {
    let { shopping_list_id, list_name, created_on } = req.body || {};
    if (!list_name) return res.status(400).json({ error: 'list_name required' });
    if (!shopping_list_id) shopping_list_id = genListId(list_name);

    const createdOnDate = created_on ? (parseThaiDate(created_on) || new Date()) : new Date();

    const doc = await ShoppingList.create({
      shopping_list_id,
      user_ref: toOid(req.user.id),
      list_name,
      created_on: createdOnDate,
      // ไม่ต้อง set list_name_norm ที่นี่ ให้ model ทำใน pre('validate')
    });
    res.status(201).json(doc);
  } catch (e) {
    if (e?.code === 11000) {
      // unique index ชน (เช่น {user_ref, list_name_norm})
      return res.status(409).json({ error: 'list_name already exists for this user' });
    }
    console.error('Create Shopping List error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/shopping-lists
router.get('/', async (req, res) => {
  try {
    const userId = toOid(req.user.id);
    const withCounts =
      String(req.query.withCounts || '').toLowerCase() === '1' ||
      String(req.query.withCounts || '').toLowerCase() === 'true';

    if (!withCounts) {
      //  กลับมาเหมือนเดิม: ส่งเป็น array ตรง ๆ เพื่อไม่ให้หน้า Shopping List พัง
      const lists = await ShoppingList.find({ user_ref: userId }).sort({ createdAt: -1 });
      return res.json(lists);
    }

    // แบบมีนับจำนวน item ต่อ list (เร็วกว่าเพราะไม่ดึงอาเรย์ items ทั้งก้อน)
    const rows = await ShoppingList.aggregate([
      { $match: { user_ref: userId } },
      {
        $lookup: {
          from: ShoppingListItem.collection.name, // ใช้ชื่อคอลเลกชันจริงของ Mongoose
          let: { listId: '$_id', uid: '$user_ref' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$shopping_list_ref', '$$listId'] },
                    { $eq: ['$user_ref', '$$uid'] },
                  ],
                },
              },
            },
            { $count: 'n' },
          ],
          as: 'cc',
        },
      },
      { $addFields: { items_count: { $ifNull: [{ $arrayElemAt: ['$cc.n', 0] }, 0] } } },
      { $project: { cc: 0 } },
      { $sort: { createdAt: -1 } },
    ]);

    //  ส่งเป็น array ตรง ๆ เช่นกัน (ฝั่ง Statistics เราเขียน pick() รองรับทั้ง 2 แบบอยู่แล้ว)
   return res.json(rows);
  } catch (e) {
    console.error('Get shopping-lists error:', e);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/shopping-lists/:id
router.get('/:id', async (req, res) => {
  try {
    const _id = toOid(req.params.id);
    if (!_id) return res.status(400).json({ error: 'invalid id' });
    const one = await ShoppingList.findOne({ _id, user_ref: toOid(req.user.id) });
    if (!one) return res.status(404).json({ error: 'List not found' });
    res.json(one);
  } catch (e) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/shopping-lists/:id
router.put('/:id', async (req, res) => {
  try {
    const _id = toOid(req.params.id);
    if (!_id) return res.status(400).json({ error: 'invalid id' });

    const allowed = new Set(['list_name', 'created_on', 'status', 'purchased_at']);
    const update = {};
    for (const k of Object.keys(req.body || {})) if (allowed.has(k)) update[k] = req.body[k];

    if (update.created_on) {
      const d = parseThaiDate(update.created_on);
      if (!d) return res.status(400).json({ error: 'invalid created_on date' });
      update.created_on = d;
    }

    // ❌ ไม่ต้องคำนวณ list_name_norm ที่นี่ — model มี pre('findOneAndUpdate') คอยจัดการแล้ว

    const updated = await ShoppingList.findOneAndUpdate(
      { _id, user_ref: toOid(req.user.id) },
      { $set: update },
      { new: true, runValidators: true } // ให้โมเดล validate + ทำ middleware
    );
    if (!updated) return res.status(404).json({ error: 'List not found' });
    res.json(updated);
  } catch (e) {
    if (e?.code === 11000) {
      return res.status(409).json({ error: 'list_name already exists for this user' });
    }
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/shopping-lists/:id  (ลบลิสต์ + ไอเท็มในลิสต์)
router.delete('/:id', async (req, res) => {
  try {
    const _id = toOid(req.params.id);
    if (!_id) return res.status(400).json({ error: 'invalid id' });

    const list = await ShoppingList.findOneAndDelete({ _id, user_ref: toOid(req.user.id) });
    if (!list) return res.status(404).json({ error: 'List not found' });

    await ShoppingListItem.deleteMany({ shopping_list_ref: list._id, user_ref: toOid(req.user.id) });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
