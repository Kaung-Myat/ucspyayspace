import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getRootDomain } from "@/lib/env";
import { getR2Bucket } from "@/lib/r2";
import {
  BLOCKED_ATTACHMENT_EXTENSIONS,
  DAILY_OUTBOUND_LIMIT,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
  MAX_RECIPIENTS,
  MAX_TOTAL_ATTACHMENT_BYTES,
  type MailAttachmentMeta,
  getStudentMailboxes,
  getUserDailySentCount,
  isUserAccountSuspended,
  sanitizeAttachmentFilename,
  sendMailViaResend,
} from "@/lib/mail";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

function getExtension(filename: string): string {
  const idx = filename.lastIndexOf(".");
  return idx === -1 ? "" : filename.slice(idx).toLowerCase();
}

function parseRecipientList(raw: string | string[]): string[] {
  const joined = Array.isArray(raw) ? raw.join(",") : raw;
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of joined.split(/[\s,;]+/)) {
    const clean = part.trim().toLowerCase();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
  }
  return result;
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  if (await isUserAccountSuspended(userId)) {
    return NextResponse.json(
      { error: "Your account is suspended and cannot send email." },
      { status: 403 },
    );
  }

  let fromAddressRaw = "";
  let toAddressRaw: string | string[] = "";
  let subjectRaw = "";
  let bodyTextRaw = "";
  let inReplyTo: string | null = null;
  let threadIdRaw = "";
  const files: File[] = [];

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    fromAddressRaw = String(form.get("fromAddress") ?? "");
    const multiTo = form.getAll("toAddresses").map((v) => String(v));
    toAddressRaw =
      multiTo.length > 0 ? multiTo : String(form.get("toAddress") ?? "");
    subjectRaw = String(form.get("subject") ?? "");
    bodyTextRaw = String(form.get("bodyText") ?? "");
    const replyVal = String(form.get("inReplyTo") ?? "").trim();
    inReplyTo = replyVal || null;
    threadIdRaw = String(form.get("threadId") ?? "");

    for (const entry of form.getAll("attachments")) {
      if (entry instanceof File && entry.size > 0) {
        files.push(entry);
      }
    }
  } else {
    const body = (await request.json().catch(() => null)) as {
      fromAddress?: string;
      toAddress?: string;
      toAddresses?: string[];
      subject?: string;
      bodyText?: string;
      inReplyTo?: string | null;
      threadId?: string | null;
    } | null;

    if (!body) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    fromAddressRaw = body.fromAddress ?? "";
    toAddressRaw =
      Array.isArray(body.toAddresses) && body.toAddresses.length > 0
        ? body.toAddresses
        : (body.toAddress ?? "");
    subjectRaw = body.subject ?? "";
    bodyTextRaw = body.bodyText ?? "";
    inReplyTo = body.inReplyTo ?? null;
    threadIdRaw = body.threadId ?? "";
  }

  // Validate attachments strictly
  if (files.length > MAX_ATTACHMENTS) {
    return NextResponse.json(
      { error: `Maximum ${MAX_ATTACHMENTS} attachments allowed per email.` },
      { status: 400 },
    );
  }

  let totalBytes = 0;
  for (const file of files) {
    const ext = getExtension(file.name);
    if (BLOCKED_ATTACHMENT_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { error: `File type ${ext || "unknown"} is not allowed for security.` },
        { status: 400 },
      );
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      return NextResponse.json(
        { error: `"${file.name}" exceeds the 5 MB per-file limit.` },
        { status: 400 },
      );
    }
    totalBytes += file.size;
  }

  if (totalBytes > MAX_TOTAL_ATTACHMENT_BYTES) {
    return NextResponse.json(
      { error: "Total attachment size cannot exceed 10 MB per email." },
      { status: 400 },
    );
  }

  const rootDomain = await getRootDomain();
  const mailboxes = await getStudentMailboxes(userId, rootDomain);
  const activeMailboxes = mailboxes.filter((m) => m.status === "active");

  if (activeMailboxes.length === 0) {
    return NextResponse.json(
      { error: "Claim an active subdomain first to get your mailbox address." },
      { status: 400 },
    );
  }

  const requestedFrom = fromAddressRaw.trim().toLowerCase();
  const matchedMailbox = activeMailboxes.find(
    (m) => m.address === requestedFrom,
  );
  if (!matchedMailbox) {
    return NextResponse.json(
      {
        error:
          "Invalid sender address. You can only send from your own subdomain mailbox.",
      },
      { status: 403 },
    );
  }

  const recipients = parseRecipientList(toAddressRaw);
  if (recipients.length === 0) {
    return NextResponse.json(
      { error: "Please add at least one recipient email address." },
      { status: 400 },
    );
  }
  if (recipients.length > MAX_RECIPIENTS) {
    return NextResponse.json(
      { error: `Maximum ${MAX_RECIPIENTS} recipients allowed per email.` },
      { status: 400 },
    );
  }
  const invalidRecipient = recipients.find((addr) => !EMAIL_RE.test(addr));
  if (invalidRecipient) {
    return NextResponse.json(
      { error: `Invalid recipient email address: ${invalidRecipient}` },
      { status: 400 },
    );
  }

  const subject = subjectRaw.trim().slice(0, 200);
  const bodyText = bodyTextRaw.trim().slice(0, 50_000);
  if (!subject || !bodyText) {
    return NextResponse.json(
      { error: "Subject and message body are required." },
      { status: 400 },
    );
  }

  const sentToday = await getUserDailySentCount(userId);
  if (sentToday >= DAILY_OUTBOUND_LIMIT) {
    return NextResponse.json(
      {
        error: `Daily outbound limit reached (${DAILY_OUTBOUND_LIMIT} emails per 24h). Try again later.`,
      },
      { status: 429 },
    );
  }

  const id = crypto.randomUUID();
  const attachmentMeta: MailAttachmentMeta[] = [];
  const resendAttachments: Array<{
    filename: string;
    content: string;
    content_type?: string;
  }> = [];

  if (files.length > 0) {
    let bucket = null;
    try {
      bucket = await getR2Bucket();
    } catch {
      bucket = null;
    }

    for (const file of files) {
      const safeName = sanitizeAttachmentFilename(file.name);
      const buffer = await file.arrayBuffer();
      const mimeType = file.type || "application/octet-stream";
      const r2Key = `mail-attachments/${userId}/${id}/${safeName}`;

      if (bucket) {
        await bucket.put(r2Key, buffer, {
          httpMetadata: { contentType: mimeType },
        });
      }

      attachmentMeta.push({
        filename: safeName,
        contentType: mimeType,
        sizeBytes: file.size,
        r2Key,
      });

      resendAttachments.push({
        filename: safeName,
        content: bufferToBase64(buffer),
        content_type: mimeType,
      });
    }
  }

  let resendResult: { id: string };
  try {
    resendResult = await sendMailViaResend({
      fromAddress: matchedMailbox.address,
      fromName: session.user.name,
      toAddress: recipients,
      subject,
      text: bodyText,
      inReplyTo,
      attachments: resendAttachments,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to send email via Resend",
      },
      { status: 502 },
    );
  }

  const createdAt = Math.floor(Date.now() / 1000);
  const snippet = bodyText.replace(/\s+/g, " ").trim().slice(0, 180);
  const threadId = threadIdRaw.trim() || id;
  const rfcMessageId = `<${resendResult.id}@resend.dev>`;
  const attachmentsJson =
    attachmentMeta.length > 0 ? JSON.stringify(attachmentMeta) : null;
  const toJoined = recipients.join(", ");

  const db = await getDb();
  try {
    await db
      .prepare(
        `INSERT INTO mail_messages
         (id, user_id, mailbox_address, direction, from_address, from_name, to_address,
          subject, snippet, body_text, body_html, message_id, in_reply_to, thread_id,
          r2_key, is_read, resend_id, attachments_json, created_at)
         VALUES (?, ?, ?, 'outbound', ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, NULL, 1, ?, ?, ?)`,
      )
      .bind(
        id,
        userId,
        matchedMailbox.address,
        matchedMailbox.address,
        session.user.name ?? null,
        toJoined,
        subject,
        snippet,
        bodyText,
        rfcMessageId,
        inReplyTo,
        threadId,
        resendResult.id,
        attachmentsJson,
        createdAt,
      )
      .run();
  } catch {
    await db
      .prepare(
        `INSERT INTO mail_messages
         (id, user_id, mailbox_address, direction, from_address, from_name, to_address,
          subject, snippet, body_text, body_html, message_id, in_reply_to, thread_id,
          r2_key, is_read, resend_id, created_at)
         VALUES (?, ?, ?, 'outbound', ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, NULL, 1, ?, ?)`,
      )
      .bind(
        id,
        userId,
        matchedMailbox.address,
        matchedMailbox.address,
        session.user.name ?? null,
        toJoined,
        subject,
        snippet,
        bodyText,
        rfcMessageId,
        inReplyTo,
        threadId,
        resendResult.id,
        createdAt,
      )
      .run();
  }

  return NextResponse.json({
    ok: true,
    sentToday: sentToday + 1,
    message: {
      id,
      userId,
      mailboxAddress: matchedMailbox.address,
      direction: "outbound" as const,
      fromAddress: matchedMailbox.address,
      fromName: session.user.name ?? null,
      toAddress: toJoined,
      subject,
      snippet,
      bodyText,
      bodyHtml: null,
      messageId: rfcMessageId,
      inReplyTo,
      threadId,
      r2Key: null,
      isRead: true,
      resendId: resendResult.id,
      attachments: attachmentMeta,
      createdAt,
    },
  });
}
