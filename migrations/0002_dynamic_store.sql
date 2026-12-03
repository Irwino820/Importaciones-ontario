-- =============================================================================
-- Importaciones Ontario — Dynamic Store Settings & Coupons (Cloudflare D1)
-- =============================================================================

CREATE TABLE IF NOT EXISTS store_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  whatsapp_number TEXT NOT NULL DEFAULT '4651151163',
  whatsapp_display TEXT NOT NULL DEFAULT '465 115 1163',
  whatsapp_e164 TEXT NOT NULL DEFAULT '524651151163',
  min_wholesale_pairs INTEGER NOT NULL DEFAULT 12 CHECK (min_wholesale_pairs >= 1),
  min_luxury_pieces INTEGER NOT NULL DEFAULT 2 CHECK (min_luxury_pieces >= 1),
  flash_sale_ends_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+12 hours')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('percent-floor', 'percent-vault', 'free-shipping')),
  value REAL NOT NULL DEFAULT 0 CHECK (value >= 0 AND value <= 99),
  requires_vault INTEGER NOT NULL DEFAULT 0 CHECK (requires_vault IN (0, 1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT OR IGNORE INTO store_settings (id) VALUES (1);

INSERT OR IGNORE INTO coupons (code, description, type, value, requires_vault, active) VALUES
  ('ONTARIO10', 'Descuento promocional en ropa y calzado de Ofertas', 'percent-floor', 10, 0, 1),
  ('ENVIOGRATIS', 'Envío estándar promocional a todo México', 'free-shipping', 0, 0, 1),
  ('LUJOVIP', 'Cortesía exclusiva en marcas de lujo de El Vault', 'percent-vault', 5, 1, 1);
