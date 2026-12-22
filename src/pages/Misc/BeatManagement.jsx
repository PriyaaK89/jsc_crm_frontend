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
      <Text fontSize="xs" color="gray.600" mb={1}>Tehsils of the beat ({areas.length}/60)</Text>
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
                  {taken ? <Text as="span" color="orange.600"> · in beat "{p.in_beat_name}"</Text> : null}
                </Text>
              </Checkbox>
            );
          })
        )}
      </Box>
      <Text fontSize="xs" color="gray.600" mb={1}>Parties in the beat ({parties.length})</Text>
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

const BeatEditor = ({ isOpen, beatId, members, onClose, onSaved }) => {
  const notify = useNotify();
  const [form, setForm] = useState(EMPTY_BEAT);
  const [loading, setLoading] = useState(false);
  const [areaBased, setAreaBased] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (!beatId) {
      setForm(EMPTY_BEAT);
      setAreaBased(false);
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
          areas: b.areas || [],
          parties: (b.parties || []).map((p) => ({ id: p.id, name: p.name, type: p.type })),
        });
        setAreaBased(!!(b.areas && b.areas.length));
      })
      .catch((e) => notify("error", errMsg(e, "Could not load the beat")))
      .finally(() => setLoading(false));
  }, [isOpen, beatId, notify]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (form.name.trim().length < 2) return notify("warning", "Enter the beat name");
    if (!form.assigned_user_id) return notify("warning", "Select the employee");
    const areas = areaBased ? form.areas : [];
    if (!areas.length && !form.parties.length) {
      return notify("warning", "Select the tehsils of the beat or at least one party");
    }
    const body = {
      name: form.name.trim(),
      market_area: form.market_area.trim(),
      district: form.district.trim(),
      total_km: form.total_km === "" ? 0 : Number(form.total_km),
      start_point: form.start_point.trim(),
      end_point: form.end_point.trim(),
      assigned_user_id: Number(form.assigned_user_id),
      areas: areas.map((a) => ({ district_id: a.district_id, tehsil_id: a.tehsil_id })),
      party_ids: form.parties.map((p) => p.id),
    };
    try {
      const r = beatId
        ? await API.put(API_ENDPOINTS.beat_managed_beat(beatId), body)
        : await API.post(API_ENDPOINTS.beat_create, body);
      notify("success", r?.data?.message || "Saved");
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
                    onChange={(e) => set("assigned_user_id", e.target.value)} data-testid="beat-employee">
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}{m.job_role ? ` (${m.job_role})` : ""}
                      </option>
                    ))}
                  </Select>
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="sm">Total km</FormLabel>
                  <Input size="sm" type="number" min={0} value={form.total_km}
                    onChange={(e) => set("total_km", e.target.value)} />
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="sm">Market / Area</FormLabel>
                  <Input size="sm" value={form.market_area} maxLength={150}
                    onChange={(e) => set("market_area", e.target.value)} />
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="sm">Start point</FormLabel>
                  <Input size="sm" value={form.start_point} maxLength={150}
                    onChange={(e) => set("start_point", e.target.value)} />
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="sm">End point</FormLabel>
                  <Input size="sm" value={form.end_point} maxLength={150}
                    onChange={(e) => set("end_point", e.target.value)} />
                </FormControl>
              </SimpleGrid>

              <Checkbox mb={2} isChecked={areaBased} onChange={(e) => setAreaBased(e.target.checked)}
                data-testid="beat-area-based">
                Area beat (by tehsils) - visits are allowed to parties of these tehsils
              </Checkbox>
              {areaBased && (
                <Box mb={3}>
                  <BeatAreaPicker areas={form.areas} onChange={(v) => set("areas", v)} />
                </Box>
              )}
              {!areaBased && form.areas.length > 0 && (
                <Alert status="warning" fontSize="sm" mb={3} borderRadius="md">
                  <AlertIcon />
                  <AlertDescription>Saving will remove this beat's {form.areas.length} tehsil(s).</AlertDescription>
                </Alert>
              )}
              <PartyPicker
                parties={form.parties}
                onChange={(v) => set("parties", v)}
                assignedUserId={form.assigned_user_id}
                areas={areaBased ? form.areas : []}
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
      <Flex gap={3} mb={4} flexWrap="wrap">
        <Input size="sm" maxW="240px" placeholder="Search beat" value={search}
          onChange={(e) => setSearch(e.target.value)} data-testid="beats-search" />
        <Select size="sm" maxW="140px" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="all">All</option>
        </Select>
        <Select size="sm" maxW="240px" placeholder="All employees" value={assignee}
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
        <Text fontSize="sm" color="gray.500" textAlign="center" py={6}>No beats found.</Text>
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
                  </Td>
                  <Td>{b.assigned_user_name}{b.assigned_role ? ` (${b.assigned_role})` : ""}</Td>
                  <Td whiteSpace="normal" maxW="280px">
                    {b.is_area_based
                      ? b.areas.map((a) => `${a.district_name} / ${a.tehsil_name}`).join(", ")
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
        <Text fontSize="sm" color="gray.600">{plan.days_planned}/{plan.total_days} days planned</Text>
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
        <Text fontSize="xs" color="gray.600" mb={2}>
          Goes for approval to {plan.route_to.name}{plan.route_to.job_role ? ` (${plan.route_to.job_role})` : ""}
        </Text>
      )}
      {plan.manager_remark && (
        <Text fontSize="xs" color="orange.700" mb={2}>Manager remark: {plan.manager_remark}</Text>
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
      <Flex gap={3} mb={4} align="flex-end" flexWrap="wrap">
        <FormControl maxW="200px">
          <FormLabel fontSize="sm">Any date of the week</FormLabel>
          <Input size="sm" type="date" value={week} onChange={(e) => setWeek(e.target.value)} data-testid="plan-week" />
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
        <Text fontSize="sm" color="gray.500" textAlign="center" py={6}>No weekly plans are waiting for your approval.</Text>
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
