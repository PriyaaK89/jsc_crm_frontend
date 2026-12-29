// pages/Misc/AssignAreaTerritories.jsx — NEW (Package T, Assign Area integration, 22 Dec 2026)
// Parts of Misc → Assign Area for NAMED TERRITORIES (not a page of its own):
//   * NamedTerritoriesCard - "Named territories" list on the Assign Area page: search, status,
//     open history, Edit (hands the territory to the Assign Area area selector), Assign /
//     Reassign to any active employee (any designation, reason required to reassign),
//     Activate / Deactivate.
// A territory is created on Assign Area itself: select the employee's areas and enter a
// Territory name. Separate from Business Plan territories (nothing there is read or changed).
// The server checks VIEW_AREA_ASSIGNMENT / UPDATE_AREA_ASSIGNMENT on every call; canEdit only
// keeps the buttons in step.
import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  HStack,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Select,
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
  Tr,
  Wrap,
  WrapItem,
  useToast,
} from "@chakra-ui/react";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { AsyncButton } from "../../components/common/AsyncButton";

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

export const NamedTerritoriesCard = ({ canEdit, refreshKey = 0, onEdit, onChanged = () => {} }) => {
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [status, setStatus] = useState("active");
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState(null);
  const [action, setAction] = useState(null);

  const loadList = useCallback(async () => {
    try {
      const res = await API.get(API_ENDPOINTS.AREA_TERRITORIES, { params: { status, search } });
      setRows(res?.data?.data || []);
    } catch (error) {
      setRows([]);
      toast({ title: errMsg(error, "Could not load territories"), status: "error", duration: 3500 });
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

  return (
    <Box data-testid="named-territories">
      <Flex gap={3} mb={3} flexWrap="wrap" align="center">
        <Input size="sm" maxW="260px" placeholder="Search territory" value={search}
          onChange={(e) => setSearch(e.target.value)} data-testid="terr-search" />
        <Select size="sm" maxW="150px" value={status} onChange={(e) => setStatus(e.target.value)}
          data-testid="terr-status-filter">
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="all">All</option>
        </Select>
      </Flex>

      {rows === null ? (
        <Flex justify="center" py={8}><Spinner color={PRIMARY} /></Flex>
      ) : !rows.length ? (
        <Text fontSize="sm" color="gray.500" py={4}>
          No named territories yet. Select an employee's areas above and enter a Territory name to create one.
        </Text>
      ) : (
        <TableContainer borderWidth="1px" borderColor="gray.200" borderRadius="lg">
          <Table size="sm" data-testid="terr-table">
            <Thead bg="gray.50">
              <Tr><Th>Territory</Th><Th>Areas</Th><Th>Held by</Th><Th>Status</Th><Th /></Tr>
            </Thead>
            <Tbody>
              {rows.map((r) => (
                <Tr key={r.id} data-testid={`terr-row-${r.id}`}>
                  <Td><Text fontWeight="600">{r.name}</Text></Td>
                  <Td>{r.area_count} {LEVEL_TEXT[r.level] ? `${LEVEL_TEXT[r.level].toLowerCase()}` : ""}{r.state_count > 1 ? ` · ${r.state_count} states` : ""}</Td>
                  <Td>
                    {r.holder ? `${r.holder.name}${r.holder.job_role ? ` (${r.holder.job_role})` : ""}` : (
                      <Text as="span" color="gray.400">Not assigned</Text>
                    )}
                  </Td>
                  <Td><Badge colorScheme={r.is_active ? "green" : "gray"}>{r.is_active ? "Active" : "Inactive"}</Badge></Td>
                  <Td>
                    <HStack spacing={1} justify="flex-end">
                      {canEdit && r.is_active && r.level !== "mixed" && (
                        <Button size="xs" colorScheme="teal" variant="outline" onClick={() => onEdit(r.id)}
                          data-testid={`terr-row-edit-${r.id}`}>
                          Edit
                        </Button>
                      )}
                      <Button size="xs" variant="outline" onClick={() => openDetail(r.id)}
                        data-testid={`terr-row-open-${r.id}`}>
                        {canEdit ? "Reassign / history" : "History"}
                      </Button>
                    </HStack>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </TableContainer>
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
