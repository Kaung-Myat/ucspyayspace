-- 0006_mail_attachments.sql
-- Store outbound (and future inbound) attachment metadata on mail_messages
ALTER TABLE mail_messages ADD COLUMN attachments_json TEXT;
