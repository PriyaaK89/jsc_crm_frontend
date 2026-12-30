// Create / edit the plan header (POST /business-plan/plans, PUT /business-plan/plans/:id)
// The plan's sales and collection targets are not typed here: they are calculated from the
// distributor lines (season target = seasonal target, or annual target x plan months / 12).
// ABS booking / advance targets appear only when the Advance Booking module is installed.
// Territory: one territory of the selected state. Only active territories with at least one
// district are offered (masters.territories); its districts are shown under the dropdown. It is
// required when the state has such a territory (a plan saved earlier without one keeps working
// while its state is unchanged). The server checks the same rules.
// NEW (Package W): when the plan's employee has assigned areas (Assign Area), State and Territory are
// not used: the plan is made for one of the employee's areas (a named territory, or one unnamed
// assigned area) and the state comes from it. A plan saved earlier with State + Territory keeps
// them when edited, unless "Use an assigned area" is chosen or the employee changes.
import React, { useEffect, useState } from "react";
import {
  Alert,
  AlertIcon,
  Box,
  Button,
  Checkbox,
  FormControl,
  FormErrorMessage,
  FormHelperText,
  FormLabel,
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
  Text,
} from "@chakra-ui/react";
import { bpApi, apiError } from "../../services/businessPlanApi";
import { Loading, refreshMasters, useBpToast, useMasters } from "./bpShared";

const EMPTY = {
  name: "",
  financial_year: "",
  season: "",
  start_date: "",
  end_date: "",
  state_id: "",
  territory_id: "",
  assigned_user_id: "",
  plan_type: "",
  abs_booking_target: "",
  abs_advance_target: "",
  area_key: "", // NEW (Package W)
  area_keys: [], // NEW (Dec 2026): several assigned areas (all of one state)
};

// fields that identify a plan (one live plan per employee + financial year + season)
const IDENTITY = ["assigned_user_id", "financial_year", "season"];

// calendar months touched by a period (same rule as the backend)
const monthCount = (from, to) => {
  if (!from || !to || from > to) return 0;
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm) + 1;
};

// "2026-27" -> { from: "2026-04-01", to: "2027-03-31" } (Indian financial year, April - March)
const fyRange = (fy) => {
  const m = /^(\d{4})-(\d{2})$/.exec(String(fy || ""));
  if (!m) return null;
  const y = Number(m[1]);
  return { from: `${y}-04-01`, to: `${y + 1}-03-31` };
};
const showDate = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");

const BpPlanFormModal = ({ isOpen, onClose, plan, onSaved }) => {
  const { masters, loading } = useMasters();
  const notify = useBpToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");

  const absEnabled = !!masters?.abs_enabled;
  const inRevision = !!plan?.in_revision;
  // NEW (Package W): the assigned areas of the selected employee
  const [areaInfo, setAreaInfo] = useState({ loading: false, has_areas: false, options: [], employeeId: "" });
  const [switchToArea, setSwitchToArea] = useState(false);

  // the dropdown lists are cached for the session: refresh them each time the form opens, so a
  // territory added in Settings → Territories after the page was loaded is offered here too
  useEffect(() => {
    if (!isOpen) return;
    refreshMasters().catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setServerError("");
    setForm(
      plan
        ? {
            name: plan.name || "",
            financial_year: plan.financial_year || "",
            season: plan.season || "",
            start_date: plan.start_date || "",
            end_date: plan.end_date || "",
            state_id: plan.state_id ? String(plan.state_id) : "",
            territory_id: plan.territory_id ? String(plan.territory_id) : "",
            assigned_user_id: plan.assigned_user_id ? String(plan.assigned_user_id) : "",
            plan_type: plan.plan_type || "",
            abs_booking_target: Number(plan.abs_booking_target) ? String(plan.abs_booking_target) : "",
            abs_advance_target: Number(plan.abs_advance_target) ? String(plan.abs_advance_target) : "",
            area_key: plan.area_key || "", // NEW (Package W)
            area_keys: plan.area_keys && plan.area_keys.length ? plan.area_keys : plan.area_key ? [plan.area_key] : [], // NEW (Dec 2026)
          }
        : EMPTY,
    );
    setSwitchToArea(false);
  }, [isOpen, plan]);

  // NEW (Package W): load the employee's assigned areas whenever the employee changes
  useEffect(() => {
    if (!isOpen) return undefined;
    const emp = form.assigned_user_id;
    if (!emp) {
      setAreaInfo({ loading: false, has_areas: false, options: [], employeeId: "" });
      return undefined;
    }
    let alive = true;
    setAreaInfo((a) => ({ ...a, loading: true, employeeId: emp }));
    bpApi
      .employeeAreas(emp)
      .then((d) => {
        if (alive) setAreaInfo({ loading: false, has_areas: !!d?.has_areas, options: d?.options || [], employeeId: emp });
      })
      .catch(() => {
        // the server still checks every rule; without the list the old fields are shown
        if (alive) setAreaInfo({ loading: false, has_areas: false, options: [], employeeId: emp });
      });
    return () => {
      alive = false;
    };
  }, [isOpen, form.assigned_user_id]);

  // NEW (29 Dec 2026): the employee's assigned yearly targets (Target Management) for the plan's
  // financial year, shown read-only above the ABS inputs (the ABS targets stay typed by the user)
  const [assignedYear, setAssignedYear] = useState({ loading: false, data: null, error: "" });
  useEffect(() => {
    if (!isOpen || !form.assigned_user_id || !form.financial_year) {
      setAssignedYear({ loading: false, data: null, error: "" });
      return undefined;
    }
    let alive = true;
    setAssignedYear({ loading: true, data: null, error: "" });
    bpApi
      .assignedYearTargets(form.assigned_user_id, form.financial_year)
      .then((d) => alive && setAssignedYear({ loading: false, data: d || null, error: "" }))
      .catch((e) => alive && setAssignedYear({ loading: false, data: null, error: apiError(e) }));
    return () => {
      alive = false;
    };
  }, [isOpen, form.assigned_user_id, form.financial_year]);
  const assignedMoney = (v) =>
    assignedYear.loading ? "Loading…" : `₹ ${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  // NEW (30 Dec 2026): the value is the ORIGINAL yearly target_amount assigned in Target Management;
  // the helper line shows that target's period (or that none is assigned)
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const shortDate = (iso) => (iso && String(iso).length >= 10 ? `${String(iso).slice(8, 10)} ${MON[Number(String(iso).slice(5, 7)) - 1]} ${String(iso).slice(0, 4)}` : "");
  const assignedHelp = (t, name) => {
    if (assignedYear.error) return assignedYear.error;
    if (assignedYear.loading || !assignedYear.data) return `Assigned in Target Management for FY ${form.financial_year || "—"}`;
    if (!t || !t.assigned) return `No yearly ${name} target is assigned for FY ${form.financial_year}`;
    return `Yearly target assigned in Target Management · ${shortDate(t.start_date)} – ${shortDate(t.end_date)} · reference only, not saved on the plan`;
  };

  const set = (key) => (e) => {
    const v = e.target.value;
    setForm((f) => ({
      ...f,
      [key]: v,
      ...(key === "state_id" ? { territory_id: "" } : {}),
      // NEW (Package W): another employee -> his own areas
      ...(key === "assigned_user_id" && String(v) !== String(f.assigned_user_id) ? { area_key: "", area_keys: [] } : {}),
    }));
    setErrors((x) => ({ ...x, [key]: undefined }));
    setServerError("");
  };

  // territories of the selected state: active ones with districts (masters), plus the plan's own
  // territory when it was deactivated / emptied later (it may be kept, not newly chosen)
  const stateChanged = !!plan && String(plan.state_id || "") !== String(form.state_id || "");
  const offered = form.state_id
    ? (masters?.territories || []).filter((t) => String(t.state_id) === String(form.state_id))
    : [];
  const ownTerritory =
    plan && plan.territory_id && !stateChanged && !offered.some((t) => String(t.id) === String(plan.territory_id))
      ? {
          id: plan.territory_id,
          name: `${plan.territory?.name || plan.territory_name || "Current territory"} (no longer offered — kept)`,
          district_names: plan.territory?.district_names || plan.territory_district_names || [],
        }
      : null;
  const territories = ownTerritory ? [...offered, ownTerritory] : offered;
  const legacyWithout = !!plan && !plan.territory_id && !stateChanged;
  const territoryRequired = offered.length > 0 && !legacyWithout;
  const chosenTerritory = territories.find((t) => String(t.id) === String(form.territory_id));

  // NEW (Package W): area mode = the employee has assigned areas, except a plan saved earlier with
  // State + Territory for the same employee (kept unless "Use an assigned area" is chosen)
  const employeeChanged = !!plan && String(plan.assigned_user_id || "") !== String(form.assigned_user_id || "");
  const areaListReady = !areaInfo.loading && String(areaInfo.employeeId) === String(form.assigned_user_id || "");
  const oldStylePlan = !!plan && !plan.area_key && !employeeChanged;
  const areaMode = areaListReady && areaInfo.has_areas && (!oldStylePlan || switchToArea);
  const areaOptions = (() => {
    const list = areaInfo.options || [];
    // the plan's own area when it is no longer assigned: may be kept, not newly chosen
    // CHANGED (Dec 2026): every area of the plan that is no longer assigned
    if (plan && plan.area_key && !employeeChanged) {
      const own = plan.assigned_areas && plan.assigned_areas.length ? plan.assigned_areas : [plan.assigned_area || { key: plan.area_key }];
      const gone = own.filter((a) => a && a.key && !list.some((o) => o.key === a.key));
      return [...list, ...gone.map((a) => ({ key: a.key, label: `${a.label || "Current area"} (no longer assigned — kept)`, areas: [], state_id: a.state_id || plan.state_id, state_name: "" }))];
    }
    return list;
  })();
  // NEW (Dec 2026): several areas; all must be in one state (the state of the first chosen)
  const chosenAreas = form.area_keys.map((k) => areaOptions.find((o) => o.key === k)).filter(Boolean);
  const chosenState = chosenAreas.length ? String(chosenAreas[0].state_id || "") : "";
  const sameState = (o) => !chosenState || String(o.state_id || "") === chosenState;
  const toggleArea = (key) => {
    setForm((f) => {
      const has = f.area_keys.includes(key);
      const keys = has ? f.area_keys.filter((k) => k !== key) : [...f.area_keys, key];
      return { ...f, area_keys: keys, area_key: keys[0] || "" };
    });
    setErrors((x) => ({ ...x, area_key: undefined }));
    setServerError("");
  };
  const statesOfOptions = [...new Set(areaOptions.map((o) => String(o.state_id || "")))];
  const selectable = areaOptions.filter(sameState);
  const allChosen = selectable.length > 0 && selectable.every((o) => form.area_keys.includes(o.key));
  const canSelectAll = !!chosenState || statesOfOptions.length === 1;
  const selectAllAreas = () => {
    setForm((f) => {
      const keys = allChosen ? [] : [...new Set([...f.area_keys, ...selectable.map((o) => o.key)])];
      return { ...f, area_keys: keys, area_key: keys[0] || "" };
    });
    setErrors((x) => ({ ...x, area_key: undefined }));
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Plan name is required";
    ["financial_year", "season", "plan_type", ...(areaMode ? [] : ["state_id"]), "assigned_user_id", "start_date", "end_date"].forEach((k) => {
      if (!form[k]) e[k] = "Required";
    });
    // NEW (Package W)
    if (areaMode && !form.area_keys.length) e.area_key = "Select at least one of the employee's assigned areas";
    if (!areaMode && territoryRequired && !form.territory_id) e.territory_id = "Select a territory for this state";
    if (form.start_date && form.end_date && form.start_date > form.end_date) e.end_date = "End date must be after start date";
    // same rule as the server: the period must touch the selected financial year (checked when
    // the year or the dates change)
    const fyr = fyRange(form.financial_year);
    const changed = !plan || form.financial_year !== plan.financial_year || form.start_date !== plan.start_date || form.end_date !== plan.end_date;
    if (fyr && changed && form.start_date && form.end_date && !e.end_date && (form.start_date > fyr.to || form.end_date < fyr.from)) {
      e.start_date = `The plan period must fall at least partly within FY ${form.financial_year} (${showDate(fyr.from)} – ${showDate(fyr.to)})`;
    }
    if (absEnabled) {
      const booking = form.abs_booking_target === "" ? 0 : Number(form.abs_booking_target);
      const advance = form.abs_advance_target === "" ? 0 : Number(form.abs_advance_target);
      if (!Number.isFinite(booking) || booking < 0) e.abs_booking_target = "Enter an amount of 0 or more";
      if (!Number.isFinite(advance) || advance < 0) e.abs_advance_target = "Enter an amount of 0 or more";
      else if (advance > booking) e.abs_advance_target = "ABS collection target cannot be more than the ABS sales target";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (!validate()) return;
    const body = {
      name: form.name.trim(),
      financial_year: form.financial_year,
      season: form.season,
      start_date: form.start_date,
      end_date: form.end_date,
      plan_type: form.plan_type,
      assigned_user_id: Number(form.assigned_user_id),
    };
    // NEW (Package W): an assigned area instead of State + Territory (the server takes the state from it)
    if (areaMode) {
      body.area_keys = form.area_keys; // CHANGED (Dec 2026): several areas (the first is the main one)
    } else {
      body.state_id = Number(form.state_id);
      body.territory_id = form.territory_id ? Number(form.territory_id) : null;
    }
    if (absEnabled) {
      body.abs_booking_target = form.abs_booking_target === "" ? 0 : Number(form.abs_booking_target);
      body.abs_advance_target = form.abs_advance_target === "" ? 0 : Number(form.abs_advance_target);
    }
    if (inRevision) IDENTITY.forEach((k) => delete body[k]);
    setSaving(true);
    setServerError("");
    try {
      const res = plan ? await bpApi.updatePlan(plan.id, body) : await bpApi.createPlan(body);
      notify.ok(res.message || (plan ? "Plan updated" : "Plan created"));
      onSaved?.(res.data);
      onClose();
    } catch (err) {
      // 409 = this employee already has a plan for the season: show it in the form
      if (err?.response?.status === 409) setServerError(apiError(err));
      else notify.fail(err, "Could not save the plan");
    } finally {
      setSaving(false);
    }
  };

  const stateName = (masters?.states || []).find((x) => String(x.id) === String(form.state_id))?.name || "this state";
  const territoryHelper = !form.state_id
    ? "Select a state first"
    : chosenTerritory
      ? (
          <Text as="span" fontSize="xs" color="gray.500">
            {(chosenTerritory.district_names || []).length
              ? `Districts: ${chosenTerritory.district_names.join(", ")}`
              : "No districts"}
          </Text>
        )
      : offered.length
        ? `${offered.length} territor${offered.length === 1 ? "y" : "ies"} in ${stateName}${territoryRequired ? "" : " (optional for this plan)"}`
        : "No active territories available for this state. Please contact an authorized user to create one.";
  const months = monthCount(form.start_date, form.end_date);
  const field = (key, label, input, helper) => (
    <FormControl
      data-testid={`bp-field-${key}`}
      isRequired={key === "territory_id" ? territoryRequired : !["abs_booking_target", "abs_advance_target"].includes(key)}
      isInvalid={!!errors[key]}
    >
      <FormLabel fontSize="sm">{label}</FormLabel>
      {input}
      {helper ? <FormHelperText fontSize="xs">{helper}</FormHelperText> : null}
      <FormErrorMessage>{errors[key]}</FormErrorMessage>
    </FormControl>
  );
  const select = (key, options, placeholder = "Select", disabled = false) => (
    <Select
      size="sm"
      value={form[key]}
      onChange={set(key)}
      placeholder={placeholder}
      isDisabled={disabled || (inRevision && IDENTITY.includes(key))}
    >
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </Select>
  );
  const money = (key) => (
    <Input size="sm" type="number" min={0} step="0.01" value={form[key]} onChange={set(key)} placeholder="0" />
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="2xl" scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader fontSize="md">
          {plan ? `Edit ${plan.plan_code}${inRevision ? ` — revision ${Number(plan.revision_no || 0) + 1}` : ""}` : "Create Business Plan"}
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          {loading || !masters ? (
            <Loading />
          ) : (
            <>
              {serverError ? (
                <Alert status="warning" mb={3} fontSize="sm" borderRadius="md">
                  <AlertIcon />
                  {serverError}
                </Alert>
              ) : null}
              {inRevision ? (
                <Alert status="info" mb={3} fontSize="sm" borderRadius="md">
                  <AlertIcon />
                  This approved plan is being revised. The employee, financial year and season cannot change. The approved targets
                  stay in force until the revision is approved.
                </Alert>
              ) : null}
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                <FormControl isRequired isInvalid={!!errors.name} gridColumn={{ md: "span 2" }}>
                  <FormLabel fontSize="sm">Plan Name</FormLabel>
                  <Input size="sm" value={form.name} onChange={set("name")} maxLength={200} placeholder="e.g. Jaipur Rural — Kharif 2026" />
                  <FormErrorMessage>{errors.name}</FormErrorMessage>
                </FormControl>
                {field(
                  "financial_year",
                  "Financial Year",
                  select("financial_year", (masters.financial_years || []).map((v) => [v, v])),
                  fyRange(form.financial_year)
                    ? `${showDate(fyRange(form.financial_year).from)} – ${showDate(fyRange(form.financial_year).to)}`
                    : `Previous, current and next ${masters?.settings?.future_financial_years || 5} financial years (more in Settings)`,
                )}
                {field("season", "Season", select("season", masters.seasons.map((v) => [v, v])))}
                {field("start_date", "Start Date", <Input size="sm" type="date" value={form.start_date} onChange={set("start_date")} />, "Any date; monthly targets follow the plan's own months")}
                {field(
                  "end_date",
                  "End Date",
                  <Input size="sm" type="date" value={form.end_date} onChange={set("end_date")} />,
                  months ? `${months} plan month${months === 1 ? "" : "s"}` : null,
                )}
                {/* CHANGED (Package W): the employee first - his assigned areas decide the next fields */}
                {field(
                  "assigned_user_id",
                  "Assigned Employee",
                  select("assigned_user_id", masters.employees.map((e) => [e.id, e.job_role ? `${e.name} — ${e.job_role}` : e.name])),
                  "One plan per employee, financial year and season.",
                )}
                {areaMode ? (
                  // CHANGED (Dec 2026): several of the employee's assigned areas (all of one state)
                  field(
                    "area_key",
                    `Assigned Areas${form.area_keys.length ? ` (${form.area_keys.length} selected)` : ""}`,
                    <Box borderWidth="1px" borderColor="gray.200" borderRadius="md" maxH="220px" overflowY="auto" px={3} py={2} data-testid="bp-area-list">
                      <Checkbox size="sm" mb={2} fontWeight="600" isChecked={allChosen}
                        isIndeterminate={!allChosen && form.area_keys.length > 0}
                        isDisabled={!canSelectAll} onChange={selectAllAreas} data-testid="bp-area-all">
                        Select all{chosenState && statesOfOptions.length > 1 ? " of this state" : ""} ({selectable.length})
                      </Checkbox>
                      {areaOptions.map((o) => {
                        const on = form.area_keys.includes(o.key);
                        const blocked = !on && !sameState(o);
                        return (
                          <Box key={o.key} py={1} borderTopWidth="1px" borderColor="gray.100">
                            <Checkbox size="sm" isChecked={on} isDisabled={blocked} onChange={() => toggleArea(o.key)} data-testid={`bp-area-${o.key}`}>
                              <Text as="span" fontSize="sm">{o.label}</Text>
                              {o.state_name ? <Text as="span" fontSize="xs" color="gray.500"> · {o.state_name}</Text> : null}
                              {(o.areas || []).length > 1 ? <Text fontSize="xs" color="gray.500">{o.areas.join(", ")}</Text> : null}
                            </Checkbox>
                          </Box>
                        );
                      })}
                    </Box>,
                    chosenAreas.length
                      ? `State: ${chosenAreas[0].state_name || "of the first area"}${statesOfOptions.length > 1 ? " · areas of other states can't be added to this plan" : ""}`
                      : `${areaOptions.length} assigned area${areaOptions.length === 1 ? "" : "s"} of this employee — pick one or more (State comes from the areas)`,
                  )
                ) : (
                  <>
                    {field("state_id", "State", select("state_id", masters.states.map((s) => [s.id, s.name])))}
                    {field(
                      "territory_id",
                      "Territory",
                      select(
                        "territory_id",
                        territories.map((t) => [t.id, t.name]),
                        !form.state_id
                          ? "Select a state first"
                          : territories.length
                            ? territoryRequired ? "Select territory" : "Select territory (optional)"
                            : "No territory for this state",
                        // enabled as soon as a state is chosen
                        !form.state_id,
                      ),
                      territoryHelper,
                    )}
                    {/* NEW (Package W): a plan saved earlier for an employee who now has assigned areas */}
                    {oldStylePlan && areaListReady && areaInfo.has_areas ? (
                      <Alert status="info" fontSize="xs" borderRadius="md" gridColumn={{ md: "span 2" }} data-testid="bp-old-style">
                        <AlertIcon />
                        This plan was saved with State and Territory. The employee now has assigned areas.
                        <Button size="xs" ml={2} onClick={() => setSwitchToArea(true)} data-testid="bp-use-area">
                          Use an assigned area
                        </Button>
                      </Alert>
                    ) : null}
                  </>
                )}
                {field("plan_type", "Plan Type", select("plan_type", masters.plan_types.map((v) => [v, v])))}
                {/* NEW (29 Dec 2026): assigned yearly targets, auto-filled from Target Management (read-only) */}
                <FormControl data-testid="bp-field-assigned_sales_target">
                  <FormLabel fontSize="sm">Yearly Assigned Sales Target (₹)</FormLabel>
                  <Input size="sm" isReadOnly value={form.assigned_user_id && form.financial_year ? assignedMoney(assignedYear.data?.yearly_sales_target) : ""} placeholder="Select the employee and financial year" bg="surface.subtle" />
                  <FormHelperText fontSize="xs">
                    {assignedHelp(assignedYear.data?.sales, "Sales")}
                  </FormHelperText>
                </FormControl>
                <FormControl data-testid="bp-field-assigned_collection_target">
                  <FormLabel fontSize="sm">Yearly Assigned Collection Target (₹)</FormLabel>
                  <Input size="sm" isReadOnly value={form.assigned_user_id && form.financial_year ? assignedMoney(assignedYear.data?.yearly_collection_target) : ""} placeholder="Select the employee and financial year" bg="surface.subtle" />
                  <FormHelperText fontSize="xs">{assignedHelp(assignedYear.data?.collection, "Collection")}</FormHelperText>
                </FormControl>
                {absEnabled ? (
                  <>
                    {/* RENAMED (Dec 2026): labels only; fields and calculations unchanged */}
                    {field("abs_booking_target", "ABS Sales Target (₹)", money("abs_booking_target"), "ABS (advance booking) sales value for the plan period")}
                    {field("abs_advance_target", "ABS Collection Target (₹)", money("abs_advance_target"), "ABS amount to be collected; counted inside collection")}
                  </>
                ) : null}
              </SimpleGrid>
              <Text fontSize="xs" color="gray.500" mt={3}>
                Sales and collection targets are calculated from the distributor lines: the seasonal target when entered, otherwise
                the annual target × plan months ÷ 12. Monthly targets default to the season target ÷ plan months.
              </Text>
            </>
          )}
        </ModalBody>
        <ModalFooter gap={2}>
          <Button size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" colorScheme="teal" onClick={save} isLoading={saving}>
            {plan ? "Save Changes" : "Create Draft Plan"}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default BpPlanFormModal;