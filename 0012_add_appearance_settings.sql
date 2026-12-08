CREATE TABLE appearance_settings (
  id INTEGER PRIMARY KEY,
  hero_image_key TEXT,
  background_image_key TEXT,
  logo_image_key TEXT,
  hero_title TEXT,
  hero_subtitle TEXT,
  badge_text TEXT,
  card_caption TEXT,
  welcome_text TEXT,
  footer_text TEXT,
  accent_color TEXT NOT NULL DEFAULT 'vermelho',
  hero_height TEXT NOT NULL DEFAULT 'normal',
  card_style TEXT NOT NULL DEFAULT 'vermelho',
  show_background INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);
