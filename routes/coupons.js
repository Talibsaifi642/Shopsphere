// routes/coupons.js
const express = require('express');
const db = require('../database/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// POST /api/coupons/apply - Validate and apply coupon code
// body: { code }
router.post('/apply', requireAuth, (req, res) => {
  const { code } = req.body || {};

  if (!code) {
    return res.status(400).json({ error: 'Coupon code is required.' });
  }

  try {
    const coupon = db.prepare('SELECT * FROM coupons WHERE code = ? AND active = 1').get(code.toUpperCase().trim());

    if (!coupon) {
      return res.status(404).json({ error: 'Invalid or expired coupon code.' });
    }

    res.json({
      code: coupon.code,
      discount_type: coupon.discount_type,
      discount_value: coupon.discount_value
    });
  } catch (err) {
    console.error('Coupon validation error:', err);
    res.status(500).json({ error: 'Could not validate coupon code.' });
  }
});

module.exports = router;
