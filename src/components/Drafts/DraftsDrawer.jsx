// components/Drafts/DraftsDrawer.jsx — NEW (transaction drafts, Dec 2026)
// Side panel on a transaction form listing that type's open drafts (Open / Delete).
import React, { useCallback, useEffect, useState } from "react";
import {
  Drawer, DrawerOverlay, DrawerContent, DrawerHeader, DrawerBody, DrawerCloseButton,
  Box, Text, Flex, Button, Spinner, VStack, HStack, Input,
} from "@chakra-ui/react";
import { useNavigate } from "react-router-dom";
import { listDrafts, draftFormPath, DRAFT_TYPES } from "../../services/transactionDraftApi";
import DeleteDraftDialog from "./DeleteDraftDialog";

const money = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const when = (v) => (v ? new Date(String(v).replace(" ", "T")).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "");

const DraftsDrawer = ({ isOpen, onClose, transactionType, currentDraftId, onCountChange }) => {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [canManageAll, setCanManageAll] = useState(false); // sees other users' drafts

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listDrafts({ transaction_type: transactionType, status: "DRAFT", search, limit: 50 });
      setRows(res?.data?.data || []);
      setCanManageAll(!!res?.data?.can_see_all); // sees other users' drafts (MANAGE_ALL or REVIEW_ALL)
      onCountChange && onCountChange(res?.data?.pagination?.total || 0);
    } catch (e) {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [transactionType, search, onCountChange]);

  useEffect(() => {
    if (isOpen) load();
  }, [isOpen, load]);

  const open = (d) => {
    onClose();
    navigate(draftFormPath(d.transaction_type, d.id));
  };

  return (
    <>
      <Drawer isOpen={isOpen} onClose={onClose} placement="right" size="sm">
        <DrawerOverlay />
        <DrawerContent>
          <DrawerCloseButton />
          <DrawerHeader fontSize="md">{DRAFT_TYPES[transactionType]?.label} drafts</DrawerHeader>
          <DrawerBody>
            <Input size="sm" mb={3} placeholder="Search party, note or draft #" value={search} onChange={(e) => setSearch(e.target.value)} />
            {loading ? (
              <Flex justify="center" py={6}><Spinner /></Flex>
            ) : rows.length === 0 ? (
              <Text fontSize="13px" color="gray.500">No saved drafts.</Text>
            ) : (
              <VStack align="stretch" spacing={2}>
                {rows.map((d) => (
                  <Box key={d.id} border="1px solid" borderColor={String(d.id) === String(currentDraftId) ? "teal.400" : "gray.200"} borderRadius="md" p={2}>
                    <Flex justify="space-between" align="start">
                      <Box>
                        <Text fontSize="13px" fontWeight="600">#{d.id} · {d.party_name || "No party yet"}</Text>
                        <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)">
                          {d.voucher_date || "No date"} · ₹ {money(d.total_amount)}{d.summary ? ` · ${d.summary}` : ""}
                        </Text>
                        <Text fontSize="11px" color="gray.500">Saved {when(d.updated_at)} by {d.updated_by_name || d.created_by_name || "—"}</Text>
                        {canManageAll && d.created_by_name && (
                          <Text fontSize="11px" color="gray.500">Owner: {d.created_by_name}</Text>
                        )}
                      </Box>
                      <HStack spacing={1}>
                        <Button size="xs" colorScheme="teal" onClick={() => open(d)}>Open</Button>
                        {d.can_delete && (
                          <Button size="xs" variant="outline" colorScheme="red" onClick={() => setToDelete(d)}>Delete</Button>
                        )}
                      </HStack>
                    </Flex>
                  </Box>
                ))}
              </VStack>
            )}
          </DrawerBody>
        </DrawerContent>
      </Drawer>
      <DeleteDraftDialog draft={toDelete} onClose={() => setToDelete(null)} onDeleted={() => load()} />
    </>
  );
};

export default DraftsDrawer;
