-- Iren Belt storefront — full schema for Cloudflare D1 (SQLite).

CREATE TABLE IF NOT EXISTS categories (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  slug         TEXT    NOT NULL UNIQUE,
  name         TEXT    NOT NULL,
  name_fa      TEXT    NOT NULL,
  icon         TEXT    NOT NULL DEFAULT 'tag',
  color        TEXT    NOT NULL DEFAULT '#c49a45',
  parent_id    INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS brands (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  slug         TEXT    NOT NULL UNIQUE,
  name         TEXT    NOT NULL,
  name_fa      TEXT    NOT NULL,
  logo         TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  slug           TEXT    NOT NULL UNIQUE,
  title          TEXT    NOT NULL,
  title_fa       TEXT    NOT NULL,
  subtitle       TEXT,
  subtitle_fa    TEXT,
  description_fa TEXT    NOT NULL DEFAULT '',
  category_id    INTEGER NOT NULL REFERENCES categories(id),
  brand_id       INTEGER REFERENCES brands(id) ON DELETE SET NULL,
  price          INTEGER NOT NULL,
  old_price      INTEGER,
  stock          INTEGER NOT NULL DEFAULT 0,
  rating         REAL    NOT NULL DEFAULT 0,
  rating_count   INTEGER NOT NULL DEFAULT 0,
  sold           INTEGER NOT NULL DEFAULT 0,
  featured       INTEGER NOT NULL DEFAULT 0,
  is_new         INTEGER NOT NULL DEFAULT 0,
  free_shipping  INTEGER NOT NULL DEFAULT 0,
  warranty_fa    TEXT    NOT NULL DEFAULT '',
  image          TEXT    NOT NULL,
  gallery        TEXT    NOT NULL DEFAULT '[]',
  colors         TEXT    NOT NULL DEFAULT '[]',
  specs          TEXT    NOT NULL DEFAULT '{}',
  created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_brand    ON products(brand_id);
CREATE INDEX IF NOT EXISTS idx_products_featured ON products(featured);
CREATE INDEX IF NOT EXISTS idx_products_sold     ON products(sold);

CREATE TABLE IF NOT EXISTS banners (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  title_fa     TEXT    NOT NULL,
  subtitle_fa  TEXT,
  image        TEXT    NOT NULL,
  link         TEXT    NOT NULL DEFAULT '/',
  tone         TEXT    NOT NULL DEFAULT 'dark',
  sort_order   INTEGER NOT NULL DEFAULT 0,
  active       INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL,
  email         TEXT    NOT NULL UNIQUE,
  phone         TEXT,
  password_hash TEXT    NOT NULL,
  salt          TEXT    NOT NULL,
  role          TEXT    NOT NULL DEFAULT 'customer',
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT    PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT    NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS addresses (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label       TEXT    NOT NULL DEFAULT 'خانه',
  name        TEXT    NOT NULL,
  phone       TEXT    NOT NULL,
  province    TEXT    NOT NULL DEFAULT '',
  city        TEXT    NOT NULL DEFAULT '',
  line        TEXT    NOT NULL DEFAULT '',
  postal_code TEXT    NOT NULL DEFAULT '',
  is_default  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_addresses_user ON addresses(user_id);

CREATE TABLE IF NOT EXISTS orders (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no       TEXT    NOT NULL UNIQUE,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status         TEXT    NOT NULL DEFAULT 'pending',
  subtotal       INTEGER NOT NULL,
  discount       INTEGER NOT NULL DEFAULT 0,
  shipping       INTEGER NOT NULL DEFAULT 0,
  total          INTEGER NOT NULL,
  receiver_name  TEXT    NOT NULL,
  receiver_phone TEXT    NOT NULL,
  address        TEXT    NOT NULL,
  shipping_type  TEXT    NOT NULL DEFAULT 'normal',
  payment_method TEXT    NOT NULL DEFAULT 'card-to-card',
  coupon_code    TEXT,
  note           TEXT,
  receipt        TEXT,
  tracking_code  TEXT,
  created_at     TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_orders_user  ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS order_items (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  title_fa   TEXT    NOT NULL,
  image      TEXT    NOT NULL,
  price      INTEGER NOT NULL,
  qty        INTEGER NOT NULL,
  color      TEXT,
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS coupons (
  code         TEXT    PRIMARY KEY,
  kind         TEXT    NOT NULL DEFAULT 'percent',
  value        INTEGER NOT NULL,
  min_total    INTEGER NOT NULL DEFAULT 0,
  max_discount INTEGER,
  expires_at   TEXT,
  active       INTEGER NOT NULL DEFAULT 1,
  created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS comments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name       TEXT    NOT NULL,
  rating     INTEGER NOT NULL DEFAULT 5,
  body       TEXT    NOT NULL,
  status     TEXT    NOT NULL DEFAULT 'approved',
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_comments_product ON comments(product_id);

CREATE TABLE IF NOT EXISTS favorites (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TEXT    NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, product_id)
);
