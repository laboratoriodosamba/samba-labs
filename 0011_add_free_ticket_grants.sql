CREATE TABLE free_ticket_grants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL REFERENCES members(id),
  coupon_id INTEGER REFERENCES coupons(id),
  partner_id INTEGER REFERENCES partners(id),
  coupon_name TEXT NOT NULL,
  coupon_kind TEXT NOT NULL DEFAULT 'free',
  coupon_code TEXT,
  partner_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'disponivel',
  granted_at INTEGER NOT NULL,
  redeemed_at INTEGER,
  created_at INTEGER NOT NULL
);
