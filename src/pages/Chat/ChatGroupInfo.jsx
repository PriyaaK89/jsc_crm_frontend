// pages/Chat/ChatGroupInfo.jsx — NEW (Package B, Dec 2026)
// Conversation info panel: members, mute, and for groups rename / add / remove members,
// make admin and leave. Every action calls the existing chat API, which checks that you are
// a member (and a group admin where needed); the APK sees the same changes at once.
import React, { useEffect, useState } from "react";
import {
  Avatar, Badge, Box, Button, Divider, Drawer, DrawerBody, DrawerCloseButton, DrawerContent,
  DrawerHeader, DrawerOverlay, Flex, HStack, Input, Spinner, Switch, Text, useToast,
} from "@chakra-ui/react";
import { AsyncButton } from "../../components/common/AsyncButton"; // NEW (Package F): spinner + no double click
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import ChatContactPicker from "./ChatContactPicker";

const ChatGroupInfo = ({ isOpen, onClose, conversationId, myId, isMuted, onMuteChanged, onLeft, reloadKey }) => {
  const toast = useToast();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);

  const notify = (title, status = "success") => toast({ title, status, duration: 3000, isClosable: true });
  const errText = (e, f) => e?.response?.data?.message || f;

  const load = async () => {
    if (!conversationId) return;
    setLoading(true);
    try {
      const res = await API.get(API_ENDPOINTS.chat_conversation(conversationId));
      setDetail(res?.data?.data || null);
      setName(res?.data?.data?.name || "");
    } catch (e) {
      notify(errText(e, "Could not load details"), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, conversationId, reloadKey]);

  const isGroup = detail?.type === "GROUP";
  const me = detail?.members?.find((m) => m.user_id === myId);
  const iAmAdmin = me?.role === "ADMIN";

  const run = async (fn, okText, failText) => {
    setBusy(true);
    try {
      await fn();
      if (okText) notify(okText);
      await load();
    } catch (e) {
      notify(errText(e, failText), "error");
    } finally {
      setBusy(false);
    }
  };

  const rename = () => run(
    () => API.put(API_ENDPOINTS.chat_group(conversationId), { name: name.trim() }),
    "Group name updated", "Could not rename the group",
  );
  const removeMember = (uid) => run(
    () => API.delete(API_ENDPOINTS.chat_group_member(conversationId, uid)),
    "Member removed", "Could not remove the member",
  );
  const setRole = (uid, role) => run(
    () => API.put(API_ENDPOINTS.chat_group_member_role(conversationId, uid), { role }),
    role === "ADMIN" ? "Made group admin" : "Admin role removed", "Could not change the role",
  );
  const addMembers = (users) => {
    setPickerOpen(false);
    run(
      () => API.post(API_ENDPOINTS.chat_group_members(conversationId), { user_ids: users.map((u) => u.user_id) }),
      "Members added", "Could not add members",
    );
  };
  const leave = async () => {
    if (!window.confirm("Leave this group? You will stop receiving its messages.")) return;
    setBusy(true);
    try {
      await API.post(API_ENDPOINTS.chat_group_leave(conversationId));
      notify("You left the group");
      onLeft?.();
    } catch (e) {
      notify(errText(e, "Could not leave the group"), "error");
    } finally {
      setBusy(false);
    }
  };
  const toggleMute = async (muted) => {
    try {
      await API.post(API_ENDPOINTS.chat_mute(conversationId), { muted });
      onMuteChanged?.(muted);
    } catch (e) {
      notify(errText(e, "Could not change notifications"), "error");
    }
  };

  return (
    <Drawer isOpen={isOpen} onClose={onClose} placement="right" size="sm">
      <DrawerOverlay />
      <DrawerContent>
        <DrawerCloseButton />
        <DrawerHeader fontSize="16px">{isGroup ? "Group info" : "Chat info"}</DrawerHeader>
        <DrawerBody>
          {loading && !detail ? <Flex justify="center" py={6}><Spinner /></Flex> : null}
          {detail ? (
            <>
              <Flex direction="column" align="center" mb={4}>
                <Avatar size="lg" name={isGroup ? detail.name : (detail.members.find((m) => m.user_id !== myId) || {}).name}
                  src={detail.icon_url || undefined} mb={2} />
                {isGroup ? (
                  iAmAdmin ? (
                    <HStack w="100%">
                      <Input size="sm" value={name} maxLength={150} onChange={(e) => setName(e.target.value)} />
                      <Button size="sm" onClick={rename} isDisabled={busy || !name.trim() || name.trim() === detail.name}>Save</Button>
                    </HStack>
                  ) : <Text fontWeight="700">{detail.name}</Text>
                ) : null}
                {detail.description ? <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)" mt={1}>{detail.description}</Text> : null}
              </Flex>

              <Flex justify="space-between" align="center" mb={3}>
                <Text fontSize="14px">Mute notifications</Text>
                <Switch isChecked={!!isMuted} onChange={(e) => toggleMute(e.target.checked)} />
              </Flex>
              <Divider mb={3} />

              <Flex justify="space-between" align="center" mb={2}>
                <Text fontWeight="600" fontSize="14px">{detail.members.length} member{detail.members.length === 1 ? "" : "s"}</Text>
                {isGroup && iAmAdmin ? (
                  <Button size="xs" colorScheme="blue" variant="outline" onClick={() => setPickerOpen(true)} isDisabled={busy}>
                    Add members
                  </Button>
                ) : null}
              </Flex>
              {detail.members.map((m) => (
                <Flex key={m.user_id} align="center" gap={3} py={2} borderBottom="1px solid var(--chakra-colors-dkbd-hf0f0f0)">
                  <Box position="relative">
                    <Avatar size="sm" name={m.name} src={m.avatar_url || undefined} />
                    {m.is_online ? <Box position="absolute" bottom="0" right="0" w="8px" h="8px" borderRadius="full" bg="green.400" border="1px solid white" /> : null}
                  </Box>
                  <Box flex="1" minW={0}>
                    <Text fontSize="13px" fontWeight="600" noOfLines={1}>{m.user_id === myId ? `${m.name} (You)` : m.name}</Text>
                    <Text fontSize="11px" color="gray.500" noOfLines={1}>{m.job_role || ""}</Text>
                  </Box>
                  {m.role === "ADMIN" && isGroup ? <Badge colorScheme="green" fontSize="10px">Admin</Badge> : null}
                  {isGroup && iAmAdmin && m.user_id !== myId ? (
                    <HStack spacing={1}>
                      <Button size="xs" variant="ghost" isDisabled={busy}
                        onClick={() => setRole(m.user_id, m.role === "ADMIN" ? "MEMBER" : "ADMIN")}>
                        {m.role === "ADMIN" ? "Remove admin" : "Make admin"}
                      </Button>
                      <Button size="xs" variant="ghost" colorScheme="red" isDisabled={busy}
                        onClick={() => removeMember(m.user_id)}>
                        Remove
                      </Button>
                    </HStack>
                  ) : null}
                </Flex>
              ))}

              {isGroup ? (
                <AsyncButton mt={5} w="100%" size="sm" colorScheme="red" variant="outline" onClick={leave} isDisabled={busy}>
                  Leave group
                </AsyncButton>
              ) : null}
            </>
          ) : null}
        </DrawerBody>
      </DrawerContent>
      <ChatContactPicker
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        multi
        title="Add members"
        confirmLabel="Add"
        excludeIds={(detail?.members || []).map((m) => m.user_id)}
        onPick={addMembers}
      />
    </Drawer>
  );
};

export default ChatGroupInfo;
