// CHANGED (Target Management, Dec 2026): redesigned. Same data source (/all-targets) and the
// same filters as before, now with ?with_plan=1 for carried-forward / monthly plan figures.
//  - "By employee" view: one card per employee, Sale / Collection / New Distributor side by side
//  - "Table" view: the previous flat table, plus Carried fwd, Status and Months
//  - Status chips (Achieved / On track / Behind / Missed / Not started) also filter the list
//  - "Months" opens the month-by-month plan (editable for UPDATE_TARGET)
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Badge, Box, Button, ButtonGroup, Flex, FormControl, FormLabel, Heading, HStack, Input,
  Progress, Select, SimpleGrid, Spinner, Table, TableContainer, Tbody, Td, Text, Th, Thead,
  Tooltip, Tr, useDisclosure, useToast, VStack
} from "@chakra-ui/react";
import { FiCalendar, FiGrid, FiList } from "react-icons/fi";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { usePermissions } from "../../context/PermissionContext";
import TargetMonthsModal from "../../components/models/TargetMonthsModal";
import {
  STATUS_META, TYPE_META, formatDate, formatValue, labelDuration, progressColor, targetFigures
} from "./targetUi";
import Pagination from "../../Pagination/Pagination"; // NEW (Dec 2026): shared pagination with Items per page

const PAGE_SIZE = 10;
const TYPES = ["SALE", "COLLECTION", "NEW_DISTRIBUTOR"];

const LEVEL_OPTIONS = [
  { value: 1, label: "ZSM" }, { value: 2, label: "RSM" }, { value: 3, label: "ASM" },
  { value: 4, label: "TSM" }, { value: 5, label: "SM" }, { value: 6, label: "FA" }
];

const initialFilters = {
  search: "", level: "", target_type: "", duration_type: "",
  period: "current", // current | all | custom
  start_date: "", end_date: "", status: ""
};

// ---------- one figure inside a target tile ----------
const Fig = ({ label, value, color = "var(--chakra-colors-tx-gray-800)", hint }) => (
  <Box>
    <Text fontSize="10px" color="gray.500" textTransform="uppercase" letterSpacing="0.04em">{label}</Text>
    <Tooltip label={hint} isDisabled={!hint} hasArrow>
      <Text fontSize="sm" fontWeight="700" color={color}>{value}</Text>
    </Tooltip>
  </Box>
);

// ---------- one target (inside an employee card) ----------
const TargetTile = ({ t, onMonths }) => {
  const f = targetFigures(t);
  const meta = TYPE_META[t.target_type] || {};
  const st = STATUS_META[t.status] || null;
  const v = (n) => formatValue(t.target_type, n, true);
  return (
    <Box borderWidth="1px" borderColor="gray.100" borderRadius="8px" p={3} bg="surface.card" data-testid={`tile-${t.id}`}>
      <Flex justify="space-between" align="center" mb={1} gap={2}>
        <HStack spacing={1}>
          <Badge variant="subtle" fontSize="10px">{labelDuration(t.duration_type)}</Badge>
          {f.multi && t.plan?.plan_edited && <Badge colorScheme="orange" variant="outline" fontSize="9px">plan edited</Badge>}
        </HStack>
        {st && <Badge colorScheme={st.color} fontSize="10px">{st.label}</Badge>}
      </Flex>
      <Text fontSize="11px" color="gray.500" mb={2}>{formatDate(t.start_date)} → {formatDate(t.end_date)}</Text>

      <SimpleGrid columns={4} spacing={2}>
        <Fig label="Assigned" value={v(f.assigned)} hint={f.multi && t.plan?.plan_differs ? `Original ${v(t.plan.original_amount)}` : undefined} />
        <Fig label="Achieved" value={v(f.achieved)} color="var(--chakra-colors-dktx-h237086)" />
        <Fig label="Pending" value={v(f.pending)} color={f.pending > 0 ? "red.500" : "var(--chakra-colors-tx-green-600)"} />
        <Fig label="Carried fwd" value={f.carried > 0 ? `+${v(f.carried)}` : "—"} color={f.carried > 0 ? "orange.500" : "gray.400"}
          hint="Unachieved amount from last month, added to this month" />
      </SimpleGrid>

      {/* NEW (Dec 2026): sales returns (credit notes) are deducted from sales */}
      {Number(t.sale_return_amount) > 0 && (
        <Text fontSize="11px" color="gray.500" mt={1} data-testid={`returns-${t.id}`}>
          Sales {formatValue(t.target_type, t.sale_gross_amount)} − returns {formatValue(t.target_type, t.sale_return_amount)} = {formatValue(t.target_type, f.achieved)}
        </Text>
      )}
      <Progress mt={2} size="xs" borderRadius="full" value={Math.min(f.pct, 100)} colorScheme={progressColor(f.pct)} />
      <Flex justify="space-between" mt={1}>
        <Text fontSize="11px" color="gray.500">{f.pct}% achieved</Text>
        {f.multi && <Text fontSize="11px" color="gray.500">{t.plan.months_ended}/{t.plan.months_count} months done</Text>}
      </Flex>

      {f.thisMonth && f.multi && (
        <Box mt={2} bg="blue.50" borderRadius="6px" px={2} py={1.5}>
          <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)">
            <b>{f.thisMonth.label}:</b> target {v(f.thisMonth.target)}
            {f.thisMonth.carried > 0 && <> (incl. {v(f.thisMonth.carried)} carried)</>}
            {" · "}achieved {v(f.thisMonth.achieved)} · pending {v(f.thisMonth.pending)}
          </Text>
        </Box>
      )}
      {f.thisMonth && !f.multi && f.thisMonth.carried > 0 && (
        <Box mt={2} bg="orange.50" borderRadius="6px" px={2} py={1.5}>
          <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)">
            With carried forward: target {v(f.thisMonth.target)} · pending {v(f.thisMonth.pending)}
          </Text>
        </Box>
      )}

      <Flex justify="flex-end" mt={2}>
        <Button size="xs" variant="ghost" colorScheme={meta.color} leftIcon={<FiCalendar />} onClick={() => onMonths(t.id)}
          data-testid={`months-btn-${t.id}`}>
          {f.multi ? "Months" : "Details"}
        </Button>
      </Flex>
    </Box>
  );
};

// ================= COMPONENT =================
const AllEmployeeTargets = () => {
  const toast = useToast();
  const { can } = usePermissions();
  const canEdit = can("UPDATE_TARGET");
  const monthsModal = useDisclosure();
  const [monthsTargetId, setMonthsTargetId] = useState(null);

  const [filters, setFilters] = useState(initialFilters);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [targets, setTargets] = useState([]);
  const [summary, setSummary] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [view, setView] = useState("cards"); // cards | table
  const [pageSize, setPageSize] = useState(PAGE_SIZE); // NEW (Dec 2026): Items per page

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(filters.search.trim()), 400);
    return () => clearTimeout(t);
  }, [filters.search]);

  // ================= FETCH =================
  const fetchTargets = useCallback(async () => {
    if (filters.period === "custom" && (!filters.start_date || !filters.end_date)) return;
    try {
      setLoading(true);
      const params = { with_plan: 1 };
      if (debouncedSearch) params.search = debouncedSearch;
      if (filters.level) params.level = filters.level;
      if (filters.target_type) params.target_type = filters.target_type;
      if (filters.duration_type) params.duration_type = filters.duration_type;
      if (filters.period === "all") params.period = "all";
      else if (filters.period === "custom") { params.start_date = filters.start_date; params.end_date = filters.end_date; }

      const res = await API.get(API_ENDPOINTS.get_all_targets, { params });
      setTargets(res?.data?.data || []);
      setSummary(res?.data?.summary || []);
    } catch (error) {
      toast({ title: "Error", description: error?.response?.data?.message || "Failed to fetch targets", status: "error", duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, filters.level, filters.target_type, filters.duration_type, filters.period, filters.start_date, filters.end_date]);

  useEffect(() => { fetchTargets(); }, [fetchTargets]);

  // ================= DERIVED =================
  const statusCounts = useMemo(() => {
    const c = {};
    targets.forEach((t) => { if (t.status) c[t.status] = (c[t.status] || 0) + 1; });
    return c;
  }, [targets]);

  const visible = useMemo(
    () => (filters.status ? targets.filter((t) => t.status === filters.status) : targets),
    [targets, filters.status]
  );

  // employees (cards view), in the order the server sends them (level, name)
  const employees = useMemo(() => {
    const map = new Map();
    visible.forEach((t) => {
      if (!map.has(t.user_id)) {
        map.set(t.user_id, { user_id: t.user_id, user_name: t.user_name, contact_no: t.contact_no, role_name: t.role_name, byType: { SALE: [], COLLECTION: [], NEW_DISTRIBUTOR: [] } });
      }
      (map.get(t.user_id).byType[t.target_type] || []).push(t);
    });
    return Array.from(map.values());
  }, [visible]);

  useEffect(() => { setPage(1); }, [targets, filters.status, view]);

  const size = pageSize; // CHANGED (Dec 2026): Items per page (employees in the card view, targets in the table)
  const total = view === "cards" ? employees.length : visible.length;
  const totalPages = Math.max(Math.ceil(total / size), 1);
  const pagedEmployees = employees.slice((page - 1) * size, page * size);
  const pagedRows = visible.slice((page - 1) * size, page * size);

  const openMonths = (id) => { setMonthsTargetId(id); monthsModal.onOpen(); };

  // ================= RENDER =================
  return (
    <Box p={0}>
      <VStack spacing={5} align="stretch">
        <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
          <Box>
            <Heading size="md" color="var(--chakra-colors-tx-gray-700)">Employee Targets</Heading>
            <Text fontSize="xs" color="gray.500">Assigned, achieved, pending and carried-forward targets</Text>
          </Box>
          <ButtonGroup size="sm" isAttached variant="outline">
            <Button leftIcon={<FiGrid />} onClick={() => setView("cards")} isActive={view === "cards"} data-testid="view-cards">By employee</Button>
            <Button leftIcon={<FiList />} onClick={() => setView("table")} isActive={view === "table"} data-testid="view-table">Table</Button>
          </ButtonGroup>
        </Flex>

        {/* ---------- SUMMARY CARDS (unchanged figures) ---------- */}
        {summary.length > 0 && (
          <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} spacing={4}>
            {summary.map((s) => {
              const pct = s.achievement_percent || 0;
              return (
                <Box key={`${s.target_type}-${s.duration_type}`} bg="surface.card" p={4} borderRadius="10px" borderWidth="1px" borderColor="gray.100" boxShadow="sm"
                  borderLeftWidth="4px" borderLeftColor={`${TYPE_META[s.target_type]?.color || "gray"}.400`}>
                  <HStack justify="space-between" mb={2}>
                    <Text fontWeight="600" color="var(--chakra-colors-tx-gray-700)">{TYPE_META[s.target_type]?.long || s.target_type}</Text>
                    <Badge colorScheme="gray">{labelDuration(s.duration_type)}</Badge>
                  </HStack>
                  <HStack align="baseline" spacing={2}>
                    <Text fontSize="2xl" fontWeight="700" color="var(--chakra-colors-dktx-h237086)">{formatValue(s.target_type, s.achieved_amount, true)}</Text>
                    <Text fontSize="sm" color="gray.500">of {formatValue(s.target_type, s.target_amount, true)}</Text>
                  </HStack>
                  <Progress mt={3} size="sm" borderRadius="full" value={Math.min(pct, 100)} colorScheme={progressColor(pct)} />
                  <Flex justify="space-between" mt={1}>
                    <Text fontSize="xs" color="gray.500">{pct}% achieved</Text>
                    <Text fontSize="xs" color="gray.500">pending {formatValue(s.target_type, s.pending_amount, true)}</Text>
                  </Flex>
                </Box>
              );
            })}
          </SimpleGrid>
        )}

        {/* ---------- STATUS CHIPS (filter) ---------- */}
        {targets.length > 0 && (
          <HStack spacing={2} flexWrap="wrap">
            <Button size="xs" borderRadius="full" variant={filters.status ? "outline" : "solid"} colorScheme="gray"
              onClick={() => setFilters((p) => ({ ...p, status: "" }))}>All · {targets.length}</Button>
            {Object.keys(STATUS_META).map((k) => (
              <Button key={k} size="xs" borderRadius="full" colorScheme={STATUS_META[k].color}
                variant={filters.status === k ? "solid" : "outline"} isDisabled={!statusCounts[k]}
                onClick={() => setFilters((p) => ({ ...p, status: p.status === k ? "" : k }))} data-testid={`status-${k}`}>
                {STATUS_META[k].label} · {statusCounts[k] || 0}
              </Button>
            ))}
          </HStack>
        )}

        {/* ---------- FILTERS ---------- */}
        <Box bg="surface.card" p={4} borderRadius="10px" borderWidth="1px" borderColor="gray.100">
          <SimpleGrid columns={{ base: 1, md: 3, xl: 6 }} spacing={4}>
            <FormControl>
              <FormLabel fontSize="sm">Search Employee</FormLabel>
              <Input name="search" placeholder="Employee name" value={filters.search} onChange={handleFilterChange} fontSize="15px" />
            </FormControl>
            <FormControl>
              <FormLabel fontSize="sm">Role</FormLabel>
              <Select name="level" placeholder="All roles" value={filters.level} onChange={handleFilterChange} color="var(--chakra-colors-tx-gray-700)" fontSize="15px">
                {LEVEL_OPTIONS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </Select>
            </FormControl>
            <FormControl>
              <FormLabel fontSize="sm">Target Type</FormLabel>
              <Select name="target_type" placeholder="All types" value={filters.target_type} onChange={handleFilterChange} color="var(--chakra-colors-tx-gray-700)" fontSize="15px">
                <option value="SALE">SALE</option>
                <option value="COLLECTION">COLLECTION</option>
                <option value="NEW_DISTRIBUTOR">NEW DISTRIBUTOR</option>
              </Select>
            </FormControl>
            <FormControl>
              <FormLabel fontSize="sm">Duration</FormLabel>
              <Select name="duration_type" placeholder="All durations" value={filters.duration_type} onChange={handleFilterChange} color="var(--chakra-colors-tx-gray-700)" fontSize="15px">
                <option value="MONTHLY">MONTHLY</option>
                <option value="QUARTERLY">QUARTERLY</option>
                <option value="HALF_YEARLY">HALF YEARLY</option>
                <option value="YEARLY">YEARLY</option>
              </Select>
            </FormControl>
            <FormControl>
              <FormLabel fontSize="sm">Period</FormLabel>
              <Select name="period" value={filters.period} onChange={handleFilterChange} color="var(--chakra-colors-tx-gray-700)" fontSize="15px">
                <option value="current">Current (running)</option>
                <option value="all">All time</option>
                <option value="custom">Custom range</option>
              </Select>
            </FormControl>
            <Flex align="flex-end">
              <Button variant="outline" w="100%" onClick={() => setFilters(initialFilters)}>Reset</Button>
            </Flex>
          </SimpleGrid>
          {filters.period === "custom" && (
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mt={4} maxW="480px">
              <FormControl>
                <FormLabel fontSize="sm">From</FormLabel>
                <Input type="date" name="start_date" value={filters.start_date} onChange={handleFilterChange} />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm">To</FormLabel>
                <Input type="date" name="end_date" value={filters.end_date} onChange={handleFilterChange} />
              </FormControl>
            </SimpleGrid>
          )}
        </Box>

        {/* ---------- LIST ---------- */}
        <Box bg={view === "cards" ? "transparent" : "var(--chakra-colors-surface-card)"} borderRadius="10px" borderWidth={view === "cards" ? 0 : "1px"} borderColor="gray.100">
          {loading && targets.length === 0 ? (
            <Flex justify="center" py={12}><Spinner color="var(--chakra-colors-dktx-h237086)" /></Flex>
          ) : visible.length === 0 ? (
            <Flex justify="center" py={12} bg="surface.card" borderRadius="10px"><Text color="gray.500">No targets found</Text></Flex>
          ) : (
            <>
              {view === "cards" ? (
                <VStack spacing={4} align="stretch" opacity={loading ? 0.6 : 1}>
                  {pagedEmployees.map((e) => (
                    <Box key={e.user_id} bg="surface.card" borderRadius="12px" borderWidth="1px" borderColor="gray.100" boxShadow="sm" p={4} data-testid={`emp-card-${e.user_id}`}>
                      <Flex justify="space-between" align="center" mb={3} wrap="wrap" gap={2}>
                        <HStack spacing={3}>
                          <Flex w="36px" h="36px" borderRadius="full" bg="#237086" color="white" align="center" justify="center" fontWeight="700" fontSize="sm">
                            {String(e.user_name || "?").trim().charAt(0).toUpperCase()}
                          </Flex>
                          <Box>
                            <Text fontWeight="600" color="var(--chakra-colors-tx-gray-800)">{e.user_name}</Text>
                            <Text fontSize="xs" color="gray.500">{[e.role_name, e.contact_no].filter(Boolean).join(" · ")}</Text>
                          </Box>
                        </HStack>
                      </Flex>
                      <SimpleGrid columns={{ base: 1, lg: 3 }} spacing={3}>
                        {TYPES.map((type) => (
                          <Box key={type}>
                            <HStack mb={2} spacing={2}>
                              <Box w="8px" h="8px" borderRadius="full" bg={`${TYPE_META[type].color}.400`} />
                              <Text fontSize="sm" fontWeight="600" color="var(--chakra-colors-tx-gray-700)">{TYPE_META[type].long}</Text>
                            </HStack>
                            {e.byType[type].length === 0 ? (
                              <Flex borderWidth="1px" borderStyle="dashed" borderColor="gray.200" borderRadius="8px" p={4} justify="center">
                                <Text fontSize="xs" color="gray.400">Not assigned</Text>
                              </Flex>
                            ) : (
                              <VStack spacing={2} align="stretch">
                                {e.byType[type].map((t) => <TargetTile key={t.id} t={t} onMonths={openMonths} />)}
                              </VStack>
                            )}
                          </Box>
                        ))}
                      </SimpleGrid>
                    </Box>
                  ))}
                </VStack>
              ) : (
                <TableContainer opacity={loading ? 0.6 : 1}>
                  <Table size="sm" variant="simple">
                    <Thead bg="gray.50">
                      <Tr>
                        <Th>Employee</Th>
                        <Th>Role</Th>
                        <Th>Type</Th>
                        <Th>Duration</Th>
                        <Th>Period</Th>
                        <Th isNumeric>Assigned</Th>
                        <Th isNumeric>Achieved</Th>
                        <Th isNumeric>Pending</Th>
                        <Th isNumeric>Carried fwd</Th>
                        <Th minW="140px">Progress</Th>
                        <Th>Status</Th>
                        <Th />
                      </Tr>
                    </Thead>
                    <Tbody>
                      {pagedRows.map((t) => {
                        const f = targetFigures(t);
                        const st = STATUS_META[t.status];
                        return (
                          <Tr key={t.id}>
                            <Td>
                              <Text fontWeight="500">{t.user_name}</Text>
                              <Text fontSize="xs" color="gray.500">{t.contact_no}</Text>
                            </Td>
                            <Td>{t.role_name || "-"}</Td>
                            <Td><Badge colorScheme={TYPE_META[t.target_type]?.color}>{t.target_type.replace("_", " ")}</Badge></Td>
                            <Td>{labelDuration(t.duration_type)}</Td>
                            <Td whiteSpace="nowrap">{formatDate(t.start_date)} → {formatDate(t.end_date)}</Td>
                            <Td isNumeric>
                              {formatValue(t.target_type, f.assigned)}
                              {f.multi && t.plan?.plan_differs && <Text fontSize="10px" color="gray.500">orig. {formatValue(t.target_type, t.plan.original_amount)}</Text>}
                            </Td>
                            <Td isNumeric>
                              {formatValue(t.target_type, f.achieved)}
                              {Number(t.sale_return_amount) > 0 && <Text fontSize="10px" color="gray.500">after returns {formatValue(t.target_type, t.sale_return_amount)}</Text>}
                            </Td>
                            <Td isNumeric>{formatValue(t.target_type, f.pending)}</Td>
                            <Td isNumeric color={f.carried > 0 ? "orange.500" : "gray.400"}>{f.carried > 0 ? formatValue(t.target_type, f.carried) : "—"}</Td>
                            <Td>
                              <Progress size="sm" borderRadius="full" value={Math.min(f.pct, 100)} colorScheme={progressColor(f.pct)} />
                              <Text fontSize="xs" color="gray.500" mt={1}>{f.pct}%</Text>
                            </Td>
                            <Td>{st ? <Badge colorScheme={st.color} variant="subtle">{st.label}</Badge> : "-"}</Td>
                            <Td>
                              <Button size="xs" variant="ghost" leftIcon={<FiCalendar />} onClick={() => openMonths(t.id)}>
                                {f.multi ? "Months" : "Details"}
                              </Button>
                            </Td>
                          </Tr>
                        );
                      })}
                    </Tbody>
                  </Table>
                </TableContainer>
              )}

              {/* ---------- PAGINATION — CHANGED (Dec 2026): shared, Items per page 10 / 20 / 50 / 100 ---------- */}
              <Box p={4}>
                <Text fontSize="xs" color="gray.500" mb={1}>
                  {view === "cards"
                    ? `${employees.length} employee${employees.length === 1 ? "" : "s"} · ${visible.length} target${visible.length === 1 ? "" : "s"}`
                    : `${visible.length} target${visible.length === 1 ? "" : "s"}`}
                </Text>
                <Pagination
                  page={page}
                  limit={size}
                  totalItems={total}
                  totalPages={totalPages}
                  onPageChange={(p) => setPage(Math.min(Math.max(p, 1), totalPages))}
                  onLimitChange={(n) => { setPageSize(n); setPage(1); }}
                />
              </Box>
            </>
          )}
        </Box>
      </VStack>

      <TargetMonthsModal
        isOpen={monthsModal.isOpen}
        onClose={monthsModal.onClose}
        targetId={monthsTargetId}
        canEdit={canEdit}
        onSaved={fetchTargets}
      />
    </Box>
  );
};

export default AllEmployeeTargets;
