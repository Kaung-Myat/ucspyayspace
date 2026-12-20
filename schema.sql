CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  avatar_url TEXT,
  github_username TEXT,
  role TEXT DEFAULT 'student', -- 'student' | 'admin'
  created_at INTEGER DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS subdomains (
  id TEXT PRIMARY KEY,
  subdomain TEXT UNIQUE NOT NULL,        -- e.g., 'kaungmyatthu'
  target_url TEXT NOT NULL,              -- e.g., 'https://kaungmyatthu.vercel.app' (or 'builder://internal' when mode='builder')
  mode TEXT DEFAULT 'proxy',             -- 'proxy' | 'builder'
  user_id TEXT NOT NULL,
  title TEXT,
  academic_year TEXT,                    -- '1st Year' | '2nd Year' | '3rd Year' | '4th Year' | 'Final Year' | 'Alumni'
  tech_stack TEXT,                       -- JSON array e.g., '["Flutter","Next.js"]'
  thumbnail_url TEXT,
  show_in_showcase INTEGER DEFAULT 1,
  status TEXT DEFAULT 'active',          -- 'active' | 'maintenance' | 'suspended'
  last_health_status INTEGER DEFAULT 200,
  last_checked_at INTEGER,
  total_views INTEGER DEFAULT 0,
  created_at INTEGER DEFAULT (unixepoch()),
  updated_at INTEGER DEFAULT (unixepoch()),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS portfolios (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  subdomain_id TEXT UNIQUE,
  template TEXT DEFAULT 'minimal-dark',  -- 'minimal-dark' | 'bento' | 'terminal'
  nodes_json TEXT NOT NULL,              -- Visual node graph positions, types, and edges
  content_json TEXT NOT NULL,            -- Structured portfolio content (profile, skills, projects, experience, education, contact)
  is_published INTEGER DEFAULT 0,
  updated_at INTEGER DEFAULT (unixepoch()),
  created_at INTEGER DEFAULT (unixepoch()),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (subdomain_id) REFERENCES subdomains(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  r2_key TEXT UNIQUE NOT NULL,           -- e.g., 'portfolios/<user_id>/<uuid>.webp'
  category TEXT NOT NULL,                -- 'avatar' | 'project' | 'thumbnail' | 'resume'
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  original_name TEXT,
  created_at INTEGER DEFAULT (unixepoch()),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS daily_analytics (
  id TEXT PRIMARY KEY,                   -- '{subdomain}:{YYYY-MM-DD}'
  subdomain TEXT NOT NULL,
  date TEXT NOT NULL,                    -- 'YYYY-MM-DD'
  views INTEGER DEFAULT 0,
  top_referrer TEXT,
  UNIQUE(subdomain, date)
);

CREATE TABLE IF NOT EXISTS reserved_keywords (
  keyword TEXT PRIMARY KEY,
  reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_subdomains_name ON subdomains(subdomain);
CREATE INDEX IF NOT EXISTS idx_subdomains_user ON subdomains(user_id);
CREATE INDEX IF NOT EXISTS idx_portfolios_user ON portfolios(user_id);
CREATE INDEX IF NOT EXISTS idx_portfolios_subdomain ON portfolios(subdomain_id);
CREATE INDEX IF NOT EXISTS idx_media_user ON media_assets(user_id);
CREATE INDEX IF NOT EXISTS idx_analytics_sub_date ON daily_analytics(subdomain, date);

INSERT OR IGNORE INTO reserved_keywords (keyword, reason) VALUES
  ('www', 'System reserved'),
  ('admin', 'System reserved'),
  ('api', 'System reserved'),
  ('portal', 'System reserved'),
  ('dashboard', 'System reserved'),
  ('ucspyay', 'Official university reserved'),
  ('canteen', 'Official reserved'),
  ('mail', 'Email service reserved'),
  ('status', 'System reserved');
