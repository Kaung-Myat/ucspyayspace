import { getDb } from "./db";
import { getResendApiKey } from "./env";

export const DAILY_OUTBOUND_LIMIT = 15;
export const MAX_RECIPIENTS = 10;
export const MAX_ATTACHMENTS = 3;
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB per file
export const MAX_TOTAL_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB total per email

export const BLOCKED_ATTACHMENT_EXTENSIONS = new Set([
  ".exe",
  ".bat",
  ".cmd",
  ".sh",
  ".msi",
  ".scr",
  ".vbs",
  ".js",
  ".jar",
  ".com",
  ".pif",
  ".ps1",
]);

export interface MailAttachmentMeta {
  filename: string;
  contentType: string;
  sizeBytes: number;
  r2Key: string;
}

export interface MailMessageRow {
  id: string;
  userId: string;
  mailboxAddress: string;
  direction: "inbound" | "outbound";
  fromAddress: string;
  fromName: string | null;
  toAddress: string;
  subject: string;
  snippet: string;
  bodyText: string;
  bodyHtml: string | null;
  messageId: string | null;
  inReplyTo: string | null;
  threadId: string;
  r2Key: string | null;
  isRead: boolean;
  resendId: string | null;
  attachments: MailAttachmentMeta[];
  createdAt: number;
}

export interface StudentMailbox {
  subdomainId: string;
  subdomain: string;
  address: string;
  status: "active" | "maintenance" | "suspended";
}

function parseAttachments(raw: string | null | undefined): MailAttachmentMeta[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is MailAttachmentMeta =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as MailAttachmentMeta).filename === "string" &&
        typeof (item as MailAttachmentMeta).r2Key === "string",
    );
  } catch {
    return [];
  }
}

export function sanitizeAttachmentFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "file";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  return cleaned || "attachment";
}

export async function getStudentMailboxes(
  userId: string,
  rootDomain: string,
): Promise<StudentMailbox[]> {
  const db = await getDb();
  const res = await db
    .prepare(
      `SELECT id, subdomain, status
       FROM subdomains
       WHERE user_id = ?
       ORDER BY created_at ASC`,
    )
    .bind(userId)
    .all<{ id: string; subdomain: string; status: string | null }>();

  return (res.results ?? []).map((row) => ({
    subdomainId: row.id,
    subdomain: row.subdomain,
    address: `${row.subdomain.toLowerCase()}@${rootDomain.toLowerCase()}`,
    status:
      row.status === "maintenance" || row.status === "suspended"
        ? row.status
        : "active",
  }));
}

export async function isUserAccountSuspended(userId: string): Promise<boolean> {
  const db = await getDb();
  try {
    const row = await db
      .prepare("SELECT account_status FROM users WHERE id = ? LIMIT 1")
      .bind(userId)
      .first<{ account_status: string | null }>();
    return row?.account_status === "suspended";
  } catch {
    return false;
  }
}

export async function getUserDailySentCount(userId: string): Promise<number> {
  const db = await getDb();
  const dayAgo = Math.floor(Date.now() / 1000) - 86400;
  try {
    const row = await db
      .prepare(
        `SELECT COUNT(*) AS cnt
         FROM mail_messages
         WHERE user_id = ? AND direction = 'outbound' AND created_at >= ?`,
      )
      .bind(userId, dayAgo)
      .first<{ cnt: number | null }>();
    return Number(row?.cnt ?? 0);
  } catch {
    return 0;
  }
}

export async function getUserMailMessages(userId: string): Promise<{
  messages: MailMessageRow[];
  migrationNeeded: boolean;
}> {
  const db = await getDb();
  type RawRow = {
    id: string;
    user_id: string;
    mailbox_address: string;
    direction: string;
    from_address: string;
    from_name: string | null;
    to_address: string;
    subject: string;
    snippet: string;
    body_text: string;
    body_html: string | null;
    message_id: string | null;
    in_reply_to: string | null;
    thread_id: string;
    r2_key: string | null;
    is_read: number;
    resend_id: string | null;
    attachments_json?: string | null;
    created_at: number;
  };

  let results: RawRow[] = [];
  try {
    const res = await db
      .prepare(
        `SELECT id, user_id, mailbox_address, direction, from_address, from_name,
                to_address, subject, snippet, body_text, body_html, message_id,
                in_reply_to, thread_id, r2_key, is_read, resend_id,
                attachments_json, created_at
         FROM mail_messages
         WHERE user_id = ?
         ORDER BY created_at DESC
         LIMIT 200`,
      )
      .bind(userId)
      .all<RawRow>();
    results = res.results ?? [];
  } catch {
    try {
      const res = await db
        .prepare(
          `SELECT id, user_id, mailbox_address, direction, from_address, from_name,
                  to_address, subject, snippet, body_text, body_html, message_id,
                  in_reply_to, thread_id, r2_key, is_read, resend_id, created_at
           FROM mail_messages
           WHERE user_id = ?
           ORDER BY created_at DESC
           LIMIT 200`,
        )
        .bind(userId)
        .all<RawRow>();
      results = res.results ?? [];
    } catch {
      return { messages: [], migrationNeeded: true };
    }
  }

  return {
    migrationNeeded: false,
    messages: results.map((r) => ({
      id: r.id,
      userId: r.user_id,
      mailboxAddress: r.mailbox_address,
      direction: r.direction === "outbound" ? "outbound" : "inbound",
      fromAddress: r.from_address,
      fromName: r.from_name,
      toAddress: r.to_address,
      subject: r.subject,
      snippet: r.snippet,
      bodyText: r.body_text,
      bodyHtml: r.body_html,
      messageId: r.message_id,
      inReplyTo: r.in_reply_to,
      threadId: r.thread_id,
      r2Key: r.r2_key,
      isRead: Boolean(r.is_read),
      resendId: r.resend_id,
      attachments: parseAttachments(r.attachments_json),
      createdAt: Number(r.created_at ?? 0),
    })),
  };
}

export async function sendMailViaResend(input: {
  fromAddress: string;
  fromName?: string | null;
  toAddress: string | string[];
  subject: string;
  text: string;
  inReplyTo?: string | null;
  attachments?: Array<{
    filename: string;
    content: string; // base64
    content_type?: string;
  }>;
}): Promise<{ id: string }> {
  const apiKey = await getResendApiKey();
  if (!apiKey) {
    throw new Error(
      "RESEND_API_KEY is not configured. Add it as a Cloudflare Worker secret to enable outbound mail.",
    );
  }

  const fromField = input.fromName?.trim()
    ? `${input.fromName.trim().replace(/[<>"]/g, "")} <${input.fromAddress}>`
    : input.fromAddress;

  const toList = Array.isArray(input.toAddress)
    ? input.toAddress
    : [input.toAddress];

  const headers: Record<string, string> = {};
  if (input.inReplyTo) {
    headers["In-Reply-To"] = input.inReplyTo;
    headers["References"] = input.inReplyTo;
  }

  const body: Record<string, unknown> = {
    from: fromField,
    to: toList,
    reply_to: input.fromAddress,
    subject: input.subject,
    text: input.text,
  };

  if (Object.keys(headers).length > 0) {
    body.headers = headers;
  }
  if (input.attachments && input.attachments.length > 0) {
    body.attachments = input.attachments;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    id?: string;
    message?: string;
    name?: string;
  };

  if (!response.ok || !payload.id) {
    throw new Error(
      payload.message || `Resend API error (HTTP ${response.status})`,
    );
  }

  return { id: payload.id };
}
