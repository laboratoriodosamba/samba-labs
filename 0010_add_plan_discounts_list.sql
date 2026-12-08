ALTER TABLE `plan_settings` ADD COLUMN `discounts` text;
--> statement-breakpoint
UPDATE `plan_settings` SET `discounts` = CASE `discount_kind`
  WHEN '10' THEN '10% de desconto'
  WHEN '20' THEN '20% de desconto'
  WHEN '30' THEN '30% de desconto'
  WHEN 'free' THEN 'Free (grátis)'
  ELSE NULL
END
WHERE `discount_kind` IS NOT NULL;
