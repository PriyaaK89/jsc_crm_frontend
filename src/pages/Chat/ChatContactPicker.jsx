// pages/Chat/ChatContactPicker.jsx — NEW (Package B, Dec 2026)
// Pick people from GET /chat/contacts (the server decides who you may message: your team and
// reporting line, or everyone with chat_message_anyone / Admin). Used for "New chat" (one
// person) and "Add members" (several).
import React, { useEffect, useRef, useState } from "react";
import {
  Avatar, Badge, Box, Button, Checkbox, Flex, HStack, Input, Modal, ModalBody, ModalCloseButton,
  ModalContent, ModalFooter, ModalHeader, ModalOverlay, Select, Spinner, Text,
} from "@chakra-ui/react";
import { AsyncButton } from "../../components/common/AsyncButton"; // NEW (Package F): spinner + no double click
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";

const PAGE = 30;

const ChatContactPicker = ({ isOpen, onClose, multi = false, title, excludeIds = [], onPick, confirmLabel }) => {
  const [scope, setScope] = useState("all");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [picked, setPicked] = useState([]);
  const seq = useRef(0);

  const load = async (pg, reset) => {
    const mySeq = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const res = await API.get(API_ENDPOINTS.chat_contacts, {
        params: { scope, search: search.trim() || undefined, page: pg, limit: PAGE },
      });
      if (mySeq !== seq.current) return;
      const rows = (res?.data?.data || []).filter((u) => !excludeIds.includes(u.user_id));
      setItems((prev) => (reset ? rows : [...prev, ...rows]));
      setHasMore((res?.data?.data || []).length >= PAGE);
      setPage(pg);
    } catch (e) {
      if (mySeq === seq.current) setError(e?.response?.data?.message || "Could not load contacts");
    } finally {
      if (mySeq === seq.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const t = setTimeout(() => load(1, true), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, scope, search]);

  useEffect(() => {
    if (isOpen) { setPicked([]); setSearch(""); setScope("all"); }
  }, [isOpen]);

  const toggle = (u) => {
    if (!multi) { onPick([u]); return; }
    setPicked((p) => (p.some((x) => x.user_id === u.user_id) ? p.filter((x) => x.user_id !== u.user_id) : [...p, u]));
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md" scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader fontSize="16px">{title || (multi ? "Select people" : "New chat")}</ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          <HStack mb={3} spacing={2}>
            <Input
              size="sm"
              placeholder="Search by name or mobile"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              data-testid="contact-search"
            />
            <Select size="sm" w="150px" value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="all">All</option>
              <option value="team">My Team</option>
              <option value="reporting">Reporting Line</option>
            </Select>
          </HStack>
          {error ? <Text color="red.500" fontSize="13px" mb={2}>{error}</Text> : null}
          {items.map((u) => {
            const on = picked.some((x) => x.user_id === u.user_id);
            return (
              <Flex
                key={u.user_id}
                align="center"
                gap={3}
                p={2}
                borderRadius="md"
                cursor="pointer"
                _hover={{ bg: "gray.50" }}
                bg={on ? "blue.50" : undefined}
                onClick={() => toggle(u)}
                data-testid={`contact-${u.user_id}`}
              >
                {multi ? <Checkbox isChecked={on} pointerEvents="none" /> : null}
                <Avatar size="sm" name={u.name} src={u.avatar_url || undefined} />
                <Box flex="1" minW={0}>
                  <Text fontSize="14px" fontWeight="600" noOfLines={1}>{u.name}</Text>
                  <Text fontSize="12px" color="gray.500" noOfLines={1}>{u.job_role || ""}</Text>
                </Box>
                {u.relation && u.relation !== "Other" ? <Badge fontSize="10px">{u.relation}</Badge> : null}
                {u.is_online ? <Box w="8px" h="8px" borderRadius="full" bg="green.400" /> : null}
              </Flex>
            );
          })}
          {loading ? <Flex justify="center" py={3}><Spinner size="sm" /></Flex> : null}
          {!loading && !items.length && !error ? (
            <Text fontSize="13px" color="gray.500" textAlign="center" py={4}>No people found</Text>
          ) : null}
          {!loading && hasMore ? (
            <Flex justify="center" mt={2}>
              <AsyncButton size="xs" variant="ghost" onClick={() => load(page + 1, false)}>Load more</AsyncButton>
            </Flex>
          ) : null}
        </ModalBody>
        {multi ? (
          <ModalFooter gap={2}>
            <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)" mr="auto">{picked.length} selected</Text>
            <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button size="sm" colorScheme="blue" isDisabled={!picked.length} onClick={() => onPick(picked)} data-testid="contact-confirm">
              {confirmLabel || "Add"}
            </Button>
          </ModalFooter>
        ) : null}
      </ModalContent>
    </Modal>
  );
};

export default ChatContactPicker;
