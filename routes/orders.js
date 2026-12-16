
const express = require('express');
const db = require('../database/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// POST /api/orders - Create COD order
router.post('/', requireAuth, (req, res) => {
  const { items, shippingName, shippingAddress, couponCode } = req.body || {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }

  if (!shippingName || !shippingAddress) {
    return res.status(400).json({
      error: 'Shipping name and address are required.'
    });
  }

  const resolvedItems = [];

  for (const item of items) {
    const qty = Number(item.quantity);

    if (!item.productId || !Number.isInteger(qty) || qty <= 0) {
      return res.status(400).json({ error: 'Invalid cart item.' });
    }

    const product = db.prepare(
      'SELECT * FROM products WHERE id = ?'
    ).get(item.productId);

    if (!product) {
      return res.status(400).json({
        error: `Product ${item.productId} no longer exists.`
      });
    }

    if (product.stock < qty) {
      return res.status(400).json({
        error: `Not enough stock for "${product.name}".`
      });
    }

    resolvedItems.push({ product, qty });
  }

  let total = resolvedItems.reduce(
    (sum, item) => sum + item.product.price * item.qty,
    0
  );

  if (couponCode) {
    const coupon = db.prepare(
      'SELECT * FROM coupons WHERE code = ? AND active = 1'
    ).get(couponCode.toUpperCase().trim());

    if (coupon) {
      let discount = 0;

      if (coupon.discount_type === 'percent') {
        discount = total * (coupon.discount_value / 100);
      } else if (coupon.discount_type === 'flat') {
        discount = Math.min(total, coupon.discount_value);
      }

      total = Math.max(0, total - discount);
    }
  }

  try {
    db.exec('BEGIN');

    const result = db.prepare(`
      INSERT INTO orders
      (user_id, total, status, shipping_name, shipping_address,
       payment_method, payment_status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      req.user.id,
      total,
      'pending',
      shippingName,
      shippingAddress,
      'COD',
      'pending'
    );

    const orderId = Number(result.lastInsertRowid);

    const insertItem = db.prepare(`
      INSERT INTO order_items
      (order_id, product_id, product_name, price, quantity)
      VALUES (?, ?, ?, ?, ?)
    `);

    const decrementStock = db.prepare(
      'UPDATE products SET stock = stock - ? WHERE id = ?'
    );

    for (const { product, qty } of resolvedItems) {
      insertItem.run(
        orderId,
        product.id,
        product.name,
        product.price,
        qty
      );

      decrementStock.run(qty, product.id);
    }

    db.exec('COMMIT');

    const order = db.prepare(
      'SELECT * FROM orders WHERE id = ?'
    ).get(orderId);

    res.status(201).json({
      message: 'Order placed successfully with Cash on Delivery!',
      order
    });
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch (_) {}

    console.error('Order creation failed:', err);

    res.status(500).json({
      error: 'Could not process your order.'
    });
  }
});

// GET /api/orders - Customer order history
router.get('/', requireAuth, (req, res) => {
  try {
    const orders = db.prepare(`
      SELECT * FROM orders
      WHERE user_id = ?
      ORDER BY created_at DESC
    `).all(req.user.id);

    const itemsStmt = db.prepare(
      'SELECT * FROM order_items WHERE order_id = ?'
    );

    res.json({
      orders: orders.map(order => ({
        ...order,
        items: itemsStmt.all(order.id)
      }))
    });
  } catch (err) {
    console.error('Order history error:', err);
    res.status(500).json({ error: 'Could not load orders.' });
  }
});

// POST /api/orders/:id/cancel - Cancel pending COD order
router.post('/:id/cancel', requireAuth, (req, res) => {
  const orderId = Number(req.params.id);

  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({ error: 'Invalid order ID.' });
  }

  try {
    db.exec('BEGIN');

    const order = db.prepare(`
      SELECT * FROM orders
      WHERE id = ? AND user_id = ?
    `).get(orderId, req.user.id);

    if (!order) {
      db.exec('ROLLBACK');
      return res.status(404).json({ error: 'Order not found.' });
    }

    // Allow pending orders and old COD orders incorrectly marked as paid.
    const canCancel =
      order.status === 'pending' ||
      (
        order.status === 'paid' &&
        order.payment_method === 'COD' &&
        order.payment_status === 'pending'
      );

    if (!canCancel) {
      db.exec('ROLLBACK');
      return res.status(400).json({
        error: 'This order cannot be cancelled.'
      });
    }

    // Update status first, so stock is restored only once.
    const updateResult = db.prepare(`
      UPDATE orders
      SET status = 'cancelled'
      WHERE id = ? AND user_id = ? AND status = ?
    `).run(orderId, req.user.id, order.status);

    if (updateResult.changes !== 1) {
      db.exec('ROLLBACK');
      return res.status(400).json({
        error: 'Order could not be cancelled. Please refresh and try again.'
      });
    }

    const items = db.prepare(`
      SELECT product_id, quantity
      FROM order_items
      WHERE order_id = ?
    `).all(orderId);

    const restoreStock = db.prepare(`
      UPDATE products
      SET stock = stock + ?
      WHERE id = ?
    `);

    for (const item of items) {
      if (item.product_id) {
        restoreStock.run(item.quantity, item.product_id);
      }
    }

    db.exec('COMMIT');

    res.json({
      message: 'Order cancelled successfully.',
      status: 'cancelled'
    });
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch (_) {}

    console.error('Order cancellation failed:', err);

    res.status(500).json({
      error: 'Could not cancel order. Please try again.'
    });
  }
});

// GET /api/orders/:id - Single order details
router.get('/:id', requireAuth, (req, res) => {
  const orderId = Number(req.params.id);

  const order = db.prepare(`
    SELECT * FROM orders
    WHERE id = ? AND user_id = ?
  `).get(orderId, req.user.id);

  if (!order) {
    return res.status(404).json({
      error: 'Order not found.'
    });
  }

  const items = db.prepare(
    'SELECT * FROM order_items WHERE order_id = ?'
  ).all(order.id);

  res.json({ order, items });
});

module.exports = router;
