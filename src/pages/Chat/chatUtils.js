// pages/Chat/chatUtils.js — NEW (Package B, Dec 2026)
// Pure helpers for the CRM Chat page (no React, no network) so they can be unit tested.
// Message / conversation shapes are exactly what the existing chat backend returns
// (services/chat.service.js + models/chat.model.js mapMessage), the same data the APK uses.

// ---------------------------------------------------------------- who am I
export const decodeJwtId = (token) => {
  try {
    const part = String(token || "").split(".")[1];
    if (!part) return null;
    const json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
    return Number(json.id) || null;
  } catch (_) {
    return null;
  }
};

export const readAuth = () => {
  try {
    return JSON.parse(localStorage.getItem("auth") || "null") || {};
  } catch (_) {
    return {};
  }
};

export const myUserId = () => {
  const a = readAuth();
  return Number(a?.user?.id) || decodeJwtId(a?.token) || null;
};

// ---------------------------------------------------------------- time labels
const asDate = (v) => (v ? new Date(v) : null);

export const timeOf = (v) => {
  const d = asDate(v);
  return d && !Number.isNaN(d.getTime())
    ? d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
    : "";
};

export const sameDay = (a, b) =>
  !!a && !!b &&
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

export const dayLabel = (v) => {
  const d = asDate(v);
  if (!d || Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, now)) return "Today";
  if (sameDay(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

export const listTime = (v) => {
  const d = asDate(v);
  if (!d || Number.isNaN(d.getTime())) return "";
  return sameDay(d, new Date())
    ? timeOf(v)
    : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
};

export const lastSeenLabel = (peer) => {
  if (!peer) return "";
  if (peer.is_online) return "online";
  if (!peer.last_seen) return "";
  const d = asDate(peer.last_seen);
  if (!d || Number.isNaN(d.getTime())) return "";
  return `last seen ${sameDay(d, new Date()) ? `today at ${timeOf(peer.last_seen)}` : `${dayLabel(peer.last_seen)} ${timeOf(peer.last_seen)}`}`;
};

export const sizeLabel = (n) => {
  if (!n && n !== 0) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};

const IMAGE_EXT = ["jpg", "jpeg", "png", "webp", "gif", "heic", "heif"];
export const isImageMessage = (m) => {
  if (!m || !m.file) return false;
  if (m.type === "IMAGE") return true;
  if (m.file.mime && /^image\//i.test(m.file.mime)) return true;
  const ext = String(m.file.name || "").split(".").pop().toLowerCase();
  return IMAGE_EXT.includes(ext);
};

// ---------------------------------------------------------------- uploads
// The backend accepts kind = document | photo (images) for the attachment sheet.
const IMG_MIME = /^image\/(jpeg|png|webp|heic|heif)$/i;
const DOC_MIME = /^(application\/(pdf|msword|vnd\.openxmlformats-officedocument\..+|vnd\.ms-(excel|powerpoint)|zip)|text\/(plain|csv))$/i;
export const MAX_FILE_BYTES = 15 * 1024 * 1024; // chat.config MAX_FILE_SIZE

/** Returns { kind } or { error } for a File picked in the browser */
export const uploadKindFor = (file) => {
  if (!file) return { error: "No file selected" };
  if (file.size > MAX_FILE_BYTES) return { error: "File is larger than 15 MB" };
  const mime = String(file.type || "");
  if (IMG_MIME.test(mime)) return { kind: "photo" };
  if (DOC_MIME.test(mime)) return { kind: "document" };
  return { error: "This file type cannot be sent. Use images, PDF, Word, Excel, PowerPoint, ZIP, TXT or CSV." };
};

export const newClientMsgId = () =>
  `crm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

// ---------------------------------------------------------------- messages
const byOrder = (a, b) => {
  const ai = Number(a.id) || Number.MAX_SAFE_INTEGER;
  const bi = Number(b.id) || Number.MAX_SAFE_INTEGER;
  if (ai !== bi) return ai - bi;
  return String(a.created_at || "").localeCompare(String(b.created_at || ""));
};

/**
 * Adds / replaces messages (by id, or by client_msg_id for a pending one), oldest -> newest.
 * A pending local message (id null, pending = true) is replaced by the server copy.
 */
const STATUS_RANK = { sent: 1, delivered: 2, read: 3 };
export const mergeMessages = (existing, incoming) => {
  const list = [...(existing || [])];
  for (const m of incoming || []) {
    if (!m) continue;
    let i = m.id != null ? list.findIndex((x) => x.id === m.id) : -1;
    if (i < 0 && m.client_msg_id) i = list.findIndex((x) => x.client_msg_id && x.client_msg_id === m.client_msg_id);
    if (i >= 0) {
      // keep the better tick: a receipt can arrive before the send ack (which still says "sent")
      const keepStatus = STATUS_RANK[list[i].status] > (STATUS_RANK[m.status] || 0) ? { status: list[i].status } : {};
      list[i] = { ...list[i], ...m, ...keepStatus, pending: false, failed: false };
    } else {
      list.push(m);
    }
  }
  return list.sort(byOrder);
};

/** message:receipt — ticks on MY messages in this conversation */
export const applyReceipt = (messages, receipt, myId) =>
  (messages || []).map((m) => {
    if (m.sender_id !== myId || m.type === "SYSTEM" || !m.id) return m;
    const id = Number(m.id);
    const status = id <= Number(receipt.read_up_to || 0)
      ? "read"
      : id <= Number(receipt.delivered_up_to || 0) ? "delivered" : (m.status || "sent");
    return status === m.status ? m : { ...m, status };
  });

/** message:deleted */
export const markDeleted = (messages, messageId) =>
  (messages || []).map((m) =>
    m.id === messageId ? { ...m, is_deleted: true, body: null, file: null } : m);

export const lastMessageId = (messages) => {
  let max = 0;
  (messages || []).forEach((m) => { if (m.id && Number(m.id) > max) max = Number(m.id); });
  return max;
};

export const previewOf = (m) => {
  if (!m) return "";
  if (m.is_deleted) return "This message was deleted";
  if (m.type === "TEXT" || m.type === "SYSTEM") return m.body || "";
  if (m.type === "IMAGE") return "📷 Photo";
  if (m.type === "KYC") return "🪪 KYC document";
  return `📄 ${m.file?.name || "Document"}`;
};

// ---------------------------------------------------------------- conversation list
/**
 * A new message arrived (message:new). Updates the list item (last message, time, unread)
 * and moves it to the top. Returns { list, known } — known = false means the conversation
 * is not in the list yet (caller reloads the list).
 */
export const applyNewMessage = (list, msg, { myId, openConversationId, viewing }) => {
  const items = [...(list || [])];
  const i = items.findIndex((c) => c.conversation_id === msg.conversation_id);
  if (i < 0) return { list: items, known: false };
  const c = items[i];
  const mine = msg.sender_id === myId;
  const countsAsUnread = !mine && msg.type !== "SYSTEM" && !msg.is_deleted &&
    !(viewing && openConversationId === msg.conversation_id);
  const updated = {
    ...c,
    last_message_at: msg.created_at || c.last_message_at,
    unread_count: mine ? 0 : (Number(c.unread_count) || 0) + (countsAsUnread ? 1 : 0),
    last_message: {
      id: msg.id,
      type: msg.type,
      preview: previewOf(msg),
      sender_id: msg.sender_id,
      sender_name: msg.sender_name,
      is_mine: mine,
      created_at: msg.created_at,
    },
  };
  items.splice(i, 1);
  items.unshift(updated);
  return { list: items, known: true };
};

/** conversation:read (this user read it on another device, or here) */
export const clearUnread = (list, conversationId) =>
  (list || []).map((c) => (c.conversation_id === conversationId && c.unread_count ? { ...c, unread_count: 0 } : c));

/** presence — online / last seen of a direct-chat peer */
export const applyPresence = (list, p) =>
  (list || []).map((c) =>
    c.peer && c.peer.user_id === p.user_id
      ? { ...c, peer: { ...c.peer, is_online: !!p.is_online, last_seen: p.last_seen || c.peer.last_seen } }
      : c);

export const totalUnread = (list) =>
  (list || []).reduce((s, c) => s + (c.is_muted ? 0 : Number(c.unread_count) || 0), 0);

export const FILTERS = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "team", label: "My Team" },
  { key: "reporting", label: "Reporting Line" },
];
