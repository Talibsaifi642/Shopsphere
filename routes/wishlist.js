// routes/wishlist.js
const express = require('express');
const db = require('../database/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/wishlist - Get all wishlisted products for logged-in user
router.get('/', requireAuth, (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT p.* FROM wishlist w
      JOIN products p ON w.product_id = p.id
      WHERE w.user_id = ?
      ORDER BY w.created_at DESC
    `).all(req.user.id);
    res.json({ wishlist: rows });
  } catch (err) {
    console.error('Error fetching wishlist:', err);
    res.status(500).json({ error: 'Could not fetch your wishlist.' });
  }
});

// POST /api/wishlist - Toggle product in user's wishlist
// body: { productId }
router.post('/', requireAuth, (req, res) => {
  const { productId } = req.body || {};
  const pId = Number(productId);

  if (!pId) {
    return res.status(400).json({ error: 'Product ID is required.' });
  }

  const product = db.prepare('SELECT id FROM products WHERE id = ?').get(pId);
  if (!product) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  try {
    const existing = db.prepare('SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?').get(req.user.id, pId);
    if (existing) {
      db.prepare('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?').run(req.user.id, pId);
      return res.json({ status: 'removed', message: 'Product removed from wishlist.' });
    } else {
      db.prepare('INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)').run(req.user.id, pId);
      return res.json({ status: 'added', message: 'Product added to wishlist.' });
    }
  } catch (err) {
    console.error('Wishlist toggle error:', err);
    res.status(500).json({ error: 'Could not update wishlist.' });
  }
});

module.exports = router;
