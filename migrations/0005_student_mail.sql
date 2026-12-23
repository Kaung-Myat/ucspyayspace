-- 0005_student_mail.sql
-- Student Mail Inbox & Outbound Sent Messages (Inbound via Cloudflare Email Worker + Outbound via Resend Free API)

CREATE TABLE IF NOT EXISTS mail_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  mailbox_address TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  from_address TEXT NOT NULL,
  from_name TEXT,
  to_address TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '(no subject)',
  snippet TEXT NOT NULL DEFAULT '',
  body_text TEXT NOT NULL DEFAULT '',
  body_html TEXT,
  message_id TEXT,
  in_reply_to TEXT,
  thread_id TEXT NOT NULL,
  r2_key TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  resend_id TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_mail_user_created
  ON mail_messages (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_mail_user_dir_created
  ON mail_messages (user_id, direction, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_mail_user_thread
  ON mail_messages (user_id, thread_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_mail_mailbox
  ON mail_messages (mailbox_address, created_at DESC);
