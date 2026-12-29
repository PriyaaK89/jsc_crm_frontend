// pages/Chat/ChatPage.jsx — NEW (Package B, Dec 2026)
// Personal chat in the React CRM, on the SAME backend as the Flutter APK chat:
//   REST  /chat/conversations, /chat/conversations/:id/messages, /chat/upload, /chat/groups ...
//   Socket.IO namespace "/chat" (message:new, message:receipt, message:deleted, typing,
//   presence, conversation:updated, conversation:read).
// A message sent here appears in the APK at once and the other way round; read ticks and unread
// counts are shared because the server keeps one read pointer per user, whatever the device.
// Who you may chat with, and who may create groups, is decided by the server (chat.access).
// The existing Team Chat monitor (/chat/monitor) is not changed.
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Avatar, Badge, Box, Button, Center, Flex, HStack, IconButton, Image, Input, InputGroup,
  InputLeftElement, Spinner, Text, Textarea, Tooltip, useToast,
} from "@chakra-ui/react";
import { AsyncIconButton } from "../../components/common/AsyncButton"; // NEW (Package F): spinner + no double click
import { SearchIcon, AddIcon, CloseIcon, RepeatIcon } from "@chakra-ui/icons";
import { MdAttachFile, MdInsertDriveFile, MdSend, MdGroupAdd, MdInfoOutline, MdReply, MdDeleteOutline } from "react-icons/md";
// NEW (Package D): WhatsApp-style ticks + emoji
import { MdDone, MdDoneAll, MdAccessTime, MdErrorOutline, MdInsertEmoticon, MdKeyboard } from "react-icons/md";
import EmojiPanel, { emojiOnlyCount, insertAt } from "./EmojiPanel";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import CreateGroupModal from "../ChatMonitor/CreateGroupModal"; // existing group creation modal (reused)
import ChatContactPicker from "./ChatContactPicker";
import ChatGroupInfo from "./ChatGroupInfo";
import {
  acquireChatSocket, emitTyping, emitWithAck, isChatConnected, onChatConnection, onChatEvent,
} from "./chatSocket";
import {
  FILTERS, applyNewMessage, applyPresence, applyReceipt, clearUnread, dayLabel, isImageMessage,
  lastMessageId, lastSeenLabel, listTime, markDeleted, mergeMessages, myUserId, newClientMsgId,
  previewOf, sameDay, sizeLabel, timeOf, totalUnread, uploadKindFor,
} from "./chatUtils";

const PAGE_SIZE = 30;
const TYPING_SHOW_MS = 5000;

// NEW (Package D): icon ticks like WhatsApp / the APK — one grey = sent, two grey = delivered,
// two blue = read, clock = sending, red = not sent. Fixed 16px box so the time never shifts.
const TICK_BLUE = "#34B7F1";
const Ticks = ({ m }) => {
  let Icon = MdDone;
  let color = "#8696A0";
  let title = "Sent";
  if (m.failed) { Icon = MdErrorOutline; color = "#E53E3E"; title = "Not sent"; }
  else if (m.pending) { Icon = MdAccessTime; title = "Sending"; }
  else if (m.status === "read") { Icon = MdDoneAll; color = TICK_BLUE; title = "Read"; }
  else if (m.status === "delivered") { Icon = MdDoneAll; title = "Delivered"; }
  return (
    <Box as="span" display="inline-flex" alignItems="center" justifyContent="center" w="16px" h="14px"
      color={color} title={title} aria-label={title} data-status={title.toLowerCase()} lineHeight="0">
      <Icon size={m.pending ? 12 : 16} />
    </Box>
  );
};

const ChatPage = () => {
  const toast = useToast();
  const myId = useMemo(() => myUserId(), []);

  // ---------------- list state
  const [caps, setCaps] = useState({ can_create_group: false, can_message_anyone: false });
  const [conversations, setConversations] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(null);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [connected, setConnected] = useState(false);

  // ---------------- open conversation state
  const [openId, setOpenId] = useState(null);
  const [pendingDirect, setPendingDirect] = useState(null); // new 1:1 chat with no messages yet
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [msgLoading, setMsgLoading] = useState(false);
  const [olderLoading, setOlderLoading] = useState(false);
  const [msgError, setMsgError] = useState(null);
  const [typing, setTyping] = useState({}); // { [conversationId]: { [userId]: expiresAt } }
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false); // NEW (Package D)
  const composerRef = useRef(null); // NEW (Package D): insert emoji at the cursor
  const [detailMembers, setDetailMembers] = useState({}); // userId -> name for typing in groups

  // ---------------- modals
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [infoReloadKey, setInfoReloadKey] = useState(0);

  const openIdRef = useRef(null);
  const listRef = useRef([]);
  const scrollRef = useRef(null);
  const stickToBottom = useRef(true);
  const keepScrollFrom = useRef(null);
  const fileRef = useRef(null);
  const typingSentAt = useRef(0);
  const typingStopTimer = useRef(null);
  const listSeq = useRef(0);
  const msgSeq = useRef(0);

  useEffect(() => { openIdRef.current = openId; }, [openId]);
  useEffect(() => { listRef.current = conversations; }, [conversations]);
  const messagesRef = useRef([]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);

  const notify = useCallback((title, status = "error") =>
    toast({ title, status, duration: 3500, isClosable: true, position: "top-right" }), [toast]);
  const errText = (e, fallback) => e?.response?.data?.message || e?.message || fallback;
  const isViewing = () => document.visibilityState === "visible";

  // ---------------- loading
  const loadList = useCallback(async () => {
    const seq = ++listSeq.current;
    try {
      const res = await API.get(API_ENDPOINTS.chat_conversations, {
        params: { filter, search: search.trim() || undefined },
      });
      if (seq !== listSeq.current) return;
      setConversations(res?.data?.data || []);
      setListError(null);
    } catch (e) {
      if (seq === listSeq.current) setListError(errText(e, "Could not load chats"));
    } finally {
      if (seq === listSeq.current) setListLoading(false);
    }
  }, [filter, search]);

  useEffect(() => {
    const t = setTimeout(loadList, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [loadList, search]);

  useEffect(() => {
    API.get(API_ENDPOINTS.chat_capabilities)
      .then((r) => setCaps(r?.data?.data || {}))
      .catch(() => {});
  }, []);

  const markRead = useCallback(async (conversationId, upTo) => {
    if (!conversationId || !upTo) return;
    setConversations((l) => clearUnread(l, conversationId));
    try {
      if (isChatConnected()) {
        await emitWithAck("message:read", { conversation_id: conversationId, up_to_id: upTo }, 8000);
      } else {
        await API.post(API_ENDPOINTS.chat_read(conversationId), { up_to_id: upTo });
      }
    } catch (_) { /* the next open marks it again */ }
  }, []);

  const loadMessages = useCallback(async (conversationId) => {
    const seq = ++msgSeq.current;
    setMsgLoading(true);
    setMsgError(null);
    try {
      const res = await API.get(API_ENDPOINTS.chat_messages(conversationId), { params: { limit: PAGE_SIZE } });
      if (seq !== msgSeq.current) return;
      const list = res?.data?.data?.messages || [];
      // merge, not replace: a message that arrived over the socket while this request was in
      // flight must not disappear
      setMessages((cur) => mergeMessages(cur.filter((m) => m.conversation_id === conversationId), list));
      setHasMore(!!res?.data?.data?.has_more);
      stickToBottom.current = true;
      if (isViewing()) markRead(conversationId, lastMessageId(list));
    } catch (e) {
      if (seq === msgSeq.current) setMsgError(errText(e, "Could not load messages"));
    } finally {
      if (seq === msgSeq.current) setMsgLoading(false);
    }
  }, [markRead]);

  const loadMembers = useCallback(async (conversationId) => {
    try {
      const res = await API.get(API_ENDPOINTS.chat_conversation(conversationId));
      const map = {};
      (res?.data?.data?.members || []).forEach((m) => { map[m.user_id] = m.name; });
      setDetailMembers(map);
    } catch (_) { setDetailMembers({}); }
  }, []);

  const openConversation = useCallback((conversationId, direct = null) => {
    setOpenId(conversationId);
    setPendingDirect(direct);
    setMessages([]);
    setHasMore(false);
    setReplyTo(null);
    setText("");
    setInfoOpen(false);
    setEmojiOpen(false); // NEW (Package D)
    loadMessages(conversationId);
    loadMembers(conversationId);
  }, [loadMessages, loadMembers]);

  const loadOlder = async () => {
    const first = messages.find((m) => m.id);
    if (!openId || !first) return;
    setOlderLoading(true);
    keepScrollFrom.current = scrollRef.current ? scrollRef.current.scrollHeight : null;
    try {
      const res = await API.get(API_ENDPOINTS.chat_messages(openId), { params: { before_id: first.id, limit: PAGE_SIZE } });
      setMessages((cur) => mergeMessages(cur, res?.data?.data?.messages || []));
      setHasMore(!!res?.data?.data?.has_more);
    } catch (e) {
      notify(errText(e, "Could not load earlier messages"));
    } finally {
      setOlderLoading(false);
    }
  };

  // ---------------- socket
  useEffect(() => {
    const release = acquireChatSocket();
    const offs = [
      onChatConnection((up) => {
        setConnected(up);
        if (up) {
          // catch up on anything missed while disconnected
          loadList();
          if (openIdRef.current) loadMessages(openIdRef.current);
        }
      }),
      onChatEvent("message:new", (msg) => {
        if (!msg || !msg.conversation_id) return;
        const open = openIdRef.current;
        if (msg.conversation_id === open) {
          setMessages((cur) => mergeMessages(cur, [msg]));
          setTyping((t) => {
            if (!t[open] || !t[open][msg.sender_id]) return t;
            const next = { ...t[open] }; delete next[msg.sender_id];
            return { ...t, [open]: next };
          });
          if (msg.sender_id !== myId && isViewing()) markRead(open, msg.id);
          if (msg.sender_id === myId) stickToBottom.current = true;
        }
        const r = applyNewMessage(listRef.current, msg, { myId, openConversationId: open, viewing: isViewing() });
        if (r.known) setConversations(r.list); else loadList();
        if (msg.conversation_id === open) setPendingDirect(null);
      }),
      onChatEvent("message:receipt", (rc) => {
        if (rc && rc.conversation_id === openIdRef.current) setMessages((cur) => applyReceipt(cur, rc, myId));
      }),
      onChatEvent("message:deleted", (d) => {
        if (!d) return;
        if (d.conversation_id === openIdRef.current) setMessages((cur) => markDeleted(cur, d.message_id));
        setConversations((l) => l.map((c) => (c.conversation_id === d.conversation_id && c.last_message && c.last_message.id === d.message_id
          ? { ...c, last_message: { ...c.last_message, preview: "This message was deleted" } } : c)));
      }),
      onChatEvent("conversation:read", (d) => {
        if (d && d.conversation_id) setConversations((l) => clearUnread(l, d.conversation_id));
      }),
      onChatEvent("presence", (p) => {
        if (!p || !p.user_id) return;
        setConversations((l) => applyPresence(l, p));
        // a new chat with no messages yet is not in the list: update its header too
        setPendingDirect((d) => (d && d.peer && d.peer.user_id === p.user_id ? applyPresence([d], p)[0] : d));
      }),
      onChatEvent("typing", (t) => {
        if (!t || !t.conversation_id || t.user_id === myId) return;
        setTyping((cur) => {
          const conv = { ...(cur[t.conversation_id] || {}) };
          if (t.is_typing) conv[t.user_id] = Date.now() + TYPING_SHOW_MS; else delete conv[t.user_id];
          return { ...cur, [t.conversation_id]: conv };
        });
      }),
      onChatEvent("conversation:updated", (u) => {
        loadList();
        if (!u || u.conversation_id !== openIdRef.current) return;
        if (u.reason === "removed") {
          notify("You are no longer a member of this group", "info");
          setOpenId(null);
          setMessages([]);
        } else {
          setInfoReloadKey((k) => k + 1);
          loadMembers(u.conversation_id);
        }
      }),
    ];
    const onVisible = () => {
      if (isViewing() && openIdRef.current) {
        markRead(openIdRef.current, lastMessageId(messagesRef.current));
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      offs.forEach((off) => off());
      document.removeEventListener("visibilitychange", onVisible);
      release();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // typing indicators expire
  useEffect(() => {
    const t = setInterval(() => {
      const now = Date.now();
      setTyping((cur) => {
        let changed = false;
        const next = {};
        Object.entries(cur).forEach(([cid, users]) => {
          const keep = {};
          Object.entries(users).forEach(([uid, exp]) => { if (exp > now) keep[uid] = exp; else changed = true; });
          next[cid] = keep;
        });
        return changed ? next : cur;
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  // ---------------- scrolling
  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (keepScrollFrom.current != null) {
      el.scrollTop = el.scrollHeight - keepScrollFrom.current;
      keepScrollFrom.current = null;
    } else if (stickToBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  // ---------------- sending
  const stopTyping = () => {
    if (typingStopTimer.current) clearTimeout(typingStopTimer.current);
    if (typingSentAt.current && openIdRef.current) emitTyping(openIdRef.current, false);
    typingSentAt.current = 0;
  };
  const onTextChange = (v) => {
    setText(v);
    if (!openId) return;
    const now = Date.now();
    if (v && now - typingSentAt.current > 3000) {
      emitTyping(openId, true);
      typingSentAt.current = now;
    }
    if (typingStopTimer.current) clearTimeout(typingStopTimer.current);
    typingStopTimer.current = setTimeout(stopTyping, 4000);
  };

  const deliver = async (conversationId, payload) => {
    const local = {
      id: null,
      client_msg_id: payload.client_msg_id,
      conversation_id: conversationId,
      sender_id: myId,
      sender_name: "You",
      type: payload.type,
      body: payload.body || null,
      file: payload.file_path ? { url: payload._preview || null, name: payload.file_name, mime: payload.file_mime, size: payload.file_size } : null,
      reply_to: payload._reply || null,
      is_deleted: false,
      created_at: new Date().toISOString(),
      pending: true,
      _payload: payload,
    };
    stickToBottom.current = true;
    setMessages((cur) => mergeMessages(cur, [local]));
    const { _preview, _reply, ...wire } = payload;
    try {
      let saved;
      const viaRest = async () => (await API.post(API_ENDPOINTS.chat_messages(conversationId), wire))?.data?.data;
      if (isChatConnected()) {
        try {
          saved = await emitWithAck("message:send", wire);
        } catch (se) {
          // socket dropped / timed out (code 0): retry over REST with the same client_msg_id —
          // the server returns the original message instead of saving it twice
          if (se && se.code === 0) saved = await viaRest(); else throw se;
        }
      } else {
        saved = await viaRest();
      }
      if (saved && openIdRef.current === conversationId) setMessages((cur) => mergeMessages(cur, [saved]));
      if (saved) {
        const r = applyNewMessage(listRef.current, saved, { myId, openConversationId: conversationId, viewing: true });
        if (r.known) setConversations(r.list); else loadList();
        setPendingDirect(null);
      }
    } catch (e) {
      setMessages((cur) => cur.map((m) => (m.client_msg_id === payload.client_msg_id ? { ...m, pending: false, failed: true } : m)));
      notify(errText(e, "Message not sent"));
    }
  };

  // NEW (Package D): put the emoji where the cursor is and keep typing
  const pickEmoji = (emoji) => {
    const el = composerRef.current;
    const next = insertAt(text, el, emoji);
    onTextChange(next.value);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      try { el.setSelectionRange(next.caret, next.caret); } catch (_) { /* ignore */ }
    });
  };

  const sendText = () => {
    const body = text.trim();
    if (!body || !openId) return;
    if (body.length > 4000) { notify("Message is too long (4000 characters at most)"); return; }
    stopTyping();
    const payload = { conversation_id: openId, type: "TEXT", body, client_msg_id: newClientMsgId() };
    if (replyTo) { payload.reply_to_id = replyTo.id; payload._reply = { id: replyTo.id, sender_name: replyTo.sender_name, preview: previewOf(replyTo) }; }
    setText("");
    setReplyTo(null);
    deliver(openId, payload);
  };

  const retry = (m) => {
    if (!m._payload) return;
    setMessages((cur) => cur.filter((x) => x.client_msg_id !== m.client_msg_id));
    deliver(m.conversation_id, { ...m._payload });
  };

  const onPickFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file || !openId) return;
    const k = uploadKindFor(file);
    if (k.error) { notify(k.error); return; }
    const conversationId = openId;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("kind", k.kind);
      fd.append("file", file);
      const res = await API.post(API_ENDPOINTS.chat_upload, fd, { headers: { "Content-Type": "multipart/form-data" } });
      const up = res?.data?.data;
      if (!up || !up.file_path) throw new Error("Upload failed");
      const payload = {
        conversation_id: conversationId,
        type: up.type,
        body: text.trim() || undefined,
        file_path: up.file_path,
        file_name: up.file_name,
        file_mime: up.file_mime,
        file_size: up.file_size,
        client_msg_id: newClientMsgId(),
        _preview: up.file_url,
      };
      if (replyTo) { payload.reply_to_id = replyTo.id; payload._reply = { id: replyTo.id, sender_name: replyTo.sender_name, preview: previewOf(replyTo) }; }
      setText("");
      setReplyTo(null);
      await deliver(conversationId, payload);
    } catch (err) {
      notify(errText(err, "Could not upload the file"));
    } finally {
      setUploading(false);
    }
  };

  const deleteMessage = async (m) => {
    if (!window.confirm("Delete this message for everyone?")) return;
    try {
      await API.delete(API_ENDPOINTS.chat_delete_message(m.id));
      setMessages((cur) => markDeleted(cur, m.id));
    } catch (e) {
      notify(errText(e, "Could not delete the message"));
    }
  };

  // ---------------- new chats / groups
  const startDirect = async (users) => {
    setNewChatOpen(false);
    const u = users && users[0];
    if (!u) return;
    try {
      const res = await API.post(API_ENDPOINTS.chat_start_direct, { user_id: u.user_id });
      const id = res?.data?.data?.id;
      if (!id) throw new Error("Could not start the chat");
      const known = listRef.current.find((c) => c.conversation_id === id);
      openConversation(id, known ? null : {
        conversation_id: id, type: "DIRECT", title: u.name, avatar_url: u.avatar_url,
        peer: { user_id: u.user_id, name: u.name, job_role: u.job_role, is_online: u.is_online, last_seen: u.last_seen },
      });
    } catch (e) {
      notify(errText(e, "Could not start the chat"));
    }
  };

  const onGroupCreated = async (g) => {
    await loadList();
    if (g && g.conversation_id) openConversation(g.conversation_id);
  };

  // ---------------- derived
  const openConv = conversations.find((c) => c.conversation_id === openId) || (pendingDirect && pendingDirect.conversation_id === openId ? pendingDirect : null);
  const typingNow = openId ? Object.keys(typing[openId] || {}).map(Number) : [];
  const typingText = typingNow.length
    ? openConv && openConv.type === "GROUP"
      ? `${typingNow.map((id) => detailMembers[id] || "Someone").join(", ")} typing…`
      : "typing…"
    : "";
  const subtitle = typingText ||
    (openConv ? (openConv.type === "GROUP" ? `${openConv.member_count || Object.keys(detailMembers).length} members` : [openConv.peer?.job_role, lastSeenLabel(openConv.peer)].filter(Boolean).join(" · ")) : "");
  const unreadTotal = totalUnread(conversations);

  // ---------------- render helpers
  const renderMessage = (m, i) => {
    const prev = messages[i - 1];
    const d = m.created_at ? new Date(m.created_at) : null;
    const pd = prev && prev.created_at ? new Date(prev.created_at) : null;
    const showDay = d && (!pd || !sameDay(d, pd));
    const mine = m.sender_id === myId;
    const isGroup = openConv && openConv.type === "GROUP";
    const key = m.id || m.client_msg_id || i;

    const day = showDay ? (
      <Center key={`d-${key}`} my={2}>
        <Badge bg="surface.card" color="var(--chakra-colors-tx-gray-600)" fontWeight="500" fontSize="11px" px={2} borderRadius="md" boxShadow="sm">{dayLabel(m.created_at)}</Badge>
      </Center>
    ) : null;

    if (m.type === "SYSTEM") {
      return (
        <React.Fragment key={key}>
          {day}
          <Center my={1}><Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)" bg="dkbg.heef3ff" px={2} py="2px" borderRadius="md">{m.body}</Text></Center>
        </React.Fragment>
      );
    }

    return (
      <React.Fragment key={key}>
        {day}
        <Flex justify={mine ? "flex-end" : "flex-start"} mb={1} role="group" data-testid={`msg-${m.id || m.client_msg_id}`}>
          <Box
            maxW="70%"
            bg={mine ? "var(--chakra-colors-dkbg-hdcf8c6)" : "var(--chakra-colors-surface-card)"}
            px={3}
            py={2}
            borderRadius="lg"
            boxShadow="sm"
            position="relative"
          >
            {isGroup && !mine ? <Text fontSize="11px" fontWeight="700" color="var(--chakra-colors-tx-blue-600)">{m.sender_name}</Text> : null}
            {m.reply_to ? (
              <Box borderLeft="3px solid #5570F1" bg="rgba(0,0,0,0.04)" px={2} py={1} mb={1} borderRadius="sm">
                <Text fontSize="11px" fontWeight="700" color="var(--chakra-colors-tx-blue-600)">{m.reply_to.sender_name}</Text>
                <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)" noOfLines={2}>{m.reply_to.preview}</Text>
              </Box>
            ) : null}
            {m.is_deleted ? (
              <Text fontSize="13px" fontStyle="italic" color="gray.500">This message was deleted</Text>
            ) : (
              <>
                {m.file && isImageMessage(m) ? (
                  m.file.url ? (
                    <a href={m.file.url} target="_blank" rel="noreferrer">
                      <Image src={m.file.url} alt={m.file.name || "photo"} maxH="220px" borderRadius="md" mb={m.body ? 1 : 0} />
                    </a>
                  ) : <Text fontSize="12px" color="gray.500">📷 {m.file.name}</Text>
                ) : null}
                {m.file && !isImageMessage(m) ? (
                  <HStack as={m.file.url ? "a" : "div"} href={m.file.url || undefined} target="_blank" rel="noreferrer"
                    bg="rgba(0,0,0,0.04)" p={2} borderRadius="md" spacing={2} mb={m.body ? 1 : 0}>
                    <MdInsertDriveFile size={22} color="#5570F1" />
                    <Box minW={0}>
                      <Text fontSize="13px" fontWeight="600" noOfLines={1}>{m.file.name || "Document"}</Text>
                      <Text fontSize="11px" color="gray.500">{[m.type === "KYC" ? "KYC" : null, sizeLabel(m.file.size)].filter(Boolean).join(" · ")}</Text>
                    </Box>
                  </HStack>
                ) : null}
                {m.body ? (
                  <Text
                    fontSize={!m.file && emojiOnlyCount(m.body) ? (emojiOnlyCount(m.body) === 1 ? "40px" : "32px") : "14px"}
                    lineHeight={!m.file && emojiOnlyCount(m.body) ? "1.15" : undefined}
                    whiteSpace="pre-wrap"
                    wordBreak="break-word"
                  >
                    {m.body}
                  </Text>
                ) : null}
              </>
            )}
            <Flex justify="flex-end" align="center" gap="3px" mt="2px" lineHeight="1">
              <Text as="span" fontSize="10px" color="gray.500" lineHeight="14px">{timeOf(m.created_at)}</Text>
              {mine ? <Box as="span" display="inline-flex" data-testid="ticks"><Ticks m={m} /></Box> : null}
            </Flex>
            {m.failed ? (
              <Button size="xs" mt={1} colorScheme="red" variant="link" onClick={() => retry(m)}>Retry</Button>
            ) : null}
            {!m.is_deleted && m.id ? (
              <HStack position="absolute" top="-10px" right={mine ? undefined : "-60px"} left={mine ? "-60px" : undefined}
                spacing={0} opacity={0} _groupHover={{ opacity: 1 }} bg="surface.card" borderRadius="md" boxShadow="sm">
                <Tooltip label="Reply"><IconButton size="xs" variant="ghost" aria-label="Reply" icon={<MdReply />} onClick={() => setReplyTo(m)} /></Tooltip>
                {mine ? (
                  <Tooltip label="Delete for everyone"><AsyncIconButton size="xs" variant="ghost" aria-label="Delete" icon={<MdDeleteOutline />} onClick={() => deleteMessage(m)} /></Tooltip>
                ) : null}
              </HStack>
            ) : null}
          </Box>
        </Flex>
      </React.Fragment>
    );
  };

  // ---------------- render
  return (
    <Flex h={{ base: "auto", md: "calc(100vh - 230px)" }} minH="520px" border="1px solid var(--chakra-colors-dkbd-he5e5e5)" borderRadius="lg" overflow="hidden" bg="surface.card">
      {/* ===== conversation list ===== */}
      <Flex direction="column" w={{ base: openId ? "0" : "100%", md: "340px" }} display={{ base: openId ? "none" : "flex", md: "flex" }}
        borderRight="1px solid var(--chakra-colors-dkbd-he5e5e5)" minW={{ md: "340px" }}>
        <Box p={3} borderBottom="1px solid var(--chakra-colors-dkbd-hf0f0f0)">
          <Flex justify="space-between" align="center" mb={2}>
            <HStack>
              <Text fontWeight="700">Chats</Text>
              {unreadTotal ? <Badge colorScheme="green" borderRadius="full" data-testid="unread-total">{unreadTotal}</Badge> : null}
              <Box w="8px" h="8px" borderRadius="full" bg={connected ? "green.400" : "gray.300"} title={connected ? "Live" : "Reconnecting…"} />
            </HStack>
            <HStack spacing={1}>
              <Tooltip label="New chat"><IconButton size="sm" variant="ghost" aria-label="New chat" icon={<AddIcon />} onClick={() => setNewChatOpen(true)} data-testid="new-chat" /></Tooltip>
              {caps.can_create_group ? (
                <Tooltip label="New group"><IconButton size="sm" variant="ghost" aria-label="New group" icon={<MdGroupAdd size={18} />} onClick={() => setGroupOpen(true)} /></Tooltip>
              ) : null}
              <Tooltip label="Refresh"><AsyncIconButton size="sm" variant="ghost" aria-label="Refresh" icon={<RepeatIcon />} onClick={loadList} /></Tooltip>
            </HStack>
          </Flex>
          <InputGroup size="sm" mb={2}>
            <InputLeftElement pointerEvents="none"><SearchIcon color="gray.400" /></InputLeftElement>
            <Input placeholder="Search chats" value={search} onChange={(e) => setSearch(e.target.value)} borderRadius="md" />
          </InputGroup>
          <HStack spacing={1} overflowX="auto">
            {FILTERS.map((f) => (
              <Button key={f.key} size="xs" borderRadius="full" variant={filter === f.key ? "solid" : "outline"}
                colorScheme={filter === f.key ? "green" : "gray"} onClick={() => setFilter(f.key)}>
                {f.label}
              </Button>
            ))}
          </HStack>
        </Box>
        <Box flex="1" overflowY="auto" data-testid="conv-list">
          {listLoading ? <Center py={8}><Spinner /></Center> : null}
          {listError ? <Text color="red.500" fontSize="13px" p={3}>{listError}</Text> : null}
          {!listLoading && !listError && !conversations.length ? (
            <Text color="gray.500" fontSize="13px" textAlign="center" p={6}>No chats yet. Start one with +</Text>
          ) : null}
          {conversations.map((c) => (
            <Flex key={c.conversation_id} px={3} py={2} gap={3} align="center" cursor="pointer"
              bg={c.conversation_id === openId ? "var(--chakra-colors-dkbg-heef3ff)" : undefined} _hover={{ bg: "gray.50" }}
              onClick={() => openConversation(c.conversation_id)} data-testid={`conv-${c.conversation_id}`}>
              <Box position="relative">
                <Avatar size="sm" name={c.title} src={c.avatar_url || undefined} />
                {c.peer && c.peer.is_online ? <Box position="absolute" bottom="0" right="0" w="9px" h="9px" borderRadius="full" bg="green.400" border="2px solid white" /> : null}
              </Box>
              <Box flex="1" minW={0}>
                <Flex justify="space-between" align="center">
                  <Text fontSize="14px" fontWeight={c.unread_count ? "700" : "600"} noOfLines={1}>{c.title}</Text>
                  <Text fontSize="11px" color={c.unread_count ? "var(--chakra-colors-tx-green-600)" : "gray.500"} flexShrink={0} ml={2}>{listTime(c.last_message_at)}</Text>
                </Flex>
                <Flex justify="space-between" align="center">
                  <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)" noOfLines={1}>
                    {typing[c.conversation_id] && Object.keys(typing[c.conversation_id]).length
                      ? <Text as="span" color="var(--chakra-colors-tx-green-600)">typing…</Text>
                      : c.last_message
                        ? `${c.last_message.is_mine ? "You: " : c.type === "GROUP" && c.last_message.sender_name ? `${c.last_message.sender_name}: ` : ""}${c.last_message.preview || ""}`
                        : c.type === "GROUP" ? "Group created" : ""}
                  </Text>
                  {c.unread_count ? (
                    <Badge colorScheme={c.is_muted ? "gray" : "green"} borderRadius="full" ml={2} data-testid={`unread-${c.conversation_id}`}>{c.unread_count}</Badge>
                  ) : null}
                </Flex>
              </Box>
            </Flex>
          ))}
        </Box>
      </Flex>

      {/* ===== conversation ===== */}
      <Flex direction="column" flex="1" display={{ base: openId ? "flex" : "none", md: "flex" }} bg="dkbg.hf5f1eb" minW={0}>
        {!openId ? (
          <Center flex="1" flexDirection="column" color="gray.500">
            <Text fontSize="15px" fontWeight="600">Select a chat</Text>
            <Text fontSize="12px">Messages are shared with the mobile app in real time.</Text>
          </Center>
        ) : (
          <>
            <Flex px={4} py={2} bg="surface.card" borderBottom="1px solid var(--chakra-colors-dkbd-he5e5e5)" align="center" gap={3}>
              <IconButton display={{ base: "flex", md: "none" }} size="sm" variant="ghost" aria-label="Back" icon={<CloseIcon boxSize={3} />} onClick={() => setOpenId(null)} />
              <Avatar size="sm" name={openConv?.title} src={openConv?.avatar_url || undefined} />
              <Box flex="1" minW={0}>
                <Text fontWeight="700" fontSize="14px" noOfLines={1} data-testid="conv-title">{openConv?.title || "Chat"}</Text>
                <Text fontSize="12px" color={typingText ? "var(--chakra-colors-tx-green-600)" : "gray.500"} noOfLines={1} data-testid="conv-subtitle">{subtitle}</Text>
              </Box>
              <Tooltip label="Info"><IconButton size="sm" variant="ghost" aria-label="Info" icon={<MdInfoOutline size={20} />} onClick={() => setInfoOpen(true)} /></Tooltip>
            </Flex>

            <Box flex="1" overflowY="auto" px={4} py={3} ref={scrollRef} onScroll={onScroll} data-testid="messages">
              {hasMore ? (
                <Center mb={2}>
                  <Button size="xs" variant="outline" bg="surface.card" onClick={loadOlder} isLoading={olderLoading}>Load earlier messages</Button>
                </Center>
              ) : null}
              {msgLoading && !messages.length ? <Center py={8}><Spinner /></Center> : null}
              {msgError ? <Text color="red.500" fontSize="13px">{msgError}</Text> : null}
              {!msgLoading && !msgError && !messages.length ? (
                <Center py={8}><Text fontSize="13px" color="gray.500">No messages yet. Say hello!</Text></Center>
              ) : null}
              {messages.map(renderMessage)}
            </Box>

            {replyTo ? (
              <Flex bg="surface.card" px={4} pt={2} align="center" gap={2}>
                <Box flex="1" borderLeft="3px solid #5570F1" bg="gray.50" px={2} py={1} borderRadius="sm" minW={0}>
                  <Text fontSize="11px" fontWeight="700" color="var(--chakra-colors-tx-blue-600)">Replying to {replyTo.sender_id === myId ? "yourself" : replyTo.sender_name}</Text>
                  <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)" noOfLines={1}>{previewOf(replyTo)}</Text>
                </Box>
                <IconButton size="xs" variant="ghost" aria-label="Cancel reply" icon={<CloseIcon boxSize={2} />} onClick={() => setReplyTo(null)} />
              </Flex>
            ) : null}
            {/* NEW (Package D): emoji panel above the composer */}
            {emojiOpen ? (
              <Box bg="surface.card" px={3} pt={2} position="relative">
                <EmojiPanel onPick={pickEmoji} />
              </Box>
            ) : null}
            <Flex bg="surface.card" px={3} py={2} gap={2} align="flex-end" borderTop="1px solid var(--chakra-colors-dkbd-he5e5e5)">
              <Tooltip label={emojiOpen ? "Close emoji" : "Emoji"}>
                <IconButton size="sm" variant="ghost" aria-label="Emoji" data-testid="emoji-toggle"
                  icon={emojiOpen ? <MdKeyboard size={20} /> : <MdInsertEmoticon size={20} />}
                  color={emojiOpen ? "var(--chakra-colors-tx-green-600)" : undefined}
                  onClick={() => {
                    setEmojiOpen((o) => !o);
                    requestAnimationFrame(() => composerRef.current && composerRef.current.focus());
                  }} />
              </Tooltip>
              <input ref={fileRef} type="file" style={{ display: "none" }} onChange={onPickFile}
                accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.txt,.csv"
                data-testid="file-input" />
              <Tooltip label="Attach a photo or document (max 15 MB)">
                <IconButton size="sm" variant="ghost" aria-label="Attach" icon={<MdAttachFile size={20} />} isLoading={uploading}
                  onClick={() => fileRef.current && fileRef.current.click()} />
              </Tooltip>
              <Textarea
                ref={composerRef}
                size="sm"
                rows={1}
                resize="none"
                maxH="120px"
                placeholder="Type a message"
                value={text}
                onChange={(e) => onTextChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && emojiOpen) { e.preventDefault(); setEmojiOpen(false); return; }
                  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendText(); }
                }}
                borderRadius="md"
                data-testid="composer"
              />
              <IconButton size="sm" colorScheme="green" aria-label="Send" icon={<MdSend size={18} />} onClick={sendText}
                isDisabled={!text.trim()} data-testid="send" />
            </Flex>
          </>
        )}
      </Flex>

      <ChatContactPicker isOpen={newChatOpen} onClose={() => setNewChatOpen(false)} onPick={startDirect} title="New chat" />
      <CreateGroupModal isOpen={groupOpen} onClose={() => setGroupOpen(false)} onCreated={onGroupCreated} />
      {openId ? (
        <ChatGroupInfo
          isOpen={infoOpen}
          onClose={() => setInfoOpen(false)}
          conversationId={openId}
          myId={myId}
          reloadKey={infoReloadKey}
          isMuted={!!openConv?.is_muted}
          onMuteChanged={(muted) => setConversations((l) => l.map((c) => (c.conversation_id === openId ? { ...c, is_muted: muted } : c)))}
          onLeft={() => { setInfoOpen(false); setOpenId(null); setMessages([]); loadList(); }}
        />
      ) : null}
    </Flex>
  );
};

export default ChatPage;
