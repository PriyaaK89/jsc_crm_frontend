// pages/Misc/BeatManagement.jsx — NEW (Package T, 22 Dec 2026)
// CRM screens for Misc → Beat page, using the SAME /beat-plan APIs as the Flutter APK:
//   * ManageBeatsTab   - list / create / edit / reassign / activate / deactivate beats
//                        (tehsils of the beat + parties), like the APK "Manage Beats" screen
//   * EmployeePlansTab - the selected employee's weekly beat plans: open a week, plan / clear
//                        days, submit, withdraw. Sent with employee_id; the server allows it for
//                        Admin / Super Admin and the employee's reporting chain only.
//   * ApprovalsTab     - weekly plans waiting for me (the reporting manager): approve / reject
// Every permission is checked by the server (beat permissions VIEW/CREATE/EDIT/MANAGE_BEATS,
// plan ownership, approver). The buttons only follow what the server reports.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  Checkbox,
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
  SimpleGrid,
  Spinner,
  Table,
  TableContainer,
  Tag,
  TagCloseButton,
  TagLabel,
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
import { AsyncButton } from "../../components/common/AsyncButton";
import { API_ENDPOINTS } from "../../services/endpoints";
import API from "../../services/api";
// NEW (Package U): areas from the assigned employee's territories / assigned areas
import BeatAreaSelector from "./BeatAreaSelector";
import Pagination from "../../Pagination/Pagination"; // NEW (Dec 2026): shared pagination with Items per page

const STATUS_COLORS = {
  APPROVED: "green",
  SUBMITTED: "blue",
  PENDING: "orange",
  REJECTED: "red",
  DRAFT: "gray",
  RESUBMIT_REQUIRED: "orange",
};

const errMsg = (error, fallback) => error?.response?.data?.message || fallback;

const todayIST = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

const rupees = (value) => `₹${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;

const useNotify = () => {
  const toast = useToast();
  return useCallback(
    (status, title) => toast({ title, status, duration: status === "error" ? 4500 : 3000, isClosable: true }),
    [toast],
  );
};

const Loading = () => (
  <Flex justify="center" py={10}>
    <Spinner />
  </Flex>
);

/* ====================================================================== MANAGE BEATS */

// tehsil picker for an area beat: state → district → tick tehsils
// (Package T; not used by the editor since Package U - BeatAreaSelector shows only the employee's areas)
const BeatAreaPicker = ({ areas, onChange }) => {
  const [states, setStates] = useState([]);
  const [stateId, setStateId] = useState("");
  const [districts, setDistricts] = useState([]);
  const [districtId, setDistrictId] = useState("");
  const [tehsils, setTehsils] = useState([]);

  useEffect(() => {
    API.get(API_ENDPOINTS.GEO_STATES)
      .then((r) => setStates(r?.data?.data || []))
      .catch(() => setStates([]));
  }, []);
  useEffect(() => {
    setDistrictId("");
    setDistricts([]);
    if (!stateId) return;
    API.get(API_ENDPOINTS.GEO_DISTRICTS, { params: { state_id: stateId } })
      .then((r) => setDistricts(r?.data?.data || []))
      .catch(() => setDistricts([]));
  }, [stateId]);
  useEffect(() => {
    setTehsils([]);
    if (!districtId) return;
    API.get(API_ENDPOINTS.GEO_TEHSILS, { params: { district_id: districtId } })
      .then((r) => setTehsils(r?.data?.data || []))
      .catch(() => setTehsils([]));
  }, [districtId]);

  const chosen = useMemo(() => new Set(areas.map((a) => String(a.tehsil_id))), [areas]);
  const district = districts.find((d) => String(d.id) === String(districtId));

  const toggle = (t, on) => {
    if (on) {
      if (areas.length >= 60) return;
      onChange([
        ...areas,
        {
          district_id: Number(districtId),
          district_name: district ? district.district_name : t.district_name,
          tehsil_id: Number(t.id),
          tehsil_name: t.tehsil_name,
        },
      ]);
    } else {
      onChange(areas.filter((a) => String(a.tehsil_id) !== String(t.id)));
    }
  };

  return (
    <Box borderWidth="1px" borderColor="gray.200" borderRadius="lg" p={3}>
      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3} mb={2}>
        <Select size="sm" placeholder="State" value={stateId} onChange={(e) => setStateId(e.target.value)}
          data-testid="beat-state">
          {states.map((s) => <option key={s.id} value={s.id}>{s.state_name}</option>)}
        </Select>
        <Select size="sm" placeholder="District" value={districtId} isDisabled={!stateId}
          onChange={(e) => setDistrictId(e.target.value)} data-testid="beat-district">
          {districts.map((d) => <option key={d.id} value={d.id}>{d.district_name}</option>)}
        </Select>
      </SimpleGrid>
      {districtId && (
        <Box maxH="160px" overflowY="auto" borderWidth="1px" borderColor="gray.100" borderRadius="md" p={2} mb={2}>
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={1}>
            {tehsils.map((t) => (
              <Checkbox key={t.id} size="sm" isChecked={chosen.has(String(t.id))}
                onChange={(e) => toggle(t, e.target.checked)}>
                {t.tehsil_name}
              </Checkbox>
            ))}
          </SimpleGrid>
        </Box>
      )}
      <Text fontSize="xs" color="var(--chakra-colors-tx-gray-600)" mb={1}>Tehsils of the beat ({areas.length}/60)</Text>
      <Wrap spacing={1} data-testid="beat-area-list">
        {areas.map((a) => (
          <WrapItem key={a.tehsil_id}>
            <Tag size="sm" colorScheme="teal" borderRadius="full">
              <TagLabel>{a.district_name} / {a.tehsil_name}</TagLabel>
              <TagCloseButton onClick={() => onChange(areas.filter((x) => x.tehsil_id !== a.tehsil_id))} />
            </Tag>
          </WrapItem>
        ))}
      </Wrap>
    </Box>
  );
};

// party picker: GET /beat-plan/parties (tehsil_ids= for an area beat, else the employee's parties)
// CHANGED (Package U): `areas` = only the LEGACY tehsils (old filter, unchanged); a beat with
// new-rule areas picks from the assigned employee's parties (the server checks distributors'
// ledger areas)
const PartyPicker = ({ parties, onChange, assignedUserId, areas, beatId }) => {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const tehsilKey = areas.map((a) => a.tehsil_id).join(",");

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    const params = { search, type, limit: 50 };
    if (tehsilKey) params.tehsil_ids = tehsilKey;
    else if (assignedUserId) params.assigned_user_id = assignedUserId;
    if (beatId) params.exclude_beat_id = beatId;
    const t = setTimeout(() => {
      API.get(API_ENDPOINTS.beat_parties_search, { params })
        .then((r) => !ignore && setItems(r?.data?.data?.items || []))
        .catch(() => !ignore && setItems([]))
        .finally(() => !ignore && setLoading(false));
    }, 300);
    return () => {
      ignore = true;
      clearTimeout(t);
    };
  }, [search, type, tehsilKey, assignedUserId, beatId]);

  const chosen = new Set(parties.map((p) => p.id));

  return (
    <Box borderWidth="1px" borderColor="gray.200" borderRadius="lg" p={3}>
      <HStack mb={2}>
        <Input size="sm" placeholder="Search party" value={search} onChange={(e) => setSearch(e.target.value)}
          data-testid="beat-party-search" />
        <Select size="sm" maxW="150px" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          <option value="distributor">Distributor</option>
          <option value="retailer">Retailer</option>
          <option value="farmer">Farmer</option>
        </Select>
      </HStack>
      <Box maxH="200px" overflowY="auto" mb={2}>
        {loading ? (
          <Spinner size="sm" />
        ) : !items.length ? (
          <Text fontSize="xs" color="gray.500">No parties found.</Text>
        ) : (
          items.map((p) => {
            const taken = !!p.in_beat_id && !chosen.has(p.id);
            return (
              <Checkbox key={p.id} size="sm" display="flex" mb={1} isChecked={chosen.has(p.id)} isDisabled={taken}
                onChange={(e) =>
                  onChange(e.target.checked ? [...parties, p] : parties.filter((x) => x.id !== p.id))
                }>
                <Text as="span" fontSize="sm">
                  {p.name} <Badge ml={1} fontSize="9px">{p.type}</Badge>
                  {p.location ? <Text as="span" color="gray.500"> · {p.location}</Text> : null}
                  {taken ? <Text as="span" color="var(--chakra-colors-tx-orange-600)"> · in beat "{p.in_beat_name}"</Text> : null}
                </Text>
              </Checkbox>
            );
          })
        )}
      </Box>
      <Text fontSize="xs" color="var(--chakra-colors-tx-gray-600)" mb={1}>Parties in the beat ({parties.length})</Text>
      <Wrap spacing={1} data-testid="beat-party-list">
        {parties.map((p) => (
          <WrapItem key={p.id}>
            <Tag size="sm" borderRadius="full">
              <TagLabel>{p.name}</TagLabel>
              <TagCloseButton onClick={() => onChange(parties.filter((x) => x.id !== p.id))} />
            </Tag>
          </WrapItem>
        ))}
      </Wrap>
    </Box>
  );
};

const EMPTY_BEAT = {
  name: "",
  market_area: "",
  district: "",
  total_km: "",
  start_point: "",
  end_point: "",
  assigned_user_id: "",
  areas: [],
  parties: [],
};

// CHANGED (Package U): the areas come from the ASSIGNED employee's named territories and unnamed
// assigned areas (BeatAreaSelector); District / Tehsil / Village; legacy rows kept unless removed
const toSelItem = (a) => ({
  territory_id: a.territory_id || null,
  source_name: a.territory_name || "Unnamed assigned areas",
  level: a.level || "tehsil",
  district_id: a.district_id,
  district_name: a.district_name,
  tehsil_id: a.tehsil_id,
  tehsil_name: a.tehsil_name,
  village_id: a.village_id,
  village_name: a.village_name,
  status: a.status,
});

const BeatEditor = ({ isOpen, beatId, members, onClose, onSaved }) => {
  const notify = useNotify();
  const [form, setForm] = useState(EMPTY_BEAT);
  const [loading, setLoading] = useState(false);
  const [areaBased, setAreaBased] = useState(false); // kept for older beats: "has areas"
  const [legacy, setLegacy] = useState([]); // NEW (Package U): LEGACY rows kept on save
  const [loadedEmployee, setLoadedEmployee] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    if (!beatId) {
      setForm(EMPTY_BEAT);
      setAreaBased(false);
      setLegacy([]);
      setLoadedEmployee("");
      return;
    }
    setLoading(true);
    API.get(API_ENDPOINTS.beat_managed_beat(beatId))
      .then((r) => {
        const b = r?.data?.data || {};
        setForm({
          name: b.name || "",
          market_area: b.market_area || "",
          district: b.district || "",
          total_km: b.total_km ? String(b.total_km) : "",
          start_point: b.start_point || "",
          end_point: b.end_point || "",
          assigned_user_id: b.assigned_user_id ? String(b.assigned_user_id) : "",
          // NEW (Package U): new-rule rows go to the selector, legacy rows are kept apart
          areas: (b.areas || []).filter((a) => a.rule === "STANDARD").map(toSelItem),
          parties: (b.parties || []).map((p) => ({ id: p.id, name: p.name, type: p.type })),
        });
        setLegacy((b.areas || []).filter((a) => a.rule !== "STANDARD"));
        setLoadedEmployee(b.assigned_user_id ? String(b.assigned_user_id) : "");
        setAreaBased(!!(b.areas && b.areas.length));
      })
      .catch((e) => notify("error", errMsg(e, "Could not load the beat")))
      .finally(() => setLoading(false));
  }, [isOpen, beatId, notify]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  // NEW (Package U): another employee -> his own areas (the selection is cleared)
  const setEmployee = (v) => {
    setForm((f) => ({ ...f, assigned_user_id: v, areas: v === loadedEmployee ? f.areas : [] }));
  };

  const save = async () => {
    if (form.name.trim().length < 2) return notify("warning", "Enter the beat name");
    if (!form.assigned_user_id) return notify("warning", "Select the employee");
    const areas = form.areas;
    if (!areas.length && !legacy.length && !form.parties.length) {
      return notify("warning", "Select the areas of the beat or at least one party");
    }
    if (areas.some((a) => a.status && a.status !== "OK")) {
      return notify("warning", "Remove the areas that are no longer assigned to the employee");
    }
    const body = {
      name: form.name.trim(),
      market_area: form.market_area.trim(),
      district: form.district.trim(),
      // CHANGED (Package W): Total km / Start point / End point are no longer in the form and are not
      // sent, so the server keeps the values saved earlier (a new beat saves 0 / empty as before)
      assigned_user_id: Number(form.assigned_user_id),
      // CHANGED (Package U): legacy rows sent back in the old form are kept as they are; the rest
      // in the new form { territory_id, level, district_id, tehsil_id, village_id }
      areas: [
        ...(String(form.assigned_user_id) === loadedEmployee
          ? legacy.map((a) => ({ district_id: a.district_id, tehsil_id: a.tehsil_id }))
          : []),
        ...areas.map((a) => ({
          territory_id: a.territory_id || null,
          level: a.level,
          district_id: a.district_id,
          tehsil_id: a.tehsil_id || null,
          village_id: a.village_id || null,
        })),
      ],
      party_ids: form.parties.map((p) => p.id),
    };
    try {
      const r = beatId
        ? await API.put(API_ENDPOINTS.beat_managed_beat(beatId), body)
        : await API.post(API_ENDPOINTS.beat_create, body);
      const folded = r?.data?.data?.folded || [];
      notify("success", `${r?.data?.message || "Saved"}${folded.length ? ` (${folded.length} area(s) were inside a larger one and were merged)` : ""}`);
      onSaved();
    } catch (e) {
      notify("error", errMsg(e, "Could not save the beat"));
    }
    return undefined;
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="4xl" scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>{beatId ? "Edit beat" : "New beat"}</ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          {loading ? (
            <Loading />
          ) : (
            <>
              <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3} mb={3}>
                <FormControl isRequired>
                  <FormLabel fontSize="sm">Beat name</FormLabel>
                  <Input size="sm" value={form.name} maxLength={150} onChange={(e) => set("name", e.target.value)}
                    data-testid="beat-name" />
                </FormControl>
                <FormControl isRequired>
                  <FormLabel fontSize="sm">Assigned employee</FormLabel>
                  <Select size="sm" placeholder="Select employee" value={form.assigned_user_id}
                    onChange={(e) => setEmployee(e.target.value)} data-testid="beat-employee">
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}{m.job_role ? ` (${m.job_role})` : ""}
                      </option>
                    ))}
                  </Select>
                </FormControl>
                {/* CHANGED (Package W): Total km, Start point and End point removed (no longer required) */}
                <FormControl>
                  <FormLabel fontSize="sm">Market / Area</FormLabel>
                  <Input size="sm" value={form.market_area} maxLength={150}
                    onChange={(e) => set("market_area", e.target.value)} />
                </FormControl>
              </SimpleGrid>

              {/* CHANGED (Package U): areas from the assigned employee's territories / assigned areas */}
              <Box mb={3}>
                <BeatAreaSelector
                  employeeId={form.assigned_user_id}
                  value={form.areas}
                  onChange={(v) => set("areas", v)}
                  legacyAreas={String(form.assigned_user_id) === loadedEmployee ? legacy : []}
                  onLegacyChange={setLegacy}
                />
                {String(form.assigned_user_id) !== loadedEmployee && legacy.length > 0 && (
                  <Alert status="warning" fontSize="sm" mt={2} borderRadius="md">
                    <AlertIcon />
                    <AlertDescription>
                      Reassigning: the {legacy.length} legacy tehsil(s) will move to history; pick the new employee's areas.
                    </AlertDescription>
                  </Alert>
                )}
              </Box>
              <PartyPicker
                parties={form.parties}
                onChange={(v) => set("parties", v)}
                assignedUserId={form.assigned_user_id}
                areas={!form.areas.length && String(form.assigned_user_id) === loadedEmployee ? legacy : []}
                beatId={beatId}
              />
            </>
          )}
        </ModalBody>
        <ModalFooter gap={2}>
          <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <AsyncButton size="sm" colorScheme="teal" onClick={save} isDisabled={loading} data-testid="beat-save">
            {beatId ? "Save changes" : "Create beat"}
          </AsyncButton>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export const ManageBeatsTab = () => {
  const notify = useNotify();
  const [team, setTeam] = useState(null);
  const [rows, setRows] = useState(null);
  const [status, setStatus] = useState("active");
  const [search, setSearch] = useState("");
  const [assignee, setAssignee] = useState("");
  const [editor, setEditor] = useState(null); // null | { id: null|number }

  useEffect(() => {
    API.get(API_ENDPOINTS.beat_team)
      .then((r) => setTeam(r?.data?.data || {}))
      .catch((e) => {
        setTeam({});
        notify("error", errMsg(e, "Could not load your team"));
      });
  }, [notify]);

  const perms = (team && team.beat_permissions) || {};
  const members = (team && team.members) || [];

  const load = useCallback(async () => {
    try {
      const params = { status, search };
      if (assignee) params.assigned_user_id = assignee;
      const r = await API.get(API_ENDPOINTS.beat_managed_list, { params });
      setRows(r?.data?.data || []);
    } catch (e) {
      setRows([]);
      notify("error", errMsg(e, "Could not load beats"));
    }
  }, [status, search, assignee, notify]);

  useEffect(() => {
    if (!team || !perms.view) return undefined;
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [team, perms.view, load]);

  const setActive = async (b, active) => {
    try {
      const r = await API.post(API_ENDPOINTS.beat_status(b.id), { is_active: active });
      notify("success", r?.data?.message || (active ? "Beat activated" : "Beat deactivated"));
      load();
    } catch (e) {
      notify("error", errMsg(e, "Could not change the beat"));
    }
  };

  if (!team) return <Loading />;
  if (!perms.view) {
    return (
      <Alert status="info" borderRadius="md">
        <AlertIcon />
        <AlertDescription>You do not have permission to manage beats. Please ask your admin.</AlertDescription>
      </Alert>
    );
  }

  return (
    <Box>
      {/* CHANGED (Package X): toolbar look only */}
      <Flex gap={3} mb={4} flexWrap="wrap" align="center" bg="gray.50" border="1px solid" borderColor="gray.100" borderRadius="12px" px={4} py={3}>
        <Input size="sm" maxW="240px" bg="surface.card" placeholder="Search beat" value={search}
          onChange={(e) => setSearch(e.target.value)} data-testid="beats-search" />
        <Select size="sm" maxW="140px" bg="surface.card" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="all">All</option>
        </Select>
        <Select size="sm" maxW="240px" bg="surface.card" placeholder="All employees" value={assignee}
          onChange={(e) => setAssignee(e.target.value)}>
          {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </Select>
        <Box flex="1" />
        {perms.create && (
          <Button size="sm" colorScheme="teal" onClick={() => setEditor({ id: null })} data-testid="beats-new">
            + New beat
          </Button>
        )}
      </Flex>

      {rows === null ? (
        <Loading />
      ) : !rows.length ? (
        <Text fontSize="sm" color="gray.500" textAlign="center" py={10} border="1px dashed" borderColor="gray.200" borderRadius="12px" bg="gray.50">No beats found.</Text>
      ) : (
        <TableContainer>
          <Table size="sm" data-testid="beats-table">
            <Thead>
              <Tr>
                <Th>Beat</Th><Th>Employee</Th><Th>Area</Th><Th isNumeric>Parties</Th><Th isNumeric>Km</Th>
                <Th>Status</Th><Th />
              </Tr>
            </Thead>
            <Tbody>
              {rows.map((b) => (
                <Tr key={b.id}>
                  <Td>
                    <Text fontWeight="600">{b.name}</Text>
                    {b.is_area_based && <Badge colorScheme="purple" fontSize="9px">Area beat</Badge>}
                    {/* NEW (Package U) */}
                    {b.has_legacy_areas && <Badge ml={1} colorScheme="orange" fontSize="9px">Legacy areas</Badge>}
                    {/* NEW (Package V) */}
                    {b.self_created && <Badge ml={1} colorScheme="teal" fontSize="9px">Employee's own</Badge>}
                    {(b.areas || []).some((a) => a.status && a.status !== "OK") && (
                      <Badge ml={1} colorScheme="red" fontSize="9px">Area not assigned</Badge>
                    )}
                  </Td>
                  <Td>{b.assigned_user_name}{b.assigned_role ? ` (${b.assigned_role})` : ""}</Td>
                  <Td whiteSpace="normal" maxW="320px" data-testid={`beat-coverage-${b.id}`}>
                    {(b.territories || []).length > 0 && (
                      <Text fontSize="xs" color="var(--chakra-colors-tx-purple-700)">{b.territories.map((x) => x.name).join(", ")}</Text>
                    )}
                    {b.is_area_based
                      ? b.coverage_summary || b.areas.map((a) => `${a.district_name} / ${a.tehsil_name}`).join(", ")
                      : [b.market_area, b.district].filter(Boolean).join(", ")}
                  </Td>
                  <Td isNumeric>{b.parties_count}</Td>
                  <Td isNumeric>{b.total_km}</Td>
                  <Td><Badge colorScheme={b.is_active ? "green" : "gray"}>{b.is_active ? "Active" : "Inactive"}</Badge></Td>
                  <Td>
                    <HStack spacing={1}>
                      {perms.edit && (
                        <Button size="xs" variant="outline" onClick={() => setEditor({ id: b.id })}>Edit</Button>
                      )}
                      {perms.edit && (
                        <AsyncButton size="xs" variant="outline" colorScheme={b.is_active ? "red" : "green"}
                          onClick={() => setActive(b, !b.is_active)}>
                          {b.is_active ? "Deactivate" : "Activate"}
                        </AsyncButton>
                      )}
                    </HStack>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </TableContainer>
      )}

      <BeatEditor
        isOpen={!!editor}
        beatId={editor ? editor.id : null}
        members={members}
        onClose={() => setEditor(null)}
        onSaved={() => {
          setEditor(null);
          load();
        }}
      />
    </Box>
  );
};

/* ====================================================================== WEEKLY PLANS */

const DayRow = ({ day, beats, canEditPlan, onSave, onClear }) => {
  const [f, setF] = useState({});
  useEffect(() => {
    setF({
      beat_id: day.beat_id ? String(day.beat_id) : "",
      purpose: day.purpose || "",
      sales_target: day.sales_target ? String(day.sales_target) : "",
      collection_target: day.collection_target ? String(day.collection_target) : "",
      abs_target: day.abs_target ? String(day.abs_target) : "",
      new_dealer_target: day.new_dealer_target ? String(day.new_dealer_target) : "",
      remark: day.remark || "",
    });
  }, [day]);
  const editable = canEditPlan && day.can_edit;
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  return (
    <Tr data-testid={`plan-day-${day.date}`}>
      <Td whiteSpace="nowrap">
        <Text fontWeight="600">{day.weekday}</Text>
        <Text fontSize="xs" color="gray.500">{day.date}</Text>
        {day.amend_status && (
          <Badge colorScheme={STATUS_COLORS[day.amend_status] || "gray"} fontSize="9px">{day.amend_status}</Badge>
        )}
      </Td>
      <Td minW="180px">
        {editable ? (
          <Select size="xs" placeholder="Select beat" value={f.beat_id} onChange={(e) => set("beat_id", e.target.value)}>
            {beats.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
        ) : (
          day.beat_name || <Text as="span" color="gray.400">Not planned</Text>
        )}
      </Td>
      {["sales_target", "collection_target", "abs_target", "new_dealer_target"].map((k) => (
        <Td key={k} isNumeric>
          {editable ? (
            <Input size="xs" type="number" min={0} w="90px" value={f[k]} onChange={(e) => set(k, e.target.value)} />
          ) : k === "new_dealer_target" ? (
            day[k]
          ) : (
            rupees(day[k])
          )}
        </Td>
      ))}
      <Td minW="140px">
        {editable ? (
          <Input size="xs" value={f.purpose} maxLength={255} placeholder="Purpose" onChange={(e) => set("purpose", e.target.value)} />
        ) : (
          day.purpose
        )}
      </Td>
      <Td>
        {editable && (
          <HStack spacing={1}>
            <AsyncButton size="xs" colorScheme="teal" onClick={() => onSave(day.date, f)}>Save</AsyncButton>
            {day.is_planned && (
              <AsyncButton size="xs" variant="outline" onClick={() => onClear(day.date)}>Clear</AsyncButton>
            )}
          </HStack>
        )}
      </Td>
    </Tr>
  );
};

const PlanEditor = ({ plan, beats, onChanged, employeeId, readOnly = false }) => {
  const notify = useNotify();
  const withEmp = (body = {}) => ({ ...body, employee_id: Number(employeeId) });

  const saveDay = async (date, f) => {
    if (!f.beat_id) return notify("warning", "Select the beat");
    try {
      const r = await API.put(API_ENDPOINTS.beat_plan_day(plan.id, date), withEmp({
        beat_id: Number(f.beat_id),
        purpose: f.purpose,
        sales_target: f.sales_target === "" ? 0 : Number(f.sales_target),
        collection_target: f.collection_target === "" ? 0 : Number(f.collection_target),
        abs_target: f.abs_target === "" ? 0 : Number(f.abs_target),
        new_dealer_target: f.new_dealer_target === "" ? 0 : Number(f.new_dealer_target),
        remark: f.remark,
      }));
      notify("success", r?.data?.message || "Day saved");
      onChanged(r?.data?.data);
    } catch (e) {
      notify("error", errMsg(e, "Could not save the day"));
    }
    return undefined;
  };

  const clearDay = async (date) => {
    try {
      const r = await API.delete(API_ENDPOINTS.beat_plan_day(plan.id, date), { params: { employee_id: employeeId } });
      notify("success", r?.data?.message || "Day cleared");
      onChanged(r?.data?.data);
    } catch (e) {
      notify("error", errMsg(e, "Could not clear the day"));
    }
  };

  const act = async (url, done) => {
    try {
      const r = await API.post(url, withEmp());
      notify("success", r?.data?.message || done);
      onChanged(r?.data?.data);
    } catch (e) {
      notify("error", errMsg(e, "Could not complete the action"));
    }
  };

  return (
    <Box borderWidth="1px" borderColor="gray.200" borderRadius="lg" p={3} data-testid="plan-editor">
      <Flex gap={3} align="center" mb={3} flexWrap="wrap">
        <Text fontWeight="700">{plan.user_name}: {plan.week_start} to {plan.week_end}</Text>
        <Badge colorScheme={STATUS_COLORS[plan.status] || "gray"}>{plan.status}</Badge>
        <Text fontSize="sm" color="var(--chakra-colors-tx-gray-600)">{plan.days_planned}/{plan.total_days} days planned</Text>
        <Box flex="1" />
        {!readOnly && plan.can_submit && (
          <AsyncButton size="sm" colorScheme="blue" onClick={() => act(API_ENDPOINTS.beat_plan_submit(plan.id), "Submitted")}
            data-testid="plan-submit">
            Submit for approval
          </AsyncButton>
        )}
        {!readOnly && plan.can_withdraw && (
          <AsyncButton size="sm" variant="outline" onClick={() => act(API_ENDPOINTS.beat_plan_withdraw(plan.id), "Withdrawn")}
            data-testid="plan-withdraw">
            Withdraw
          </AsyncButton>
        )}
      </Flex>
      {plan.route_to && (
        <Text fontSize="xs" color="var(--chakra-colors-tx-gray-600)" mb={2}>
          Goes for approval to {plan.route_to.name}{plan.route_to.job_role ? ` (${plan.route_to.job_role})` : ""}
        </Text>
      )}
      {plan.manager_remark && (
        <Text fontSize="xs" color="var(--chakra-colors-tx-orange-700)" mb={2}>Manager remark: {plan.manager_remark}</Text>
      )}
      <TableContainer>
        <Table size="sm">
          <Thead>
            <Tr>
              <Th>Day</Th><Th>Beat</Th><Th isNumeric>Sales</Th><Th isNumeric>Collection</Th><Th isNumeric>ABS</Th>
              <Th isNumeric>New dealers</Th><Th>Purpose</Th><Th />
            </Tr>
          </Thead>
          <Tbody>
            {plan.days.map((d) => (
              <DayRow key={d.date} day={d} beats={beats} canEditPlan={!readOnly}
                onSave={saveDay} onClear={clearDay} />
            ))}
            {plan.off_days.map((d) => (
              <Tr key={d.date}>
                <Td><Text fontWeight="600">{d.weekday}</Text><Text fontSize="xs" color="gray.500">{d.date}</Text></Td>
                <Td colSpan={7}><Text fontSize="xs" color="gray.500">{d.reason === "HOLIDAY" ? "Holiday" : "Weekly off"}</Text></Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </TableContainer>
    </Box>
  );
};

export const EmployeePlansTab = ({ userId }) => {
  const notify = useNotify();
  const [list, setList] = useState(null);
  const [beats, setBeats] = useState([]);
  const [plan, setPlan] = useState(null);
  const [week, setWeek] = useState(todayIST());
  const [denied, setDenied] = useState("");

  const loadList = useCallback(async () => {
    if (!userId) return;
    try {
      setDenied("");
      const [p, b] = await Promise.all([
        API.get(API_ENDPOINTS.beat_plans, { params: { employee_id: userId } }),
        API.get(API_ENDPOINTS.beat_my_beats, { params: { employee_id: userId } }),
      ]);
      setList(p?.data?.data?.plans || []);
      setBeats(b?.data?.data || []);
    } catch (e) {
      setList([]);
      setBeats([]);
      if (e?.response?.status === 403) setDenied(errMsg(e, "You cannot manage this employee's beat plans"));
      else notify("error", errMsg(e, "Could not load the plans"));
    }
  }, [userId, notify]);

  useEffect(() => {
    setPlan(null);
    setList(null);
    loadList();
  }, [loadList]);

  const openPlan = async (id) => {
    try {
      const r = await API.get(API_ENDPOINTS.beat_plan(id), { params: { employee_id: userId } });
      setPlan(r?.data?.data || null);
    } catch (e) {
      notify("error", errMsg(e, "Could not open the plan"));
    }
  };

  const openWeek = async () => {
    try {
      const r = await API.post(API_ENDPOINTS.beat_plans, { week_start: week, employee_id: Number(userId) });
      notify("success", r?.data?.message || "Plan opened");
      setPlan(r?.data?.data || null);
      loadList();
    } catch (e) {
      notify("error", errMsg(e, "Could not open the week"));
    }
  };

  if (!userId) return <Text fontSize="sm" color="gray.500">Select an employee.</Text>;
  if (denied) {
    return (
      <Alert status="info" borderRadius="md">
        <AlertIcon />
        <AlertDescription>{denied}</AlertDescription>
      </Alert>
    );
  }
  if (list === null) return <Loading />;

  return (
    <Box>
      {/* CHANGED (Package X): toolbar look only */}
      <Flex gap={3} mb={4} align="flex-end" flexWrap="wrap" bg="gray.50" border="1px solid" borderColor="gray.100" borderRadius="12px" px={4} py={3}>
        <FormControl maxW="200px">
          <FormLabel fontSize="sm">Any date of the week</FormLabel>
          <Input size="sm" bg="surface.card" type="date" value={week} onChange={(e) => setWeek(e.target.value)} data-testid="plan-week" />
        </FormControl>
        <AsyncButton size="sm" colorScheme="teal" onClick={openWeek} data-testid="plan-open-week">
          Open / create week plan
        </AsyncButton>
        <Text fontSize="xs" color="gray.500">
          {beats.length} beat(s) assigned to this employee. Plans made here go for approval to the employee's
          reporting manager, as from the APK.
        </Text>
      </Flex>

      {plan && (
        <Box mb={5}>
          <PlanEditor plan={plan} beats={beats} employeeId={userId}
            onChanged={(data) => {
              if (data && data.days) setPlan(data);
              else openPlan(plan.id);
              loadList();
            }} />
        </Box>
      )}

      {!list.length ? (
        <Text fontSize="sm" color="gray.500">No weekly plans yet.</Text>
      ) : (
        <TableContainer>
          <Table size="sm" data-testid="plan-list">
            <Thead>
              <Tr><Th>Week</Th><Th>Status</Th><Th isNumeric>Days</Th><Th>Manager remark</Th><Th /></Tr>
            </Thead>
            <Tbody>
              {list.map((p) => (
                <Tr key={p.id}>
                  <Td>{p.week_start} to {p.week_end}</Td>
                  <Td><Badge colorScheme={STATUS_COLORS[p.status] || "gray"}>{p.status}</Badge></Td>
                  <Td isNumeric>{p.days_planned}/{p.total_days}</Td>
                  <Td whiteSpace="normal">{p.manager_remark || ""}</Td>
                  <Td><Button size="xs" variant="outline" onClick={() => openPlan(p.id)}>Open</Button></Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
};

/* ====================================================================== APPROVALS */

export const ApprovalsTab = () => {
  const notify = useNotify();
  const [rows, setRows] = useState(null);
  const [plan, setPlan] = useState(null);
  const [remark, setRemark] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await API.get(API_ENDPOINTS.beat_approvals_pending);
      setRows(r?.data?.data || []);
    } catch (e) {
      setRows([]);
      notify("error", errMsg(e, "Could not load approvals"));
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const open = async (id) => {
    try {
      const r = await API.get(API_ENDPOINTS.beat_plan(id));
      setPlan(r?.data?.data || null);
      setRemark("");
    } catch (e) {
      notify("error", errMsg(e, "Could not open the plan"));
    }
  };

  const decide = async (approve) => {
    if (!approve && remark.trim().length < 3) return notify("warning", "Please give a reason for rejecting");
    try {
      const url = approve ? API_ENDPOINTS.beat_plan_approve(plan.id) : API_ENDPOINTS.beat_plan_reject(plan.id);
      const r = await API.post(url, { remark: remark.trim() });
      notify("success", r?.data?.message || (approve ? "Approved" : "Rejected"));
      setPlan(null);
      load();
    } catch (e) {
      notify("error", errMsg(e, "Could not save the decision"));
    }
    return undefined;
  };

  if (rows === null) return <Loading />;

  return (
    <Box>
      {!rows.length ? (
        <Text fontSize="sm" color="gray.500" textAlign="center" py={10} border="1px dashed" borderColor="gray.200" borderRadius="12px" bg="gray.50">No weekly plans are waiting for your approval.</Text>
      ) : (
        <TableContainer>
          <Table size="sm" data-testid="approvals-table">
            <Thead>
              <Tr>
                <Th>Employee</Th><Th>Week</Th><Th isNumeric>Days</Th><Th isNumeric>Sales</Th><Th isNumeric>Collection</Th>
                <Th>Type</Th><Th />
              </Tr>
            </Thead>
            <Tbody>
              {rows.map((p) => (
                <Tr key={p.id}>
                  <Td>{p.user_name}{p.job_role ? ` (${p.job_role})` : ""}</Td>
                  <Td>{p.week_start} to {p.week_end}</Td>
                  <Td isNumeric>{p.is_amendment ? `${p.pending_days} new` : p.days_planned}</Td>
                  <Td isNumeric>{rupees(p.total_sales)}</Td>
                  <Td isNumeric>{rupees(p.total_collection)}</Td>
                  <Td>{p.is_amendment ? <Badge colorScheme="orange">New days</Badge> : <Badge>Weekly plan</Badge>}</Td>
                  <Td><Button size="xs" colorScheme="teal" onClick={() => open(p.id)}>Review</Button></Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </TableContainer>
      )}

      <Modal isOpen={!!plan} onClose={() => setPlan(null)} size="5xl" scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Review weekly plan</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {plan && (
              <>
                <PlanEditor plan={{ ...plan, can_submit: false, can_withdraw: false }} readOnly
                  beats={[]} employeeId={plan.user_id} onChanged={() => {}} />
                <FormControl mt={3}>
                  <FormLabel fontSize="sm">Remark (required to reject)</FormLabel>
                  <Textarea size="sm" value={remark} maxLength={500} onChange={(e) => setRemark(e.target.value)}
                    data-testid="approval-remark" />
                </FormControl>
              </>
            )}
          </ModalBody>
          <ModalFooter gap={2}>
            <AsyncButton size="sm" colorScheme="red" variant="outline" onClick={() => decide(false)}
              data-testid="approval-reject">
              Reject
            </AsyncButton>
            <AsyncButton size="sm" colorScheme="green" onClick={() => decide(true)} data-testid="approval-approve">
              Approve
            </AsyncButton>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

/* ====================================================================== LEGACY BEATS (Package U) */

// Beats whose areas were saved before SQL U1 (old tehsil-name rule). Nothing changes until a
// person converts a beat here: the preview shows the parties the old rule matches today and which
// tehsils can be kept under the new rules (inside the employee's assigned areas).
/* ====================================================================== EMPLOYEE BEATS (Package V) */

// Beats employees created for themselves in the APK and every change to them (employee, manager,
// office). Admin / Super Admin: all employees; others: themselves and the employees under them -
// the server decides. compact = the dashboard panel (latest 8, no filters).
const ACTION_COLORS = { CREATED: "green", EDITED: "blue", DEACTIVATED: "red", ACTIVATED: "teal" };
const ACTION_TEXT = { CREATED: "Created", EDITED: "Edited", DEACTIVATED: "Deactivated", ACTIVATED: "Activated" };
const KIND_TEXT = { EMPLOYEE: "Employee", MANAGER: "Manager", ADMIN: "Admin", OTHER: "Office" };
const fmtWhen = (v) => {
  if (!v) return "";
  const d = new Date(String(v).replace(" ", "T"));
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
};

const SnapshotText = ({ s }) => {
  if (!s) return <Text fontSize="xs" color="gray.400">-</Text>;
  return (
    <Box fontSize="xs">
      <Text fontWeight="600">{s.name}{s.is_active === false ? " (inactive)" : ""}</Text>
      <Text color="var(--chakra-colors-tx-gray-600)">{s.coverage || (s.areas || []).join("; ") || "No areas"}</Text>
      <Text color="gray.500">{s.party_count || 0} part{Number(s.party_count) === 1 ? "y" : "ies"}</Text>
    </Box>
  );
};

export const EmployeeBeatsTab = ({ compact = false }) => {
  const notify = useNotify();
  const [data, setData] = useState(null);
  const [notInstalled, setNotInstalled] = useState(false);
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20); // NEW (Dec 2026): Items per page (full tab only)
  const limit = compact ? 8 : pageSize;

  const load = useCallback(async () => {
    try {
      const params = { limit, offset: page * limit };
      if (!compact) {
        if (action) params.action = action;
        if (from) params.from = from;
        if (to) params.to = to;
        if (search.trim()) params.search = search.trim();
      }
      const r = await API.get(API_ENDPOINTS.beat_activity_list, { params });
      setData(r?.data?.data || { items: [], total: 0, counts: {} });
      setNotInstalled(false);
    } catch (e) {
      if (e?.response?.status === 409) {
        setNotInstalled(true);
        setData({ items: [], total: 0, counts: {} });
        return;
      }
      setData({ items: [], total: 0, counts: {} });
      if (!compact) notify("error", errMsg(e, "Could not load employee beats"));
    }
  }, [compact, limit, page, action, from, to, search, notify]);

  useEffect(() => {
    load();
  }, [load]);

  if (data === null) return <Loading />;
  if (notInstalled) {
    return compact ? null : (
      <Alert status="info" borderRadius="md" data-testid="ebeats-not-installed">
        <AlertIcon />
        <AlertDescription fontSize="sm">The employee beat activity list needs SQL V1. Beats still work as usual.</AlertDescription>
      </Alert>
    );
  }
  const counts = data.counts || {};
  const items = data.items || [];
  const pages = Math.max(1, Math.ceil((data.total || 0) / limit));

  return (
    <Box data-testid={compact ? "ebeats-panel" : "ebeats-tab"} bg={compact ? "var(--chakra-colors-surface-card)" : undefined} borderRadius={compact ? "12px" : undefined}
      border={compact ? "1px solid" : undefined} borderColor="gray.100" p={compact ? 4 : 0} mt={compact ? 6 : 0}>
      {compact && (
        <Flex justify="space-between" align="center" mb={3}>
          <Box>
            <Text fontSize="sm" fontWeight="700" color="var(--chakra-colors-tx-gray-800)">Employee Beats</Text>
            <Text fontSize="xs" color="gray.500">Beats employees created for themselves in the APK, and changes to them</Text>
          </Box>
          <Button size="xs" variant="outline" as="a" href="/misc/beatPlan?tab=employee-beats">View all</Button>
        </Flex>
      )}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3} mb={4}>
        {["CREATED", "EDITED", "DEACTIVATED", "ACTIVATED"].map((a) => (
          <Box key={a} border="1px solid" borderColor="gray.100" borderRadius="10px" p={3} bg="surface.card" data-testid={`ebeats-count-${a}`}>
            <Text fontSize="xs" color="gray.500">{ACTION_TEXT[a]}</Text>
            <Text fontSize="xl" fontWeight="800" color="var(--chakra-colors-tx-gray-800)">{counts[a] || 0}</Text>
          </Box>
        ))}
      </SimpleGrid>
      {!compact && (
        <Flex gap={3} wrap="wrap" mb={4} bg="gray.50" border="1px solid" borderColor="gray.100" borderRadius="12px" px={4} py={3}>
          <Select size="sm" maxW="180px" bg="surface.card" value={action} onChange={(e) => { setAction(e.target.value); setPage(0); }} data-testid="ebeats-action">
            <option value="">All actions</option>
            {Object.keys(ACTION_TEXT).map((a) => <option key={a} value={a}>{ACTION_TEXT[a]}</option>)}
          </Select>
          <Input size="sm" type="date" maxW="160px" bg="surface.card" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} />
          <Input size="sm" type="date" maxW="160px" bg="surface.card" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} />
          <Input size="sm" maxW="240px" placeholder="Beat or employee" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} data-testid="ebeats-search" />
        </Flex>
      )}
      {!items.length ? (
        <Text fontSize="sm" color="gray.500" py={4} data-testid="ebeats-empty">No employee beat activity yet.</Text>
      ) : (
        <TableContainer>
          <Table size="sm" data-testid="ebeats-table">
            <Thead>
              <Tr>
                <Th>When</Th><Th>Employee</Th><Th>Action</Th><Th>By</Th><Th>Before</Th><Th>After</Th>
              </Tr>
            </Thead>
            <Tbody>
              {items.map((x) => (
                <Tr key={x.id} data-testid={`ebeats-row-${x.id}`}>
                  <Td fontSize="xs" whiteSpace="nowrap">{fmtWhen(x.created_at)}</Td>
                  <Td fontSize="sm">{x.employee_name}</Td>
                  <Td><Badge colorScheme={ACTION_COLORS[x.action] || "gray"}>{ACTION_TEXT[x.action] || x.action}</Badge></Td>
                  <Td fontSize="xs">{x.actor_name}<Text color="gray.500">{KIND_TEXT[x.actor_kind] || x.actor_kind}</Text></Td>
                  <Td whiteSpace="normal" maxW="260px"><SnapshotText s={x.before} /></Td>
                  <Td whiteSpace="normal" maxW="260px"><SnapshotText s={x.after} /></Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </TableContainer>
      )}
      {/* CHANGED (Dec 2026): shared pagination (Items per page 10 / 20 / 50 / 100); page is 0-based here */}
      {!compact && (data.total || 0) > 0 && (
        <Box mt={3}>
          <Pagination
            page={page + 1}
            limit={limit}
            totalItems={data.total || 0}
            totalPages={pages}
            onPageChange={(p) => setPage(Math.min(Math.max(p, 1), pages) - 1)}
            onLimitChange={(n) => { setPageSize(n); setPage(0); }}
          />
        </Box>
      )}
    </Box>
  );
};

export const LegacyBeatsTab = () => {
  const notify = useNotify();
  const [rows, setRows] = useState(null);
  const [preview, setPreview] = useState(null);
  const [keep, setKeep] = useState({});
  const [add, setAdd] = useState({});
  const [remark, setRemark] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await API.get(API_ENDPOINTS.beat_legacy_list);
      setRows(r?.data?.data || []);
    } catch (e) {
      setRows([]);
      notify("error", errMsg(e, "Could not load legacy beats"));
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const openPreview = async (b) => {
    try {
      const r = await API.get(API_ENDPOINTS.beat_convert_preview(b.id));
      const d = r?.data?.data;
      setPreview(d);
      setKeep(Object.fromEntries((d.tehsils || []).filter((t) => t.keepable).map((t) => [t.tehsil_id, true])));
      setAdd({});
      setRemark("");
    } catch (e) {
      notify("error", errMsg(e, "Could not load the preview"));
    }
  };

  const convert = async () => {
    try {
      const r = await API.post(API_ENDPOINTS.beat_convert(preview.beat.id), {
        keep_tehsil_ids: Object.keys(keep).filter((k) => keep[k]).map(Number),
        add_party_ids: Object.keys(add).filter((k) => add[k]).map(Number),
        remark,
      });
      notify("success", r?.data?.message || "Converted");
      setPreview(null);
      load();
    } catch (e) {
      notify("error", errMsg(e, "Could not convert the beat"));
    }
  };

  if (rows === null) return <Loading />;
  const keepCount = Object.values(keep).filter(Boolean).length;
  const addCount = Object.values(add).filter(Boolean).length;

  return (
    <Box>
      <Text fontSize="sm" color="var(--chakra-colors-tx-gray-600)" mb={4} bg="blue.50" border="1px solid" borderColor="blue.100" borderRadius="10px" px={4} py={3}>
        These beats have areas saved before the new territory rules. They work exactly as before (tehsil name rule)
        until you convert them. Converting never happens by itself.
      </Text>
      {!rows.length ? (
        <Text fontSize="sm" color="gray.500" textAlign="center" py={10} border="1px dashed" borderColor="gray.200" borderRadius="12px" bg="gray.50">No legacy beats.</Text>
      ) : (
        <TableContainer>
          <Table size="sm" data-testid="legacy-table">
            <Thead>
              <Tr>
                <Th>Beat</Th><Th>Employee</Th><Th isNumeric>Legacy tehsils</Th><Th isNumeric>Outside his areas</Th>
                <Th isNumeric>Parties matched now</Th><Th isNumeric>Beat parties</Th><Th />
              </Tr>
            </Thead>
            <Tbody>
              {rows.map((b) => (
                <Tr key={b.id}>
                  <Td><Text fontWeight="600">{b.name}</Text></Td>
                  <Td>{b.assigned_user_name}{b.assigned_role ? ` (${b.assigned_role})` : ""}</Td>
                  <Td isNumeric>{b.legacy_tehsils}</Td>
                  <Td isNumeric>{b.legacy_outside_assigned}</Td>
                  <Td isNumeric>{b.matched_parties}</Td>
                  <Td isNumeric>{b.parties_count}</Td>
                  <Td>
                    <Button size="xs" colorScheme="orange" onClick={() => openPreview(b)} data-testid={`legacy-convert-${b.id}`}>
                      Convert…
                    </Button>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </TableContainer>
      )}

      <Modal isOpen={!!preview} onClose={() => setPreview(null)} size="4xl" scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Convert "{preview ? preview.beat.name : ""}" to the new rules</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {preview && (
              <Box data-testid="convert-preview">
                <Alert status="info" fontSize="sm" borderRadius="md" mb={3}>
                  <AlertIcon />
                  <AlertDescription>
                    <Text><b>Now:</b> {preview.now}</Text>
                    <Text mt={1}><b>After:</b> {preview.after}</Text>
                  </AlertDescription>
                </Alert>
                <Text fontSize="sm" fontWeight="600" mb={1}>Tehsils</Text>
                {preview.tehsils.map((t) => (
                  <Box key={t.tehsil_id}>
                    <Checkbox size="sm" isChecked={!!keep[t.tehsil_id]} isDisabled={!t.keepable}
                      onChange={(e) => setKeep((k) => ({ ...k, [t.tehsil_id]: e.target.checked }))}
                      data-testid={`keep-${t.tehsil_id}`}>
                      {t.district_name} / {t.tehsil_name}{" "}
                      {t.keepable
                        ? <Text as="span" fontSize="xs" color="gray.500">keep under "{t.source_name}"</Text>
                        : <Text as="span" fontSize="xs" color="var(--chakra-colors-tx-red-600)">not in the employee's assigned areas - goes to history</Text>}
                    </Checkbox>
                  </Box>
                ))}
                <Text fontSize="sm" fontWeight="600" mt={3} mb={1}>
                  Parties the old rule matches today ({preview.matched_total}) - tick the ones that should stay visitable
                </Text>
                <Box maxH="260px" overflowY="auto" borderWidth="1px" borderColor="gray.100" borderRadius="md" p={2}>
                  {preview.matched_parties.map((p) => (
                    <Checkbox key={p.id} size="sm" display="flex" mb={1}
                      isChecked={p.already_in_beat || !!add[p.id]} isDisabled={p.already_in_beat || !!p.in_beat_id}
                      onChange={(e) => setAdd((a) => ({ ...a, [p.id]: e.target.checked }))} data-testid={`add-party-${p.id}`}>
                      {p.name} <Badge ml={1} fontSize="9px">{p.type}</Badge>
                      {p.location ? <Text as="span" color="gray.500"> · {p.location}</Text> : null}
                      {p.already_in_beat ? <Text as="span" color="var(--chakra-colors-tx-green-600)"> · already in this beat</Text> : null}
                      {p.in_beat_id ? <Text as="span" color="var(--chakra-colors-tx-orange-600)"> · in beat "{p.in_beat_name}"</Text> : null}
                    </Checkbox>
                  ))}
                </Box>
                <Text fontSize="sm" mt={3} data-testid="convert-change">
                  Change: {preview.tehsils.length} legacy tehsil(s) move to history; {keepCount} kept under the new rules;
                  {" "}{addCount} part{addCount === 1 ? "y" : "ies"} added; {preview.matched_total - addCount} matched part
                  {preview.matched_total - addCount === 1 ? "y" : "ies"} will no longer be visitable through this beat
                  (unless they are distributors whose ledger lies in a kept tehsil).
                </Text>
                <FormControl mt={3}>
                  <FormLabel fontSize="sm">Remark</FormLabel>
                  <Textarea size="sm" value={remark} maxLength={255} onChange={(e) => setRemark(e.target.value)} />
                </FormControl>
              </Box>
            )}
          </ModalBody>
          <ModalFooter gap={2}>
            <Button size="sm" variant="ghost" onClick={() => setPreview(null)}>Cancel</Button>
            <AsyncButton size="sm" colorScheme="orange" onClick={convert} data-testid="convert-confirm">
              Convert
            </AsyncButton>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};
