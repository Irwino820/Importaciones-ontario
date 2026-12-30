-- Add admin-controlled Popular flag for product image badge
-- and clear legacy "Envío 24h" shipping labels across existing rows.

ALTER TABLE products ADD COLUMN is_popular INTEGER NOT NULL DEFAULT 0 CHECK (is_popular IN (0, 1));

UPDATE products
SET shipping_tag = ''
WHERE LOWER(shipping_tag) LIKE '%24h%' OR LOWER(shipping_tag) LIKE '%24 hora%';
