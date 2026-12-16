// routes/admin.js
const express = require('express');
const db = require('../database/db');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// GET /api/admin/orders - View all orders in system (admin-only)
router.get('/orders', requireAdmin, (req, res) => {
  try {
    const orders = db.prepare(`
      SELECT o.*, u.name as user_name, u.email as user_email 
      FROM orders o
      JOIN users u ON o.user_id = u.id
      ORDER BY o.created_at DESC
    `).all();

    const itemsStmt = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
    const withItems = orders.map((order) => ({
      ...order,
      items: itemsStmt.all(order.id),
    }));

    res.json({ orders: withItems });
  } catch (err) {
    console.error('Admin orders fetch error:', err);
    res.status(500).json({ error: 'Could not fetch orders.' });
  }
});

// PUT /api/admin/orders/:id - Update order status (admin-only)
// body: { status }
router.put('/orders/:id', requireAdmin, (req, res) => {
  const { status } = req.body || {};
  const orderId = Number(req.params.id);

  if (!status) {
    return res.status(400).json({ error: 'Status is required.' });
  }

  try {
    const order = db.prepare('SELECT id FROM orders WHERE id = ?').get(orderId);
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, orderId);
    res.json({ message: 'Order status updated successfully.' });
  } catch (err) {
    console.error('Admin update order error:', err);
    res.status(500).json({ error: 'Could not update order status.' });
  }
});

// POST /api/admin/products - Add a new product (admin-only)
// body: { name, description, price, image, category, stock }
router.post('/products', requireAdmin, (req, res) => {
  const { name, description, price, image, category, stock } = req.body || {};
  const pPrice = Number(price);
  const pStock = Number(stock);

  if (!name || isNaN(pPrice) || pPrice < 0 || isNaN(pStock) || pStock < 0 || !category) {
    return res.status(400).json({ error: 'Invalid product details. Check inputs.' });
  }

  try {
    const imgUrl = image || 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?w=600';
    const result = db.prepare(`
      INSERT INTO products (name, description, price, image, category, stock) 
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(name.trim(), (description || '').trim(), pPrice, imgUrl.trim(), category.trim(), pStock);

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ message: 'Product created successfully.', product });
  } catch (err) {
    console.error('Admin product create error:', err);
    res.status(500).json({ error: 'Could not create product.' });
  }
});

// PUT /api/admin/products/:id - Update product details (admin-only)
// body: { name, description, price, image, category, stock }
router.put('/products/:id', requireAdmin, (req, res) => {
  const { name, description, price, image, category, stock } = req.body || {};
  const productId = Number(req.params.id);
  const pPrice = Number(price);
  const pStock = Number(stock);

  if (!name || isNaN(pPrice) || pPrice < 0 || isNaN(pStock) || pStock < 0 || !category) {
    return res.status(400).json({ error: 'Invalid product details. Check inputs.' });
  }

  try {
    const product = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const imgUrl = image || 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?w=600';
    db.prepare(`
      UPDATE products 
      SET name = ?, description = ?, price = ?, image = ?, category = ?, stock = ?
      WHERE id = ?
    `).run(name.trim(), (description || '').trim(), pPrice, imgUrl.trim(), category.trim(), pStock, productId);

    const updatedProduct = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
    res.json({ message: 'Product updated successfully.', product: updatedProduct });
  } catch (err) {
    console.error('Admin product update error:', err);
    res.status(500).json({ error: 'Could not update product.' });
  }
});

// DELETE /api/admin/products/:id - Delete product from inventory (admin-only)
router.delete('/products/:id', requireAdmin, (req, res) => {
  const productId = Number(req.params.id);

  try {
    const product = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const referenced = db.prepare('SELECT id FROM order_items WHERE product_id = ?').get(productId);
    if (referenced) {
      db.prepare('UPDATE products SET stock = 0 WHERE id = ?').run(productId);
      return res.json({ message: 'Product has order history, so stock was set to 0 (sold out) instead of deleted.' });
    }

    db.prepare('DELETE FROM wishlist WHERE product_id = ?').run(productId);
    db.prepare('DELETE FROM reviews WHERE product_id = ?').run(productId);
    db.prepare('DELETE FROM products WHERE id = ?').run(productId);
    res.json({ message: 'Product deleted successfully.' });
  } catch (err) {
    console.error('Admin product delete error:', err);
    res.status(500).json({ error: 'Could not delete product.' });
  }
});

module.exports = router;
