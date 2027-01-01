// pages/Misc/AssignAreaHierarchy.jsx — NEW (1 Jan 2027, Package 11)
// Business Development → Assign Area → "Territory hierarchy" (a section of the Assign Area page,
// under Named territories):
//
//   Named Territory ──merge 2+──▶ Area ──merge 2+──▶ Region ──merge 2+──▶ Zone
//
//   * Overview: the whole tree (Zone › Region › Area › Named Territory) with heads / holders and
//     counts, plus what is not placed yet.
//   * Areas / Regions / Zones tabs: search, filter, create (merge), edit (rename / add / remove
//     members), assign or change the head, history, archive.
//   * One parent only: an item already in another Area / Region / Zone is shown but cannot be ticked.
//   * The head of an Area / Region / Zone supervises it: no Assign Area rows are given and the Named
//     Territories keep their own holders (Named Territories / Assign Area work exactly as before).
// The server checks VIEW_AREA_ASSIGNMENT / UPDATE_AREA_ASSIGNMENT on every call; canEdit only keeps
// the buttons in step. Needs sql/TH1 (without it the section says so and changes nothing).
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert, AlertDescription, AlertIcon, Avatar, Badge, Box, Button, Checkbox, Collapse, Flex, FormControl,
  FormHelperText, FormLabel, HStack, Icon, IconButton, Input, InputGroup, InputLeftElement, Modal, ModalBody,
  ModalCloseButton, ModalContent, ModalFooter, ModalHeader, ModalOverlay, Select, SimpleGrid, Spinner, Stack, Tab,
  TabList, TabPanel, TabPanels, Table, TableContainer, Tabs, Tag, Tbody, Td, Text, Textarea, Th, Thead, Tooltip, Tr,
  Wrap, WrapItem, useToast,
} from "@chakra-ui/react";
import {
  FiArchive, FiChevronDown, FiChevronRight, FiClock, FiEdit2, FiFlag, FiGitMerge, FiGlobe, FiLayers, FiMapPin,
  FiPlus, FiRefreshCw, FiSearch, FiUserCheck,
} from "react-icons/fi";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { AsyncButton } from "../../components/common/AsyncButton";
import SearchableSelect from "../../components/common/SearchableSelect";

const PRIMARY = "#237086";
const errMsg = (error, fallback) => error?.response?.data?.message || fallback;
const fmtDate = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
};

// the four levels: words, colours, icons
export const LEVEL_UI = {
  ZONE: { label: "Zone", plural: "Zones", color: "purple", icon: FiGlobe, member: "REGION" },
  REGION: { label: "Region", plural: "Regions", color: "blue", icon: FiFlag, member: "AREA" },
  AREA: { label: "Area", plural: "Areas", color: "teal", icon: FiLayers, member: "TERRITORY" },
  TERRITORY: { label: "Named Territory", plural: "Named Territories", color: "gray", icon: FiMapPin, member: null },
};
const an = (w) => (/^[AEIOU]/i.test(w) ? `an ${w}` : `a ${w}`);

const ACTIONS = {
  CREATED: "Created", UPDATED: "Details changed", MEMBERS_ADDED: "Members added", MEMBERS_REMOVED: "Members removed",
  HEAD_ASSIGNED: "Head assigned", HEAD_CHANGED: "Head changed", HEAD_REMOVED: "Head removed", ARCHIVED: "Archived",
};
const logText = (d) => {
  if (!d || typeof d !== "object") return d ? String(d) : "";
  const parts = [];
  if (d.from_employee_name) parts.push(`${d.from_employee_name} → ${d.employee_name}`);
  else if (d.employee_name) parts.push(d.employee_name);
  if (Array.isArray(d.members) && d.members.length) parts.push(d.members.join(", "));
  if (d.from && d.to) {
    if (d.from.name !== d.to.name) parts.push(`Name: ${d.from.name} → ${d.to.name}`);
    if ((d.from.code || "") !== (d.to.code || "")) parts.push(`Code: ${d.from.code || "-"} → ${d.to.code || "-"}`);
    if ((d.from.description || "") !== (d.to.description || "")) parts.push("Description changed");
  }
  if (d.members_released !== undefined) parts.push(`${d.members_released} member(s) released`);
  return parts.join(" · ");
};

/* ------------------------------------------------------------------ small pieces */

const LevelBadge = ({ level, ...p }) => {
  const u = LEVEL_UI[level] || LEVEL_UI.TERRITORY;
  return (
    <Badge colorScheme={u.color} variant="subtle" borderRadius="md" px={2} fontSize="10px" {...p}>
      <HStack spacing={1}><Icon as={u.icon} boxSize={3} /><span>{u.label}</span></HStack>
    </Badge>
  );
};

const Person = ({ p, empty = "No head", emptyColor = "orange", size = "xs" }) =>
  p ? (
    <HStack spacing={2} minW={0}>
      <Avatar size={size} name={p.name} bg={PRIMARY} color="white" />
      <Box minW={0}>
        <Text fontSize="sm" fontWeight="600" noOfLines={1}>{p.name}</Text>
        {p.job_role && <Text fontSize="xs" color="gray.500" noOfLines={1}>{p.job_role}</Text>}
      </Box>
    </HStack>
  ) : (
    <Tag size="sm" colorScheme={emptyColor} variant="subtle">{empty}</Tag>
  );

const coverage = (g) => {
  const c = g.counts || {};
  const bits = [];
  if (g.level === "ZONE") bits.push(`${c.regions} region${c.regions === 1 ? "" : "s"}`);
  if (g.level === "ZONE" || g.level === "REGION") bits.push(`${c.areas} area${c.areas === 1 ? "" : "s"}`);
  bits.push(`${c.territories} territor${c.territories === 1 ? "y" : "ies"}`);
  bits.push(`${c.districts} district${c.districts === 1 ? "" : "s"}`);
  return bits.join(" · ");
};

const Tile = ({ icon, color, label, value, note }) => (
  <Box borderWidth="1px" borderColor="gray.100" borderRadius="xl" p={3} bg="var(--chakra-colors-surface-card)">
    <HStack spacing={3} align="flex-start">
      <Flex boxSize={9} borderRadius="lg" bg={`${color}.50`} color={`${color}.600`} align="center" justify="center" flexShrink={0}>
        <Icon as={icon} boxSize={5} />
      </Flex>
      <Box minW={0}>
        <Text fontSize="xl" fontWeight="800" lineHeight="1.1">{value}</Text>
        <Text fontSize="xs" color="gray.600" fontWeight="600">{label}</Text>
        {note && <Text fontSize="11px" color="gray.500" noOfLines={1}>{note}</Text>}
      </Box>
    </HStack>
  </Box>
);

const MemberChips = ({ members, max = 3 }) => {
  const shown = (members || []).slice(0, max);
  const rest = (members || []).slice(max);
  return (
    <Wrap spacing={1}>
      {shown.map((m) => (
        <WrapItem key={`${m.type}-${m.id}`}><Tag size="sm" variant="subtle" colorScheme={LEVEL_UI[m.type]?.color || "gray"}>{m.name}</Tag></WrapItem>
      ))}
      {rest.length > 0 && (
        <WrapItem>
          <Tooltip hasArrow label={rest.map((m) => m.name).join(", ")}>
            <Tag size="sm" variant="outline">+{rest.length} more</Tag>
          </Tooltip>
        </WrapItem>
      )}
    </Wrap>
  );
};

/* ------------------------------------------------------------------ employee select */

const useEmployees = () => {
  const [list, setList] = useState([]);
  useEffect(() => {
    API.get(API_ENDPOINTS.AREA_TERRITORY_EMPLOYEES).then((r) => setList(r?.data?.data || [])).catch(() => setList([]));
  }, []);
  return list;
};

const EmployeeSelect = ({ value, onChange, excludeId, employees }) => (
  <SearchableSelect placeholder="Search and select an employee" value={value} onChange={(e) => onChange(e.target.value)}>
    {employees
      .filter((u) => String(u.id) !== String(excludeId || ""))
      .map((u) => (
        <option key={u.id} value={u.id}>
          {u.name}{u.job_role ? ` (${u.job_role})` : ""}{u.department ? ` - ${u.department}` : ""}
        </option>
      ))}
  </SearchableSelect>
);

/* ------------------------------------------------------------------ create / edit (merge) */

const GroupModal = ({ mode, level, group, data, employees, onClose, onDone }) => {
  const toast = useToast();
  const L = LEVEL_UI[level];
  const M = LEVEL_UI[L.member];
  const [name, setName] = useState(group?.name || "");
  const [code, setCode] = useState(group?.code || "");
  const [description, setDescription] = useState(group?.description || "");
  const [picked, setPicked] = useState(() => new Set((group?.members || []).map((m) => m.id)));
  const [headId, setHeadId] = useState("");
  const [search, setSearch] = useState("");
  const [show, setShow] = useState("available");

  // what can be merged: Named Territories for an Area, Areas for a Region, Regions for a Zone
  const candidates = useMemo(() => {
    const src = L.member === "TERRITORY"
      ? data.territories.filter((t) => t.is_active || picked.has(t.id))
      : data.groups.filter((g) => g.level === L.member);
    return src
      .map((x) => {
        const inOther = x.parent && (!group || x.parent.id !== group.id);
        const sub = L.member === "TERRITORY"
          ? [x.holder ? `Holder: ${x.holder.name}` : "No holder", x.districts?.length ? x.districts.slice(0, 3).join(", ") + (x.districts.length > 3 ? "…" : "") : null].filter(Boolean).join(" · ")
          : [x.head ? `Head: ${x.head.name}` : "No head", coverage(x)].join(" · ");
        return { id: x.id, name: x.name, code: x.code, sub, inOther, parentName: x.parent?.name, inactive: x.is_active === false };
      })
      .sort((a, b) => Number(a.inOther) - Number(b.inOther) || a.name.localeCompare(b.name));
  }, [data, L.member, group, picked]);

  const visible = candidates.filter((c) =>
    (show === "all" || !c.inOther || picked.has(c.id)) &&
    (!search || `${c.name} ${c.code || ""} ${c.sub}`.toLowerCase().includes(search.toLowerCase())));
  const freeCount = candidates.filter((c) => !c.inOther).length;
  const minOk = mode === "create" ? picked.size >= 2 : picked.size >= 1;

  const toggle = (id) => setPicked((prev) => {
    const n = new Set(prev);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });

  const submit = async () => {
    if (name.trim().length < 2) return toast({ title: `Enter the ${L.label} name`, status: "warning", duration: 2500 });
    if (!minOk) {
      return toast({ title: mode === "create" ? `Select at least two ${M.plural}` : `Keep at least one ${M.label} (or archive the ${L.label})`, status: "warning", duration: 3000 });
    }
    try {
      const body = { level, name: name.trim(), code: code.trim(), description: description.trim(), member_ids: [...picked] };
      const res = mode === "create"
        ? await API.post(API_ENDPOINTS.TERRITORY_HIERARCHY_GROUPS, { ...body, head_employee_id: headId ? Number(headId) : undefined })
        : await API.put(API_ENDPOINTS.TERRITORY_HIERARCHY_GROUP(group.id), body);
      toast({ title: res?.data?.message || "Saved", status: "success", duration: 3000 });
      onDone();
    } catch (error) {
      toast({ title: errMsg(error, "Could not save"), status: "error", duration: 5000, isClosable: true });
    }
  };

  return (
    <Modal isOpen onClose={onClose} size="3xl" scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>
          <HStack spacing={2}>
            <Icon as={mode === "create" ? FiGitMerge : FiEdit2} color={PRIMARY} />
            <Text>{mode === "create" ? `Merge ${M.plural} into ${an(L.label)}` : `Edit ${L.label}: ${group.name}`}</Text>
          </HStack>
          <Text fontSize="sm" fontWeight="normal" color="gray.500">
            {mode === "create"
              ? `Pick two or more ${M.plural}. Each ${M.label} can be in one ${L.label} only.`
              : `Rename it, or add / remove ${M.plural}. Removed ones become free; nothing is deleted.`}
          </Text>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3} mb={4}>
            <FormControl isRequired gridColumn={{ md: "span 2" }}>
              <FormLabel fontSize="sm">{L.label} name</FormLabel>
              <Input size="sm" value={name} maxLength={150} onChange={(e) => setName(e.target.value)}
                placeholder={level === "ZONE" ? "e.g. North Zone" : level === "REGION" ? "e.g. Rajasthan West" : "e.g. Jodhpur Area"} data-testid="th-name" />
            </FormControl>
            <FormControl>
              <FormLabel fontSize="sm">Code</FormLabel>
              <Input size="sm" value={code} maxLength={30} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="optional, e.g. NZ-01" />
            </FormControl>
            <FormControl gridColumn={{ md: "span 3" }}>
              <FormLabel fontSize="sm">Description</FormLabel>
              <Textarea size="sm" rows={2} value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} placeholder="optional" />
            </FormControl>
          </SimpleGrid>

          <Flex justify="space-between" align="center" mb={2} gap={2} wrap="wrap">
            <Text fontWeight="700" fontSize="sm">
              {M.plural} <Badge ml={1} colorScheme={minOk ? "green" : "orange"}>{picked.size} selected</Badge>
            </Text>
            <HStack spacing={2}>
              <InputGroup size="sm" w={{ base: "100%", sm: "220px" }}>
                <InputLeftElement pointerEvents="none"><Icon as={FiSearch} color="gray.400" /></InputLeftElement>
                <Input placeholder={`Search ${M.plural.toLowerCase()}`} value={search} onChange={(e) => setSearch(e.target.value)} />
              </InputGroup>
              <Select size="sm" w="150px" value={show} onChange={(e) => setShow(e.target.value)} data-testid="th-show">
                <option value="available">Available ({freeCount})</option>
                <option value="all">All ({candidates.length})</option>
              </Select>
            </HStack>
          </Flex>

          <Box borderWidth="1px" borderColor="gray.100" borderRadius="lg" maxH="320px" overflowY="auto" data-testid="th-members">
            {visible.length === 0 && (
              <Text p={4} fontSize="sm" color="gray.500">
                {candidates.length === 0
                  ? `No ${M.plural} yet.${L.member === "TERRITORY" ? " Create Named Territories first (above)." : ` Create ${M.plural} first.`}`
                  : "Nothing matches."}
              </Text>
            )}
            {visible.map((c, i) => {
              const disabled = c.inOther && !picked.has(c.id);
              return (
                <Box key={c.id} px={3} py={2} borderTopWidth={i ? "1px" : 0} borderColor="gray.50" opacity={disabled ? 0.6 : 1}
                  bg={picked.has(c.id) ? "teal.50" : undefined} _dark={{ bg: picked.has(c.id) ? "whiteAlpha.100" : undefined }}>
                  <Checkbox isChecked={picked.has(c.id)} isDisabled={disabled} onChange={() => toggle(c.id)} colorScheme="teal" w="100%">
                    <Flex justify="space-between" align="center" gap={2} w="100%">
                      <Box minW={0}>
                        <Text fontSize="sm" fontWeight="600" noOfLines={1}>{c.name}{c.code ? ` · ${c.code}` : ""}</Text>
                        <Text fontSize="xs" color="gray.500" noOfLines={1}>{c.sub}</Text>
                      </Box>
                      {c.inOther && <Tag size="sm" colorScheme="gray" flexShrink={0}>In {c.parentName}</Tag>}
                      {c.inactive && <Tag size="sm" colorScheme="red" flexShrink={0}>Inactive</Tag>}
                    </Flex>
                  </Checkbox>
                </Box>
              );
            })}
          </Box>
          <Text fontSize="xs" color="gray.500" mt={1}>
            Items shown as "In …" already belong to another {L.label}. To move one, remove it from there first.
          </Text>

          {mode === "create" && (
            <FormControl mt={4}>
              <FormLabel fontSize="sm">Head of this {L.label} (optional)</FormLabel>
              <EmployeeSelect value={headId} onChange={setHeadId} employees={employees} />
              <FormHelperText fontSize="xs">
                The head supervises the {L.label}. It does not add areas to his Assign Area list; the Named Territories keep their holders.
              </FormHelperText>
            </FormControl>
          )}
        </ModalBody>
        <ModalFooter gap={2}>
          <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <AsyncButton size="sm" colorScheme="teal" onClick={submit} isDisabled={!minOk || name.trim().length < 2} data-testid="th-save"
            leftIcon={<Icon as={mode === "create" ? FiGitMerge : FiEdit2} />}>
            {mode === "create" ? `Create ${L.label}` : "Save changes"}
          </AsyncButton>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

/* ------------------------------------------------------------------ head */

const HeadModal = ({ group, employees, onClose, onDone }) => {
  const toast = useToast();
  const L = LEVEL_UI[group.level];
  const [employeeId, setEmployeeId] = useState("");
  const [reason, setReason] = useState("");
  const [removing, setRemoving] = useState(false);
  const replacing = !!group.head;

  const submit = async () => {
    if (!removing && !employeeId) return toast({ title: "Select the employee", status: "warning", duration: 2500 });
    if ((replacing || removing) && reason.trim().length < 3) return toast({ title: "Enter the reason", status: "warning", duration: 2500 });
    try {
      const res = removing
        ? await API.post(API_ENDPOINTS.TERRITORY_HIERARCHY_UNASSIGN_HEAD(group.id), { reason: reason.trim() })
        : await API.post(API_ENDPOINTS.TERRITORY_HIERARCHY_HEAD(group.id), { employee_id: Number(employeeId), reason: reason.trim() });
      toast({ title: res?.data?.message || "Done", status: "success", duration: 3000 });
      onDone();
    } catch (error) {
      toast({ title: errMsg(error, "Could not save"), status: "error", duration: 4000, isClosable: true });
    }
  };

  return (
    <Modal isOpen onClose={onClose} size="lg">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>
          {removing ? `Remove the head of ${group.name}` : replacing ? `Change the head of ${group.name}` : `Assign a head to ${group.name}`}
          <Text fontSize="sm" fontWeight="normal" color="gray.500">{L.label} · {coverage(group)}</Text>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          {replacing && (
            <Box mb={3} p={3} borderRadius="lg" bg="gray.50" _dark={{ bg: "whiteAlpha.100" }}>
              <Text fontSize="xs" color="gray.500" mb={1}>Current head · since {fmtDate(group.head.since)}</Text>
              <Person p={group.head} size="sm" />
            </Box>
          )}
          {!removing && (
            <FormControl isRequired mb={3}>
              <FormLabel fontSize="sm">{replacing ? "New head" : "Employee"}</FormLabel>
              <EmployeeSelect value={employeeId} onChange={setEmployeeId} excludeId={group.head?.employee_id} employees={employees} />
              <FormHelperText fontSize="xs">
                Supervision only: no areas are added to his Assign Area list and the Named Territories keep their holders.
              </FormHelperText>
            </FormControl>
          )}
          {(replacing || removing) && (
            <FormControl isRequired>
              <FormLabel fontSize="sm">Reason</FormLabel>
              <Textarea size="sm" value={reason} maxLength={255} onChange={(e) => setReason(e.target.value)} placeholder="e.g. transfer, new joining" />
            </FormControl>
          )}
        </ModalBody>
        <ModalFooter gap={2} justifyContent="space-between">
          <Box>
            {replacing && (
              <Button size="sm" variant="link" colorScheme={removing ? "teal" : "red"} onClick={() => setRemoving((v) => !v)}>
                {removing ? "Assign someone instead" : "Remove the head"}
              </Button>
            )}
          </Box>
          <HStack>
            <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
            <AsyncButton size="sm" colorScheme={removing ? "red" : "teal"} onClick={submit} data-testid="th-head-save">
              {removing ? "Remove head" : replacing ? "Change head" : "Assign head"}
            </AsyncButton>
          </HStack>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

/* ------------------------------------------------------------------ archive */

const ArchiveModal = ({ group, onClose, onDone }) => {
  const toast = useToast();
  const L = LEVEL_UI[group.level];
  const M = LEVEL_UI[L.member];
  const [reason, setReason] = useState("");
  const submit = async () => {
    if (reason.trim().length < 3) return toast({ title: "Enter the reason", status: "warning", duration: 2500 });
    try {
      const res = await API.post(API_ENDPOINTS.TERRITORY_HIERARCHY_ARCHIVE(group.id), { reason: reason.trim() });
      toast({ title: res?.data?.message || "Archived", status: "success", duration: 3000 });
      onDone();
    } catch (error) {
      toast({ title: errMsg(error, "Could not archive"), status: "error", duration: 4000, isClosable: true });
    }
  };
  return (
    <Modal isOpen onClose={onClose} size="md">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>Archive {L.label} "{group.name}"?</ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          <Stack spacing={1} fontSize="sm" mb={3}>
            <Text>• Its {group.counts?.members || 0} {M.plural} become free (they are kept, with their own heads / holders).</Text>
            {group.parent && <Text>• It leaves {LEVEL_UI[group.parent.level]?.label} "{group.parent.name}".</Text>}
            {group.head && <Text>• {group.head.name} stops heading it.</Text>}
            <Text color="gray.500">Nothing is deleted; its history stays.</Text>
          </Stack>
          <FormControl isRequired>
            <FormLabel fontSize="sm">Reason</FormLabel>
            <Textarea size="sm" value={reason} maxLength={255} onChange={(e) => setReason(e.target.value)} />
          </FormControl>
        </ModalBody>
        <ModalFooter gap={2}>
          <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <AsyncButton size="sm" colorScheme="red" onClick={submit} data-testid="th-archive-save">Archive</AsyncButton>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

/* ------------------------------------------------------------------ history / details */

const HistoryModal = ({ group, onClose }) => {
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    API.get(API_ENDPOINTS.TERRITORY_HIERARCHY_GROUP(group.id))
      .then((r) => setD(r?.data?.data || null))
      .catch((e) => setError(errMsg(e, "Could not load")));
  }, [group.id]);
  const g = d?.group || group;
  return (
    <Modal isOpen onClose={onClose} size="3xl" scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>
          <HStack spacing={2}><LevelBadge level={group.level} /><Text>{group.name}</Text>{group.code && <Tag size="sm">{group.code}</Tag>}</HStack>
          {group.description && <Text fontSize="sm" fontWeight="normal" color="gray.500">{group.description}</Text>}
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          {!d && !error && <Flex justify="center" py={8}><Spinner color={PRIMARY} /></Flex>}
          {error && <Alert status="error" borderRadius="md"><AlertIcon />{error}</Alert>}
          {d && (
            <Tabs size="sm" variant="enclosed" isLazy>
              <TabList>
                <Tab>Made of ({(g.children || []).length})</Tab>
                <Tab>Heads ({d.head_history.length})</Tab>
                <Tab>Changes ({d.log.length})</Tab>
              </TabList>
              <TabPanels>
                <TabPanel px={0}>
                  <TreeRows nodes={g.children || []} depth={0} initiallyOpen={false} />
                </TabPanel>
                <TabPanel px={0}>
                  {d.head_history.length === 0 ? <Text fontSize="sm" color="gray.500">Nobody has headed it yet.</Text> : (
                    <TableContainer>
                      <Table size="sm">
                        <Thead><Tr><Th>Head</Th><Th>From</Th><Th>Until</Th><Th>Reason</Th></Tr></Thead>
                        <Tbody>
                          {d.head_history.map((h) => (
                            <Tr key={h.id}>
                              <Td><Text fontWeight="600">{h.employee_name}</Text><Text fontSize="xs" color="gray.500">{h.job_role}</Text></Td>
                              <Td fontSize="xs">{fmtDate(h.assigned_at)}<Text color="gray.500">by {h.assigned_by_name || "-"}</Text></Td>
                              <Td fontSize="xs">{h.ended_at ? <>{fmtDate(h.ended_at)}<Text color="gray.500">by {h.ended_by_name || "-"}</Text></> : <Badge colorScheme="green">Current</Badge>}</Td>
                              <Td fontSize="xs">{h.end_reason || ""}</Td>
                            </Tr>
                          ))}
                        </Tbody>
                      </Table>
                    </TableContainer>
                  )}
                </TabPanel>
                <TabPanel px={0}>
                  <Stack spacing={0}>
                    {d.log.map((l) => (
                      <Flex key={l.id} gap={3} py={2} borderBottomWidth="1px" borderColor="gray.50">
                        <Icon as={FiClock} color="gray.400" mt={1} />
                        <Box>
                          <Text fontSize="sm" fontWeight="600">{ACTIONS[l.action] || l.action}</Text>
                          {logText(l.detail) && <Text fontSize="xs" color="gray.600">{logText(l.detail)}</Text>}
                          {l.remarks && <Text fontSize="xs" color="gray.600">Reason: {l.remarks}</Text>}
                          <Text fontSize="11px" color="gray.500">{fmtDate(l.acted_at)} · {l.acted_by_name || "-"}</Text>
                        </Box>
                      </Flex>
                    ))}
                  </Stack>
                </TabPanel>
              </TabPanels>
            </Tabs>
          )}
        </ModalBody>
        <ModalFooter><Button size="sm" onClick={onClose}>Close</Button></ModalFooter>
      </ModalContent>
    </Modal>
  );
};

/* ------------------------------------------------------------------ tree (overview) */

// nodes: [{ type: ZONE|REGION|AREA|TERRITORY, ..., children? }]
const TreeRows = ({ nodes, depth, initiallyOpen = true, onOpen }) => (
  <Box>
    {nodes.map((n) => <TreeRow key={`${n.type}-${n.id}`} node={n} depth={depth} initiallyOpen={initiallyOpen} onOpen={onOpen} />)}
  </Box>
);

const TreeRow = ({ node, depth, initiallyOpen, onOpen }) => {
  const [open, setOpen] = useState(initiallyOpen && depth < 1);
  const isTerr = node.type === "TERRITORY";
  const kids = node.children || [];
  return (
    <Box>
      <Flex align="center" gap={2} py={2} pl={`${depth * 22 + 4}px`} pr={2} borderBottomWidth="1px" borderColor="gray.50"
        _hover={{ bg: "gray.50", _dark: { bg: "whiteAlpha.50" } }} data-testid={`th-tree-${node.type}-${node.id}`}>
        <IconButton size="xs" variant="ghost" aria-label={open ? "Collapse" : "Expand"} icon={<Icon as={open ? FiChevronDown : FiChevronRight} />}
          visibility={kids.length ? "visible" : "hidden"} onClick={() => setOpen((v) => !v)} />
        <LevelBadge level={node.type} flexShrink={0} />
        <Box flex="1" minW={0}>
          <Text fontSize="sm" fontWeight={isTerr ? "500" : "700"} noOfLines={1} cursor={!isTerr && onOpen ? "pointer" : undefined}
            onClick={!isTerr && onOpen ? () => onOpen(node) : undefined}>
            {node.name}{node.code ? <Text as="span" color="gray.500" fontWeight="500"> · {node.code}</Text> : null}
            {isTerr && node.is_active === false && <Tag size="sm" ml={2} colorScheme="red">Inactive</Tag>}
          </Text>
          <Text fontSize="xs" color="gray.500" noOfLines={1}>
            {isTerr ? (node.districts || []).join(", ") || "No districts" : coverage(node)}
          </Text>
        </Box>
        <Box w={{ base: "120px", md: "220px" }} flexShrink={0}>
          {isTerr ? <Person p={node.holder} empty="No holder" emptyColor="gray" /> : <Person p={node.head} />}
        </Box>
      </Flex>
      {kids.length > 0 && (
        <Collapse in={open} animateOpacity>
          <TreeRows nodes={kids} depth={depth + 1} initiallyOpen={initiallyOpen} onOpen={onOpen} />
        </Collapse>
      )}
    </Box>
  );
};

/* ------------------------------------------------------------------ one level (Areas / Regions / Zones) */

const LevelPanel = ({ level, data, canEdit, onCreate, onEdit, onHead, onHistory, onArchive }) => {
  const L = LEVEL_UI[level];
  const M = LEVEL_UI[L.member];
  const parentLevel = level === "AREA" ? "REGION" : level === "REGION" ? "ZONE" : null;
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const rows = data.groups
    .filter((g) => g.level === level)
    .filter((g) => filter === "all" || (filter === "nohead" && !g.head) || (filter === "head" && g.head) || (filter === "free" && !g.parent))
    .filter((g) => !search || `${g.name} ${g.code} ${g.head?.name || ""} ${(g.members || []).map((m) => m.name).join(" ")} ${(g.states || []).join(" ")}`
      .toLowerCase().includes(search.toLowerCase()));
  const all = data.groups.filter((g) => g.level === level);
  const freeMembers = L.member === "TERRITORY"
    ? data.territories.filter((t) => t.is_active && !t.parent).length
    : data.groups.filter((g) => g.level === L.member && !g.parent).length;

  const actions = (g) => canEdit && (
    <HStack spacing={1} justify="flex-end">
      <Tooltip hasArrow label={g.head ? "Change head" : "Assign head"}>
        <IconButton size="sm" variant="ghost" colorScheme="teal" aria-label="Head" icon={<Icon as={FiUserCheck} />} onClick={() => onHead(g)} data-testid="th-head" />
      </Tooltip>
      <Tooltip hasArrow label="Edit name / members">
        <IconButton size="sm" variant="ghost" aria-label="Edit" icon={<Icon as={FiEdit2} />} onClick={() => onEdit(g)} data-testid="th-edit" />
      </Tooltip>
      <Tooltip hasArrow label="History">
        <IconButton size="sm" variant="ghost" aria-label="History" icon={<Icon as={FiClock} />} onClick={() => onHistory(g)} />
      </Tooltip>
      <Tooltip hasArrow label="Archive">
        <IconButton size="sm" variant="ghost" colorScheme="red" aria-label="Archive" icon={<Icon as={FiArchive} />} onClick={() => onArchive(g)} />
      </Tooltip>
    </HStack>
  );

  return (
    <Box>
      <Flex gap={2} mb={3} wrap="wrap" align="center">
        <InputGroup size="sm" maxW={{ base: "100%", md: "280px" }}>
          <InputLeftElement pointerEvents="none"><Icon as={FiSearch} color="gray.400" /></InputLeftElement>
          <Input placeholder={`Search ${L.plural.toLowerCase()}, heads, ${M.plural.toLowerCase()}`} value={search} onChange={(e) => setSearch(e.target.value)} />
        </InputGroup>
        <Select size="sm" w="190px" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All {L.plural.toLowerCase()} ({all.length})</option>
          <option value="nohead">Without a head ({all.filter((g) => !g.head).length})</option>
          <option value="head">With a head ({all.filter((g) => g.head).length})</option>
          {parentLevel && <option value="free">Not in {an(LEVEL_UI[parentLevel].label)} ({all.filter((g) => !g.parent).length})</option>}
        </Select>
        <Box flex="1" />
        {canEdit && (
          <Tooltip hasArrow isDisabled={freeMembers >= 2} label={`You need at least two ${M.plural} that are not in another ${L.label}`}>
            <Button size="sm" colorScheme="teal" leftIcon={<Icon as={FiGitMerge} />} onClick={onCreate} isDisabled={freeMembers < 2} data-testid={`th-create-${level}`}>
              Merge {M.plural} into {an(L.label)}
            </Button>
          </Tooltip>
        )}
      </Flex>

      {rows.length === 0 ? (
        <Box textAlign="center" py={10} borderWidth="1px" borderStyle="dashed" borderColor="gray.200" borderRadius="xl">
          <Icon as={L.icon} boxSize={8} color="gray.300" />
          <Text mt={2} fontWeight="600">{all.length ? "Nothing matches" : `No ${L.plural} yet`}</Text>
          <Text fontSize="sm" color="gray.500">
            {all.length ? "Change the search or filter." : `Merge two or more ${M.plural} to create the first ${L.label}. ${freeMembers} ${freeMembers === 1 ? M.label : M.plural} available.`}
          </Text>
        </Box>
      ) : (
        <>
          {/* desktop: table */}
          <TableContainer display={{ base: "none", md: "block" }} borderWidth="1px" borderColor="gray.100" borderRadius="xl">
            <Table size="sm">
              <Thead bg="gray.50" _dark={{ bg: "whiteAlpha.50" }}>
                <Tr>
                  <Th>{L.label}</Th>
                  <Th>Made of</Th>
                  <Th>Head</Th>
                  <Th>Coverage</Th>
                  {parentLevel && <Th>Part of</Th>}
                  {canEdit && <Th textAlign="right">Actions</Th>}
                </Tr>
              </Thead>
              <Tbody>
                {rows.map((g) => (
                  <Tr key={g.id} data-testid={`th-row-${g.id}`}>
                    <Td maxW="220px">
                      <Text fontWeight="700" noOfLines={1} cursor="pointer" onClick={() => onHistory(g)}>{g.name}</Text>
                      <Text fontSize="xs" color="gray.500" noOfLines={1}>{[g.code, (g.states || []).join(", ")].filter(Boolean).join(" · ") || "—"}</Text>
                    </Td>
                    <Td maxW="300px" whiteSpace="normal"><MemberChips members={g.members} /></Td>
                    <Td><Person p={g.head} /></Td>
                    <Td fontSize="xs" color="gray.600" whiteSpace="normal" maxW="200px">
                      {coverage(g)}
                      {g.counts?.territories_without_holder > 0 && (
                        <Text color="orange.500">{g.counts.territories_without_holder} territor{g.counts.territories_without_holder === 1 ? "y" : "ies"} without holder</Text>
                      )}
                    </Td>
                    {parentLevel && (
                      <Td>{g.parent ? <Tag size="sm" colorScheme={LEVEL_UI[parentLevel].color} variant="subtle">{g.parent.name}</Tag> : <Text fontSize="xs" color="gray.400">—</Text>}</Td>
                    )}
                    {canEdit && <Td>{actions(g)}</Td>}
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </TableContainer>
          {/* phone: cards */}
          <Stack display={{ base: "flex", md: "none" }} spacing={3}>
            {rows.map((g) => (
              <Box key={g.id} borderWidth="1px" borderColor="gray.100" borderRadius="xl" p={3}>
                <Flex justify="space-between" align="flex-start" gap={2}>
                  <Box minW={0} onClick={() => onHistory(g)}>
                    <Text fontWeight="700" noOfLines={1}>{g.name}</Text>
                    <Text fontSize="xs" color="gray.500">{coverage(g)}</Text>
                  </Box>
                  {g.parent && <Tag size="sm" colorScheme={LEVEL_UI[parentLevel]?.color} variant="subtle">{g.parent.name}</Tag>}
                </Flex>
                <Box my={2}><MemberChips members={g.members} max={4} /></Box>
                <Flex justify="space-between" align="center"><Person p={g.head} />{actions(g)}</Flex>
              </Box>
            ))}
          </Stack>
        </>
      )}
    </Box>
  );
};

/* ------------------------------------------------------------------ the section */

export const TerritoryHierarchyCard = ({ canEdit, refreshKey }) => {
  const toast = useToast();
  const employees = useEmployees();
  const [data, setData] = useState(null);
  const [setUp, setSetUp] = useState(true);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(0);
  const [modal, setModal] = useState(null); // { kind: create|edit|head|history|archive, level?, group? }
  const [showLoose, setShowLoose] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await API.get(API_ENDPOINTS.TERRITORY_HIERARCHY);
      setSetUp(res?.data?.set_up !== false);
      setData(res?.data?.data || null);
    } catch (error) {
      toast({ title: errMsg(error, "Could not load the territory hierarchy"), status: "error", duration: 4000 });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load, refreshKey]);

  // the tree: Zones, then what is not placed at each level
  const tree = useMemo(() => {
    if (!data) return null;
    const byId = new Map(data.groups.map((g) => [g.id, g]));
    const terr = new Map(data.territories.map((t) => [t.id, t]));
    const nest = (g) => ({
      ...g,
      children: (g.members || []).map((m) => (m.type === "TERRITORY" ? terr.get(m.id) : byId.get(m.id) && nest(byId.get(m.id)))).filter(Boolean),
    });
    return {
      zones: data.groups.filter((g) => g.level === "ZONE").map(nest),
      looseRegions: data.groups.filter((g) => g.level === "REGION" && !g.parent).map(nest),
      looseAreas: data.groups.filter((g) => g.level === "AREA" && !g.parent).map(nest),
      looseTerritories: data.territories.filter((t) => t.is_active && !t.parent),
    };
  }, [data]);

  const done = () => { setModal(null); load(); };
  const s = data?.summary;
  const looseCount = tree ? tree.looseRegions.length + tree.looseAreas.length + tree.looseTerritories.length : 0;
  const levels = ["AREA", "REGION", "ZONE"];

  if (loading && !data) return <Flex justify="center" py={10}><Spinner color={PRIMARY} /></Flex>;
  if (!setUp) {
    return (
      <Alert status="info" borderRadius="lg">
        <AlertIcon />
        <AlertDescription fontSize="sm">The territory hierarchy is not set up yet. Please ask the admin to run sql/TH1_territory_hierarchy.sql.</AlertDescription>
      </Alert>
    );
  }
  if (!data) return null;

  return (
    <Box data-testid="territory-hierarchy">
      {/* how it works */}
      <Flex align="center" gap={2} wrap="wrap" mb={4} fontSize="xs" color="gray.600">
        {["TERRITORY", "AREA", "REGION", "ZONE"].map((l, i) => (
          <React.Fragment key={l}>
            {i > 0 && <HStack spacing={1} color="gray.400"><Icon as={FiGitMerge} /><Text>2+</Text><Icon as={FiChevronRight} /></HStack>}
            <LevelBadge level={l} />
          </React.Fragment>
        ))}
        <Text ml={2} color="gray.500">Heads supervise; Named Territories keep their holders.</Text>
        <Box flex="1" />
        <IconButton size="xs" variant="ghost" aria-label="Refresh" icon={<Icon as={FiRefreshCw} />} onClick={load} isLoading={loading} />
      </Flex>

      {/* summary */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3} mb={4}>
        <Tile icon={FiGlobe} color="purple" label="Zones" value={s.zones} note={`${s.regions_in_zones} of ${s.regions} regions placed`} />
        <Tile icon={FiFlag} color="blue" label="Regions" value={s.regions} note={`${s.areas_in_regions} of ${s.areas} areas placed`} />
        <Tile icon={FiLayers} color="teal" label="Areas" value={s.areas} note={`${s.territories_in_areas} of ${s.territories} territories placed`} />
        <Tile icon={FiUserCheck} color={s.without_head ? "orange" : "green"} label="Without a head" value={s.without_head}
          note={s.without_head ? "Assign heads from the tabs" : "Every group has a head"} />
      </SimpleGrid>

      <Tabs index={tab} onChange={setTab} variant="soft-rounded" colorScheme="teal" size="sm" isLazy>
        <TabList flexWrap="wrap" gap={1} mb={3}>
          <Tab>Overview</Tab>
          {levels.map((l) => (
            <Tab key={l}>{LEVEL_UI[l].plural} <Badge ml={2} colorScheme={LEVEL_UI[l].color}>{data.groups.filter((g) => g.level === l).length}</Badge></Tab>
          ))}
        </TabList>
        <TabPanels>
          <TabPanel p={0}>
            {tree.zones.length === 0 && tree.looseRegions.length === 0 && tree.looseAreas.length === 0 ? (
              <Box textAlign="center" py={10} borderWidth="1px" borderStyle="dashed" borderColor="gray.200" borderRadius="xl">
                <Icon as={FiGitMerge} boxSize={8} color="gray.300" />
                <Text mt={2} fontWeight="600">Start by merging Named Territories into an Area</Text>
                <Text fontSize="sm" color="gray.500" mb={3}>Then merge Areas into Regions, and Regions into Zones.</Text>
                {canEdit && <Button size="sm" colorScheme="teal" leftIcon={<Icon as={FiPlus} />} onClick={() => setTab(1)}>Go to Areas</Button>}
              </Box>
            ) : (
              <Box borderWidth="1px" borderColor="gray.100" borderRadius="xl" overflow="hidden">
                <Flex px={3} py={2} bg="gray.50" _dark={{ bg: "whiteAlpha.50" }} fontSize="xs" fontWeight="700" color="gray.600" textTransform="uppercase">
                  <Text flex="1" pl="36px">Name</Text>
                  <Text w={{ base: "120px", md: "220px" }}>Head / holder</Text>
                </Flex>
                {tree.zones.length > 0
                  ? <TreeRows nodes={tree.zones} depth={0} onOpen={(g) => setModal({ kind: "history", group: g })} />
                  : <Text px={4} py={3} fontSize="sm" color="gray.500">No Zones yet.</Text>}
                {looseCount > 0 && (
                  <Box borderTopWidth="1px" borderColor="gray.100">
                    <Button size="sm" variant="ghost" w="100%" justifyContent="flex-start" borderRadius={0}
                      leftIcon={<Icon as={showLoose ? FiChevronDown : FiChevronRight} />} onClick={() => setShowLoose((v) => !v)}>
                      Not placed yet: {tree.looseRegions.length} region{tree.looseRegions.length === 1 ? "" : "s"} · {tree.looseAreas.length} area{tree.looseAreas.length === 1 ? "" : "s"} · {tree.looseTerritories.length} named territor{tree.looseTerritories.length === 1 ? "y" : "ies"}
                    </Button>
                    <Collapse in={showLoose} animateOpacity>
                      <TreeRows nodes={[...tree.looseRegions, ...tree.looseAreas, ...tree.looseTerritories]} depth={0} initiallyOpen={false}
                        onOpen={(g) => setModal({ kind: "history", group: g })} />
                    </Collapse>
                  </Box>
                )}
              </Box>
            )}
          </TabPanel>
          {levels.map((l) => (
            <TabPanel p={0} key={l}>
              <LevelPanel
                level={l}
                data={data}
                canEdit={canEdit}
                onCreate={() => setModal({ kind: "create", level: l })}
                onEdit={(g) => setModal({ kind: "edit", level: l, group: g })}
                onHead={(g) => setModal({ kind: "head", group: g })}
                onHistory={(g) => setModal({ kind: "history", group: g })}
                onArchive={(g) => setModal({ kind: "archive", group: g })}
              />
            </TabPanel>
          ))}
        </TabPanels>
      </Tabs>

      {modal && (modal.kind === "create" || modal.kind === "edit") && (
        <GroupModal mode={modal.kind} level={modal.level} group={modal.group} data={data} employees={employees} onClose={() => setModal(null)} onDone={done} />
      )}
      {modal && modal.kind === "head" && <HeadModal group={modal.group} employees={employees} onClose={() => setModal(null)} onDone={done} />}
      {modal && modal.kind === "archive" && <ArchiveModal group={modal.group} onClose={() => setModal(null)} onDone={done} />}
      {modal && modal.kind === "history" && <HistoryModal group={modal.group} onClose={() => setModal(null)} />}
    </Box>
  );
};

export default TerritoryHierarchyCard;
