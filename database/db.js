
// database/db.js
// SQLite database using Node.js built-in module
// Requires Node.js v22.5+

const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = path.join(__dirname, 'store.db');
const dbExisted = fs.existsSync(DB_PATH);

const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');

// --------------------------------------------------
// DATABASE TABLES
// --------------------------------------------------

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    price REAL NOT NULL,
    image TEXT,
    category TEXT,
    stock INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    total REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    shipping_name TEXT,
    shipping_address TEXT,
    payment_method TEXT DEFAULT 'COD',
    payment_status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    product_name TEXT NOT NULL,
    price REAL NOT NULL,
    quantity INTEGER NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    user_name TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (product_id) REFERENCES products(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS wishlist (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(user_id, product_id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  );

  CREATE TABLE IF NOT EXISTS coupons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    discount_type TEXT NOT NULL CHECK(discount_type IN ('percent', 'flat')),
    discount_value REAL NOT NULL,
    active INTEGER NOT NULL DEFAULT 1
  );
`);

// --------------------------------------------------
// MIGRATION FOR EXISTING DATABASE
// --------------------------------------------------

const orderColumns = db.prepare(
  'PRAGMA table_info(orders)'
).all();

const columnNames = orderColumns.map(column => column.name);

if (!columnNames.includes('payment_method')) {
  db.exec(`
    ALTER TABLE orders
    ADD COLUMN payment_method TEXT DEFAULT 'COD'
  `);
}

if (!columnNames.includes('payment_status')) {
  db.exec(`
    ALTER TABLE orders
    ADD COLUMN payment_status TEXT DEFAULT 'pending'
  `);
}

// --------------------------------------------------
// SEED SAMPLE PRODUCTS
// --------------------------------------------------

function seedProducts() {
  const countRow = db.prepare(
    'SELECT COUNT(*) AS c FROM products'
  ).get();

  if (countRow.c > 0) return;

  const products = [
    ['Classic Leather Backpack', 'Durable full-grain leather backpack with laptop compartment and water-resistant lining.', 79.99, 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600', 'Bags', 25],
    ['Wireless Noise-Cancelling Headphones', 'Over-ear headphones with 30-hour battery life and adaptive noise cancellation.', 149.99, 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600', 'Electronics', 40],
    ['Stainless Steel Water Bottle', 'Insulated 750ml bottle that keeps drinks cold for 24 hours or hot for 12.', 24.5, 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600', 'Outdoor', 100],
    ['Organic Cotton T-Shirt', 'Soft, breathable everyday t-shirt made from 100% organic cotton.', 19.99, 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600', 'Apparel', 80],
    ['Mechanical Keyboard', 'Compact 75% mechanical keyboard with hot-swappable switches and RGB backlight.', 89, 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600', 'Electronics', 35],
    ['Ceramic Pour-Over Coffee Set', 'Hand-glazed ceramic dripper and carafe set for a smoother pour-over brew.', 42.75, 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=600', 'Home', 30],
    ['Running Shoes', 'Lightweight breathable trainers with responsive cushioning for daily runs.', 109.99, 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600', 'Footwear', 50],
    ['Minimalist Analog Watch', 'Slim stainless steel watch with sapphire crystal and genuine leather strap.', 129, 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=600', 'Accessories', 20],
    ['Yoga Mat', 'Extra-thick non-slip yoga mat with carrying strap, eco-friendly TPE material.', 34.99, 'https://images.unsplash.com/photo-1599447292180-45fd84092ef4?w=600', 'Fitness', 60],
    ['Desk Lamp with Wireless Charger', 'Adjustable LED desk lamp featuring a built-in Qi wireless charging pad.', 54.99, 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=600', 'Home', 45],
    ['Travel Duffel Bag', 'Spacious water-resistant duffel with separate shoe compartment for weekend trips.', 64, 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600', 'Bags', 28],
    ['Bluetooth Portable Speaker', 'Compact speaker with 360-degree sound and 12-hour battery, IPX7 waterproof.', 59.99, 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=600', 'Electronics', 55]
  ];

  const insert = db.prepare(`
    INSERT INTO products
    (name, description, price, image, category, stock)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const product of products) {
    insert.run(...product);
  }

  console.log(`Seeded ${products.length} sample products.`);
}

// --------------------------------------------------
// ADMIN AND COUPON SETUP
// --------------------------------------------------

function seedAdminAndCoupons() {
  try {
    db.exec(
      'ALTER TABLE users ADD COLUMN is_admin INTEGER DEFAULT 0'
    );
  } catch (error) {
    // Column already exists
  }

  const adminRow = db.prepare(
    'SELECT id FROM users WHERE email = ?'
  ).get('admin@store.com');

  if (!adminRow) {
    const bcrypt = require('bcryptjs');
    const passwordHash = bcrypt.hashSync('admin123', 10);

    db.prepare(`
      INSERT INTO users
      (name, email, password_hash, is_admin)
      VALUES (?, ?, ?, 1)
    `).run('Store Admin', 'admin@store.com', passwordHash);

    console.log('Default admin account created.');
  }

  const countRow = db.prepare(
    'SELECT COUNT(*) AS c FROM coupons'
  ).get();

  if (countRow.c === 0) {
    const insert = db.prepare(`
      INSERT INTO coupons
      (code, discount_type, discount_value)
      VALUES (?, ?, ?)
    `);

    insert.run('SAVE10', 'percent', 10);
    insert.run('WELCOME5', 'flat', 5);

    console.log('Sample coupons created.');
  }
}

// --------------------------------------------------
// RUN SETUP
// --------------------------------------------------

seedProducts();
seedAdminAndCoupons();

if (!dbExisted) {
  console.log(`Created SQLite database at ${DB_PATH}`);
}

console.log('Database ready. COD payment system enabled.');

module.exports = db;
