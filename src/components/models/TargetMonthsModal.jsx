// components/models/TargetMonthsModal.jsx — NEW (Target Management, Dec 2026)
// Month-by-month view of one target: planned, carried in, effective target, achieved, pending,
// carried out. For Quarterly / Half-Yearly / Yearly targets, users with UPDATE_TARGET can
// edit any month; the original target amount is never changed.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert, AlertIcon, Badge, Box, Button, Flex, HStack, IconButton, Input, Modal, ModalBody,
  ModalCloseButton, ModalContent, ModalFooter, ModalHeader, ModalOverlay, SimpleGrid, Spinner,
  Table, TableContainer, Tbody, Td, Text, Tfoot, Th, Thead, Tooltip, Tr, useToast
} from "@chakra-ui/react";
import { FiRotateCcw } from "react-icons/fi";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import {
  STATUS_META, TYPE_META, formatDate, formatValue, labelDuration
} from "../../pages/BusinessDevelopment/targetUi";

const Stat = ({ label, value, sub, color = "var(--chakra-colors-tx-gray-800)" }) => ( // CHANGED (Dec 2026): dark theme
  <Box bg="gray.50" borderRadius="8px" px={3} py={2}>
    <Text fontSize="11px" color="gray.500" textTransform="uppercase" letterSpacing="0.03em">{label}</Text>
    <Text fontSize="lg" fontWeight="700" color={color}>{value}</Text>
    {sub && <Text fontSize="11px" color="gray.500">{sub}</Text>}
  </Box>
);

const TargetMonthsModal = ({ isOpen, onClose, targetId, canEdit = false, onSaved }) => {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState({}); // month_no -> string ("" = back to equal share)
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!targetId) return;
    try {
      setLoading(true);
      setError("");
      const res = await API.get(API_ENDPOINTS.TARGET_MONTHS(targetId));
      setData(res?.data?.data || null);
      setDraft({});
    } catch (e) {
      setError(e?.response?.data?.message || "Failed to load monthly targets");
    } finally {
      setLoading(false);
    }
  }, [targetId]);

  useEffect(() => {
    if (isOpen) load();
    else { setData(null); setDraft({}); setError(""); }
  }, [isOpen, load]);

  const type = data?.target_type;
  const isCount = type === "NEW_DISTRIBUTOR";
  const editable = Boolean(data?.editable && canEdit);
  const months = data?.months || [];

  const changes = useMemo(() => months
    .filter((m) => draft[m.month_no] !== undefined)
    .map((m) => {
      const raw = String(draft[m.month_no]).trim();
      return { month_no: m.month_no, planned_amount: raw === "" ? null : Number(raw), current: m.planned_amount };
    })
    .filter((c) => c.planned_amount === null || c.planned_amount !== c.current),
  [months, draft]);

  // live planned total while editing
  const draftTotal = useMemo(() => months.reduce((s, m) => {
    if (draft[m.month_no] === undefined) return s + Number(m.planned_amount || 0);
    const raw = String(draft[m.month_no]).trim();
    return s + (raw === "" ? Number(m.default_amount || 0) : Number(raw) || 0);
  }, 0), [months, draft]);

  const validationError = useMemo(() => {
    for (const c of changes) {
      if (c.planned_amount === null) continue;
      const label = months.find((m) => m.month_no === c.month_no)?.label;
      if (!Number.isFinite(c.planned_amount) || c.planned_amount < 0) return `${label}: enter 0 or more`;
      if (isCount && !Number.isInteger(c.planned_amount)) return `${label}: whole number of distributors`;
    }
    return "";
  }, [changes, months, isCount]);

  const save = async () => {
    if (!changes.length || validationError) return;
    try {
      setSaving(true);
      const res = await API.put(API_ENDPOINTS.TARGET_MONTHS(targetId), {
        months: changes.map(({ month_no, planned_amount }) => ({ month_no, planned_amount }))
      });
      setData(res?.data?.data || null);
      setDraft({});
      toast({ title: "Monthly targets saved", status: "success", duration: 2500, isClosable: true });
      onSaved?.();
    } catch (e) {
      toast({ title: "Not saved", description: e?.response?.data?.message || "Something went wrong", status: "error", duration: 4000, isClosable: true });
    } finally {
      setSaving(false);
    }
  };

  const fv = (n) => formatValue(type, n);
  const plan = data?.plan;
  const shownTotal = changes.length ? draftTotal : plan?.planned_total;
  const differs = plan && Math.round(Number(shownTotal) * 100) !== Math.round(Number(plan.original_amount) * 100);

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="6xl" scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader pb={2}>
          <Text fontSize="lg">Monthly targets</Text>
          {data && (
            <HStack spacing={2} mt={1} flexWrap="wrap">
              <Text fontSize="sm" fontWeight="500" color="var(--chakra-colors-tx-gray-700)">{data.user_name}</Text>
              <Badge colorScheme={TYPE_META[type]?.color}>{TYPE_META[type]?.label || type}</Badge>
              <Badge>{labelDuration(data.duration_type)}</Badge>
              <Text fontSize="sm" color="gray.500">{formatDate(data.start_date)} → {formatDate(data.end_date)}</Text>
              {data.status && <Badge colorScheme={STATUS_META[data.status]?.color} variant="subtle">{STATUS_META[data.status]?.label}</Badge>}
            </HStack>
          )}
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          {loading && !data && <Flex justify="center" py={10}><Spinner color="var(--chakra-colors-dktx-h237086)" /></Flex>}
          {error && <Alert status="error" borderRadius="md"><AlertIcon />{error}</Alert>}

          {data && plan && (
            <>
              <SimpleGrid columns={{ base: 2, md: 5 }} spacing={3} mb={4}>
                <Stat label="Original target" value={fv(plan.original_amount)} sub="as assigned" />
                <Stat label="Monthly plan total" value={fv(shownTotal)} color={differs ? "var(--chakra-colors-tx-orange-600)" : "var(--chakra-colors-tx-gray-800)"}
                  sub={differs ? `${Number(shownTotal) > Number(plan.original_amount) ? "+" : "−"}${fv(Math.abs(Number(shownTotal) - Number(plan.original_amount)))} vs original` : "same as original"} />
                <Stat label="Achieved" value={fv(data.achieved_amount)} color="var(--chakra-colors-dktx-h237086)"
                  sub={Number(data.sale_return_amount) > 0
                    ? `sales ${fv(data.sale_gross_amount)} − returns ${fv(data.sale_return_amount)}`
                    : `${plan.total_achievement_percent}% of plan`} />
                <Stat label="Pending" value={fv(plan.total_pending)} sub="plan total − achieved" />
                <Stat label="Carried into this month" value={fv(data.carried_forward)} sub={data.current_month ? data.current_month.label : "no running month"} />
              </SimpleGrid>

              {differs && (
                <Alert status="info" borderRadius="md" mb={3} fontSize="sm">
                  <AlertIcon />
                  The monthly plan no longer adds up to the original target. Totals and pending use the monthly plan; the original target is kept unchanged.
                </Alert>
              )}

              <TableContainer borderWidth="1px" borderColor="gray.100" borderRadius="8px">
                <Table size="sm">
                  <Thead bg="gray.50">
                    <Tr>
                      <Th>Month</Th>
                      <Th isNumeric>Planned</Th>
                      <Th isNumeric>Carried in</Th>
                      <Th isNumeric>Month target</Th>
                      <Th isNumeric>Achieved</Th>
                      <Th isNumeric>Pending</Th>
                      <Th isNumeric>Carried out</Th>
                      <Th>Status</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {months.map((m) => {
                      const editing = draft[m.month_no] !== undefined;
                      return (
                        <Tr key={m.month_no} bg={m.state === "RUNNING" ? "blue.50" : undefined}>
                          <Td>
                            <Text fontWeight="500">{m.label}</Text>
                            <Text fontSize="11px" color="gray.500">{formatDate(m.start_date)} – {formatDate(m.end_date)}</Text>
                          </Td>
                          <Td isNumeric>
                            {editable ? (
                              <HStack justify="flex-end" spacing={1}>
                                <Input size="sm" type="number" min={0} step={isCount ? 1 : "any"} w="120px" textAlign="right"
                                  value={editing ? draft[m.month_no] : m.planned_amount}
                                  placeholder={String(m.default_amount)}
                                  onChange={(e) => setDraft((p) => ({ ...p, [m.month_no]: e.target.value }))}
                                  borderColor={m.is_edited || editing ? "orange.300" : "gray.200"}
                                  aria-label={`Planned ${m.label}`} data-testid={`month-input-${m.month_no}`} />
                                {(m.is_edited || editing) && (
                                  <Tooltip label={`Back to equal share (${fv(m.default_amount)})`}>
                                    <IconButton size="xs" variant="ghost" icon={<FiRotateCcw />} aria-label="Reset month"
                                      onClick={() => setDraft((p) => ({ ...p, [m.month_no]: "" }))} />
                                  </Tooltip>
                                )}
                              </HStack>
                            ) : (
                              <Text>{fv(m.planned_amount)}{m.is_edited && <Badge ml={1} colorScheme="orange" fontSize="9px">edited</Badge>}</Text>
                            )}
                          </Td>
                          <Td isNumeric color={m.carried_in > 0 ? "var(--chakra-colors-tx-orange-600)" : "gray.400"}>{m.carried_in > 0 ? `+${fv(m.carried_in)}` : "—"}</Td>
                          <Td isNumeric fontWeight="600">{fv(m.effective_target)}</Td>
                          <Td isNumeric>
                            {m.state === "UPCOMING" ? "—" : fv(m.achieved_amount)}
                            {Number(m.sale_return_amount) > 0 && (
                              <Text fontSize="10px" color="gray.500">{fv(m.sale_gross_amount)} − {fv(m.sale_return_amount)} returns</Text>
                            )}
                          </Td>
                          <Td isNumeric>{m.state === "UPCOMING" ? "—" : fv(m.pending_amount)}</Td>
                          <Td isNumeric color={m.carry_out > 0 ? "red.500" : "gray.400"}>
                            {m.carry_out > 0 ? fv(m.carry_out) : m.unachieved_at_end > 0 ? <Text as="span" color="red.500">{fv(m.unachieved_at_end)} (unachieved)</Text> : "—"}
                          </Td>
                          <Td><Badge colorScheme={STATUS_META[m.status]?.color} variant="subtle">{STATUS_META[m.status]?.label}</Badge></Td>
                        </Tr>
                      );
                    })}
                  </Tbody>
                  <Tfoot bg="gray.50">
                    <Tr>
                      <Th>Total</Th>
                      <Th isNumeric>{fv(shownTotal)}</Th>
                      <Th isNumeric color="gray.400">not added</Th>
                      <Th />
                      <Th isNumeric>{fv(data.achieved_amount)}</Th>
                      <Th isNumeric>{fv(plan.total_pending)}</Th>
                      <Th colSpan={2} />
                    </Tr>
                  </Tfoot>
                </Table>
              </TableContainer>
              <Text fontSize="xs" color="gray.500" mt={2}>
                Sales targets count sales minus sales returns (credit notes, on the credit note's date). A month's shortfall is added to the next month only. Over-achievement is not carried. Carried amounts are never added to the totals, so nothing is counted twice.
              </Text>
              {validationError && <Alert status="warning" mt={3} borderRadius="md" fontSize="sm"><AlertIcon />{validationError}</Alert>}
            </>
          )}

          {/* MONTHLY targets: carried in from earlier monthly targets, no month editing */}
          {data && !plan && (
            <Box>
              <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3} mb={4}>
                <Stat label="Target" value={fv(data.target_amount)} />
                <Stat label="Carried in" value={fv(data.carried_forward)} sub="from the previous month" />
                <Stat label="Month target" value={fv(data.effective_target)} />
                <Stat label="Pending" value={fv(data.effective_pending)}
                  sub={Number(data.sale_return_amount) > 0
                    ? `achieved ${fv(data.achieved_amount)} (sales ${fv(data.sale_gross_amount)} − returns ${fv(data.sale_return_amount)})`
                    : `achieved ${fv(data.achieved_amount)}`} />
              </SimpleGrid>
              {(data.previous_months || []).length > 0 && (
                <TableContainer borderWidth="1px" borderColor="gray.100" borderRadius="8px">
                  <Table size="sm">
                    <Thead bg="gray.50"><Tr><Th>Earlier monthly target</Th><Th isNumeric>Target</Th><Th isNumeric>Achieved</Th></Tr></Thead>
                    <Tbody>
                      {data.previous_months.map((p) => (
                        <Tr key={p.id}><Td>{formatDate(p.start_date)} – {formatDate(p.end_date)}</Td><Td isNumeric>{fv(p.target_amount)}</Td><Td isNumeric>{fv(p.achieved_amount)}</Td></Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              )}
              <Text fontSize="xs" color="gray.500" mt={2}>Monthly targets have no month plan to edit; edit the target itself to change its amount.</Text>
            </Box>
          )}
        </ModalBody>
        <ModalFooter gap={2}>
          <Button variant="outline" onClick={onClose}>Close</Button>
          {editable && (
            <Button bg="#237086" color="white" _hover={{ bg: "#1B5A6B" }} onClick={save} isLoading={saving}
              isDisabled={!changes.length || Boolean(validationError)} data-testid="months-save">
              Save {changes.length ? `${changes.length} change${changes.length > 1 ? "s" : ""}` : ""}
            </Button>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default TargetMonthsModal;