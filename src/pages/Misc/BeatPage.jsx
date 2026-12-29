import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Checkbox,
  Flex,
  HStack,
  Input,
  InputGroup,
  InputLeftElement,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalHeader,
  ModalOverlay,
  Select,
  SimpleGrid,
  Spinner,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Table,
  TableContainer,
  Tabs,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
  useToast,
} from "@chakra-ui/react";
import { SearchIcon } from "@chakra-ui/icons"; // NEW (Package X): employee search
import { AsyncButton } from "../../components/common/AsyncButton"; // NEW (Package F): spinner + no double click
import { API_ENDPOINTS } from "../../services/endpoints";
import API from "../../services/api";
// NEW (Package T): manage beats, plan weeks for an employee, approve plans (same APIs as the APK)
import { ApprovalsTab, EmployeeBeatsTab, EmployeePlansTab, LegacyBeatsTab, ManageBeatsTab } from "./BeatManagement";
import Pagination from "../../Pagination/Pagination"; // NEW (Dec 2026): shared pagination with Items per page

// NEW (Package V): ?tab=employee-beats (dashboard "View all" / bell) opens that tab
const TAB_KEYS = { "employee-beats": 8 };
const initialTab = () => {
  try {
    const key = new URLSearchParams(window.location.search).get("tab");
    return TAB_KEYS[key] || 0;
  } catch (e) {
    return 0;
  }
};


const STATUS_COLORS = {
  APPROVED: "green",
  SUBMITTED: "blue",
  PENDING: "orange",
  REJECTED: "red",
  DRAFT: "gray",
  RESUBMIT_REQUIRED: "orange",
};

const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

const rupees = (value) =>
  `₹${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;

const StatusBadge = ({ status }) => (
  <Badge colorScheme={STATUS_COLORS[status] || "gray"}>
    {String(status || "-").replace(/_/g, " ")}
  </Badge>
);

const Info = ({ label, value }) =>
  value === "" || value === null || value === undefined ? null : (
    <Box bg="gray.50" border="1px solid" borderColor="gray.100" borderRadius="10px" px={3} py={2}>
      <Text fontSize="11px" color="gray.500" textTransform="uppercase" letterSpacing="0.04em">
        {label}
      </Text>
      <Text fontSize="sm" fontWeight="600" color="var(--chakra-colors-tx-gray-800)">
        {value}
      </Text>
    </Box>
  );

const Loading = () => (
  <Flex justify="center" py={10}>
    <Spinner color="teal.500" />
  </Flex>
);

// CHANGED (Package X): softer empty state
const Empty = ({ text }) => (
  <Box textAlign="center" color="gray.500" py={10} border="1px dashed" borderColor="gray.200" borderRadius="12px" bg="gray.50">
    <Text fontSize="sm">{text}</Text>
  </Box>
);

// NEW (Package X): one look for every tab (tables, toolbars, detail grids). Styling only; the
// tabs' data, APIs and actions are unchanged. Applied to the whole tab area, so the tabs that live
// in BeatManagement.jsx get the same tables / spacing without touching their logic.
const TAB_AREA_SX = {
  ".chakra-table__container": {
    border: "1px solid",
    borderColor: "gray.100",
    borderRadius: "12px",
    bg: "var(--chakra-colors-surface-card)",
  },
  ".chakra-table thead th": {
    bg: "gray.50",
    color: "var(--chakra-colors-tx-gray-600)",
    fontSize: "11px",
    letterSpacing: "0.04em",
    py: 3,
    borderColor: "gray.100",
    whiteSpace: "nowrap",
  },
  ".chakra-table tbody td": { fontSize: "13px", py: 2.5, borderColor: "gray.100", verticalAlign: "middle" },
  ".chakra-table tbody tr": { transition: "background 0.15s" },
  ".chakra-table tbody tr:hover": { bg: "teal.50" },
  ".chakra-table tbody tr:last-of-type td": { borderBottom: "none" },
  ".chakra-select, .chakra-input": { borderRadius: "8px" },
  ".chakra-badge": { borderRadius: "6px", px: 2, py: 0.5, textTransform: "none", fontWeight: 600 },
  ".chakra-alert": { borderRadius: "10px" },
};

// NEW (Package X): a filter row above a table
const Toolbar = ({ children, hint }) => (
  <Flex gap={3} mb={4} align="flex-end" flexWrap="wrap" bg="gray.50" border="1px solid" borderColor="gray.100" borderRadius="12px" px={4} py={3}>
    {children}
    {hint ? <Text fontSize="xs" color="gray.500" ml="auto">{hint}</Text> : null}
  </Flex>
);

// NEW (Package X): label above a filter control
const Field = ({ label, children }) => (
  <Box>
    <Text fontSize="11px" fontWeight="600" color="gray.500" textTransform="uppercase" letterSpacing="0.04em" mb={1}>{label}</Text>
    {children}
  </Box>
);

// CHANGED (Dec 2026): the shared pagination (Items per page 10 / 20 / 50 / 100)
const Pager = ({ page, totalPages, onChange, total = 0, limit = 20, onLimit }) =>
  total > 0 ? (
    <Box mt={3}>
      <Pagination
        page={page}
        limit={limit}
        totalItems={total}
        totalPages={Math.max(totalPages || 1, 1)}
        onPageChange={(p) => { if (p >= 1 && p <= Math.max(totalPages || 1, 1)) onChange(p); }}
        onLimitChange={(n) => (onLimit ? onLimit(n) : null)}
      />
    </Box>
  ) : null;

const PartiesTable = ({ parties, showVisited = false }) => {
  if (!parties.length) return <Empty text="No parties in this beat." />;
  // NEW (Package C): who added each party (filled for Admin / beat managers, area beats)
  const showAdded = parties.some((p) => p.added_by_name);

  return (
    <TableContainer>
      <Table size="sm">
        <Thead>
          <Tr>
            <Th>#</Th>
            <Th>Party</Th>
            <Th>Type</Th>
            <Th>Contact person</Th>
            <Th>Location</Th>
            <Th>Mobile</Th>
            {showVisited && <Th>Visited</Th>}
            {showAdded && <Th>Added by</Th>}
          </Tr>
        </Thead>
        <Tbody>
          {parties.map((p, i) => (
            <Tr key={p.id}>
              <Td>{i + 1}</Td>
              <Td>{p.name}</Td>
              <Td textTransform="capitalize">{p.type}</Td>
              <Td>{p.person}</Td>
              <Td>{p.location}</Td>
              <Td>{p.contact}</Td>
              {showVisited && (
                <Td>
                  <Badge colorScheme={p.visited ? "green" : "gray"}>
                    {p.visited ? "Yes" : "No"}
                  </Badge>
                </Td>
              )}
              {showAdded && (
                <Td>
                  {p.added_by_name || "-"}
                  {p.added_at ? (
                    <Text as="span" color="gray.500" fontSize="xs">{` · ${String(p.added_at).slice(0, 10)}`}</Text>
                  ) : null}
                </Td>
              )}
            </Tr>
          ))}
        </Tbody>
      </Table>
    </TableContainer>
  );
};

// ------------------------------------------------------------------ beats
// NEW (Package C): "Chomu, Sanganer (Jaipur) · Kishangarh (Ajmer)"
const areaSummary = (areas) => {
  const byDistrict = new Map();
  (areas || []).forEach((a) => {
    if (!byDistrict.has(a.district_name)) byDistrict.set(a.district_name, []);
    byDistrict.get(a.district_name).push(a.tehsil_name);
  });
  return [...byDistrict.entries()].map(([d, t]) => (d ? `${t.join(", ")} (${d})` : t.join(", "))).join(" · ");
};

const BeatsTab = ({ userId, load }) => {
  const [items, setItems] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null); // NEW (Package C): parties with "added by"

  // NEW (Package C): Admin / users with beat access get the parties with who added them;
  // anybody else keeps the list above (the server answers 403 quietly)
  const openBeat = (b) => {
    setSelected(b);
    setDetail(null);
    // returned so the View button shows its spinner while the details load (Package F)
    return API.get(API_ENDPOINTS.beat_managed_beat(b.id))
      .then((res) => setDetail(res?.data?.data || null))
      .catch(() => {});
  };
  const anyAreas = (items || []).some((b) => b.is_area_based);

  useEffect(() => {
    setItems(null);
    load(API_ENDPOINTS.beat_history_beats, { user_id: userId }).then((d) =>
      setItems(d ? d.items : []),
    );
  }, [userId, load]);

  if (!items) return <Loading />;
  if (!items.length) return <Empty text="No beats assigned." />;

  return (
    <>
      <TableContainer>
        <Table size="sm">
          <Thead>
            <Tr>
              <Th>Beat</Th>
              <Th>Market area</Th>
              <Th>District</Th>
              {anyAreas && <Th>Tehsils</Th>}
              <Th isNumeric>Parties</Th>
              <Th isNumeric>Km</Th>
              <Th>Assigned by</Th>
              <Th>Status</Th>
              <Th />
            </Tr>
          </Thead>
          <Tbody>
            {items.map((b) => (
              <Tr key={b.id}>
                <Td fontWeight="600">{b.name}</Td>
                <Td>{b.market_area}</Td>
                <Td>{b.district}</Td>
                {anyAreas && <Td whiteSpace="normal" maxW="260px">{areaSummary(b.areas)}</Td>}
                <Td isNumeric>{b.parties_count}</Td>
                <Td isNumeric>{b.total_km}</Td>
                <Td>{b.created_by_name}</Td>
                <Td>
                  <Badge colorScheme={b.is_active ? "green" : "gray"}>
                    {b.is_active ? "Active" : "Inactive"}
                  </Badge>
                </Td>
                <Td>
                  <AsyncButton size="xs" variant="outline" colorScheme="teal" onClick={() => openBeat(b)}>
                    View
                  </AsyncButton>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </TableContainer>

      <Modal isOpen={!!selected} onClose={() => setSelected(null)} size="4xl" scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent borderRadius="14px">
          <ModalHeader fontSize="lg">{selected?.name}</ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            {selected && selected.is_area_based ? (
              <Text fontSize="sm" color="var(--chakra-colors-tx-gray-600)" mb={3}>
                Tehsils: {areaSummary(selected.areas)}
              </Text>
            ) : null}
            {selected && (
              <PartiesTable
                parties={detail && detail.id === selected.id ? detail.parties : selected.parties}
              />
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </>
  );
};

// ------------------------------------------------------------------ date
const DateTab = ({ userId, load }) => {
  const [date, setDate] = useState(today());
  const [data, setData] = useState(null);

  useEffect(() => {
    setData(null);
    load(API_ENDPOINTS.beat_history_plan_day, { user_id: userId, date }).then((d) =>
      setData(d || { plan: null }),
    );
  }, [userId, date, load]);

  const plan = data?.plan;

  return (
    <>
      <Toolbar>
        <Field label="Plan date">
          <Input
            type="date"
            size="sm"
            maxW="220px"
            bg="surface.card"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
      </Toolbar>
      {!data && <Loading />}
      {data && !plan && <Empty text="No beat plan submitted for this date." />}
      {plan && (
        <>
          <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={3} mb={5}>
            <Info label="Beat" value={plan.beat.name} />
            <Box bg="gray.50" border="1px solid" borderColor="gray.100" borderRadius="10px" px={3} py={2}>
              <Text fontSize="11px" color="gray.500" textTransform="uppercase" letterSpacing="0.04em">
                Status
              </Text>
              <StatusBadge status={plan.day_status} />
            </Box>
            <Info label="Market area" value={plan.beat.market_area} />
            <Info label="District" value={plan.beat.district} />
            <Info label="Purpose" value={plan.purpose} />
            <Info label="Sales target" value={rupees(plan.sales_target)} />
            <Info label="Collection target" value={rupees(plan.collection_target)} />
            <Info
              label="New dealers"
              value={`${data.new_dealers_done} of ${plan.new_dealer_target}`}
            />
            <Info
              label="Parties visited"
              value={`${plan.parties_visited} of ${plan.parties.length}`}
            />
            <Info label="Approver" value={plan.approver_name} />
            <Info label="Submitted on" value={plan.submitted_at} />
            <Info label="Decided on" value={plan.decided_at} />
            <Info label="Remark" value={plan.remark} />
            <Info label="Manager remark" value={plan.manager_remark} />
          </SimpleGrid>
          <Text fontWeight="700" fontSize="sm" color="var(--chakra-colors-tx-gray-700)" mb={2}>Parties</Text>
          <PartiesTable parties={plan.parties} showVisited />
        </>
      )}
    </>
  );
};

// ------------------------------------------------------------------ plans
const PlansTab = ({ userId, load }) => {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20); // NEW (Dec 2026): Items per page
  const [data, setData] = useState(null);
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    setData(null);
    load(API_ENDPOINTS.beat_history_plans, {
      user_id: userId,
      status: status || undefined,
      page,
      limit,
    }).then((d) => setData(d || { items: [], totalPages: 1 }));
  }, [userId, status, page, limit, load]);

  const openPlan = async (id) => {
    const d = await load(`${API_ENDPOINTS.beat_plans}/${id}`);
    if (d) setDetail(d);
  };

  return (
    <>
      <Toolbar>
        <Field label="Status">
          <Select
            size="sm"
            maxW="220px"
            bg="surface.card"
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
          >
            <option value="">All statuses</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </Select>
        </Field>
      </Toolbar>

      {!data && <Loading />}
      {data && !data.items.length && <Empty text="No plans found." />}
      {data && data.items.length > 0 && (
        <>
          <TableContainer>
            <Table size="sm">
              <Thead>
                <Tr>
                  <Th>Week</Th>
                  <Th isNumeric>Days</Th>
                  <Th isNumeric>Sales target</Th>
                  <Th isNumeric>Collection target</Th>
                  <Th>New dealers</Th>
                  <Th>Approver</Th>
                  <Th>Status</Th>
                  <Th />
                </Tr>
              </Thead>
              <Tbody>
                {data.items.map((p) => (
                  <Tr key={p.id}>
                    <Td>
                      {p.week_start} to {p.week_end}
                    </Td>
                    <Td isNumeric>{p.days_planned}</Td>
                    <Td isNumeric>{rupees(p.total_sales)}</Td>
                    <Td isNumeric>{rupees(p.total_collection)}</Td>
                    <Td>
                      {p.new_dealers_done} of {p.new_dealer_target}
                    </Td>
                    <Td>{p.approver_name}</Td>
                    <Td>
                      <StatusBadge
                        status={p.resubmit_days > 0 ? "RESUBMIT_REQUIRED" : p.status}
                      />
                    </Td>
                    <Td>
                      <AsyncButton size="xs" variant="outline" colorScheme="teal" onClick={() => openPlan(p.id)}>
                        View
                      </AsyncButton>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </TableContainer>
          <Pager page={page} totalPages={data.totalPages} onChange={setPage} total={data.total || 0} limit={limit} onLimit={(n) => { setLimit(n); setPage(1); }} />
        </>
      )}

      <Modal isOpen={!!detail} onClose={() => setDetail(null)} size="4xl" scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent borderRadius="14px">
          <ModalHeader fontSize="lg">
            {detail?.week_start} to {detail?.week_end}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            {detail && (
              <>
                <TableContainer mb={5}>
                  <Table size="sm">
                    <Thead>
                      <Tr>
                        <Th>Date</Th>
                        <Th>Beat</Th>
                        <Th>Purpose</Th>
                        <Th isNumeric>Sales</Th>
                        <Th isNumeric>Collection</Th>
                        <Th isNumeric>New dealers</Th>
                        <Th>Day status</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {detail.days
                        .filter((d) => d.is_planned)
                        .map((d) => (
                          <Tr key={d.date}>
                            <Td>{d.date}</Td>
                            <Td>{d.beat_name}</Td>
                            <Td>{d.purpose}</Td>
                            <Td isNumeric>{rupees(d.sales_target)}</Td>
                            <Td isNumeric>{rupees(d.collection_target)}</Td>
                            <Td isNumeric>{d.new_dealer_target}</Td>
                            <Td>{d.amend_status || "-"}</Td>
                          </Tr>
                        ))}
                    </Tbody>
                  </Table>
                </TableContainer>
                <Text fontWeight="700" mb={2}>
                  History
                </Text>
                <Box borderLeft="2px solid" borderColor="teal.100" pl={4}>
                  {(detail.logs || []).map((l) => (
                    <Text key={l.id} fontSize="sm" mb={2}>
                      <Text as="span" color="gray.500">{l.created_at}</Text>
                      {" · "}
                      <Text as="span" fontWeight="600">{l.action.replace(/_/g, " ")}</Text>
                      {l.actor_name ? ` · ${l.actor_name}` : ""}
                      {l.remark ? ` · ${l.remark}` : ""}
                    </Text>
                  ))}
                </Box>
              </>
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </>
  );
};

// ------------------------------------------------------------------ changes
const ChangesTab = ({ userId, load }) => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20); // NEW (Dec 2026): Items per page
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    setData(null);
    load(API_ENDPOINTS.beat_change_history, {
      user_id: userId,
      page,
      limit,
    }).then((d) => setData(d || { items: [], totalPages: 1 }));
  }, [userId, page, limit, load]);

  if (!data) return <Loading />;
  if (!data.items.length) return <Empty text="No beat change requests." />;

  return (
    <>
      <TableContainer>
        <Table size="sm">
          <Thead>
            <Tr>
              <Th>Requested on</Th>
              <Th>Plan date</Th>
              <Th>Original beat</Th>
              <Th>New beat</Th>
              <Th>Reason</Th>
              <Th>Manager</Th>
              <Th>Status</Th>
              <Th />
            </Tr>
          </Thead>
          <Tbody>
            {data.items.map((r) => (
              <Tr key={r.id}>
                <Td>{r.created_at}</Td>
                <Td>{r.plan_date}</Td>
                <Td>{r.original_beat_name}</Td>
                <Td>{r.requested_beat_name || r.current_beat_name}</Td>
                <Td>{r.reason}</Td>
                <Td>{r.reporting_manager}</Td>
                <Td>
                  <StatusBadge status={r.status} />
                </Td>
                <Td>
                  <Button size="xs" variant="outline" colorScheme="teal" onClick={() => setSelected(r)}>
                    View
                  </Button>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </TableContainer>
      <Pager page={page} totalPages={data.totalPages} onChange={setPage} total={data.total || 0} limit={limit} onLimit={(n) => { setLimit(n); setPage(1); }} />

      <Modal isOpen={!!selected} onClose={() => setSelected(null)} size="2xl" scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent borderRadius="14px">
          <ModalHeader fontSize="lg">Beat change request</ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            {selected && (
              <>
                <SimpleGrid columns={2} spacing={3} mb={4}>
                  <Info label="Details" value={selected.details} />
                  <Info label="Manager remark" value={selected.manager_remark} />
                  <Info label="Decided by" value={selected.decided_by_name} />
                  <Info label="Decided on" value={selected.decided_at} />
                </SimpleGrid>
                <Text fontWeight="700" mb={2}>
                  Resubmission history
                </Text>
                {selected.revisions.length === 0 && (
                  <Text fontSize="sm" color="gray.500">
                    No resubmission history.
                  </Text>
                )}
                {selected.revisions.map((v) => (
                  <Text key={v.id} fontSize="sm" mb={1}>
                    {v.created_at} · {v.event} · {v.beat_name}
                    {v.actor_name ? ` · ${v.actor_name}` : ""}
                    {v.note ? ` · ${v.note}` : ""}
                  </Text>
                ))}
              </>
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </>
  );
};

// ------------------------------------------------------------------ page
// CHANGED (Package X): new layout (header, employee card, pill tabs, one card per tab). Same tabs in
// the same order (?tab=employee-beats still opens tab 8), same APIs, same components.
// Employee selector (item 4): "Plan for Employee" lists ACTIVE employees only; the history tabs
// list inactive employees too ("Include inactive", on by default, so the history stays reachable).
// Tabs that do not depend on the selected employee hide the selector.
const TABS = [
  { label: "Beats & Parties", hint: "Beats assigned to the employee and their parties", employee: true },
  { label: "Plan by Date", hint: "The employee's plan and visits on one day", employee: true },
  { label: "Weekly Plans", hint: "Submitted weekly plans with targets and history", employee: true },
  { label: "Beat Changes", hint: "Requests to change the planned beat", employee: true },
  { label: "Manage Beats", hint: "Create, edit and (de)activate beats", testid: "tab-manage-beats" },
  { label: "Plan for Employee", hint: "Make or edit a weekly plan for an active employee", employee: true, activeOnly: true, testid: "tab-plan-employee" },
  { label: "Plan Approvals", hint: "Weekly plans waiting for your decision", testid: "tab-plan-approvals" },
  { label: "Legacy Beats", hint: "Older beats without assigned areas", testid: "tab-legacy-beats" },
  { label: "Employee Beats", hint: "Beats employees created for themselves in the APK", testid: "tab-employee-beats" },
];

const BeatPage = () => {
  const toast = useToast();
  const [employees, setEmployees] = useState(null);
  const [userId, setUserId] = useState("");
  const [tabIndex, setTabIndex] = useState(initialTab); // NEW (Package X): controlled, for the selector
  const [includeInactive, setIncludeInactive] = useState(true); // NEW (Package X): history tabs only
  const [empSearch, setEmpSearch] = useState(""); // NEW (Package X)

  const load = useCallback(
    async (url, params) => {
      try {
        const res = await API.get(url, { params });
        return res.data.data;
      } catch (err) {
        toast({
          title: err.response?.data?.message || "Could not load the data",
          status: "error",
          duration: 3000,
          isClosable: true,
        });
        return null;
      }
    },
    [toast],
  );

  useEffect(() => {
    load(API_ENDPOINTS.beat_history_employees).then((d) => {
      const items = d ? d.items : [];
      setEmployees(items);
      // CHANGED (Package X): start with the first ACTIVE employee (was the first of the list)
      const first = items.find((e) => e.is_active) || items[0];
      if (first) setUserId(String(first.id));
    });
  }, [load]);

  const tab = TABS[tabIndex] || TABS[0];
  const activeOnly = !!tab.activeOnly || !includeInactive;
  const isActive = (e) => !!Number(e.is_active ?? 1);

  // the employees the selector offers on this tab (the selected one always stays listed)
  const visibleEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    return (employees || []).filter((e) => {
      if (activeOnly && !isActive(e)) return false;
      if (!q) return true;
      return `${e.name || ""} ${e.job_role || ""}`.toLowerCase().includes(q) || String(e.id) === userId;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees, activeOnly, empSearch, userId]);

  // Plan for Employee (or "Include inactive" off): an inactive selection moves to the first active employee
  useEffect(() => {
    if (!employees || !activeOnly) return;
    const cur = employees.find((e) => String(e.id) === userId);
    if (cur && !isActive(cur)) {
      const first = employees.find(isActive);
      setUserId(first ? String(first.id) : "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOnly, employees, userId]);

  if (!employees) return <Loading />;
  if (!employees.length) return <Empty text="No employees found." />;

  const selectedEmp = employees.find((e) => String(e.id) === userId);
  // the employee the tabs get: on an active-only tab never an inactive one, not even for the one
  // render before the effect above moves the selection (no request goes out for him)
  const firstActive = employees.find(isActive);
  const tabUserId = activeOnly && selectedEmp && !isActive(selectedEmp) ? (firstActive ? String(firstActive.id) : "") : userId;
  const activeCount = employees.filter(isActive).length;
  const inactiveCount = employees.length - activeCount;
  const selectorList = visibleEmployees.some((e) => String(e.id) === tabUserId) || !selectedEmp || (activeOnly && !isActive(selectedEmp))
    ? visibleEmployees
    : [selectedEmp, ...visibleEmployees];

  return (
    <Box>
      {/* header */}
      <Flex justify="space-between" align={{ base: "flex-start", md: "center" }} direction={{ base: "column", md: "row" }} gap={3} mb={5}>
        <Box>
          <Text fontSize="xl" fontWeight="700" color="var(--chakra-colors-tx-gray-800)">Beat Plan</Text>
          <Text fontSize="sm" color="gray.500">Beats, weekly plans, approvals and visit history of your team</Text>
        </Box>
        <HStack spacing={2}>
          <Badge colorScheme="green" variant="subtle" px={3} py={1} borderRadius="full">{activeCount} active</Badge>
          {inactiveCount > 0 && <Badge colorScheme="gray" variant="subtle" px={3} py={1} borderRadius="full">{inactiveCount} inactive</Badge>}
        </HStack>
      </Flex>

      <Tabs isLazy variant="soft-rounded" colorScheme="teal" size="sm" index={tabIndex} onChange={setTabIndex}>
        <Box bg="surface.card" border="1px solid" borderColor="gray.100" borderRadius="14px" p={2} mb={4} overflowX="auto" boxShadow="sm">
          <TabList flexWrap={{ base: "nowrap", lg: "wrap" }} gap={1}>
            {TABS.map((t) => (
              <Tab key={t.label} data-testid={t.testid} whiteSpace="nowrap" fontWeight="600" color="var(--chakra-colors-tx-gray-600)" _selected={{ bg: "teal.500", color: "white" }}>
                {t.label}
              </Tab>
            ))}
          </TabList>
        </Box>

        {/* employee selector: only on the tabs that show one employee */}
        {tab.employee && (
          <Flex bg="surface.card" border="1px solid" borderColor="gray.100" borderRadius="14px" boxShadow="sm" p={4} mb={4}
            gap={4} align={{ base: "stretch", md: "flex-end" }} direction={{ base: "column", md: "row" }} wrap="wrap">
            <Field label="Search employee">
              <InputGroup size="sm" maxW={{ base: "100%", md: "220px" }}>
                <InputLeftElement pointerEvents="none"><SearchIcon color="gray.400" /></InputLeftElement>
                <Input placeholder="Name or role" value={empSearch} onChange={(e) => setEmpSearch(e.target.value)} data-testid="beat-employee-search" />
              </InputGroup>
            </Field>
            <Field label="Employee">
              <Select
                size="sm"
                minW={{ base: "100%", md: "320px" }}
                value={tabUserId}
                onChange={(e) => setUserId(e.target.value)}
                data-testid="beat-employee-select"
              >
                {!selectorList.length && <option value="">No employee matches</option>}
                {selectorList.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                    {e.job_role ? ` (${e.job_role})` : ""}
                    {isActive(e) ? "" : " - Inactive"}
                  </option>
                ))}
              </Select>
            </Field>
            {/* {tab.activeOnly ? (
              <Text fontSize="xs" color="gray.500" pb={1}>Only active employees can be planned.</Text>
            ) : (
              <Box pb={1}>
                <Checkbox size="sm" colorScheme="teal" isChecked={includeInactive} onChange={(e) => setIncludeInactive(e.target.checked)} data-testid="beat-include-inactive">
                  Include inactive employees
                </Checkbox>
              </Box>
            )} */}
            {/* {selectedEmp && tabUserId === userId && (
              <HStack ml={{ md: "auto" }} spacing={2} pb={1}>
                <Text fontSize="sm" fontWeight="600" color="var(--chakra-colors-tx-gray-700)">{selectedEmp.name}</Text>
                <Badge colorScheme={isActive(selectedEmp) ? "green" : "gray"}>{isActive(selectedEmp) ? "Active" : "Inactive"}</Badge>
              </HStack>
            )} */}
          </Flex>
        )}

        <Box bg="surface.card" border="1px solid" borderColor="gray.100" borderRadius="14px" boxShadow="sm" px={{ base: 3, md: 5 }} py={4} sx={TAB_AREA_SX}>
          <Box mb={4} pb={3} borderBottom="1px solid" borderColor="gray.100">
            <Text fontWeight="700" color="var(--chakra-colors-tx-gray-800)">{tab.label}</Text>
            <Text fontSize="xs" color="gray.500">{tab.hint}</Text>
          </Box>
          <TabPanels>
            <TabPanel px={0} pt={0}>
              <BeatsTab userId={tabUserId} load={load} />
            </TabPanel>
            <TabPanel px={0} pt={0}>
              <DateTab userId={tabUserId} load={load} />
            </TabPanel>
            <TabPanel px={0} pt={0}>
              <PlansTab userId={tabUserId} load={load} />
            </TabPanel>
            <TabPanel px={0} pt={0}>
              <ChangesTab userId={tabUserId} load={load} />
            </TabPanel>
            <TabPanel px={0} pt={0}>
              <ManageBeatsTab />
            </TabPanel>
            <TabPanel px={0} pt={0}>
              <EmployeePlansTab userId={tabUserId} />
            </TabPanel>
            <TabPanel px={0} pt={0}>
              <ApprovalsTab />
            </TabPanel>
            <TabPanel px={0} pt={0}>
              <LegacyBeatsTab />
            </TabPanel>
            <TabPanel px={0} pt={0}>
              <EmployeeBeatsTab />
            </TabPanel>
          </TabPanels>
        </Box>
      </Tabs>
    </Box>
  );
};

export default BeatPage;
