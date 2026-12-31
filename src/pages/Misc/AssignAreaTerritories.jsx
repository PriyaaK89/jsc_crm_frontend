// pages/Misc/AssignAreaTerritories.jsx — NEW (Package T, Assign Area integration, 22 Dec 2026)
// Parts of Misc → Assign Area for NAMED TERRITORIES (not a page of its own):
//   * NamedTerritoriesCard - "Named territories" list on the Assign Area page: search, status,
//     (31 Dec 2026: new layout — summary tiles, holder filter, sort, table / phone cards)
//     open history, Edit (hands the territory to the Assign Area area selector), Assign /
//     Reassign to any active employee (any designation, reason required to reassign),
//     Activate / Deactivate.
// A territory is created on Assign Area itself: select the employee's areas and enter a
// Territory name. Separate from Business Plan territories (nothing there is read or changed).
// The server checks VIEW_AREA_ASSIGNMENT / UPDATE_AREA_ASSIGNMENT on every call; canEdit only
// keeps the buttons in step.
import React, { useCallback, useEffect, useMemo, useState } from "react"; // CHANGED (31 Dec 2026): + useMemo
import {
  Avatar, // NEW (31 Dec 2026): list layout
  Badge,
  Box,
  Button,
  ButtonGroup, // NEW (31 Dec 2026)
  Divider, // NEW (31 Dec 2026)
  Flex,
  FormControl,
  FormLabel,
  HStack,
  Icon, // NEW (31 Dec 2026)
  IconButton, // NEW (31 Dec 2026)
  Input,
  InputGroup, // NEW (31 Dec 2026)
  InputLeftElement, // NEW (31 Dec 2026)
  InputRightElement, // NEW (31 Dec 2026)
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Select,
  SimpleGrid, // NEW (31 Dec 2026)
  Spinner,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Table,
  TableContainer,
  Tabs,
  Tag,
  Tbody,
  Td,
  Text,
  Textarea,
  Th,
  Thead,
  Tooltip, // NEW (31 Dec 2026, Package 9)
  Tr,
  Wrap,
  WrapItem,
  useToast,
} from "@chakra-ui/react";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { AsyncButton } from "../../components/common/AsyncButton";
// NEW (31 Dec 2026): list layout icons (same Feather set as the Assign Area page)
import { FiClock, FiEdit2, FiLayers, FiMap, FiMapPin, FiRefreshCw, FiSearch, FiUserCheck, FiUserX, FiUsers, FiX } from "react-icons/fi";

const PRIMARY = "#237086";

const errMsg = (error, fallback) => error?.response?.data?.message || fallback;

const fmtDate = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
};

const areaLabel = (a) =>
  a.village_id
    ? `${a.district_name} / ${a.tehsil_name} / ${a.village_name}` // NEW (Package U)
    : a.tehsil_id ? `${a.district_name} / ${a.tehsil_name}` : `${a.district_name} (whole district)`;

const ACTION_LABELS = {
  CREATED: "Created",
  UPDATED: "Details changed",
  AREAS_ADDED: "Areas added",
  AREAS_REMOVED: "Areas removed",
  ASSIGNED: "Assigned",
  REASSIGNED: "Reassigned",
  UNASSIGNED: "Unassigned",
  ACTIVATED: "Activated",
  DEACTIVATED: "Deactivated",
};

const logDetailText = (detail) => {
  if (!detail) return "";
  let d = detail;
  if (typeof d === "string") {
    try {
      d = JSON.parse(d);
    } catch (e) {
      return detail;
    }
  }
  if (!d || typeof d !== "object") return String(d);
  const parts = [];
  if (d.from_employee_name || d.employee_name) {
    parts.push(
      d.from_employee_name
        ? `${d.from_employee_name} → ${d.employee_name || ""}`
        : `${d.employee_name}`,
    );
  }
  if (Array.isArray(d.areas) && d.areas.length) {
    parts.push(d.areas.map((a) => (typeof a === "string" ? a : a.label || areaLabel(a))).join(", "));
  }
  if (d.from && d.to) {
    if (d.from.name !== d.to.name) parts.push(`Name: ${d.from.name} → ${d.to.name}`);
    if ((d.from.description || "") !== (d.to.description || "")) parts.push("Description changed");
  }
  if (d.area_rows !== undefined) parts.push(`${d.area_rows} area row(s) given`);
  if (d.area_rows_deactivated !== undefined) parts.push(`${d.area_rows_deactivated} area row(s) ended`);
  return parts.join(" · ");
};

/* ---------------- employee picker (any designation) ---------------- */

const EmployeePicker = ({ value, onChange, excludeId }) => {
  const [search, setSearch] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    const t = setTimeout(() => {
      API.get(API_ENDPOINTS.AREA_TERRITORY_EMPLOYEES, { params: { search } })
        .then((res) => !ignore && setItems(res?.data?.data || []))
        .catch(() => !ignore && setItems([]))
        .finally(() => !ignore && setLoading(false));
    }, 300);
    return () => {
      ignore = true;
      clearTimeout(t);
    };
  }, [search]);

  return (
    <Box>
      <Input size="sm" mb={2} placeholder="Search employee by name or mobile" value={search}
        onChange={(e) => setSearch(e.target.value)} data-testid="terr-emp-search" />
      <Select size="sm" placeholder={loading ? "Loading..." : "Select employee"} value={value}
        onChange={(e) => onChange(e.target.value)} data-testid="terr-emp-select">
        {items
          .filter((u) => String(u.id) !== String(excludeId || ""))
          .map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
              {u.job_role ? ` (${u.job_role})` : ""}
              {u.department ? ` - ${u.department}` : ""}
            </option>
          ))}
      </Select>
    </Box>
  );
};

/* ---------------- assign / unassign / status modal ---------------- */

const ActionModal = ({ action, territory, onClose, onDone }) => {
  const toast = useToast();
  const [employeeId, setEmployeeId] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    setEmployeeId("");
    setReason("");
  }, [action, territory]);

  if (!action || !territory) return null;
  const holder = territory.holder;
  const isReassign = action === "assign" && !!holder;
  const reasonRequired = isReassign || action === "unassign" || action === "deactivate";

  const titles = {
    assign: isReassign ? `Reassign ${territory.name}` : `Assign ${territory.name}`,
    unassign: `Unassign ${territory.name}`,
    deactivate: `Deactivate ${territory.name}`,
    activate: `Activate ${territory.name}`,
  };

  const submit = async () => {
    if (action === "assign" && !employeeId) {
      toast({ title: "Select the employee", status: "warning", duration: 2500 });
      return;
    }
    if (reasonRequired && reason.trim().length < 3) {
      toast({ title: "Enter the reason", status: "warning", duration: 2500 });
      return;
    }
    try {
      let res;
      if (action === "assign") {
        res = await API.post(API_ENDPOINTS.AREA_TERRITORY_ASSIGN(territory.id), {
          employee_id: Number(employeeId),
          reason: reason.trim(),
        });
      } else if (action === "unassign") {
        res = await API.post(API_ENDPOINTS.AREA_TERRITORY_UNASSIGN(territory.id), { reason: reason.trim() });
      } else {
        res = await API.post(API_ENDPOINTS.AREA_TERRITORY_STATUS(territory.id), {
          is_active: action === "activate",
          reason: reason.trim(),
        });
      }
      toast({ title: res?.data?.message || "Done", status: "success", duration: 3000 });
      onDone(res?.data?.data);
    } catch (error) {
      toast({ title: errMsg(error, "Could not complete the action"), status: "error", duration: 4000, isClosable: true });
    }
  };

  return (
    <Modal isOpen onClose={onClose} size="lg">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>{titles[action]}</ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          {holder && (
            <Text fontSize="sm" mb={3}>
              Current holder: <b>{holder.employee_name}</b>
              {holder.job_role ? ` (${holder.job_role})` : ""} since {fmtDate(holder.assigned_at)}
            </Text>
          )}
          {action === "assign" && (
            <FormControl mb={3} isRequired>
              <FormLabel fontSize="sm">{isReassign ? "New employee" : "Employee"}</FormLabel>
              <EmployeePicker value={employeeId} onChange={setEmployeeId} excludeId={holder?.employee_id} />
              <Text fontSize="xs" color="gray.500" mt={1}>
                Any active employee can hold a territory. The territory's areas are added to the
                employee's Assign Area list{isReassign ? ` and removed from ${holder.employee_name}'s` : ""}.
              </Text>
            </FormControl>
          )}
          {action === "deactivate" && holder && (
            <Text fontSize="sm" color="var(--chakra-colors-tx-orange-600)" mb={3}>
              Deactivating also ends {holder.employee_name}'s assignment of this territory.
            </Text>
          )}
          <FormControl isRequired={reasonRequired}>
            <FormLabel fontSize="sm">Reason{reasonRequired ? "" : " (optional)"}</FormLabel>
            <Textarea size="sm" value={reason} maxLength={255} onChange={(e) => setReason(e.target.value)}
              data-testid="terr-reason" />
          </FormControl>
        </ModalBody>
        <ModalFooter gap={2}>
          <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <AsyncButton size="sm" colorScheme={action === "deactivate" || action === "unassign" ? "red" : "teal"}
            onClick={submit} data-testid="terr-action-submit">
            Confirm
          </AsyncButton>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

/* ---------------- detail modal ---------------- */

const TerritoryDetail = ({ territory, onClose, canEdit, onEdit, onAction }) => {
  if (!territory) return null;
  const h = territory.history || { areas: [], assignments: [], log: [] };
  return (
    <Modal isOpen onClose={onClose} size="4xl" scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>
          <HStack spacing={2}>
            <Text>{territory.name}</Text>
            <Badge colorScheme={territory.is_active ? "green" : "gray"}>
              {territory.is_active ? "Active" : "Inactive"}
            </Badge>
          </HStack>
          {territory.description && (
            <Text fontSize="sm" fontWeight="normal" color="var(--chakra-colors-tx-gray-600)">{territory.description}</Text>
          )}
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          <Text fontSize="sm" mb={2}>
            Holder:{" "}
            {territory.holder ? (
              <b>
                {territory.holder.employee_name}
                {territory.holder.job_role ? ` (${territory.holder.job_role})` : ""}
              </b>
            ) : (
              <i>not assigned</i>
            )}
            {territory.holder ? ` since ${fmtDate(territory.holder.assigned_at)}` : ""}
          </Text>
          <Text fontSize="sm" mb={2}>States: {(territory.state_names || []).join(", ") || "-"}</Text>

          {canEdit && (
            <HStack spacing={2} mb={4} flexWrap="wrap">
              {territory.is_active && territory.level !== "mixed" && (
                <Button size="xs" onClick={onEdit} data-testid="terr-edit">Edit name / areas</Button>
              )}
              {territory.is_active && (
                <Button size="xs" colorScheme="teal" onClick={() => onAction("assign")} data-testid="terr-assign">
                  {territory.holder ? "Reassign" : "Assign"}
                </Button>
              )}
              {territory.holder && (
                <Button size="xs" colorScheme="orange" variant="outline" onClick={() => onAction("unassign")}
                  data-testid="terr-unassign">
                  Unassign
                </Button>
              )}
              <Button size="xs" colorScheme={territory.is_active ? "red" : "green"} variant="outline"
                onClick={() => onAction(territory.is_active ? "deactivate" : "activate")} data-testid="terr-status">
                {territory.is_active ? "Deactivate" : "Activate"}
              </Button>
            </HStack>
          )}

          <Tabs size="sm" variant="enclosed" isLazy>
            <TabList>
              <Tab>Areas ({territory.areas.length})</Tab>
              <Tab>Assignment history ({h.assignments.length})</Tab>
              <Tab>Area history ({h.areas.length})</Tab>
              <Tab>Activity ({h.log.length})</Tab>
            </TabList>
            <TabPanels>
              <TabPanel px={0}>
                <Wrap spacing={1}>
                  {territory.areas.map((a) => (
                    <WrapItem key={a.id}>
                      <Tag size="sm" colorScheme={a.tehsil_id ? "teal" : "purple"} borderRadius="full">
                        {a.state_name}: {a.label}
                      </Tag>
                    </WrapItem>
                  ))}
                </Wrap>
              </TabPanel>
              <TabPanel px={0}>
                <TableContainer>
                  <Table size="sm">
                    <Thead>
                      <Tr><Th>Employee</Th><Th>Assigned</Th><Th>Ended</Th><Th>Reason</Th></Tr>
                    </Thead>
                    <Tbody>
                      {h.assignments.map((x) => (
                        <Tr key={x.id}>
                          <Td>{x.employee_name}{x.job_role ? ` (${x.job_role})` : ""}</Td>
                          <Td>{fmtDate(x.assigned_at)}{x.assigned_by_name ? ` by ${x.assigned_by_name}` : ""}</Td>
                          <Td>
                            {x.ended_at ? `${fmtDate(x.ended_at)}${x.ended_by_name ? ` by ${x.ended_by_name}` : ""}` : (
                              <Badge colorScheme="green">Current</Badge>
                            )}
                          </Td>
                          <Td>{x.end_reason || ""}</Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              </TabPanel>
              <TabPanel px={0}>
                <TableContainer>
                  <Table size="sm">
                    <Thead>
                      <Tr><Th>Area</Th><Th>Added</Th><Th>Removed</Th></Tr>
                    </Thead>
                    <Tbody>
                      {h.areas.map((a) => (
                        <Tr key={a.id}>
                          <Td>{a.state_name}: {a.label}</Td>
                          <Td>{fmtDate(a.added_at)}{a.added_by_name ? ` by ${a.added_by_name}` : ""}</Td>
                          <Td>
                            {a.removed_at ? `${fmtDate(a.removed_at)}${a.removed_by_name ? ` by ${a.removed_by_name}` : ""}` : (
                              <Badge colorScheme="green">In territory</Badge>
                            )}
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              </TabPanel>
              <TabPanel px={0}>
                <TableContainer>
                  <Table size="sm">
                    <Thead>
                      <Tr><Th>When</Th><Th>Action</Th><Th>Details</Th><Th>By</Th><Th>Remarks</Th></Tr>
                    </Thead>
                    <Tbody>
                      {h.log.map((l) => (
                        <Tr key={l.id}>
                          <Td whiteSpace="nowrap">{fmtDate(l.acted_at)}</Td>
                          <Td>{ACTION_LABELS[l.action] || l.action}</Td>
                          <Td whiteSpace="normal" maxW="320px">{logDetailText(l.detail)}</Td>
                          <Td>{l.acted_by_name || ""}</Td>
                          <Td whiteSpace="normal">{l.remarks || ""}</Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

/* ---------------- named territories card (Assign Area page) ---------------- */

const LEVEL_TEXT = { district: "Districts", tehsil: "Tehsils", village: "Villages", mixed: "Mixed levels" }; // CHANGED (Package U): + villages

// NEW (31 Dec 2026, Package 9): "Alwar (whole) · Jaipur · 3 tehsils · Sikar · 12 villages"
const districtDetail = (d) => {
  const parts = [];
  if (d.whole) parts.push("whole district");
  if (d.tehsils) parts.push(`${d.tehsils} tehsil${d.tehsils > 1 ? "s" : ""}`);
  if (d.villages) parts.push(`${d.villages} village${d.villages > 1 ? "s" : ""}`);
  return parts.join(", ");
};
const DistrictChips = ({ districts }) => {
  const list = Array.isArray(districts) ? districts : [];
  const [open, setOpen] = useState(false);
  if (!list.length) return null;
  const MAX = 6;
  const shown = open ? list : list.slice(0, MAX);
  return (
    <Flex gap={1} mt={1} flexWrap="wrap" data-testid="terr-districts">
      {shown.map((d) => (
        <Tooltip key={`${d.district_id}-${d.district_name}`} label={`${d.district_name}${d.state_name ? `, ${d.state_name}` : ""} — ${districtDetail(d)}`} hasArrow>
          <Tag size="sm" variant="subtle" colorScheme={d.whole ? "purple" : d.villages ? "orange" : "teal"} borderRadius="full">
            {d.district_name || "—"}
            {!d.whole && (d.tehsils || d.villages) ? (
              <Text as="span" ml={1} opacity={0.75} fontSize="10px">
                ({[d.tehsils ? `${d.tehsils}T` : "", d.villages ? `${d.villages}V` : ""].filter(Boolean).join(" · ")})
              </Text>
            ) : null}
          </Tag>
        </Tooltip>
      ))}
      {list.length > MAX && (
        <Button size="xs" variant="link" colorScheme="teal" onClick={() => setOpen((v) => !v)}>
          {open ? "Show less" : `+${list.length - MAX} more`}
        </Button>
      )}
    </Flex>
  );
};

/* ---------------- list helpers (CHANGED 31 Dec 2026: new list layout) ---------------- */

const initials = (name) => String(name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0] || "").join("").toUpperCase() || "?";
const shortDate = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};
// "3 districts · 5 tehsils · 12 villages" from the district list (falls back to the area count)
const coverageText = (r) => {
  const ds = Array.isArray(r.districts) ? r.districts : [];
  if (!ds.length) return `${r.area_count} ${LEVEL_TEXT[r.level] ? LEVEL_TEXT[r.level].toLowerCase() : "areas"}`;
  const tehsils = ds.reduce((s, d) => s + (d.tehsils || 0), 0);
  const villages = ds.reduce((s, d) => s + (d.villages || 0), 0);
  const whole = ds.filter((d) => d.whole).length;
  const parts = [`${ds.length} district${ds.length > 1 ? "s" : ""}`];
  if (whole && whole < ds.length) parts.push(`${whole} whole`);
  if (tehsils) parts.push(`${tehsils} tehsil${tehsils > 1 ? "s" : ""}`);
  if (villages) parts.push(`${villages} village${villages > 1 ? "s" : ""}`);
  return parts.join(" · ");
};
const statesText = (r) => {
  const names = [...new Set((r.districts || []).map((d) => d.state_name).filter(Boolean))];
  if (names.length) return names.join(", ");
  return r.state_count > 1 ? `${r.state_count} states` : "";
};

const StatusPill = ({ active }) => (
  <HStack as="span" spacing={1.5} px={2.5} py={0.5} borderRadius="full" display="inline-flex"
    bg={active ? "green.50" : "gray.100"} color={active ? "green.700" : "gray.600"}
    _dark={{ bg: active ? "rgba(72,187,120,0.15)" : "whiteAlpha.100", color: active ? "green.300" : "gray.300" }}
    fontSize="xs" fontWeight="700" whiteSpace="nowrap">
    <Box w="6px" h="6px" borderRadius="full" bg={active ? "green.500" : "gray.400"} />
    <Text as="span">{active ? "Active" : "Inactive"}</Text>
  </HStack>
);

const HolderCell = ({ holder }) => holder ? (
  <HStack spacing={2.5} align="center" minW={0}>
    <Avatar size="sm" name={holder.name} bg={PRIMARY} color="white" />
    <Box minW={0}>
      <Text fontSize="sm" fontWeight="600" noOfLines={1}>{holder.name}</Text>
      <Text fontSize="xs" color="var(--chakra-colors-tx-gray-600)" noOfLines={1}>
        {[holder.job_role, holder.assigned_at ? `since ${shortDate(holder.assigned_at)}` : ""].filter(Boolean).join(" · ") || "—"}
      </Text>
    </Box>
  </HStack>
) : (
  <HStack spacing={2} color="orange.500">
    <Icon as={FiUserX} boxSize="16px" />
    <Text fontSize="sm" fontWeight="600">Not assigned</Text>
  </HStack>
);

const TerritoryName = ({ r }) => (
  <HStack spacing={3} align="flex-start" minW={0}>
    <Flex w="38px" h="38px" borderRadius="lg" flexShrink={0} align="center" justify="center"
      bg={r.is_active ? "rgba(35,112,134,0.10)" : "gray.100"} _dark={{ bg: "whiteAlpha.100" }}
      color={r.is_active ? PRIMARY : "gray.500"} fontWeight="800" fontSize="sm">
      {initials(r.name)}
    </Flex>
    <Box minW={0}>
      <Text fontWeight="700" fontSize="sm" noOfLines={1} title={r.name}>{r.name}</Text>
      {r.description ? (
        <Text fontSize="xs" color="var(--chakra-colors-tx-gray-600)" noOfLines={1} title={r.description}>{r.description}</Text>
      ) : null}
      <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)" mt={0.5}>
        {r.updated_at ? `Updated ${shortDate(r.updated_at)}` : r.created_at ? `Created ${shortDate(r.created_at)}` : ""}
        {r.created_by_name ? ` · by ${r.created_by_name}` : ""}
      </Text>
    </Box>
  </HStack>
);

const CoverageCell = ({ r }) => (
  <Box minW={0}>
    <HStack spacing={1.5} color="var(--chakra-colors-tx-gray-700)">
      <Icon as={FiMapPin} boxSize="13px" color={PRIMARY} />
      <Text fontSize="sm" fontWeight="600">{coverageText(r)}</Text>
    </HStack>
    {statesText(r) ? <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)" ml="19px">{statesText(r)}</Text> : null}
    {/* NEW (31 Dec 2026, Package 9): the district names, with what is held inside each */}
    <DistrictChips districts={r.districts} />
  </Box>
);

const RowActions = ({ r, canEdit, onEdit, onOpen, full }) => (
  <HStack spacing={1.5} justify={full ? "stretch" : "flex-end"} w={full ? "100%" : undefined}>
    {canEdit && r.is_active && r.level !== "mixed" && (
      <Button size="xs" variant="outline" colorScheme="teal" leftIcon={<FiEdit2 />} onClick={() => onEdit(r.id)}
        flex={full ? 1 : undefined} data-testid={`terr-${full ? "card" : "row"}-edit-${r.id}`}>
        Edit
      </Button>
    )}
    <Button size="xs" bg={PRIMARY} color="white" _hover={{ bg: "#1B5A6B" }} leftIcon={canEdit ? <FiUsers /> : <FiClock />}
      onClick={() => onOpen(r.id)} flex={full ? 1 : undefined} data-testid={`terr-${full ? "card" : "row"}-open-${r.id}`}>
      {canEdit ? (r.holder ? "Reassign / history" : "Assign / history") : "History"}
    </Button>
  </HStack>
);

const StatTile = ({ label, value, icon, tone, active, onClick, testId }) => (
  <Box as={onClick ? "button" : "div"} type={onClick ? "button" : undefined} onClick={onClick} textAlign="left" px={3.5} py={2.5} borderRadius="lg" border="1px solid"
    borderColor={active ? tone : "var(--chakra-colors-dkbd-hdbdbdb, #e2e8f0)"} bg="surface.card"
    boxShadow={active ? `0 0 0 1px ${tone}` : "none"} transition="all .15s" _hover={onClick ? { borderColor: tone } : undefined} data-testid={testId}>
    <HStack spacing={2.5}>
      <Flex w="30px" h="30px" borderRadius="md" align="center" justify="center" bg={`${tone}1A`} color={tone}><Icon as={icon} boxSize="15px" /></Flex>
      <Box>
        <Text fontSize="lg" fontWeight="800" lineHeight="1.1">{value}</Text>
        <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)" fontWeight="600">{label}</Text>
      </Box>
    </HStack>
  </Box>
);

const SORTS = [
  { value: "name", label: "Name (A–Z)" },
  { value: "updated", label: "Recently updated" },
  { value: "areas", label: "Most areas" },
  { value: "holder", label: "Holder name" },
];

// CHANGED (31 Dec 2026): new list layout — summary tiles, search with clear, status tabs,
// holder filter, sort, table on wide screens and cards on phones. Loading, the detail /
// history modal, Edit, Assign / Reassign / Unassign and Activate / Deactivate are unchanged.
export const NamedTerritoriesCard = ({ canEdit, refreshKey = 0, onEdit, onChanged = () => {} }) => {
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [status, setStatus] = useState("active");
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState(null);
  const [action, setAction] = useState(null);
  // NEW (31 Dec 2026): list-only filters, worked out in the browser on the loaded rows
  const [holderFilter, setHolderFilter] = useState("all"); // all | assigned | unassigned
  const [sort, setSort] = useState("name");
  const [loading, setLoading] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await API.get(API_ENDPOINTS.AREA_TERRITORIES, { params: { status, search } });
      setRows(res?.data?.data || []);
    } catch (error) {
      setRows([]);
      toast({ title: errMsg(error, "Could not load territories"), status: "error", duration: 3500 });
    } finally {
      setLoading(false);
    }
  }, [status, search, toast]);

  useEffect(() => {
    const t = setTimeout(loadList, 300);
    return () => clearTimeout(t);
  }, [loadList, refreshKey]);

  const openDetail = async (id) => {
    try {
      const res = await API.get(API_ENDPOINTS.AREA_TERRITORY(id));
      setDetail(res?.data?.data || null);
    } catch (error) {
      toast({ title: errMsg(error, "Could not load the territory"), status: "error", duration: 3500 });
    }
  };

  const afterChange = (data) => {
    if (data) setDetail(data);
    loadList();
    onChanged();
  };

  const all = rows || [];
  const counts = useMemo(() => ({
    total: all.length,
    assigned: all.filter((r) => r.holder).length,
    unassigned: all.filter((r) => !r.holder).length,
    districts: new Set(all.flatMap((r) => (r.districts || []).map((d) => d.district_id || d.district_name))).size,
  }), [all]);

  const shown = useMemo(() => {
    let list = all;
    if (holderFilter === "assigned") list = list.filter((r) => r.holder);
    if (holderFilter === "unassigned") list = list.filter((r) => !r.holder);
    const by = {
      name: (a, b) => String(a.name).localeCompare(String(b.name)),
      updated: (a, b) => String(b.updated_at || b.created_at || "").localeCompare(String(a.updated_at || a.created_at || "")),
      areas: (a, b) => (b.area_count - a.area_count) || String(a.name).localeCompare(String(b.name)),
      holder: (a, b) => String(a.holder?.name || "~").localeCompare(String(b.holder?.name || "~")),
    }[sort];
    return by ? [...list].sort(by) : list;
  }, [all, holderFilter, sort]);

  const filtersOn = !!search.trim() || holderFilter !== "all" || status !== "active";
  const resetFilters = () => { setSearch(""); setHolderFilter("all"); setStatus("active"); };

  return (
    <Box data-testid="named-territories">
      {/* summary */}
      {rows !== null && rows.length > 0 && (
        <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3} mb={4}>
          <StatTile label={status === "active" ? "Active territories" : status === "inactive" ? "Inactive territories" : "Territories"} value={counts.total}
            icon={FiLayers} tone={PRIMARY} active={holderFilter === "all"} onClick={() => setHolderFilter("all")} testId="terr-stat-total" />
          <StatTile label="Assigned" value={counts.assigned} icon={FiUserCheck} tone="#2F855A" active={holderFilter === "assigned"}
            onClick={() => setHolderFilter((v) => (v === "assigned" ? "all" : "assigned"))} testId="terr-stat-assigned" />
          <StatTile label="Not assigned" value={counts.unassigned} icon={FiUserX} tone="#DD6B20" active={holderFilter === "unassigned"}
            onClick={() => setHolderFilter((v) => (v === "unassigned" ? "all" : "unassigned"))} testId="terr-stat-unassigned" />
          <StatTile label="Districts covered" value={counts.districts} icon={FiMapPin} tone="#6B46C1" testId="terr-stat-districts" />
        </SimpleGrid>
      )}

      {/* toolbar */}
      <Flex gap={3} mb={3} flexWrap="wrap" align="center" justify="space-between">
        <HStack spacing={3} flexWrap="wrap" flex="1" minW="260px">
          <InputGroup size="sm" maxW={{ base: "100%", md: "320px" }}>
            <InputLeftElement pointerEvents="none" color="gray.400"><FiSearch /></InputLeftElement>
            <Input borderRadius="md" placeholder="Search territory name" value={search}
              onChange={(e) => setSearch(e.target.value)} data-testid="terr-search" />
            {search ? (
              <InputRightElement>
                <IconButton aria-label="Clear search" size="xs" variant="ghost" icon={<FiX />} onClick={() => setSearch("")} />
              </InputRightElement>
            ) : null}
          </InputGroup>
          <ButtonGroup size="sm" isAttached variant="outline" data-testid="terr-status-filter">
            {[["active", "Active"], ["inactive", "Inactive"], ["all", "All"]].map(([v, l]) => (
              <Button key={v} onClick={() => setStatus(v)} data-testid={`terr-status-${v}`}
                bg={status === v ? PRIMARY : undefined} color={status === v ? "white" : undefined} borderColor={status === v ? PRIMARY : undefined}
                _hover={{ bg: status === v ? "#1B5A6B" : "blackAlpha.50" }}>
                {l}
              </Button>
            ))}
          </ButtonGroup>
        </HStack>
        <HStack spacing={2}>
          <Text fontSize="xs" color="var(--chakra-colors-tx-gray-600)" whiteSpace="nowrap">Sort</Text>
          <Select size="sm" w="170px" borderRadius="md" value={sort} onChange={(e) => setSort(e.target.value)} data-testid="terr-sort">
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
          <Tooltip label="Refresh" hasArrow>
            <IconButton aria-label="Refresh" size="sm" variant="ghost" icon={<FiRefreshCw />} onClick={loadList} isLoading={loading && rows !== null} />
          </Tooltip>
        </HStack>
      </Flex>

      {rows !== null && rows.length > 0 && (
        <Flex justify="space-between" align="center" mb={2} fontSize="xs" color="var(--chakra-colors-tx-gray-600)">
          <Text>
            Showing <b>{shown.length}</b> of {rows.length} territor{rows.length === 1 ? "y" : "ies"}
            {holderFilter !== "all" ? ` · ${holderFilter === "assigned" ? "assigned" : "not assigned"} only` : ""}
          </Text>
          {filtersOn && <Button size="xs" variant="link" colorScheme="teal" onClick={resetFilters}>Clear filters</Button>}
        </Flex>
      )}

      {rows === null ? (
        <Flex justify="center" py={10}><Spinner color={PRIMARY} /></Flex>
      ) : !shown.length ? (
        <Flex direction="column" align="center" py={10} px={4} gap={2} borderWidth="1px" borderStyle="dashed"
          borderColor="var(--chakra-colors-dkbd-hdbdbdb, #e2e8f0)" borderRadius="lg" textAlign="center">
          <Flex w="44px" h="44px" borderRadius="full" align="center" justify="center" bg="rgba(35,112,134,0.10)" color={PRIMARY}>
            <Icon as={FiMap} boxSize="20px" />
          </Flex>
          {rows.length || filtersOn ? (
            <>
              <Text fontWeight="700">No territory matches</Text>
              <Text fontSize="sm" color="var(--chakra-colors-tx-gray-600)">Try another name or clear the filters.</Text>
              <Button size="sm" variant="outline" colorScheme="teal" onClick={resetFilters}>Clear filters</Button>
            </>
          ) : (
            <>
              <Text fontWeight="700">No named territories yet</Text>
              <Text fontSize="sm" color="var(--chakra-colors-tx-gray-600)" maxW="460px">
                Select an employee's areas above and enter a Territory name to create one.
              </Text>
            </>
          )}
        </Flex>
      ) : (
        <>
          {/* wide screens: table */}
          <TableContainer display={{ base: "none", lg: "block" }} borderWidth="1px" borderColor="var(--chakra-colors-dkbd-hdbdbdb, #e2e8f0)"
            borderRadius="lg" whiteSpace="normal" opacity={loading ? 0.6 : 1} transition="opacity .15s">
            <Table size="sm" data-testid="terr-table" sx={{ "td, th": { px: 4 } }}>
              <Thead bg="gray.50" _dark={{ bg: "whiteAlpha.50" }}>
                <Tr>
                  <Th py={3} w="28%">Territory</Th>
                  <Th py={3} w="34%">Coverage</Th>
                  <Th py={3} w="20%">Held by</Th>
                  <Th py={3}>Status</Th>
                  <Th py={3} textAlign="right">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {shown.map((r) => (
                  <Tr key={r.id} data-testid={`terr-row-${r.id}`} _hover={{ bg: "blackAlpha.50", _dark: { bg: "whiteAlpha.50" } }}
                    opacity={r.is_active ? 1 : 0.75} sx={{ td: { py: 3, verticalAlign: "top" } }}>
                    <Td maxW="300px"><TerritoryName r={r} /></Td>
                    <Td maxW="420px"><CoverageCell r={r} /></Td>
                    <Td maxW="240px"><HolderCell holder={r.holder} /></Td>
                    <Td><StatusPill active={r.is_active} /></Td>
                    <Td><RowActions r={r} canEdit={canEdit} onEdit={onEdit} onOpen={openDetail} /></Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </TableContainer>

          {/* phones / tablets: cards */}
          <SimpleGrid display={{ base: "grid", lg: "none" }} columns={{ base: 1, md: 2 }} spacing={3} data-testid="terr-cards">
            {shown.map((r) => (
              <Box key={r.id} borderWidth="1px" borderColor="var(--chakra-colors-dkbd-hdbdbdb, #e2e8f0)" borderRadius="lg" p={4}
                bg="surface.card" opacity={r.is_active ? 1 : 0.8} data-testid={`terr-card-${r.id}`}>
                <Flex justify="space-between" align="flex-start" gap={2} mb={3}>
                  <TerritoryName r={r} />
                  <StatusPill active={r.is_active} />
                </Flex>
                <Box mb={3}><CoverageCell r={r} /></Box>
                <Divider mb={3} />
                <Flex justify="space-between" align="center" gap={3} flexWrap="wrap">
                  <HolderCell holder={r.holder} />
                </Flex>
                <Box mt={3}><RowActions r={r} canEdit={canEdit} onEdit={onEdit} onOpen={openDetail} full /></Box>
              </Box>
            ))}
          </SimpleGrid>
        </>
      )}

      <TerritoryDetail
        territory={detail && !action ? detail : null}
        onClose={() => setDetail(null)}
        canEdit={canEdit}
        onEdit={() => {
          const id = detail.id;
          setDetail(null);
          onEdit(id);
        }}
        onAction={(a) => setAction(a)}
      />

      <ActionModal
        action={action}
        territory={detail}
        onClose={() => setAction(null)}
        onDone={(data) => {
          setAction(null);
          afterChange(data);
        }}
      />
    </Box>
  );
};
