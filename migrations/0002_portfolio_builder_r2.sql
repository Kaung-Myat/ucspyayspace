-- Migration 0002: Portfolio Builder & Cloudflare R2 Media Assets
-- Run with:
--   npx wrangler d1 execute ucspyayspace-db --remote --file=../../migrations/0002_portfolio_builder_r2.sql

ALTER TABLE subdomains ADD COLUMN mode TEXT DEFAULT 'proxy';

CREATE TABLE IF NOT EXISTS portfolios (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  subdomain_id TEXT UNIQUE,
  template TEXT DEFAULT 'minimal-dark',
  nodes_json TEXT NOT NULL,
  content_json TEXT NOT NULL,
  is_published INTEGER DEFAULT 0,
  updated_at INTEGER DEFAULT (unixepoch()),
  created_at INTEGER DEFAULT (unixepoch()),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (subdomain_id) REFERENCES subdomains(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  r2_key TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  original_name TEXT,
  created_at INTEGER DEFAULT (unixepoch()),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_portfolios_user ON portfolios(user_id);
CREATE INDEX IF NOT EXISTS idx_portfolios_subdomain ON portfolios(subdomain_id);
CREATE INDEX IF NOT EXISTS idx_media_user ON media_assets(user_id);
