// components/Ledger/LedgerStatusModal.jsx  — NEW (stock-ledger, Dec 2026)
// Change a ledger's status (Active / Deactivated / Deactivated as Defaulter) with a reason,
// and show who changed it before. Needs the MANAGE_LEDGER_STATUS permission (the backend checks it).
import React, { useEffect, useState } from "react";
import {
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  Button, Select, Textarea, Text, Box, VStack, HStack, Divider, Spinner, useToast,
} from "@chakra-ui/react";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import LedgerStatusBadge from "./LedgerStatusBadge";

const OPTIONS = [
  { value: "ACTIVE", label: "Active" },
  { value: "DEACTIVATED", label: "Deactivate" },
  { value: "DEFAULTER", label: "Deactivate as Defaulter" },
];

const fmt = (d) => (d ? new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "");

const LedgerStatusModal = ({ isOpen, onClose, ledgerId, ledgerName, currentStatus, onChanged }) => {
  const toast = useToast();
  const [status, setStatus] = useState(currentStatus || "ACTIVE");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    if (!isOpen || !ledgerId) return;
    setStatus(currentStatus || "ACTIVE");
    setRemarks("");
    setLoadingHistory(true);
    API.get(API_ENDPOINTS.ledger_status_history(ledgerId))
      .then((r) => setHistory(r?.data?.data?.history || []))
      .catch(() => setHistory([]))
      .finally(() => setLoadingHistory(false));
  }, [isOpen, ledgerId, currentStatus]);

  const needsReason = status !== "ACTIVE";
  const unchanged = status === (currentStatus || "ACTIVE");

  const save = async () => {
    if (unchanged) return;
    if (needsReason && remarks.trim().length < 3) {
      toast({ title: "Please enter the reason", status: "warning", duration: 3000, isClosable: true });
      return;
    }
    try {
      setSaving(true);
      const res = await API.patch(API_ENDPOINTS.ledger_status_change(ledgerId), { status, remarks: remarks.trim(), source: "CRM" });
      toast({ title: res?.data?.message || "Ledger status changed", status: "success", duration: 3000, isClosable: true });
      onChanged && onChanged({ ...(res?.data?.data || {}), ledger_status: status, remarks: remarks.trim() });
      onClose();
    } catch (err) {
      toast({ title: err?.response?.data?.message || "Failed to change the status", status: "error", duration: 4000, isClosable: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg" isCentered>
      <ModalOverlay />
      <ModalContent>
        <ModalHeader fontSize="md">Ledger status — {ledgerName}</ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          <HStack mb={3}>
            <Text fontSize="sm" color="var(--chakra-colors-tx-gray-600)">Current:</Text>
            <LedgerStatusBadge status={currentStatus} />
          </HStack>
          <Text fontSize="sm" mb={1}>New status</Text>
          <Select size="sm" value={status} onChange={(e) => setStatus(e.target.value)} mb={3}>
            {OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
          <Text fontSize="sm" mb={1}>Reason {needsReason ? "(required)" : "(optional)"}</Text>
          <Textarea size="sm" rows={3} value={remarks} maxLength={500} onChange={(e) => setRemarks(e.target.value)}
            placeholder={needsReason ? "Why is this ledger being deactivated?" : "Why is this ledger being activated again?"} />
          {status !== "ACTIVE" && (
            <Box mt={3} p={2} bg="orange.50" borderRadius="md" border="1px solid" borderColor="orange.200">
              <Text fontSize="12px" color="var(--chakra-colors-tx-orange-800)">
                New Sale Orders and resubmissions will be blocked for this ledger. Pending orders, direct sales and
                advance bookings continue with a warning.
              </Text>
            </Box>
          )}
          <Divider my={4} />
          <Text fontSize="sm" fontWeight="600" mb={2}>History</Text>
          {loadingHistory ? <Spinner size="sm" /> : history.length === 0 ? (
            <Text fontSize="12px" color="gray.500">No status changes yet.</Text>
          ) : (
            <VStack align="stretch" spacing={2} maxH="200px" overflowY="auto">
              {history.map((h) => (
                <Box key={h.id} fontSize="12px" borderLeft="3px solid" borderColor="bd.gray.300" pl={2}>
                  <HStack spacing={1} flexWrap="wrap">
                    <Text>{h.from_label || "—"}</Text><Text>→</Text><LedgerStatusBadge status={h.to_status} size="xs" />
                    <Text color="gray.500">· {h.changed_by_name || "System"} · {fmt(h.created_at)} · {h.source}</Text>
                  </HStack>
                  {h.remarks && <Text color="var(--chakra-colors-tx-gray-700)">{h.remarks}</Text>}
                </Box>
              ))}
            </VStack>
          )}
        </ModalBody>
        <ModalFooter>
          <Button size="sm" variant="ghost" mr={2} onClick={onClose}>Cancel</Button>
          <Button size="sm" colorScheme="teal" onClick={save} isLoading={saving} isDisabled={unchanged}>Save status</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default LedgerStatusModal;
