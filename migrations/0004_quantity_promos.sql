-- Add per-product quantity promotions (tiered pricing or free gift by quantity)
-- and global mixed-bag quantity promotions in store_settings.

ALTER TABLE products ADD COLUMN quantity_promo TEXT;
ALTER TABLE store_settings ADD COLUMN global_quantity_promo TEXT;
