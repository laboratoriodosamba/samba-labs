ALTER TABLE members ADD COLUMN password_hash TEXT;
--> statement-breakpoint
CREATE TABLE coupon_redemptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL REFERENCES members(id),
  coupon_id INTEGER REFERENCES coupons(id),
  partner_id INTEGER REFERENCES partners(id),
  coupon_name TEXT NOT NULL,
  coupon_kind TEXT NOT NULL DEFAULT '10',
  coupon_code TEXT,
  partner_name TEXT NOT NULL,
  redeemed_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
