// pages/Chat/chatSocket.js — NEW (Package B, Dec 2026)
// One Socket.IO connection to the existing "/chat" namespace, shared by the CRM Chat page.
// Same handshake as the Flutter APK (auth.token = the login JWT), so the server treats the
// CRM tab as one more device of the user: messages, ticks, typing and presence reach the APK
// and the CRM together (the server sends every event to the room "user:<id>").
//
// The tab reports "app:state" foreground while it is visible, exactly like the APK; while the
// CRM chat is visible the server does not push the same message to the phone.
import { io } from "socket.io-client";
import { readAuth } from "./chatUtils";

const EVENTS = [
  "message:new", "message:receipt", "message:deleted",
  "conversation:updated", "conversation:read", "presence", "typing",
];

let socket = null;
let tokenUsed = null;
let users = 0; // pages currently using the socket
const listeners = new Map(); // event -> Set(fn)
const stateListeners = new Set(); // fn(connected)

const chatUrl = () => {
  const base = import.meta.env.VITE_BASE_URL || window.location.origin;
  try {
    return `${new URL(base, window.location.origin).origin}/chat`;
  } catch (_) {
    return `${String(base).replace(/\/+$/, "")}/chat`;
  }
};

const fire = (event, data) => {
  (listeners.get(event) || new Set()).forEach((fn) => {
    try { fn(data); } catch (e) { console.error(`[chat] ${event} handler failed`, e); }
  });
};

const sendForeground = () => {
  if (socket && socket.connected) {
    socket.emit("app:state", { foreground: document.visibilityState === "visible" });
  }
};

const onVisibility = () => sendForeground();

const connect = () => {
  const token = readAuth().token;
  if (!token) return null;
  if (socket && tokenUsed === token) {
    if (!socket.connected) socket.connect();
    return socket;
  }
  if (socket) { socket.removeAllListeners(); socket.disconnect(); socket = null; }

  socket = io(chatUrl(), {
    transports: ["websocket"],
    auth: { token },
    autoConnect: true,
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
  });
  tokenUsed = token;

  socket.on("connect", () => {
    sendForeground();
    stateListeners.forEach((fn) => fn(true));
  });
  socket.on("disconnect", () => stateListeners.forEach((fn) => fn(false)));
  socket.on("connect_error", (e) => {
    console.warn("[chat] socket connect error:", e && e.message);
    stateListeners.forEach((fn) => fn(false));
  });
  EVENTS.forEach((ev) => socket.on(ev, (data) => fire(ev, data)));
  return socket;
};

/** Start using the socket (call once per mounted page). Returns a release function. */
export const acquireChatSocket = () => {
  users += 1;
  if (users === 1) document.addEventListener("visibilitychange", onVisibility);
  connect();
  return () => {
    users = Math.max(0, users - 1);
    if (users === 0) {
      document.removeEventListener("visibilitychange", onVisibility);
      if (socket) { socket.removeAllListeners(); socket.disconnect(); }
      socket = null;
      tokenUsed = null;
    }
  };
};

export const onChatEvent = (event, fn) => {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(fn);
  return () => listeners.get(event).delete(fn);
};

export const onChatConnection = (fn) => {
  stateListeners.add(fn);
  fn(!!(socket && socket.connected));
  return () => stateListeners.delete(fn);
};

export const isChatConnected = () => !!(socket && socket.connected);

/** emit with the server's ack ({ ok, data } / { ok:false, code, message }) as a promise */
export const emitWithAck = (event, payload, timeoutMs = 20000) =>
  new Promise((resolve, reject) => {
    if (!socket || !socket.connected) {
      reject(Object.assign(new Error("Not connected"), { code: 0 }));
      return;
    }
    let done = false;
    const timer = setTimeout(() => {
      if (!done) { done = true; reject(Object.assign(new Error("Timed out"), { code: 0 })); }
    }, timeoutMs);
    socket.emit(event, payload, (res) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (res && res.ok) resolve(res.data);
      else reject(Object.assign(new Error((res && res.message) || "Failed"), { code: res && res.code }));
    });
  });

export const emitTyping = (conversationId, isTyping) => {
  if (socket && socket.connected) socket.emit("typing", { conversation_id: conversationId, is_typing: !!isTyping });
};
