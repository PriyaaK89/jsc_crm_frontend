// NEW (Dec 2026): Tally-like voucher cancellation dialog.
// Opens with a preview from the server (GET /vouchers/:type/:id/cancel-preview):
//  - linked vouchers (receipts, credit notes, payments, journals, ABS advances, stock) -> the voucher
//    cannot be cancelled yet; the list says what to cancel first
//  - otherwise: what will happen (bills that get their amount back) + a required reason
// Cancel = POST /vouchers/:type/:id/cancel { reason }. The voucher is never deleted.
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  Checkbox,
  Flex,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Spinner,
  Stack,
  Text,
  Textarea,
  useToast,
} from "@chakra-ui/react";
import { useEffect, useState } from "react";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";

const LINK_LABEL = {
  RECEIPT: "Receipt",
  PAYMENT: "Payment",
  CREDIT_NOTE: "Credit Note",
  DEBIT_NOTE: "Debit Note",
  JOURNAL: "Journal",
  ABS_ADVANCE: "ABS advance (booking)",
  ABS_PAYMENT: "ABS advance payment (booking)",
  BILL_ADJUSTED: "Adjustment on bill",
  STOCK: "Stock would go below zero",
};
const money = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const label = (t) => String(t || "").replace(/_/g, " ");

const CancelVoucherModal = ({ isOpen, onClose, transactionType, referenceId, voucherNo, onSuccess }) => {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !transactionType || !referenceId) return;
    setPreview(null);
    setLoadError("");
    setReason("");
    setConfirmed(false);
    setLoading(true);
    API.get(`${API_ENDPOINTS.VOUCHER_CANCEL_BASE}/${transactionType}/${referenceId}/cancel-preview`)
      .then((res) => setPreview(res?.data?.data || null))
      .catch((err) => setLoadError(err?.response?.data?.message || "Could not load the voucher"))
      .finally(() => setLoading(false));
  }, [isOpen, transactionType, referenceId]);

  const submit = async () => {
    setSaving(true);
    try {
      const res = await API.post(`${API_ENDPOINTS.VOUCHER_CANCEL_BASE}/${transactionType}/${referenceId}/cancel`, { reason: reason.trim() });
      toast({ status: "success", title: res?.data?.message || "Voucher cancelled", duration: 3500, isClosable: true });
      onClose();
      onSuccess?.();
    } catch (err) {
      const d = err?.response?.data || {};
      if (d.code === "LINKED_VOUCHERS" && Array.isArray(d.linked)) {
        setPreview((p) => (p ? { ...p, can_cancel: false, linked: d.linked } : p));
      }
      toast({ status: "error", title: "Voucher not cancelled", description: d.message || "Something went wrong.", duration: 6000, isClosable: true });
    } finally {
      setSaving(false);
    }
  };

  const p = preview;
  const blocked = p && !p.is_cancelled && !p.can_cancel;
  const canSubmit = p && p.can_cancel && reason.trim().length >= 3 && confirmed && !saving;

  return (
    <Modal isOpen={isOpen} onClose={saving ? () => {} : onClose} size="lg" isCentered>
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>
          Cancel Voucher
          <Text fontSize="sm" fontWeight="500" color="text.secondary" mt={1}>
            {label(transactionType)} {p?.voucher_no || voucherNo || `#${referenceId}`}
          </Text>
        </ModalHeader>
        <ModalCloseButton isDisabled={saving} />
        <ModalBody>
          {loading && (
            <Flex justify="center" py={8}><Spinner /></Flex>
          )}
          {!loading && loadError && (
            <Alert status="error" borderRadius="md"><AlertIcon /><AlertDescription>{loadError}</AlertDescription></Alert>
          )}
          {!loading && p && (
            <Stack spacing={4}>
              <Box border="1px solid" borderColor="border.subtle" borderRadius="md" p={3} bg="surface.subtle">
                <Flex justify="space-between" gap={3} wrap="wrap" fontSize="sm">
                  <Text><b>Date:</b> {p.voucher_date || "—"}</Text>
                  <Text><b>Amount:</b> {money(p.amount)}</Text>
                  <Text><b>Ledger entries:</b> {p.ledger_entries}</Text>
                </Flex>
              </Box>

              {p.is_cancelled && (
                <Alert status="info" borderRadius="md" alignItems="flex-start">
                  <AlertIcon />
                  <AlertDescription fontSize="sm">
                    Already cancelled
                    {p.cancellation?.cancelled_by_name ? ` by ${p.cancellation.cancelled_by_name}` : ""}
                    {p.cancellation?.cancelled_at ? ` on ${String(p.cancellation.cancelled_at).slice(0, 16).replace("T", " ")}` : ""}
                    {p.cancellation?.reason ? ` — ${p.cancellation.reason}` : ""}.
                  </AlertDescription>
                </Alert>
              )}

              {p.problem && (
                <Alert status="warning" borderRadius="md"><AlertIcon /><AlertDescription fontSize="sm">{p.problem}</AlertDescription></Alert>
              )}

              {blocked && (p.linked || []).length > 0 && (
                <Alert status="error" borderRadius="md" alignItems="flex-start">
                  <AlertIcon />
                  <Box fontSize="sm">
                    <Text fontWeight="700" mb={1}>This voucher cannot be cancelled yet.</Text>
                    <Text mb={2}>
                      {p.linked.some((l) => l.type === "STOCK")
                        ? "Cancelling it would leave the stock below zero:"
                        : "These linked entries depend on it. Cancel them first:"}
                    </Text>
                    <Stack spacing={1}>
                      {p.linked.map((l) => (
                        <Flex key={`${l.type}-${l.id}`} gap={2} align="center" wrap="wrap">
                          <Badge colorScheme="red" variant="subtle">{LINK_LABEL[l.type] || label(l.type)}</Badge>
                          <Text fontWeight="600">{l.voucher_no}</Text>
                          <Text color="text.secondary">{l.type === "STOCK" ? `would be ${l.amount}` : money(l.amount)}</Text>
                        </Flex>
                      ))}
                    </Stack>
                  </Box>
                </Alert>
              )}

              {p.can_cancel && (
                <>
                  <Box fontSize="sm" color="text.secondary">
                    <Text mb={1}>Cancelling (like Tally):</Text>
                    <Stack spacing={0.5} pl={3}>
                      <Text>• keeps the voucher and marks it <b>CANCELLED</b> — nothing is deleted;</Text>
                      <Text>• removes its ledger entries from every balance and report;</Text>
                      <Text>• removes it from stock, target achievements and incentives;</Text>
                      {(p.restores || []).map((r) => (
                        <Text key={`${r.bill}-${r.id}`}>• gives {money(r.amount)} back to {r.bill} {r.reference_no || `#${r.id}`};</Text>
                      ))}
                      <Text>• cannot be undone (enter the voucher again if needed).</Text>
                    </Stack>
                  </Box>
                  <Box>
                    <Text fontSize="sm" fontWeight="600" mb={1}>Reason for cancelling *</Text>
                    <Textarea
                      value={reason}
                      onChange={(e) => setReason(e.target.value.slice(0, 500))}
                      placeholder="e.g. Wrong party selected / duplicate entry / cheque returned"
                      rows={3}
                      data-testid="cancel-reason"
                    />
                    <Text fontSize="xs" color="text.muted" mt={1}>{reason.trim().length}/500 · at least 3 characters</Text>
                  </Box>
                  <Checkbox isChecked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} colorScheme="red" data-testid="cancel-confirm">
                    <Text fontSize="sm">I want to cancel this voucher</Text>
                  </Checkbox>
                </>
              )}
            </Stack>
          )}
        </ModalBody>
        <ModalFooter gap={2}>
          <Button variant="ghost" onClick={onClose} isDisabled={saving}>Close</Button>
          {p && p.can_cancel && (
            <Button colorScheme="red" onClick={submit} isLoading={saving} isDisabled={!canSubmit} data-testid="cancel-submit">
              Cancel Voucher
            </Button>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default CancelVoucherModal;
