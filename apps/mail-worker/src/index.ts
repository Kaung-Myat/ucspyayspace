import type {
  D1Database,
  ForwardableEmailMessage,
  R2Bucket,
} from "@cloudflare/workers-types";

export interface Env {
  DB: D1Database;
  UCSPYAYSPACE_ASSETS?: R2Bucket;
  ROOT_DOMAIN?: string;
}

const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

interface ParsedAttachment {
  filename: string;
  contentType: string;
  bytes: Uint8Array;
}

function decodeQuotedPrintable(input: string): string {
  return input
    .replace(/=\r?\n/g, "")
    .replace(/=([0-9A-Fa-f]{2})/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16)),
    );
}

function base64ToBytes(input: string): Uint8Array | null {
  try {
    const clean = input.replace(/\s+/g, "");
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function decodeBase64Safe(input: string): string {
  const bytes = base64ToBytes(input);
  if (!bytes) return input;
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function splitHeaderAndBody(raw: string): { headers: string; body: string } {
  const crlfIdx = raw.indexOf("\r\n\r\n");
  if (crlfIdx !== -1) {
    return {
      headers: raw.slice(0, crlfIdx),
      body: raw.slice(crlfIdx + 4),
    };
  }
  const lfIdx = raw.indexOf("\n\n");
  if (lfIdx !== -1) {
    return {
      headers: raw.slice(0, lfIdx),
      body: raw.slice(lfIdx + 2),
    };
  }
  return { headers: raw, body: "" };
}

function extractHeader(headers: string, name: string): string {
  const unfolded = headers.replace(/\r?\n[ \t]+/g, " ");
  const re = new RegExp(`^${name}:\\s*(.*)$`, "im");
  const match = unfolded.match(re);
  return match ? match[1].trim() : "";
}

function decodeRfc2047Word(value: string): string {
  return value.replace(
    /=\?([^?]+)\?([BQ])\?([^?]+)\?=/gi,
    (_, _charset: string, enc: string, encoded: string) => {
      if (enc.toUpperCase() === "B") {
        return decodeBase64Safe(encoded);
      }
      const qp = encoded.replace(/_/g, " ");
      return decodeQuotedPrintable(qp);
    },
  );
}

function extractFilename(contentDisp: string, contentType: string): string | null {
  const dispMatch =
    contentDisp.match(/filename\*=(?:UTF-8''|utf-8'')([^;]+)/i) ??
    contentDisp.match(/filename="?([^";]+)"?/i);
  if (dispMatch) {
    try {
      return decodeRfc2047Word(decodeURIComponent(dispMatch[1].trim()));
    } catch {
      return decodeRfc2047Word(dispMatch[1].trim());
    }
  }

  const typeMatch = contentType.match(/name="?([^";]+)"?/i);
  if (typeMatch) {
    return decodeRfc2047Word(typeMatch[1].trim());
  }

  return null;
}

function sanitizeFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "attachment";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  return cleaned || "attachment";
}

function decodeBodyByEncoding(body: string, transferEncoding: string): string {
  const enc = transferEncoding.toLowerCase();
  if (enc.includes("quoted-printable")) return decodeQuotedPrintable(body);
  if (enc.includes("base64")) return decodeBase64Safe(body);
  return body;
}

function extractMimeParts(
  rawEmail: string,
  attachments: ParsedAttachment[],
): { text: string; html: string | null } {
  const { headers, body } = splitHeaderAndBody(rawEmail);
  const contentType = extractHeader(headers, "Content-Type");
  const contentDisp = extractHeader(headers, "Content-Disposition");
  const transferEnc = extractHeader(headers, "Content-Transfer-Encoding");

  const boundaryMatch = contentType.match(/boundary="?([^";]+)"?/i);
  if (!boundaryMatch) {
    const filename = extractFilename(contentDisp, contentType);
    const isAttachment =
      contentDisp.toLowerCase().includes("attachment") || Boolean(filename);

    if (isAttachment && filename && attachments.length < MAX_ATTACHMENTS) {
      const mimeType =
        contentType.split(";")[0].trim() || "application/octet-stream";
      let bytes: Uint8Array | null = null;
      if (transferEnc.toLowerCase().includes("base64")) {
        bytes = base64ToBytes(body);
      } else {
        const textData = transferEnc.toLowerCase().includes("quoted-printable")
          ? decodeQuotedPrintable(body)
          : body;
        bytes = new TextEncoder().encode(textData);
      }

      if (bytes && bytes.byteLength > 0 && bytes.byteLength <= MAX_ATTACHMENT_BYTES) {
        attachments.push({
          filename,
          contentType: mimeType,
          bytes,
        });
      }
      return { text: "", html: null };
    }

    const decoded = decodeBodyByEncoding(body, transferEnc).trim();
    if (contentType.toLowerCase().includes("text/html")) {
      const stripped = decoded
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      return { text: stripped, html: decoded };
    }
    return { text: decoded, html: null };
  }

  const boundary = `--${boundaryMatch[1]}`;
  const parts = body.split(boundary);
  let text = "";
  let html: string | null = null;

  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed || trimmed === "--") continue;
    const { headers: pHeaders, body: pBody } = splitHeaderAndBody(trimmed);
    const pType = extractHeader(pHeaders, "Content-Type").toLowerCase();
    const pDisp = extractHeader(pHeaders, "Content-Disposition");
    const pEnc = extractHeader(pHeaders, "Content-Transfer-Encoding");

    if (pType.includes("multipart/")) {
      const nested = extractMimeParts(trimmed, attachments);
      if (!text && nested.text) text = nested.text;
      if (!html && nested.html) html = nested.html;
      continue;
    }

    const filename = extractFilename(pDisp, extractHeader(pHeaders, "Content-Type"));
    const isAttachment =
      pDisp.toLowerCase().includes("attachment") ||
      (Boolean(filename) && !pType.includes("text/plain") && !pType.includes("text/html"));

    if (isAttachment && filename) {
      if (attachments.length < MAX_ATTACHMENTS) {
        const mimeType =
          extractHeader(pHeaders, "Content-Type").split(";")[0].trim() ||
          "application/octet-stream";
        let bytes: Uint8Array | null = null;
        if (pEnc.toLowerCase().includes("base64")) {
          bytes = base64ToBytes(pBody);
        } else {
          const textData = pEnc.toLowerCase().includes("quoted-printable")
            ? decodeQuotedPrintable(pBody)
            : pBody;
          bytes = new TextEncoder().encode(textData);
        }
        if (bytes && bytes.byteLength > 0 && bytes.byteLength <= MAX_ATTACHMENT_BYTES) {
          attachments.push({
            filename,
            contentType: mimeType,
            bytes,
          });
        }
      }
      continue;
    }

    if (pType.includes("text/plain") && !text) {
      text = decodeBodyByEncoding(pBody, pEnc).trim();
    } else if (pType.includes("text/html") && !html) {
      html = decodeBodyByEncoding(pBody, pEnc).trim();
    }
  }

  if (!text && html) {
    text = html
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  return { text, html };
}

function parseFromHeader(
  rawFrom: string,
  fallback: string,
): { name: string | null; address: string } {
  const angleMatch = rawFrom.match(/^(.*)<([^>]+)>/);
  if (angleMatch) {
    const name =
      decodeRfc2047Word(angleMatch[1].replace(/^["']|["']$/g, "").trim()) ||
      null;
    const address = angleMatch[2].trim().toLowerCase();
    return { name, address: address || fallback.toLowerCase() };
  }
  const clean = rawFrom.trim().toLowerCase();
  return { name: null, address: clean || fallback.toLowerCase() };
}

function extractLocalPart(email: string): string {
  const idx = email.indexOf("@");
  return (idx === -1 ? email : email.slice(0, idx)).trim().toLowerCase();
}

export default {
  async email(message: ForwardableEmailMessage, env: Env): Promise<void> {
    const rootDomain = (env.ROOT_DOMAIN ?? "ucspyay.space")
      .trim()
      .toLowerCase();
    const recipient = message.to.trim().toLowerCase();
    const localPart = extractLocalPart(recipient);

    if (!localPart || !recipient.endsWith(`@${rootDomain}`)) {
      message.setReject("Invalid recipient domain");
      return;
    }

    const owner = await env.DB.prepare(
      `SELECT s.user_id, s.subdomain, s.status
       FROM subdomains s
       WHERE lower(s.subdomain) = ?
       LIMIT 1`,
    )
      .bind(localPart)
      .first<{ user_id: string; subdomain: string; status: string | null }>();

    if (!owner || owner.status === "suspended") {
      message.setReject("Mailbox does not exist");
      return;
    }

    const id = crypto.randomUUID();
    const rawBuffer = await new Response(message.raw).arrayBuffer();
    const rawText = new TextDecoder("latin1").decode(rawBuffer);

    let r2Key: string | null = null;
    if (env.UCSPYAYSPACE_ASSETS) {
      r2Key = `mail/${owner.user_id}/${id}.eml`;
      await env.UCSPYAYSPACE_ASSETS.put(r2Key, rawBuffer, {
        httpMetadata: { contentType: "message/rfc822" },
      });
    }

    const parsedAttachments: ParsedAttachment[] = [];
    const { text, html } = extractMimeParts(rawText, parsedAttachments);

    const attachmentMeta: Array<{
      filename: string;
      contentType: string;
      sizeBytes: number;
      r2Key: string;
    }> = [];

    if (env.UCSPYAYSPACE_ASSETS && parsedAttachments.length > 0) {
      for (const att of parsedAttachments) {
        const safeName = sanitizeFilename(att.filename);
        const attKey = `mail-attachments/${owner.user_id}/${id}/${safeName}`;
        await env.UCSPYAYSPACE_ASSETS.put(attKey, att.bytes, {
          httpMetadata: { contentType: att.contentType },
        });
        attachmentMeta.push({
          filename: att.filename,
          contentType: att.contentType,
          sizeBytes: att.bytes.byteLength,
          r2Key: attKey,
        });
      }
    }

    const rawFromHeader = message.headers.get("from") ?? message.from;
    const parsedFrom = parseFromHeader(rawFromHeader, message.from);
    const subject =
      decodeRfc2047Word((message.headers.get("subject") ?? "").trim()) ||
      "(no subject)";
    const rfcMessageId =
      (message.headers.get("message-id") ?? "").trim() || null;
    const inReplyTo = (message.headers.get("in-reply-to") ?? "").trim() || null;

    let threadId = rfcMessageId || id;
    if (inReplyTo) {
      const parent = await env.DB.prepare(
        `SELECT thread_id FROM mail_messages
         WHERE user_id = ? AND message_id = ?
         LIMIT 1`,
      )
        .bind(owner.user_id, inReplyTo)
        .first<{ thread_id: string }>();
      if (parent?.thread_id) {
        threadId = parent.thread_id;
      }
    }

    const bodyText = text.slice(0, 100_000);
    const bodyHtml = html ? html.slice(0, 200_000) : null;
    const snippet = bodyText.replace(/\s+/g, " ").trim().slice(0, 180);
    const attachmentsJson =
      attachmentMeta.length > 0 ? JSON.stringify(attachmentMeta) : null;
    const createdAt = Math.floor(Date.now() / 1000);

    try {
      await env.DB.prepare(
        `INSERT INTO mail_messages
         (id, user_id, mailbox_address, direction, from_address, from_name, to_address,
          subject, snippet, body_text, body_html, message_id, in_reply_to, thread_id,
          r2_key, is_read, attachments_json, created_at)
         VALUES (?, ?, ?, 'inbound', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      )
        .bind(
          id,
          owner.user_id,
          `${owner.subdomain}@${rootDomain}`,
          parsedFrom.address,
          parsedFrom.name,
          recipient,
          subject,
          snippet,
          bodyText,
          bodyHtml,
          rfcMessageId,
          inReplyTo,
          threadId,
          r2Key,
          attachmentsJson,
          createdAt,
        )
        .run();
    } catch {
      await env.DB.prepare(
        `INSERT INTO mail_messages
         (id, user_id, mailbox_address, direction, from_address, from_name, to_address,
          subject, snippet, body_text, body_html, message_id, in_reply_to, thread_id,
          r2_key, is_read, created_at)
         VALUES (?, ?, ?, 'inbound', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      )
        .bind(
          id,
          owner.user_id,
          `${owner.subdomain}@${rootDomain}`,
          parsedFrom.address,
          parsedFrom.name,
          recipient,
          subject,
          snippet,
          bodyText,
          bodyHtml,
          rfcMessageId,
          inReplyTo,
          threadId,
          r2Key,
          createdAt,
        )
        .run();
    }
  },
};
