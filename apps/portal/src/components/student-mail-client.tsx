"use client";

import { useMemo, useRef, useState } from "react";
import {
  Download,
  ExternalLink,
  Eye,
  Inbox,
  Mail,
  Paperclip,
  PenSquare,
  RefreshCw,
  Reply,
  Send,
  Trash2,
  X,
} from "lucide-react";
import {
  MailRecipientInput,
  type RecipientItem,
  isRecipientBlocked,
} from "@/components/mail-recipient-input";
import type {
  MailAttachmentMeta,
  MailMessageRow,
  StudentMailbox,
} from "@/lib/mail";
import { useConfirm } from "@/components/confirm-dialog";

const MAX_ATTACHMENTS = 3;
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_ATTACHMENT_BYTES = 10 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTime(unixSec: number): string {
  if (!unixSec) return "—";
  const d = new Date(unixSec * 1000);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  if (sameDay) {
    return d.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function isImageAttachment(att: MailAttachmentMeta): boolean {
  return (
    att.contentType.toLowerCase().startsWith("image/") ||
    /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(att.filename)
  );
}

function isPdfAttachment(att: MailAttachmentMeta): boolean {
  return (
    att.contentType.toLowerCase() === "application/pdf" ||
    /\.pdf$/i.test(att.filename)
  );
}

function attachmentUrl(r2Key: string, inline = false): string {
  const base = `/api/mail/attachment?key=${encodeURIComponent(r2Key)}`;
  return inline ? `${base}&inline=1` : base;
}

export function StudentMailClient({
  initialMessages,
  mailboxes,
  initialSentToday,
  dailyLimit,
  resendConfigured,
  migrationNeeded,
}: {
  initialMessages: MailMessageRow[];
  mailboxes: StudentMailbox[];
  initialSentToday: number;
  dailyLimit: number;
  resendConfigured: boolean;
  migrationNeeded: boolean;
}) {
  const confirm = useConfirm();
  const activeMailboxes = useMemo(
    () => mailboxes.filter((m) => m.status === "active"),
    [mailboxes],
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [messages, setMessages] = useState<MailMessageRow[]>(initialMessages);
  const [folder, setFolder] = useState<"inbox" | "sent">("inbox");
  const [selectedId, setSelectedId] = useState<string | null>(
    initialMessages.find((m) => m.direction === "inbound")?.id ??
      initialMessages[0]?.id ??
      null,
  );
  const [sentToday, setSentToday] = useState(initialSentToday);
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [previewAttachment, setPreviewAttachment] =
    useState<MailAttachmentMeta | null>(null);

  const [fromAddress, setFromAddress] = useState(
    activeMailboxes[0]?.address ?? "",
  );
  const [recipients, setRecipients] = useState<RecipientItem[]>([]);
  const [subject, setSubject] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [inReplyTo, setInReplyTo] = useState<string | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(
    null,
  );

  const recentRecipients = useMemo(() => {
    const own = new Set(activeMailboxes.map((m) => m.address.toLowerCase()));
    const seen = new Set<string>();
    const list: string[] = [];
    for (const msg of messages) {
      const candidates = msg.direction === "outbound" ? msg.toAddress.split(/[,;]+/) : [msg.fromAddress];
      for (const raw of candidates) {
        const clean = raw.trim().toLowerCase();
        if (!clean || !clean.includes("@") || own.has(clean) || seen.has(clean)) continue;
        seen.add(clean);
        list.push(clean);
      }
    }
    return list;
  }, [messages, activeMailboxes]);

  const hasBlockedRecipient = recipients.some((r) => isRecipientBlocked(r.status));
  const isCheckingRecipient = recipients.some((r) => r.status === "checking");

  function notify(type: "ok" | "err", msg: string) {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  }

  const unreadCount = useMemo(
    () =>
      messages.filter((m) => m.direction === "inbound" && !m.isRead).length,
    [messages],
  );

  const folderMessages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((m) => {
      if (folder === "inbox" && m.direction !== "inbound") return false;
      if (folder === "sent" && m.direction !== "outbound") return false;
      if (!q) return true;
      return (
        m.subject.toLowerCase().includes(q) ||
        m.fromAddress.toLowerCase().includes(q) ||
        m.toAddress.toLowerCase().includes(q) ||
        m.snippet.toLowerCase().includes(q)
      );
    });
  }, [messages, folder, search]);

  const selected = useMemo(
    () =>
      folderMessages.find((m) => m.id === selectedId) ??
      folderMessages[0] ??
      null,
    [folderMessages, selectedId],
  );

  const totalAttachmentBytes = useMemo(
    () => attachments.reduce((sum, f) => sum + f.size, 0),
    [attachments],
  );

  async function handleRefresh() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/mail", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        messages?: MailMessageRow[];
        sentToday?: number;
      };
      if (!res.ok) {
        throw new Error(data.error || "Failed to refresh inbox");
      }
      if (Array.isArray(data.messages)) {
        setMessages(data.messages);
      }
      if (typeof data.sentToday === "number") {
        setSentToday(data.sentToday);
      }
      notify("ok", "Mailbox refreshed.");
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Refresh failed");
    } finally {
      setRefreshing(false);
    }
  }

  async function selectMessage(msg: MailMessageRow) {
    setSelectedId(msg.id);
    if (msg.direction === "inbound" && !msg.isRead) {
      setMessages((prev) =>
        prev.map((item) =>
          item.id === msg.id ? { ...item, isRead: true } : item,
        ),
      );
      await fetch(`/api/mail/${msg.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isRead: true }),
      }).catch(() => {});
    }
  }

  function openNewCompose() {
    setFromAddress(activeMailboxes[0]?.address ?? "");
    setRecipients([]);
    setSubject("");
    setBodyText("");
    setInReplyTo(null);
    setThreadId(null);
    setAttachments([]);
    setComposeOpen(true);
  }

  function openReply(msg: MailMessageRow) {
    const ownMatch = activeMailboxes.find(
      (m) => m.address === msg.mailboxAddress,
    );
    setFromAddress(ownMatch?.address ?? activeMailboxes[0]?.address ?? "");
    const rawTargets = msg.direction === "inbound" ? [msg.fromAddress] : msg.toAddress.split(/[,;]+/);
    const replyItems: RecipientItem[] = rawTargets
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 10)
      .map((email) => ({ email, status: "available" as const, label: "Reply recipient" }));
    setRecipients(replyItems);
    setSubject(
      msg.subject.toLowerCase().startsWith("re:")
        ? msg.subject
        : `Re: ${msg.subject}`,
    );
    setBodyText("");
    setInReplyTo(msg.messageId);
    setThreadId(msg.threadId);
    setAttachments([]);
    setComposeOpen(true);
  }

  function handleAddFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const next = [...attachments];
    let currentTotal = next.reduce((sum, f) => sum + f.size, 0);

    for (const file of Array.from(fileList)) {
      if (next.length >= MAX_ATTACHMENTS) {
        notify("err", `Maximum ${MAX_ATTACHMENTS} attachments allowed.`);
        break;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        notify("err", `"${file.name}" exceeds the 5 MB per-file limit.`);
        continue;
      }
      if (currentTotal + file.size > MAX_TOTAL_ATTACHMENT_BYTES) {
        notify("err", "Total attachment size cannot exceed 10 MB.");
        break;
      }
      next.push(file);
      currentTotal += file.size;
    }

    setAttachments(next);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removeAttachment(index: number) {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!fromAddress || recipients.length === 0 || hasBlockedRecipient || isCheckingRecipient || !subject.trim() || !bodyText.trim()) {
      return;
    }
    setSending(true);
    try {
      const form = new FormData();
      form.append("fromAddress", fromAddress);
      for (const r of recipients) {
        form.append("toAddresses", r.email);
      }
      form.append("subject", subject);
      form.append("bodyText", bodyText);
      if (inReplyTo) form.append("inReplyTo", inReplyTo);
      if (threadId) form.append("threadId", threadId);
      for (const file of attachments) {
        form.append("attachments", file);
      }

      const res = await fetch("/api/mail/send", {
        method: "POST",
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        sentToday?: number;
        message?: MailMessageRow;
      };
      if (!res.ok || !data.message) {
        throw new Error(data.error || "Failed to send email");
      }

      setMessages((prev) => [data.message!, ...prev]);
      if (typeof data.sentToday === "number") {
        setSentToday(data.sentToday);
      }
      setComposeOpen(false);
      setAttachments([]);
      setFolder("sent");
      setSelectedId(data.message.id);
      notify("ok", `Email sent to ${data.message.toAddress}`);
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Failed to send email");
    } finally {
      setSending(false);
    }
  }

  async function handleDelete(msg: MailMessageRow) {
    const ok = await confirm({
      title: "Delete email permanently?",
      highlight: msg.subject,
      description:
        "This removes the message and any stored raw copy from your Student Mail console. This action cannot be undone.",
      confirmLabel: "Delete email",
      variant: "danger",
    });
    if (!ok) return;

    setDeletingId(msg.id);
    try {
      const res = await fetch(`/api/mail/${msg.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Delete failed");
      }
      setMessages((prev) => prev.filter((item) => item.id !== msg.id));
      if (selectedId === msg.id) setSelectedId(null);
      notify("ok", "Message deleted.");
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
            Student Mail
          </h1>
          <p className="mt-0.5 text-xs text-zinc-400">
            {activeMailboxes.length > 0 ? (
              <>
                Your mailbox:{" "}
                <span className="font-mono text-cyan-300">
                  {activeMailboxes.map((m) => m.address).join(", ")}
                </span>
              </>
            ) : (
              "Claim an active subdomain to unlock your @ucspyay.space mailbox."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 font-mono text-[11px] text-zinc-400">
            Sent 24h:{" "}
            <span
              className={
                sentToday >= dailyLimit ? "text-rose-400" : "text-emerald-400"
              }
            >
              {sentToday}/{dailyLimit}
            </span>
          </span>
          <button
            type="button"
            disabled={refreshing || migrationNeeded}
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-500 hover:text-white disabled:opacity-40"
            title="Refresh Inbox & Sent"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-cyan-400" : ""}`}
            />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
          <button
            type="button"
            disabled={activeMailboxes.length === 0 || migrationNeeded}
            onClick={openNewCompose}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-40"
          >
            <PenSquare className="h-3.5 w-3.5" />
            Compose
          </button>
        </div>
      </div>

      {migrationNeeded && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          Student Mail database table is not ready yet. Apply migration{" "}
          <code className="font-mono text-amber-100">0005_student_mail.sql</code>{" "}
          to enable Inbox &amp; Sent storage.
        </div>
      )}

      {!resendConfigured && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          Outbound sending requires the{" "}
          <code className="font-mono text-amber-100">RESEND_API_KEY</code> secret
          configured on the portal Worker.
        </div>
      )}

      {toast && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs ${
            toast.type === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300"
          }`}
        >
          {toast.msg}
        </div>
      )}

      <div className="grid min-h-[520px] grid-cols-1 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/50 lg:grid-cols-12">
        {/* Left folder & message list */}
        <div className="flex flex-col border-b border-zinc-800 lg:col-span-4 lg:border-b-0 lg:border-r">
          <div className="space-y-2 border-b border-zinc-800 p-3">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setFolder("inbox")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs transition ${
                  folder === "inbox"
                    ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-300"
                    : "border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Inbox className="h-3.5 w-3.5" />
                Inbox
                {unreadCount > 0 && (
                  <span className="rounded-full bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">
                    {unreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setFolder("sent")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs transition ${
                  folder === "sent"
                    ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-300"
                    : "border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Send className="h-3.5 w-3.5" />
                Sent
              </button>
            </div>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${folder}...`}
              className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-500/60 focus:outline-none"
            />
          </div>

          <div className="max-h-[420px] flex-1 divide-y divide-zinc-800/70 overflow-y-auto lg:max-h-none">
            {folderMessages.length === 0 ? (
              <div className="px-4 py-12 text-center text-xs text-zinc-500">
                <Mail className="mx-auto mb-2 h-6 w-6 text-zinc-700" />
                No messages in {folder} yet.
              </div>
            ) : (
              folderMessages.map((msg) => {
                const isSelected = selected?.id === msg.id;
                const displayPeer =
                  folder === "inbox"
                    ? msg.fromName || msg.fromAddress
                    : msg.toAddress;

                return (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => selectMessage(msg)}
                    className={`block w-full px-3.5 py-3 text-left transition ${
                      isSelected ? "bg-[#18181b]" : "hover:bg-zinc-900/80"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`truncate text-xs ${
                          msg.direction === "inbound" && !msg.isRead
                            ? "font-semibold text-zinc-100"
                            : "text-zinc-300"
                        }`}
                      >
                        {displayPeer}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-zinc-500">
                        {formatTime(msg.createdAt)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <p
                        className={`truncate text-xs ${
                          msg.direction === "inbound" && !msg.isRead
                            ? "font-medium text-cyan-300"
                            : "text-zinc-400"
                        }`}
                      >
                        {msg.subject}
                      </p>
                      {msg.attachments && msg.attachments.length > 0 && (
                        <Paperclip className="h-3 w-3 shrink-0 text-zinc-500" />
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                      {msg.snippet || "—"}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right reading pane */}
        <div className="flex flex-col lg:col-span-8">
          {!selected ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center text-xs text-zinc-500">
              <Mail className="mb-2 h-8 w-8 text-zinc-700" />
              Select a message to read, or click Compose to send an email.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 p-4">
                <div className="min-w-0 space-y-1">
                  <h2 className="text-sm font-semibold text-zinc-100">
                    {selected.subject}
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    From:{" "}
                    <span className="font-mono text-zinc-200">
                      {selected.fromName
                        ? `${selected.fromName} <${selected.fromAddress}>`
                        : selected.fromAddress}
                    </span>
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    To:{" "}
                    <span className="font-mono text-zinc-300">
                      {selected.toAddress}
                    </span>{" "}
                    <span className="ml-2 text-zinc-600">·</span>{" "}
                    <span className="font-mono text-zinc-500">
                      {new Date(selected.createdAt * 1000).toLocaleString()}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={activeMailboxes.length === 0}
                    onClick={() => openReply(selected)}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-[11px] text-zinc-200 transition hover:border-cyan-500/40 hover:text-cyan-200 disabled:opacity-40"
                  >
                    <Reply className="h-3 w-3" />
                    Reply
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === selected.id}
                    onClick={() => handleDelete(selected)}
                    className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </button>
                </div>
              </div>

              {selected.attachments && selected.attachments.length > 0 && (
                <div className="space-y-2.5 border-b border-zinc-800 bg-zinc-950/40 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
                      <Paperclip className="h-3 w-3" />
                      Attachments ({selected.attachments.length}):
                    </span>
                    {selected.attachments.map((att) => {
                      const previewable =
                        isImageAttachment(att) || isPdfAttachment(att);
                      return (
                        <div
                          key={att.r2Key}
                          className="inline-flex items-center overflow-hidden rounded-md border border-zinc-700 bg-zinc-900"
                        >
                          {previewable ? (
                            <button
                              type="button"
                              onClick={() => setPreviewAttachment(att)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] text-cyan-300 transition hover:bg-zinc-800 hover:text-cyan-200"
                              title="Full view preview"
                            >
                              <Eye className="h-3 w-3" />
                              <span className="max-w-[160px] truncate">
                                {att.filename}
                              </span>
                              <span className="font-mono text-[10px] text-zinc-500">
                                {formatBytes(att.sizeBytes)}
                              </span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] text-zinc-200">
                              <span className="max-w-[160px] truncate">
                                {att.filename}
                              </span>
                              <span className="font-mono text-[10px] text-zinc-500">
                                {formatBytes(att.sizeBytes)}
                              </span>
                            </span>
                          )}
                          <a
                            href={attachmentUrl(att.r2Key)}
                            className="border-l border-zinc-700 px-2 py-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
                            title="Download"
                          >
                            <Download className="h-3 w-3" />
                          </a>
                        </div>
                      );
                    })}
                  </div>

                  {/* Inline thumbnail cards for image attachments */}
                  {selected.attachments.some(isImageAttachment) && (
                    <div className="flex flex-wrap gap-2.5">
                      {selected.attachments
                        .filter(isImageAttachment)
                        .map((att) => (
                          <button
                            key={`thumb-${att.r2Key}`}
                            type="button"
                            onClick={() => setPreviewAttachment(att)}
                            className="group relative overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 transition hover:border-cyan-500/50"
                            title={`Click to view ${att.filename} full size`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={attachmentUrl(att.r2Key, true)}
                              alt={att.filename}
                              className="h-24 w-32 object-cover transition group-hover:scale-105"
                            />
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-2 py-1 text-left">
                              <p className="truncate font-mono text-[10px] text-zinc-200">
                                {att.filename}
                              </p>
                            </div>
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-5">
                <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-zinc-200">
                  {selected.bodyText || "(empty message)"}
                </pre>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Full-View Attachment Preview Modal */}
      {previewAttachment && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewAttachment(null)}
        >
          <div
            className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 rounded-t-xl border border-zinc-800 bg-[#18181b] px-4 py-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-zinc-100">
                {previewAttachment.filename}
              </p>
              <p className="font-mono text-[10px] text-zinc-500">
                {previewAttachment.contentType} ·{" "}
                {formatBytes(previewAttachment.sizeBytes)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <a
                href={attachmentUrl(previewAttachment.r2Key, true)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] text-zinc-200 transition hover:border-zinc-500 hover:text-white"
              >
                <ExternalLink className="h-3 w-3" />
                Open tab
              </a>
              <a
                href={attachmentUrl(previewAttachment.r2Key)}
                className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-medium text-cyan-200 transition hover:bg-cyan-500/25"
              >
                <Download className="h-3 w-3" />
                Download
              </a>
              <button
                type="button"
                onClick={() => setPreviewAttachment(null)}
                className="rounded-md border border-zinc-700 bg-zinc-900 p-1.5 text-zinc-400 transition hover:text-zinc-100"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center overflow-auto rounded-b-xl border-x border-b border-zinc-800 bg-[#09090b] p-4"
            onClick={(e) => e.stopPropagation()}
          >
            {isImageAttachment(previewAttachment) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={attachmentUrl(previewAttachment.r2Key, true)}
                alt={previewAttachment.filename}
                className="max-h-[78vh] w-auto rounded-lg object-contain shadow-2xl"
              />
            ) : isPdfAttachment(previewAttachment) ? (
              <iframe
                src={attachmentUrl(previewAttachment.r2Key, true)}
                title={previewAttachment.filename}
                className="h-[78vh] w-full rounded-lg border border-zinc-800 bg-white"
              />
            ) : (
              <p className="text-xs text-zinc-400">
                Preview unavailable for this file type. Use Download above.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Compose / Reply Modal */}
      {composeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSend}
            className="w-full max-w-xl space-y-3 rounded-xl border border-zinc-800 bg-[#09090b] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">
                {inReplyTo ? "Reply Message" : "New Message"}
              </h3>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="rounded-md p-1 text-zinc-500 transition hover:bg-zinc-900 hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">
                  From
                </label>
                <select
                  value={fromAddress}
                  onChange={(e) => setFromAddress(e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 font-mono text-xs text-cyan-300 focus:border-cyan-500/60 focus:outline-none"
                >
                  {activeMailboxes.map((m) => (
                    <option key={m.address} value={m.address}>
                      {m.address}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">
                  To
                </label>
                <MailRecipientInput
                  recipients={recipients}
                  onChange={setRecipients}
                  history={recentRecipients}
                  maxRecipients={10}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">
                  Subject
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Email subject"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-500/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">
                  Message
                </label>
                <textarea
                  rows={7}
                  required
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  placeholder="Write your message..."
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-500/60 focus:outline-none"
                />
              </div>

              {/* Attachments */}
              <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-900/50 p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={attachments.length >= MAX_ATTACHMENTS}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-[11px] text-zinc-200 transition hover:border-cyan-500/40 hover:text-cyan-200 disabled:opacity-40"
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                    Attach files
                  </button>
                  <span className="font-mono text-[10px] text-zinc-500">
                    {attachments.length}/{MAX_ATTACHMENTS} files ·{" "}
                    {formatBytes(totalAttachmentBytes)} / 10 MB (max 5 MB each)
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => handleAddFiles(e.target.files)}
                />

                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {attachments.map((file, idx) => (
                      <span
                        key={`${file.name}-${idx}`}
                        className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-200"
                      >
                        <span className="max-w-[160px] truncate">{file.name}</span>
                        <span className="font-mono text-[10px] text-zinc-500">
                          {formatBytes(file.size)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeAttachment(idx)}
                          className="text-zinc-500 hover:text-rose-400"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="font-mono text-[10px] text-zinc-500">
                Sent via Resend · {sentToday}/{dailyLimit} used today
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setComposeOpen(false)}
                  className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-300 hover:text-zinc-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    sending ||
                    sentToday >= dailyLimit ||
                    recipients.length === 0 ||
                    hasBlockedRecipient ||
                    isCheckingRecipient
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-4 py-2 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  {sending ? "Sending..." : "Send"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
