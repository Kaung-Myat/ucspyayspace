-- Phase 7: Portfolio Contact Form Messages
CREATE TABLE IF NOT EXISTS portfolio_messages (
  id TEXT PRIMARY KEY,
  portfolio_id TEXT NOT NULL,
  subdomain TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_portfolio_messages_portfolio
  ON portfolio_messages (portfolio_id, created_at DESC);
