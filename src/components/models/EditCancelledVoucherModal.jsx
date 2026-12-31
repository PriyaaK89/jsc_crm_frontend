// NEW (31 Dec 2026): edit the details of a CANCELLED voucher (EDIT_CANCELLED_VOUCHER).
//   GET  /vouchers/:type/:id/edit-details   fields, lines, current values, edit history
//   POST /vouchers/:type/:id/edit-details   { reason, changes: { field: value }, lines: [{ id, field: value }] }
// Only details can change (date, narration, references, transport / consignee, cheque no. / bank on
// lines): never an amount, ledger, item or stock. The voucher stays cancelled; Reactivate brings it
// back later with these details. The server checks everything again inside one transaction.
// NEW (31 Dec 2026): "Full edit…" opens the voucher's own form to change amounts, ledgers, items, stock and
// extra ledgers too (hook/useVoucherFullEdit.js); its history entries are shown here as well.
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  Divider,
  Flex,
  FormControl,
  FormLabel,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  SimpleGrid,
  Spinner,
  Stack,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Text,
  Textarea,
  useToast,
} from "@chakra-ui/react";
import { useEffect, useMemo, useState } from "react";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { openFullEdit } from "../../utils/voucherEditMappers"; // NEW (31 Dec 2026)

const money = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const label = (t) => String(t || "").replace(/_/g, " ");
const norm = (v) => (v === null || v === undefined ? "" : String(v).replace(/\r\n/g, "\n").trim());
const when = (v) => {
  if (!v) return "";
  const d = new Date(String(v).includes("T") ? v : String(v).replace(" ", "T"));
  return Number.isNaN(d.getTime())
    ? String(v)
    : d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};
const show = (v) => (v === null || v === undefined || v === "" ? "—" : String(v));

const Field = ({ f, value, onChange, changed }) => (
  <FormControl gridColumn={f.kind === "textarea" ? { md: "span 2" } : undefined}>
    <FormLabel fontSize="sm" mb={1}>
      {f.label} {changed && <Badge ml={1} colorScheme="orange" variant="subtle" fontSize="0.65em">changed</Badge>}
    </FormLabel>
    {f.kind === "textarea" ? (
      <Textarea size="sm" rows={2} value={value} maxLength={f.max} onChange={(e) => onChange(e.target.value)} />
    ) : (
      <Input size="sm" type={f.kind === "date" ? "date" : "text"} value={value} maxLength={f.kind === "date" ? undefined : f.max}
        onChange={(e) => onChange(e.target.value)} />
    )}
  </FormControl>
);

const EditCancelledVoucherModal = ({ isOpen, onClose, transactionType, referenceId, voucherNo, onSuccess }) => {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [values, setValues] = useState({});
  const [lineValues, setLineValues] = useState({});
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const url = `${API_ENDPOINTS.VOUCHER_CANCEL_BASE}/${transactionType}/${referenceId}/edit-details`;

  const load = () => {
    setLoading(true);
    setLoadError("");
    API.get(url)
      .then((res) => {
        const d = res?.data?.data || null;
        setForm(d);
        setValues(Object.fromEntries((d?.fields || []).map((f) => [f.key, f.value ?? ""])));
        setLineValues(Object.fromEntries((d?.lines || []).map((l) => [l.id, Object.fromEntries(l.fields.map((f) => [f.key, f.value ?? ""]))])));
      })
      .catch((err) => setLoadError(err?.response?.data?.message || "Could not load the voucher"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!isOpen || !transactionType || !referenceId) return;
    setForm(null);
    setReason("");
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, transactionType, referenceId]);

  // only what really changed is sent
  const { changes, lines, count } = useMemo(() => {
    const ch = {};
    for (const f of form?.fields || []) {
      if (norm(values[f.key]) !== norm(f.value)) ch[f.key] = values[f.key];
    }
    const ls = [];
    for (const l of form?.lines || []) {
      const one = {};
      for (const f of l.fields) {
        const v = (lineValues[l.id] || {})[f.key];
        if (norm(v) !== norm(f.value)) one[f.key] = v;
      }
      if (Object.keys(one).length) ls.push({ id: l.id, ...one });
    }
    return { changes: ch, lines: ls, count: Object.keys(ch).length + ls.reduce((n, l) => n + Object.keys(l).length - 1, 0) };
  }, [form, values, lineValues]);

  const dateField = (form?.fields || []).find((f) => f.kind === "date");
  const dateMissing = dateField && !norm(values[dateField.key]);
  const canSave = !!form?.can_edit && count > 0 && reason.trim().length >= 3 && !dateMissing && !saving;

  const submit = async () => {
    setSaving(true);
    try {
      const res = await API.post(url, { reason: reason.trim(), changes, lines });
      toast({ status: "success", title: res?.data?.message || "Saved", duration: 5000, isClosable: true });
      onClose();
      onSuccess?.();
    } catch (err) {
      const d = err?.response?.data || {};
      toast({ status: "error", title: "Not saved", description: d.message || "Something went wrong.", duration: 7000, isClosable: true });
    } finally {
      setSaving(false);
    }
  };

  const p = form;
  const history = p?.history || [];

  return (
    <Modal isOpen={isOpen} onClose={saving ? () => {} : onClose} size="3xl" scrollBehavior="inside" isCentered>
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>
          {p && !p.is_cancelled ? "Edit Voucher" : "Edit Cancelled Voucher"}{/* CHANGED (31 Dec 2026): active vouchers too */}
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
            <Tabs size="sm" colorScheme="green" variant="enclosed">
              <TabList>
                <Tab>Details</Tab>
                <Tab>History {history.length > 0 && <Badge ml={2} colorScheme="gray">{history.length}</Badge>}</Tab>
              </TabList>
              <TabPanels>
                <TabPanel px={0}>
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

                    {p.can_edit && (
                      <>
                        <Alert status="info" borderRadius="md" alignItems="flex-start">
                          <AlertIcon />
                          {p.is_cancelled ? (
                          <AlertDescription fontSize="sm">
                            Amounts, ledgers, items and stock cannot be changed here. The voucher stays <b>cancelled</b>.
                            When you <b>Reactivate</b> it, the same ledger entries count again with these details. Nothing is posted twice.
                            A new date must be in the same financial year. The ledger and stock entries and the bill's due date move with it.
                          </AlertDescription>
                          ) : (
                          /* NEW (31 Dec 2026): an active voucher */
                          <AlertDescription fontSize="sm">
                            The voucher stays <b>active</b>. Amounts, ledgers, items and stock are not changed here (use <b>Full edit…</b> for those).
                            A new date must be in the same financial year. The ledger and stock entries and the bill's due date move with it at once.
                          </AlertDescription>
                          )}
                        </Alert>

                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                          {p.fields.map((f) => (
                            <Field key={f.key} f={f} value={values[f.key] ?? ""} changed={norm(values[f.key]) !== norm(f.value)}
                              onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))} />
                          ))}
                        </SimpleGrid>

                        {p.lines.length > 0 && (
                          <Box>
                            <Divider mb={3} />
                            <Text fontSize="sm" fontWeight="700" mb={2}>Lines</Text>
                            <Stack spacing={3}>
                              {p.lines.map((l) => (
                                <Box key={l.id} border="1px solid" borderColor="border.subtle" borderRadius="md" p={3}>
                                  <Flex justify="space-between" fontSize="sm" mb={2} gap={2} wrap="wrap">
                                    <Text fontWeight="600">{l.ledger_name}</Text>
                                    <Text color="text.secondary">{l.entry_type ? `${l.entry_type} · ` : ""}{money(l.amount)}</Text>
                                  </Flex>
                                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                                    {l.fields.map((f) => (
                                      <Field key={f.key} f={f} value={(lineValues[l.id] || {})[f.key] ?? ""}
                                        changed={norm((lineValues[l.id] || {})[f.key]) !== norm(f.value)}
                                        onChange={(v) => setLineValues((s) => ({ ...s, [l.id]: { ...(s[l.id] || {}), [f.key]: v } }))} />
                                    ))}
                                  </SimpleGrid>
                                </Box>
                              ))}
                            </Stack>
                          </Box>
                        )}

                        {dateMissing && (
                          <Alert status="error" borderRadius="md"><AlertIcon /><AlertDescription fontSize="sm">The voucher date cannot be empty.</AlertDescription></Alert>
                        )}

                        <Box>
                          <Text fontSize="sm" fontWeight="600" mb={1}>Reason for the change *</Text>
                          <Textarea value={reason} onChange={(e) => setReason(e.target.value.slice(0, 500))}
                            placeholder="e.g. Wrong date typed / cheque number corrected" rows={2} data-testid="voucher-edit-reason" />
                          <Text fontSize="xs" color="text.muted" mt={1}>
                            {reason.trim().length}/500 · at least 3 characters · {count} {count === 1 ? "change" : "changes"}
                          </Text>
                        </Box>
                      </>
                    )}
                  </Stack>
                </TabPanel>

                <TabPanel px={0}>
                  {history.length === 0 ? (
                    <Text fontSize="sm" color="text.secondary" py={4}>No edits yet.</Text>
                  ) : (
                    <Stack spacing={3}>
                      {history.map((h) => (
                        <Box key={h.id} border="1px solid" borderColor="border.subtle" borderRadius="md" p={3} fontSize="sm">
                          <Flex justify="space-between" gap={2} wrap="wrap" mb={1}>
                            <Text fontWeight="700">{h.edited_by_name || (h.edited_by ? `User #${h.edited_by}` : "—")}</Text>
                            <Text color="text.secondary">{when(h.edited_at)}</Text>
                          </Flex>
                          <Text color="text.secondary" mb={2}>Reason: {h.reason}</Text>
                          <Stack spacing={0.5}>
                            {(h.changes || []).map((c, i) => (
                              <Text key={`c${i}`}>• <b>{c.label}</b>: {show(c.from)} → {show(c.to)}</Text>
                            ))}
                            {(h.lines || []).map((c, i) => (
                              <Text key={`l${i}`}>• <b>{c.label}</b> ({c.ledger_name || `line #${c.line_id}`}): {show(c.from)} → {show(c.to)}</Text>
                            ))}
                            {h.effects?.ledger_rows_redated > 0 && (
                              <Text color="text.secondary">• {h.effects.ledger_rows_redated} ledger entries{h.effects.stock_rows_redated ? ` and ${h.effects.stock_rows_redated} stock entries` : ""} moved to the new date</Text>
                            )}
                            {/* NEW (31 Dec 2026): full edit (items, ledgers, amounts re-entered on the voucher's form) */}
                            {h.effects?.kind === "FULL" && (
                              <>
                                <Text color="text.secondary">• Full edit: items, ledgers and amounts entered again on the voucher form</Text>
                                {String(h.effects.amount_before ?? "") !== String(h.effects.amount_after ?? "") && (
                                  <Text color="text.secondary">• Amount {show(h.effects.amount_before)} → {show(h.effects.amount_after)}</Text>
                                )}
                                <Text color="text.secondary">• Ledger entries {(h.effects.ledger_before || []).length} → {(h.effects.ledger_after || []).length}</Text>
                                {(h.effects.bills || []).map((b) => (
                                  <Text key={`fb${b.id}`} color="text.secondary">
                                    • Bill {b.reference_no || `#${b.id}`}{b.removed ? " removed" : ` now ${show(b.bill_amount)}`}
                                  </Text>
                                ))}
                              </>
                            )}
                            {h.effects?.kind !== "FULL" && (h.effects?.bills || []).map((b) => (
                              <Text key={`b${b.id}`} color="text.secondary">
                                • Bill {b.from?.reference_no || `#${b.id}`}
                                {b.to?.reference_no ? ` renamed to ${b.to.reference_no}` : ""}
                                {b.to?.due_date ? `${b.to?.reference_no ? "," : ""} due date ${b.from?.due_date || "—"} → ${b.to.due_date}` : ""}
                              </Text>
                            ))}
                          </Stack>
                        </Box>
                      ))}
                    </Stack>
                  )}
                </TabPanel>
              </TabPanels>
            </Tabs>
          )}
        </ModalBody>
        <ModalFooter gap={2}>
          <Button variant="ghost" onClick={onClose} isDisabled={saving}>Close</Button>
          {/* NEW (31 Dec 2026): amounts, ledgers, items, stock, extra ledgers -> the voucher's own form */}
          {p?.can_edit && (
            <Button variant="outline" colorScheme="purple" isDisabled={saving} data-testid="voucher-full-edit-open"
              onClick={() => { openFullEdit(transactionType, referenceId); onClose(); }}>
              Full edit…
            </Button>
          )}
          {p?.can_edit && (
            <Button colorScheme="green" onClick={submit} isLoading={saving} isDisabled={!canSave} data-testid="voucher-edit-submit">
              Save changes
            </Button>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default EditCancelledVoucherModal;
