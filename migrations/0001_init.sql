-- =============================================================================
-- Importaciones Ontario — Cloudflare D1 (SQLite) Schema
-- =============================================================================

-- Tabla de usuario único (dueño). La restricción singleton garantiza a nivel
-- de SQLite / Cloudflare D1 que jamás pueda existir más de 1 cuenta.
CREATE TABLE IF NOT EXISTS admin_users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  singleton INTEGER NOT NULL DEFAULT 1 UNIQUE CHECK (singleton = 1),
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT 'Dueño Ontario',
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role = 'owner'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Catálogo de productos (Ofertas "floor" y El Vault "vault")
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT 'Importaciones Ontario',
  subtitle TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  universe TEXT NOT NULL DEFAULT 'floor' CHECK (universe IN ('floor', 'vault')),
  price REAL NOT NULL CHECK (price >= 0),
  original_price REAL CHECK (original_price IS NULL OR original_price >= 0),
  discount_percent INTEGER CHECK (discount_percent IS NULL OR (discount_percent >= 0 AND discount_percent <= 99)),
  badge_text TEXT NOT NULL DEFAULT '',
  stock_tag TEXT NOT NULL DEFAULT '',
  sold_percent INTEGER CHECK (sold_percent IS NULL OR (sold_percent >= 0 AND sold_percent <= 100)),
  shipping_tag TEXT NOT NULL DEFAULT 'Envío 24h',
  rating REAL NOT NULL DEFAULT 4.9,
  review_count INTEGER NOT NULL DEFAULT 12,
  image_url TEXT NOT NULL,
  image_key TEXT NOT NULL DEFAULT '',
  image_alt TEXT NOT NULL DEFAULT '',
  fallback_icon TEXT NOT NULL DEFAULT 'inventory_2',
  description TEXT NOT NULL DEFAULT '',
  variants TEXT NOT NULL DEFAULT '[]',
  placement TEXT NOT NULL DEFAULT '[]',
  passport TEXT,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Registro de intentos fallidos de login para rate limiting en el edge
CREATE TABLE IF NOT EXISTS login_attempts (
  ip TEXT NOT NULL,
  attempted_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_products_universe_active
  ON products (universe, active, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_products_category
  ON products (category);

CREATE INDEX IF NOT EXISTS idx_login_attempts_ip_time
  ON login_attempts (ip, attempted_at);
