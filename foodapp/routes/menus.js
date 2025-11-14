// routes/menus.js
const express = require('express');
const axios = require('axios');
const router = express.Router();

const BASE = 'https://api.spoonacular.com';
const withKey = (extra={}) => ({
  params: { apiKey: process.env.SPOONACULAR_KEY, ...extra },
  timeout: 10000,
});

// ✅ 1) ค้นหาโดยวัตถุดิบ (ของเดิม)
router.get('/recommend', async (req, res) => {
  try {
    const apiKey = process.env.SPOONACULAR_KEY;
    if (!apiKey) return res.status(403).json({ error: 'Missing SPOONACULAR_KEY' });

    const raw = (req.query.ingredient || '').toString();
    const ingredients = raw.split(/[,\s]+/).map(s => s.trim()).filter(Boolean).join(',');
    if (!ingredients) return res.status(400).json({ error: 'ingredient is required' });

    const number = Math.min(Number(req.query.number) || 12, 30);

    const { data } = await axios.get(`${BASE}/recipes/findByIngredients`,
      withKey({ ingredients, number, ranking: 1 })
    );

    const results = (Array.isArray(data) ? data : []).map(r => ({
      id: r.id,
      title: r.title,
      image: r.image,
      usedCount: r.usedIngredientCount,
      missedCount: r.missedIngredientCount,
      used: (r.usedIngredients || []).map(i => i.name),
      missed: (r.missedIngredients || []).map(i => i.name),
    }));
    res.json({ ingredients: ingredients.split(','), count: results.length, results });
  } catch (err) {
    const status = err?.response?.status || 500;
    const message = err?.response?.data?.message || err.message;
    res.status(status).json({ error: 'recommend_failed', message });
  }
});

// ✅ 2) ค้นหาแบบยืดหยุ่น (ใช้ complexSearch + includeIngredients)
router.get('/search', async (req, res) => {
  try {
    const ingredients = (req.query.ingredients || '').toString();
    const number = Math.min(Number(req.query.number) || 24, 50);
    const params = {
      query: req.query.query || '',
      includeIngredients: ingredients || undefined,
      addRecipeInformation: true,
      instructionsRequired: true,
      number,
      sort: req.query.sort || 'popularity',
      type: req.query.type || undefined,   // main course, dessert, ...
      diet: req.query.diet || undefined,   // vegetarian, vegan, ...
      cuisine: req.query.cuisine || undefined,
    };
    const { data } = await axios.get(`${BASE}/recipes/complexSearch`, withKey(params));
    res.json({ results: data?.results || [], total: data?.totalResults || 0 });
  } catch (err) {
    const status = err?.response?.status || 500;
    const message = err?.response?.data?.message || err.message;
    res.status(status).json({ error: 'search_failed', message });
  }
});

// ✅ 3) ดึงรายละเอียด + วิธีทำ
router.get('/detail/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const [info, analyzed] = await Promise.all([
      axios.get(`${BASE}/recipes/${id}/information`, withKey({ includeNutrition: false })).then(r => r.data),
      axios.get(`${BASE}/recipes/${id}/analyzedInstructions`, withKey()).then(r => r.data),
    ]);

    const steps = [];
    (analyzed || []).forEach(block => (block.steps || []).forEach(s => steps.push(s.step)));

    res.json({
      id: info.id,
      title: info.title,
      image: info.image,
      readyInMinutes: info.readyInMinutes,
      servings: info.servings,
      extendedIngredients: (info.extendedIngredients || []).map(it => ({
        id: it.id, name: it.nameClean || it.name, amount: it.amount, unit: it.unit, original: it.original
      })),
      steps,
    });
  } catch (err) {
    const status = err?.response?.status || 500;
    const message = err?.response?.data?.message || err.message;
    res.status(status).json({ error: 'detail_failed', message });
  }
});

module.exports = router;
