CREATE TABLE plan_settings (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  perks TEXT,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
INSERT INTO plan_settings (id, label, price_cents, perks, updated_at) VALUES ('essencial', 'Essencial', 2490, NULL, 0);
--> statement-breakpoint
INSERT INTO plan_settings (id, label, price_cents, perks, updated_at) VALUES ('tradicional', 'Tradicional', 2990, NULL, 0);
--> statement-breakpoint
INSERT INTO plan_settings (id, label, price_cents, perks, updated_at) VALUES ('premium', 'Premium', 3590, NULL, 0);
