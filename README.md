<<<<<<< HEAD
# The General Co. — Simple E-commerce Store

A small full-stack e-commerce demo: product catalog, product detail pages,
a shopping cart, user registration/login, and order processing — built with
a vanilla HTML/CSS/JS frontend and an Express.js backend.

## Stack

- **Backend:** Express.js (Node.js)
- **Database:** SQLite, via Node's built-in `node:sqlite` module — no
  database server to install, and no native packages to compile. The
  database file is created automatically at `database/store.db` the first
  time you start the server, and seeded with 12 sample products.
- **Frontend:** Plain HTML, CSS, and JavaScript (no framework, no build step)
- **Auth:** Passwords hashed with bcrypt; sessions handled with JWTs stored
  in the browser's localStorage and sent as `Authorization: Bearer <token>`

## Requirements

- **Node.js v22.5 or newer** (required for the built-in `node:sqlite`
  module). Check your version with `node -v`. If you're on an older
  version, install the latest LTS from https://nodejs.org or via `nvm`.

## Setup

```bash
npm install
cp .env.example .env   # optional — edit JWT_SECRET for a real deployment
npm start
```

Then open **http://localhost:3000** in your browser.

For development with auto-restart on file changes:

```bash
npm run dev
```

## What's included

- **Product catalog** (`/index.html`) — grid of products with category
  filter chips and a live search box.
- **Product detail page** (`/product.html?id=ID`) — full description,
  quantity selector, add-to-cart.
- **Shopping cart** (`/cart.html`) — stored in the browser's localStorage so
  it survives reloads; quantity adjustment and removal; checkout form for
  shipping details.
- **Order processing** — checkout calls `POST /api/orders`, which is
  protected by login, re-validates stock and price against the database
  inside a transaction, decrements stock, and creates the order +
  order-item records.
- **User registration/login** (`/register.html`, `/login.html`) — passwords
  hashed with bcrypt, JWT issued on success.
- **Order history** (`/orders.html`) — past orders and their line items for
  the logged-in user.

## Project structure

```
server.js              Express app entry point
database/
  db.js                 Schema creation + sample product seeding
  store.db               (created automatically on first run)
middleware/
  auth.js                JWT verification middleware
routes/
  auth.js                /api/auth   - register, login, current user
  products.js            /api/products - list, filter, search, detail
  orders.js               /api/orders   - checkout, order history, order detail
public/
  index.html, product.html, cart.html, login.html, register.html, orders.html
  css/style.css
  js/app.js              Shared helpers: auth/cart storage, API fetch wrapper, toasts
  js/home.js, product.js, cart.js, auth.js, orders.js   Page-specific logic
```

## API reference

| Method | Path                    | Auth required | Description                          |
|--------|-------------------------|----------------|---------------------------------------|
| POST   | /api/auth/register      | No             | Create an account                     |
| POST   | /api/auth/login         | No             | Log in, returns a JWT                 |
| GET    | /api/auth/me            | Yes            | Current logged-in user                |
| GET    | /api/products           | No             | List products (`?category=`, `?search=`) |
| GET    | /api/products/categories| No             | Distinct category list                |
| GET    | /api/products/:id       | No             | Single product detail                  |
| POST   | /api/orders             | Yes            | Place an order from cart items         |
| GET    | /api/orders             | Yes            | Order history for the logged-in user   |
| GET    | /api/orders/:id         | Yes            | Single order detail                    |

## Notes & next steps

This is a learning/demo project, so a few things are intentionally simple
and worth knowing about if you extend it:

- The cart lives in the browser (localStorage), not the database — it's
  only persisted server-side once an order is placed. For a multi-device
  cart you'd add a `carts` table tied to `user_id`.
- There's no payment gateway integration; orders are marked `paid`
  immediately for demo purposes.
- The JWT secret in `.env.example` is a placeholder — generate a real
  random string for any non-local deployment.
=======
# Shopsphere
>>>>>>> 26e74bfa530fdd11cc04d12e8ca088798b7b1544
