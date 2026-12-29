// pages/BusinessDevelopment/AssignAllTargets.jsx — NEW (Target Management, Dec 2026)
// One form to assign Sale, Collection and New Distributor targets to an employee together.
// Saves through POST /assign-employee-targets-combined: each filled section becomes a normal
// target (same as the Individual Target form), all in one save.
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert, AlertIcon, Badge, Box, Button, Divider, Flex, FormControl, FormHelperText, FormLabel,
  Grid, HStack, Input, Select, Switch, Tab, TabList, TabPanel, TabPanels, Tabs, Text, useToast, VStack
} from "@chakra-ui/react";
import ReactSelect from "react-select";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import CollectionAreaSelector from "./CollectionAreasInfo";

const SELECT_ALL_OPTION = { value: "ALL", label: "Select All Categories" };
const roleLevelMap = { ZSM: 1, RSM: 2, ASM: 3, TSM: 4, SM: 5, FA: 6 };
const DURATION_MONTHS = { MONTHLY: 1, QUARTERLY: 3, HALF_YEARLY: 6, YEARLY: 12 };

// CHANGED (Dec 2026): shown as three tabs; every target is optional and starts switched off
const SECTIONS = [
  { type: "SALE", tab: "Sales", title: "Sales Target", hint: "Sales value (before tax) of the selected categories", color: "green", unit: "₹" },
  { type: "COLLECTION", tab: "Collection", title: "Collection Target", hint: "Receipts collected", color: "purple", unit: "₹" },
  { type: "NEW_DISTRIBUTOR", tab: "New Distributor", title: "New Distributor Target", hint: "New Sundry Debtor parties created", color: "orange", unit: "#" }
];

const initialCommon = { role: "", user_id: "", duration_type: "", start_date: "" };
const initialSection = () => ({
  SALE: { enabled: false, amount: "" },
  COLLECTION: { enabled: false, amount: "" },
  NEW_DISTRIBUTOR: { enabled: false, amount: "" }
});

const formatINR = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(n) || 0);

// same rule as the backend (start + n months - 1 day)
const endDateFor = (start, duration) => {
  const months = DURATION_MONTHS[duration];
  if (!start || !months) return "";
  const [y, m, d] = start.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + months, d - 1)).toISOString().slice(0, 10);
};
const formatDate = (d) => (d ? d.split("-").reverse().join("-") : "");

const AssignAllTargets = () => {
  const toast = useToast();
  const [common, setCommon] = useState(initialCommon);
  const [sections, setSections] = useState(initialSection);
  const [tabIndex, setTabIndex] = useState(0); // NEW (Dec 2026)
  const [employees, setEmployees] = useState([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [categories, setCategories] = useState([]);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [areaIds, setAreaIds] = useState([]);
  const [areaCount, setAreaCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  const months = DURATION_MONTHS[common.duration_type] || 0;
  const endDate = endDateFor(common.start_date, common.duration_type);

  useEffect(() => {
    API.get(API_ENDPOINTS.View_stock_category)
      .then((res) => setCategories(res?.data?.data || []))
      .catch(() => toast({ title: "Failed to fetch categories", status: "error", duration: 3000, isClosable: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadEmployees = async (role) => {
    try {
      setLoadingEmployees(true);
      const res = await API.get(`${API_ENDPOINTS.get_users_by_role}/${roleLevelMap[role]}`);
      setEmployees(res.data.data || res.data || []);
    } catch (e) {
      toast({ title: "Failed to fetch employees", status: "error", duration: 3000, isClosable: true });
    } finally {
      setLoadingEmployees(false);
    }
  };

  const handleCommon = (e) => {
    const { name, value } = e.target;
    setServerError("");
    if (name === "role") {
      setCommon((p) => ({ ...p, role: value, user_id: "" }));
      setAreaIds([]); setAreaCount(0);
      if (value) loadEmployees(value); else setEmployees([]);
      return;
    }
    if (name === "user_id") { setAreaIds([]); setAreaCount(0); }
    setCommon((p) => ({ ...p, [name]: value }));
  };

  const setSection = (type, patch) => {
    setServerError("");
    setSections((p) => ({ ...p, [type]: { ...p[type], ...patch } }));
  };

  // ---------- categories with Select All ----------
  const categoryOptions = categories.map((c) => ({ value: c.id, label: c.name }));
  const allCategories = categoryOptions.length > 0 && selectedCategories.length === categoryOptions.length;
  const handleCategories = (picked) => {
    const list = picked || [];
    setSelectedCategories(list.some((o) => o.value === "ALL") ? categoryOptions : list);
  };

  const enabledTypes = SECTIONS.filter((s) => sections[s.type].enabled).map((s) => s.type);

  // equal monthly share (shown for multi-month targets)
  const monthlyShare = (type) => {
    const amount = Number(sections[type].amount);
    if (!(amount > 0) || months <= 1) return null;
    if (type === "NEW_DISTRIBUTOR") {
      const base = Math.floor(amount / months);
      const rem = Math.round(amount) - base * months;
      return rem ? `${base}–${base + 1} per month` : `${base} per month`;
    }
    return `${formatINR(amount / months)} per month`;
  };

  // ---------- validation ----------
  const validate = () => {
    if (!common.role || !common.user_id || !common.duration_type || !common.start_date) {
      return "Select role, employee, duration and start date";
    }
    if (!enabledTypes.length) return "Include at least one target (Sales, Collection or New Distributor)";
    for (const type of enabledTypes) {
      const label = SECTIONS.find((s) => s.type === type).title;
      const amount = Number(sections[type].amount);
      failedType = type; // NEW: the tab to open when this target is incomplete
      if (!(amount > 0)) return `${label}: enter a value greater than 0`;
      if (type === "NEW_DISTRIBUTOR" && !Number.isInteger(amount)) return `${label}: must be a whole number`;
      if (type === "SALE" && selectedCategories.length === 0) return `${label}: select at least one category`;
      if (type === "COLLECTION" && areaCount > 0 && areaIds.length === 0) return `${label}: select at least one collection area`;
    }
    failedType = null;
    return null;
  };
  let failedType = null;

  const handleSubmit = async () => {
    const error = validate();
    if (error) {
      const idx = SECTIONS.findIndex((s) => s.type === failedType);
      if (idx >= 0) setTabIndex(idx); // show the tab that needs attention
      toast({ title: "Validation Error", description: error, status: "warning", duration: 3000, isClosable: true });
      return;
    }
    const payload = {
      ...common,
      targets: enabledTypes.map((type) => ({
        target_type: type,
        target_amount: Number(sections[type].amount),
        ...(type === "SALE" ? { categories: selectedCategories.map((c) => c.value) } : {}),
        ...(type === "COLLECTION" ? { collection_area_ids: areaIds } : {})
      }))
    };
    try {
      setSubmitting(true);
      setServerError("");
      const res = await API.post(API_ENDPOINTS.assign_combined_targets, payload);
      toast({ title: "Success", description: res?.data?.message || "Targets assigned", status: "success", duration: 3000, isClosable: true });
      setCommon(initialCommon);
      setSections(initialSection());
      setSelectedCategories([]);
      setAreaIds([]); setAreaCount(0);
      setEmployees([]);
      setTabIndex(0);
    } catch (e) {
      const msg = e?.response?.data?.message || "Something went wrong";
      setServerError(msg);
      toast({ title: "Not saved", description: msg, status: "error", duration: 4000, isClosable: true });
    } finally {
      setSubmitting(false);
    }
  };

  const employeeName = useMemo(
    () => (employees.find((e) => String(e.id) === String(common.user_id)) || {}).name || "",
    [employees, common.user_id]
  );

  return (
    <Box p={0}>
      <VStack spacing={5} align="stretch">
        {/* ---------- employee + period ---------- */}
        <Box bg="surface.card" borderRadius="12px" borderWidth="1px" borderColor="gray.200" p={{ base: 4, md: 5 }}>
          <Text fontWeight="600" color="var(--chakra-colors-tx-gray-700)" mb={3}>1. Employee and period</Text>
          <Grid templateColumns={{ base: "1fr", md: "repeat(4, 1fr)" }} gap={4}>
            <FormControl isRequired>
              <FormLabel fontSize="sm">Role</FormLabel>
              <Select name="role" placeholder="Select Role" value={common.role} onChange={handleCommon} bg="surface.card" fontSize="15px">
                {Object.keys(roleLevelMap).map((r) => <option key={r} value={r}>{r}</option>)}
              </Select>
            </FormControl>
            <FormControl isRequired>
              <FormLabel fontSize="sm">Employee</FormLabel>
              <Select name="user_id" placeholder={loadingEmployees ? "Loading..." : "Select Employee"} value={common.user_id} onChange={handleCommon} bg="surface.card" fontSize="15px" data-testid="all-employee">
                {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </Select>
            </FormControl>
            <FormControl isRequired>
              <FormLabel fontSize="sm">Duration</FormLabel>
              <Select name="duration_type" placeholder="Select Duration" value={common.duration_type} onChange={handleCommon} bg="surface.card" fontSize="15px">
                <option value="MONTHLY">MONTHLY</option>
                <option value="QUARTERLY">QUARTERLY</option>
                <option value="HALF_YEARLY">HALF YEARLY</option>
                <option value="YEARLY">YEARLY</option>
              </Select>
            </FormControl>
            <FormControl isRequired>
              <FormLabel fontSize="sm">Start Date</FormLabel>
              <Input type="date" name="start_date" value={common.start_date} onChange={handleCommon} bg="surface.card" fontSize="15px" />
              {endDate && <FormHelperText fontSize="xs">Ends {formatDate(endDate)}{months > 1 ? ` · ${months} months` : ""}</FormHelperText>}
            </FormControl>
          </Grid>
        </Box>

        {/* ---------- the three targets: one tab each (CHANGED Dec 2026) ---------- */}
        <Box bg="surface.card" borderRadius="12px" borderWidth="1px" borderColor="gray.200" p={{ base: 4, md: 5 }}>
          <Text fontWeight="600" color="var(--chakra-colors-tx-gray-700)" mb={1}>2. Targets</Text>
          <Text fontSize="xs" color="gray.500" mb={3}>
            Each target is optional: assign any one, two or all three. Typing an amount turns the target on.
          </Text>
          <Tabs index={tabIndex} onChange={setTabIndex} variant="enclosed" colorScheme="teal" isLazy={false}>
            <TabList flexWrap="wrap">
              {SECTIONS.map((s) => {
                const st = sections[s.type];
                return (
                  <Tab key={s.type} fontSize="sm" fontWeight="500" data-testid={`tab-${s.type}`}>
                    <HStack spacing={2}>
                      <Box w="8px" h="8px" borderRadius="full" bg={st.enabled ? `${s.color}.400` : "gray.300"} />
                      <Text>{s.tab}</Text>
                      {st.enabled && Number(st.amount) > 0 && <Text color={`${s.color}.500`} fontWeight="700">✓</Text>}
                    </HStack>
                  </Tab>
                );
              })}
            </TabList>
            <TabPanels>
              {SECTIONS.map((s) => {
                const st = sections[s.type];
                const share = st.enabled ? monthlyShare(s.type) : null;
                return (
                  <TabPanel key={s.type} px={0} pt={4} data-testid={`section-${s.type}`}>
                    <Flex justify="space-between" align="center" mb={1} gap={3}>
                      <Box>
                        <Text fontWeight="600" color="var(--chakra-colors-tx-gray-700)">{s.title}</Text>
                        <Text fontSize="xs" color="gray.500">{s.hint}</Text>
                      </Box>
                      <HStack spacing={2}>
                        <Text fontSize="sm" color={st.enabled ? "var(--chakra-colors-tx-gray-700)" : "gray.500"}>{st.enabled ? "Included" : "Not included"}</Text>
                        <Switch colorScheme={s.color} isChecked={st.enabled}
                          onChange={(e) => setSection(s.type, { enabled: e.target.checked })}
                          aria-label={`Assign ${s.title}`} data-testid={`toggle-${s.type}`} />
                      </HStack>
                    </Flex>

                    <VStack align="stretch" spacing={3} mt={3} opacity={st.enabled ? 1 : 0.65}>
                      <FormControl isRequired={st.enabled} maxW={{ base: "100%", md: "420px" }}>
                        <FormLabel fontSize="sm">{s.type === "NEW_DISTRIBUTOR" ? "Number of distributors" : "Target amount (₹)"}</FormLabel>
                        <Input type="number" min={1} step={s.type === "NEW_DISTRIBUTOR" ? 1 : "any"} bg="surface.card"
                          value={st.amount}
                          onChange={(e) => setSection(s.type, { amount: e.target.value, ...(e.target.value !== "" ? { enabled: true } : {}) })}
                          placeholder={s.type === "NEW_DISTRIBUTOR" ? "e.g. 12" : "e.g. 1200000"} data-testid={`amount-${s.type}`} />
                        {share && <FormHelperText fontSize="xs">≈ {share} (each month can be edited later)</FormHelperText>}
                      </FormControl>

                      {s.type === "SALE" && (
                        <FormControl isRequired={st.enabled}>
                          <FormLabel fontSize="sm">Product categories</FormLabel>
                          <ReactSelect classNamePrefix="crm-rs" /* NEW (Dec 2026): dark theme styles in App.css */ isMulti closeMenuOnSelect={false} placeholder="Select Categories"
                            options={allCategories ? categoryOptions : [SELECT_ALL_OPTION, ...categoryOptions]}
                            value={selectedCategories} onChange={handleCategories} />
                        </FormControl>
                      )}

                      {s.type === "COLLECTION" && common.user_id && (
                        <CollectionAreaSelector employeeId={common.user_id} value={areaIds}
                          onChange={setAreaIds} onLoaded={(list) => setAreaCount(list.length)} />
                      )}
                      {s.type === "COLLECTION" && !common.user_id && (
                        <Text fontSize="xs" color="gray.500">Select the employee to choose collection areas.</Text>
                      )}
                    </VStack>
                  </TabPanel>
                );
              })}
            </TabPanels>
          </Tabs>
        </Box>

        {/* ---------- review + save ---------- */}
        <Box bg="surface.card" borderRadius="12px" borderWidth="1px" borderColor="gray.200" p={{ base: 4, md: 5 }}>
          <Text fontWeight="600" color="var(--chakra-colors-tx-gray-700)" mb={2}>3. Review</Text>
          <Text fontSize="sm" color="var(--chakra-colors-tx-gray-600)" mb={3}>
            {employeeName ? <b>{employeeName}</b> : "No employee selected"}
            {common.duration_type && ` · ${common.duration_type.replace("_", " ")}`}
            {common.start_date && ` · ${formatDate(common.start_date)} → ${formatDate(endDate)}`}
          </Text>
          <HStack spacing={3} flexWrap="wrap" mb={3}>
            {enabledTypes.length === 0 && <Text fontSize="sm" color="gray.500">No target turned on</Text>}
            {enabledTypes.map((type) => {
              const s = SECTIONS.find((x) => x.type === type);
              const amount = sections[type].amount;
              return (
                <Badge key={type} colorScheme={s.color} px={3} py={1} borderRadius="md" fontSize="12px" textTransform="none">
                  {s.title}: {amount ? (type === "NEW_DISTRIBUTOR" ? amount : formatINR(amount)) : "—"}
                </Badge>
              );
            })}
          </HStack>
          {serverError && (
            <Alert status="error" borderRadius="md" mb={3} fontSize="sm"><AlertIcon />{serverError}</Alert>
          )}
          <Divider mb={3} />
          <Flex justify="flex-end">
            <Button onClick={handleSubmit} isLoading={submitting} bg="#237086" color="white" fontWeight="500"
              _hover={{ bg: "#1B5A6B" }} borderRadius="6px" px={6} data-testid="assign-all-submit">
              Assign {enabledTypes.length > 1 ? `${enabledTypes.length} Targets` : "Target"}
            </Button>
          </Flex>
        </Box>
      </VStack>
    </Box>
  );
};

export default AssignAllTargets;
