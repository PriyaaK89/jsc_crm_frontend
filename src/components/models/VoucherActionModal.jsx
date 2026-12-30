// NEW (29 Dec 2026): Reactivate a cancelled voucher / Delete a voucher permanently.
//   mode="reactivate": GET /vouchers/:type/:id/reactivate-preview, POST .../reactivate { reason }
//   mode="delete":     GET /vouchers/:type/:id/delete-preview,     POST .../delete     { reason }
// The server checks everything again inside one transaction; this dialog only shows the preview,
// the blockers, and asks for a reason and a confirmation.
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

const money = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const label = (t) => String(t || "").replace(/_/g, " ");
const LINK_LABEL = {
  RECEIPT: "Receipt",
  PAYMENT: "Payment",
  CREDIT_NOTE: "Credit Note",
  DEBIT_NOTE: "Debit Note",
  JOURNAL: "Journal",
  ABS_ADVANCE: "ABS advance (booking)",
  ABS_PAYMENT: "ABS advance payment (booking)",
  BILL_ADJUSTED: "Adjustment on bill",
  STOCK: "Stock",
  BILL_PENDING: "Bill",
  ADR_USED: "Additional discount",
  LEGACY_FIXED: "Old cancellation",
};
const blockerText = (b) => {
  if (b.type === "BILL_PENDING") return `only ${money(b.amount)} pending now (${money(b.needed)} needed)`;
  if (b.type === "ADR_USED") return `only ${b.amount} free (${b.needed} needed)`;
  if (b.type === "STOCK") return `would be ${b.amount}`;
  if (b.type === "LEGACY_FIXED") return "cancelled before Dec 2026 and cleaned up by DV2: enter it again instead";
  return money(b.amount);
};

const TEXT = {
  reactivate: {
    title: "Reactivate Voucher",
    button: "Reactivate Voucher",
    color: "green",
    previewPath: "reactivate-preview",
    postPath: "reactivate",
    ok: "can_reactivate",
    blockers: "blockers",
    blockedTitle: "This voucher cannot be reactivated now.",
    confirm: "I want to reactivate this voucher",
    placeholder: "e.g. Cancelled by mistake / cheque cleared",
  },
  delete: {
    title: "Delete Voucher Permanently",
    button: "Delete Permanently",
    color: "red",
    previewPath: "delete-preview",
    postPath: "delete",
    ok: "can_delete",
    blockers: "linked",
    blockedTitle: "This voucher cannot be deleted yet.",
    confirm: "I understand this voucher is removed permanently",
    placeholder: "e.g. Entered in the wrong year / test entry",
  },
};

const VoucherActionModal = ({ isOpen, onClose, mode = "reactivate", transactionType, referenceId, voucherNo, onSuccess }) => {
  const T = TEXT[mode] || TEXT.reactivate;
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
    API.get(`${API_ENDPOINTS.VOUCHER_CANCEL_BASE}/${transactionType}/${referenceId}/${T.previewPath}`)
      .then((res) => setPreview(res?.data?.data || null))
      .catch((err) => setLoadError(err?.response?.data?.message || "Could not load the voucher"))
      .finally(() => setLoading(false));
  }, [isOpen, transactionType, referenceId, T.previewPath]);

  const submit = async () => {
    setSaving(true);
    try {
      const res = await API.post(`${API_ENDPOINTS.VOUCHER_CANCEL_BASE}/${transactionType}/${referenceId}/${T.postPath}`, { reason: reason.trim() });
      toast({ status: "success", title: res?.data?.message || "Done", duration: 4000, isClosable: true });
      onClose();
      onSuccess?.();
    } catch (err) {
      const d = err?.response?.data || {};
      if (Array.isArray(d.linked)) setPreview((p) => (p ? { ...p, [T.ok]: false, [T.blockers]: d.linked } : p));
      toast({ status: "error", title: "Not done", description: d.message || "Something went wrong.", duration: 7000, isClosable: true });
    } finally {
      setSaving(false);
    }
  };

  const p = preview;
  const can = !!(p && p[T.ok]);
  const blockers = (p && p[T.blockers]) || [];
  const canSubmit = can && reason.trim().length >= 3 && confirmed && !saving;

  return (
    <Modal isOpen={isOpen} onClose={saving ? () => {} : onClose} size="lg" isCentered>
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>
          {T.title}
          <Text fontSize="sm" fontWeight="500" color="text.secondary" mt={1}>
            {label(transactionType)} {p?.voucher_no || voucherNo || `#${referenceId}`}
          </Text>
        </ModalHeader>
        <ModalCloseButton isDisabled={saving} />
        <ModalBody>
          {loading && <Flex justify="center" py={8}><Spinner /></Flex>}
          {!loading && loadError && (
            <Alert status="error" borderRadius="md"><AlertIcon /><AlertDescription>{loadError}</AlertDescription></Alert>
          )}
          {!loading && p && (
            <Stack spacing={4}>
              <Box border="1px solid" borderColor="border.subtle" borderRadius="md" p={3} bg="surface.subtle">
                <Flex justify="space-between" gap={3} wrap="wrap" fontSize="sm">
                  <Text><b>Date:</b> {p.voucher_date || "—"}</Text>
                  <Text><b>Amount:</b> {money(p.amount)}</Text>
                  <Text>
                    <b>Status:</b>{" "}
                    <Badge colorScheme={p.is_cancelled ? "red" : "green"}>{p.is_cancelled ? "CANCELLED" : "ACTIVE"}</Badge>
                  </Text>
                </Flex>
              </Box>

              {p.problem && (
                <Alert status="warning" borderRadius="md"><AlertIcon /><AlertDescription fontSize="sm">{p.problem}</AlertDescription></Alert>
              )}

              {!can && blockers.length > 0 && (
                <Alert status="error" borderRadius="md" alignItems="flex-start">
                  <AlertIcon />
                  <Box fontSize="sm">
                    <Text fontWeight="700" mb={2}>{T.blockedTitle}</Text>
                    <Stack spacing={1}>
                      {blockers.map((b) => (
                        <Flex key={`${b.type}-${b.id}`} gap={2} align="center" wrap="wrap">
                          <Badge colorScheme="red" variant="subtle">{LINK_LABEL[b.type] || label(b.type)}</Badge>
                          <Text fontWeight="600">{b.voucher_no}</Text>
                          <Text color="text.secondary">{blockerText(b)}</Text>
                        </Flex>
                      ))}
                    </Stack>
                  </Box>
                </Alert>
              )}

              {can && mode === "reactivate" && (
                <Box fontSize="sm" color="text.secondary">
                  <Text mb={1}>Reactivating:</Text>
                  <Stack spacing={0.5} pl={3}>
                    <Text>• puts the voucher back to its original status;</Text>
                    <Text>• its ledger entries count again (the same entries — nothing is posted twice);</Text>
                    <Text>• its stock, target achievement and incentive count again;</Text>
                    {(p.bills_back || []).map((b, i) => (
                      <Text key={`${b.reference_no}-${i}`}>• takes {money(b.amount)} off bill {b.reference_no || ""} again;</Text>
                    ))}
                    {p.adr_back > 0 && <Text>• uses its additional discount again;</Text>}
                    <Text>• keeps the cancellation in the history.</Text>
                  </Stack>
                </Box>
              )}

              {can && mode === "delete" && (
                <Box fontSize="sm" color="text.secondary">
                  <Text mb={1}>Deleting permanently:</Text>
                  <Stack spacing={0.5} pl={3}>
                    <Text>• removes the voucher, its items, bills, ledger and stock entries;</Text>
                    {(p.restores || []).map((r) => (
                      <Text key={`${r.bill}-${r.id}`}>• gives {money(r.amount)} back to {r.bill} {r.reference_no || `#${r.id}`};</Text>
                    ))}
                    <Text>• keeps a full copy in the audit log (who, when, why);</Text>
                    <Text>
                      • {p.number_reusable
                        ? `its number ${p.voucher_no || ""} will be given to the next voucher of this type;`
                        : "its number stays unused (a later voucher already exists);"}
                    </Text>
                    <Text fontWeight="700" color="red.500">• cannot be undone.</Text>
                  </Stack>
                </Box>
              )}

              {can && (
                <>
                  <Box>
                    <Text fontSize="sm" fontWeight="600" mb={1}>Reason *</Text>
                    <Textarea
                      value={reason}
                      onChange={(e) => setReason(e.target.value.slice(0, 500))}
                      placeholder={T.placeholder}
                      rows={3}
                      data-testid="voucher-action-reason"
                    />
                    <Text fontSize="xs" color="text.muted" mt={1}>{reason.trim().length}/500 · at least 3 characters</Text>
                  </Box>
                  <Checkbox isChecked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} colorScheme={T.color} data-testid="voucher-action-confirm">
                    <Text fontSize="sm">{T.confirm}</Text>
                  </Checkbox>
                </>
              )}
            </Stack>
          )}
        </ModalBody>
        <ModalFooter gap={2}>
          <Button variant="ghost" onClick={onClose} isDisabled={saving}>Close</Button>
          {can && (
            <Button colorScheme={T.color} onClick={submit} isLoading={saving} isDisabled={!canSubmit} data-testid="voucher-action-submit">
              {T.button}
            </Button>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default VoucherActionModal;
