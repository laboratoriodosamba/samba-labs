ALTER TABLE members ADD COLUMN plan TEXT NOT NULL DEFAULT 'tradicional';
--> statement-breakpoint
ALTER TABLE payments ADD COLUMN payment_method TEXT;
