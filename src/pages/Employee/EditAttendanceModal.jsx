// pages/Employee/EditAttendanceModal.jsx — NEW (Admin attendance edit, Dec 2026)
// Edit one APK attendance row from the Attendance Report.
// Backend: GET/PUT /attendance-edit/:id, GET /attendance-edit/:id/history,
// POST /attendance-edit/:id/regenerate-salary (permission EDIT_EMP_ATTENDANCE; Admin / Super
// Admin pass automatically). The server checks every rule again and recalculates working hours,
// late login and the attendance unit; the figures shown here are only a preview.
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert, AlertIcon, Badge, Box, Button, Checkbox, Collapse, Divider, Flex, FormControl, FormHelperText,
  FormLabel, Input, Modal, ModalBody, ModalCloseButton, ModalContent, ModalFooter, ModalHeader,
  ModalOverlay, Select, SimpleGrid, Spinner, Text, Textarea, useToast,
} from "@chakra-ui/react";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";

const LABELS = {
  check_in_time: "Login Time",
  check_out_time: "Logout Time",
  status: "Status",
  working_minutes: "Total Working Hours",
  attendance_unit: "Attendance Unit",
  late_login: "Late Login",
  odometer_reading: "Odometer Reading",
  day_over_odometer_reading: "Day-Over Odometer Reading",
  travel_mode: "Travel Mode",
  work_type: "Work Type",
  vehicle_type: "Vehicle Type",
  field_work_type: "Field Work Type",
  location_off_count: "Location Off Count",
};
const WORK_LABEL = { office: "Office", field: "Field", wfh: "Work From Home" };
const FIELD_WORK_LABEL = { city: "Local", tour: "Tour" }; // APK "Working Area"
const TRAVEL_LABEL = { public: "Public", private: "Private", company: "Company" };
const VEHICLE_LABEL = { two_wheeler: "Two Wheeler", four_wheeler: "Four Wheeler" };
const UNIT_LABEL = { auto: "Calculate from working hours", full: "Full Day", half: "Half Day", absent: "Absent" };

const ODOMETER_RE = /^\d{6}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const fmtMinutes = (min) => (min === null || min === undefined || Number.isNaN(min) ? "-" : `${Math.floor(min / 60)}h ${min % 60}m`);

// preview only — same thresholds as backend utils/attendanceCalculator (server decides)
const previewUnit = (minutes) => {
  if (!minutes || minutes <= 0) return "absent";
  if (minutes >= 360) return "full";
  if (minutes >= 240) return "half";
  return "absent";
};

const addDay = (ymd) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

const showValue = (key, v) => {
  if (v === null || v === undefined || v === "") return "-";
  if (key === "check_in_time" || key === "check_out_time") {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: true });
  }
  if (key === "working_minutes") return fmtMinutes(Number(v));
  if (key === "late_login") return Number(v) === 1 || v === true ? "Yes" : "No";
  if (key === "attendance_unit") return UNIT_LABEL[v] || v;
  if (key === "work_type") return WORK_LABEL[v] || v;
  if (key === "field_work_type") return FIELD_WORK_LABEL[v] || v;
  if (key === "travel_mode") return TRAVEL_LABEL[v] || v;
  if (key === "vehicle_type") return VEHICLE_LABEL[v] || v;
  return String(v);
};

const toForm = (d) => ({
  login_time: d.login_time || "",
  logout_time: d.logout_time || "",
  logout_next_day: !!(d.logout_date && d.attendance_date && d.logout_date > d.attendance_date),
  attendance_unit: ["full", "half", "absent"].includes(d.attendance_unit) ? d.attendance_unit : "",
  odometer_reading: d.odometer_reading == null ? "" : String(d.odometer_reading),
  day_over_odometer_reading: d.day_over_odometer_reading == null ? "" : String(d.day_over_odometer_reading),
  travel_mode: d.travel_mode || "",
  field_work_type: d.field_work_type || "",
  work_type: d.work_type || "",
  vehicle_type: d.vehicle_type || "",
  location_off_count: String(d.location_off_count ?? 0),
});

const EditAttendanceModal = ({ isOpen, onClose, attendanceId, onSaved }) => {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [data, setData] = useState(null);
  const [options, setOptions] = useState(null);
  const [initial, setInitial] = useState(null);
  const [form, setForm] = useState(null);
  const [unitTouched, setUnitTouched] = useState(false);
  const [reason, setReason] = useState("");
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [salaryFailed, setSalaryFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const load = async () => {
    if (!attendanceId) return;
    setLoading(true);
    setLoadError(null);
    try {
      const [res, hist] = await Promise.all([
        API.get(`${API_ENDPOINTS.attendance_edit}/${attendanceId}`),
        API.get(`${API_ENDPOINTS.attendance_edit}/${attendanceId}/history`).catch(() => null),
      ]);
      const d = res.data?.data;
      setData(d);
      setOptions(res.data?.options || null);
      const f = toForm(d);
      setInitial(f);
      setForm(f);
      setHistory(hist?.data?.data || []);
    } catch (err) {
      setLoadError(err?.response?.data?.message || "Could not load the attendance");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setReason("");
      setUnitTouched(false);
      setShowHistory(false);
      setSalaryFailed(false);
      load();
    } else {
      setData(null); setForm(null); setInitial(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, attendanceId]);

  const set = (key) => (e) => {
    const value = e && e.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e;
    setForm((p) => ({ ...p, [key]: value }));
  };

  const attendanceEditable = !!data?.editable?.attendance_fields;

  // ---------- preview ----------
  const preview = useMemo(() => {
    if (!form || !data) return null;
    if (!TIME_RE.test(form.login_time) || !TIME_RE.test(form.logout_time)) {
      return { minutes: null, unit: null, late: TIME_RE.test(form.login_time) ? Number(form.login_time.slice(0, 2)) >= 11 : null };
    }
    const outDate = form.logout_next_day ? addDay(data.attendance_date) : data.attendance_date;
    const inMs = new Date(`${data.attendance_date}T${form.login_time}:00+05:30`).getTime();
    const outMs = new Date(`${outDate}T${form.logout_time}:00+05:30`).getTime();
    const minutes = Math.floor((outMs - inMs) / 60000);
    return { minutes, unit: minutes > 0 ? previewUnit(minutes) : null, late: Number(form.login_time.slice(0, 2)) >= 11 };
  }, [form, data]);

  const totalKm = useMemo(() => {
    if (!form || !ODOMETER_RE.test(form.odometer_reading) || !ODOMETER_RE.test(form.day_over_odometer_reading)) return "";
    return String(Number(form.day_over_odometer_reading) - Number(form.odometer_reading));
  }, [form]);

  // Total KM is not stored: typing it sets the Day-Over odometer reading (start + km)
  const onTotalKm = (e) => {
    const v = e.target.value.replace(/[^\d]/g, "");
    if (!ODOMETER_RE.test(form.odometer_reading)) {
      toast({ title: "Enter the Odometer Reading first", status: "warning", duration: 2500, isClosable: true });
      return;
    }
    if (v === "") { setForm((p) => ({ ...p, day_over_odometer_reading: "" })); return; }
    const end = Number(form.odometer_reading) + Number(v);
    if (end > 999999) {
      toast({ title: "Day-Over odometer reading would be more than 6 digits", status: "warning", duration: 2500, isClosable: true });
      return;
    }
    setForm((p) => ({ ...p, day_over_odometer_reading: String(end).padStart(6, "0") }));
  };

  // ---------- client checks (the server checks again) ----------
  const errors = useMemo(() => {
    const e = {};
    if (!form) return e;
    if (attendanceEditable) {
      if (form.login_time && !TIME_RE.test(form.login_time)) e.login_time = "Use HH:mm";
      if (form.logout_time && !TIME_RE.test(form.logout_time)) e.logout_time = "Use HH:mm";
      if (initial.logout_time && !form.logout_time) e.logout_time = "Logout time cannot be removed";
      if (preview && preview.minutes !== null && preview.minutes <= 0) e.logout_time = "Logout must be after login (tick 'next day' after midnight)";
      ["odometer_reading", "day_over_odometer_reading"].forEach((k) => {
        if (form[k] && !ODOMETER_RE.test(form[k])) e[k] = "Exactly 6 digits, e.g. 012345";
      });
      if (!e.odometer_reading && !e.day_over_odometer_reading && form.odometer_reading && form.day_over_odometer_reading &&
        Number(form.day_over_odometer_reading) < Number(form.odometer_reading)) {
        e.day_over_odometer_reading = "Cannot be less than the Odometer Reading";
      }
      if (form.work_type === "field" && form.travel_mode === "private") {
        if (!form.odometer_reading) e.odometer_reading = "Required for field work with private travel";
        if (form.logout_time && !form.day_over_odometer_reading) e.day_over_odometer_reading = "Required for field work with private travel";
      }
      if (form.work_type === "field" && !form.field_work_type) e.field_work_type = "Select Local or Tour for field work";
      // absent day -> worked day: login, logout and work type are all needed
      if (data.absent_day && (form.login_time !== initial.login_time || form.logout_time !== initial.logout_time ||
        form.work_type !== initial.work_type)) {
        if (!form.login_time) e.login_time = "Enter the login time";
        if (!form.logout_time) e.logout_time = "Enter the logout time";
        if (!form.work_type) e.work_type = "Select the work type";
      }
      if (unitTouched && form.attendance_unit && form.attendance_unit !== "auto" && !form.logout_time) {
        e.attendance_unit = "Enter a logout time first";
      }
    }
    const n = Number(form.location_off_count);
    if (form.location_off_count === "" || !Number.isInteger(n) || n < 0 || n > 99) e.location_off_count = "Whole number 0–99";
    return e;
  }, [form, initial, preview, attendanceEditable, unitTouched, data]);

  // only what changed is sent
  const payload = useMemo(() => {
    if (!form || !initial) return {};
    const p = {};
    if (attendanceEditable) {
      if (form.login_time !== initial.login_time) p.login_time = form.login_time;
      if (form.logout_time !== initial.logout_time || form.logout_next_day !== initial.logout_next_day) {
        if (form.logout_time) {
          p.logout_time = form.logout_time;
          p.logout_next_day = !!form.logout_next_day;
        }
      }
      if (unitTouched && form.attendance_unit && form.attendance_unit !== initial.attendance_unit) p.attendance_unit = form.attendance_unit;
      ["odometer_reading", "day_over_odometer_reading", "travel_mode", "work_type", "field_work_type", "vehicle_type"].forEach((k) => {
        if (form[k] !== initial[k]) p[k] = form[k];
      });
    }
    if (form.location_off_count !== initial.location_off_count) p.location_off_count = Number(form.location_off_count);
    return p;
  }, [form, initial, attendanceEditable, unitTouched]);

  const hasChanges = Object.keys(payload).length > 0;
  const canSave = hasChanges && !Object.keys(errors).length && reason.trim().length >= 3 && !saving;

  const save = async () => {
    setSaving(true);
    try {
      const res = await API.put(`${API_ENDPOINTS.attendance_edit}/${attendanceId}`, { ...payload, reason: reason.trim() });
      const r = res.data || {};
      const failed = !r.salary_regenerated && /could not be regenerated/i.test(r.salary_note || "");
      setSalaryFailed(failed);
      toast({
        title: r.message || "Attendance updated",
        description: r.salary_note || undefined,
        status: failed ? "warning" : "success",
        duration: 5000,
        isClosable: true,
      });
      if (onSaved) onSaved();
      if (failed) {
        await load();
      } else {
        onClose();
      }
    } catch (err) {
      toast({ title: err?.response?.data?.message || "Could not update attendance", status: "error", duration: 5000, isClosable: true });
    } finally {
      setSaving(false);
    }
  };

  const retrySalary = async () => {
    setRetrying(true);
    try {
      const res = await API.post(`${API_ENDPOINTS.attendance_edit}/${attendanceId}/regenerate-salary`);
      toast({ title: res.data?.message || "Daily salary regenerated", status: "success", duration: 4000, isClosable: true });
      setSalaryFailed(false);
      if (onSaved) onSaved();
    } catch (err) {
      toast({ title: err?.response?.data?.message || "Could not regenerate the salary", status: "error", duration: 5000, isClosable: true });
    } finally {
      setRetrying(false);
    }
  };

  const unitOptions = (options?.attendance_units || ["auto", "full", "half", "absent"]);
  const closingDay = data && !initial?.logout_time && !!form?.logout_time;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="3xl" scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader fontSize="16px">
          Edit Attendance
          {data ? (
            <Text fontSize="13px" fontWeight="400" color="var(--chakra-colors-tx-gray-600)" mt={1}>
              {data.employee_name} (CRM-{data.employee_id}) · {new Date(`${data.attendance_date}T00:00:00`).toLocaleDateString("en-IN")} ·{" "}
              <Badge>{data.status}</Badge>
            </Text>
          ) : null}
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          {loading || (!form && !loadError) ? (
            <Flex justify="center" py={10}><Spinner /></Flex>
          ) : loadError ? (
            <Alert status="error" borderRadius="md"><AlertIcon />{loadError}</Alert>
          ) : (
            <>
              {data.month_locked ? (
                <Alert status="warning" borderRadius="md" mb={3} fontSize="13px"><AlertIcon />
                  Salary for this month is locked. Only Location Off Count can be changed. Unlock the month to edit attendance.
                </Alert>
              ) : null}
              {data.absent_day ? (
                <Alert status="info" borderRadius="md" mb={3} fontSize="13px"><AlertIcon />
                  The employee was absent on this day. Enter login time, logout time and work details to mark the day as worked;
                  working hours, attendance unit and the daily salary are then calculated from them.
                </Alert>
              ) : null}
              {data.protected_day ? (
                <Alert status="info" borderRadius="md" mb={3} fontSize="13px"><AlertIcon />
                  Leave / holiday / week-off days are not changed here. Only Location Off Count can be changed.
                </Alert>
              ) : null}
              {salaryFailed ? (
                <Alert status="warning" borderRadius="md" mb={3} fontSize="13px"><AlertIcon />
                  <Box flex="1">Attendance was saved, but the daily salary could not be regenerated.</Box>
                  <Button size="sm" colorScheme="orange" onClick={retrySalary} isLoading={retrying}>Regenerate salary</Button>
                </Alert>
              ) : null}

              <Text fontWeight="600" fontSize="14px" mb={2}>Login / Logout (IST)</Text>
              <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3} mb={4}>
                <FormControl isInvalid={!!errors.login_time} isDisabled={!attendanceEditable}>
                  <FormLabel fontSize="13px">Login Time</FormLabel>
                  <Input type="time" size="sm" value={form.login_time} onChange={set("login_time")} />
                  <FormHelperText fontSize="11px" color={errors.login_time ? "red.500" : undefined}>{errors.login_time || "Login at 11:00 or later counts as late"}</FormHelperText>
                </FormControl>
                <FormControl isInvalid={!!errors.logout_time} isDisabled={!attendanceEditable}>
                  <FormLabel fontSize="13px">Logout Time</FormLabel>
                  <Input type="time" size="sm" value={form.logout_time} onChange={set("logout_time")} />
                  <Checkbox size="sm" mt={1} isChecked={form.logout_next_day} onChange={set("logout_next_day")} isDisabled={!attendanceEditable}>
                    <Text fontSize="11px">Logout on the next day (after midnight)</Text>
                  </Checkbox>
                  {errors.logout_time ? <Text fontSize="11px" color="red.500">{errors.logout_time}</Text> : null}
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="13px">Total Working Hours</FormLabel>
                  <Input size="sm" isReadOnly bg="gray.50" value={preview && preview.minutes !== null ? fmtMinutes(preview.minutes) : fmtMinutes(data.working_minutes)} />
                  <FormHelperText fontSize="11px">Calculated from login and logout</FormHelperText>
                </FormControl>
              </SimpleGrid>
              {closingDay ? (
                <Alert status="info" borderRadius="md" mb={3} fontSize="12px"><AlertIcon />
                  This day is still open. Saving a logout time closes it (Day Over); the employee then cannot do Day Over from the app for this date.
                </Alert>
              ) : null}

              <SimpleGrid columns={{ base: 1, md: 4 }} spacing={3} mb={4}>
                <FormControl isInvalid={!!errors.attendance_unit} isDisabled={!attendanceEditable}>
                  <FormLabel fontSize="13px">Attendance Unit</FormLabel>
                  <Select size="sm" value={form.attendance_unit} placeholder={form.attendance_unit ? undefined : "Not set"}
                    onChange={(e) => { setUnitTouched(true); set("attendance_unit")(e); }}>
                    {unitOptions.map((u) => <option key={u} value={u}>{UNIT_LABEL[u] || u}</option>)}
                  </Select>
                  <FormHelperText fontSize="11px" color={errors.attendance_unit ? "red.500" : undefined}>
                    {errors.attendance_unit || (preview?.unit
                      ? `Calculated: ${UNIT_LABEL[preview.unit]}${preview.late ? " · late login" : ""}. Leave unchanged to use the calculation when times change.`
                      : "Set after the day is closed")}
                  </FormHelperText>
                </FormControl>
                <FormControl isInvalid={!!errors.work_type} isDisabled={!attendanceEditable}>
                  <FormLabel fontSize="13px">Work Type</FormLabel>
                  <Select size="sm" value={form.work_type} onChange={set("work_type")} placeholder={form.work_type ? undefined : "Not set"}>
                    {(options?.work_types || Object.keys(WORK_LABEL)).map((v) => <option key={v} value={v}>{WORK_LABEL[v] || v}</option>)}
                  </Select>
                  {errors.work_type ? <Text fontSize="11px" color="red.500">{errors.work_type}</Text> : null}
                </FormControl>
                <FormControl isInvalid={!!errors.field_work_type} isDisabled={!attendanceEditable || form.work_type !== "field"}>
                  <FormLabel fontSize="13px">Field Work Type</FormLabel>
                  <Select size="sm" value={form.field_work_type} onChange={set("field_work_type")}>
                    <option value="">Not set</option>
                    {(options?.field_work_types || Object.keys(FIELD_WORK_LABEL)).map((v) => <option key={v} value={v}>{FIELD_WORK_LABEL[v] || v}</option>)}
                  </Select>
                  {errors.field_work_type ? <Text fontSize="11px" color="red.500">{errors.field_work_type}</Text> : null}
                </FormControl>
                <FormControl isDisabled={!attendanceEditable}>
                  <FormLabel fontSize="13px">Travel Mode</FormLabel>
                  <Select size="sm" value={form.travel_mode} onChange={set("travel_mode")}>
                    <option value="">Not set</option>
                    {(options?.travel_modes || Object.keys(TRAVEL_LABEL)).map((v) => <option key={v} value={v}>{TRAVEL_LABEL[v] || v}</option>)}
                  </Select>
                </FormControl>
              </SimpleGrid>

              <Text fontWeight="600" fontSize="14px" mb={2}>Vehicle &amp; Odometer</Text>
              <SimpleGrid columns={{ base: 1, md: 4 }} spacing={3} mb={4}>
                <FormControl isDisabled={!attendanceEditable}>
                  <FormLabel fontSize="13px">Vehicle Type</FormLabel>
                  <Select size="sm" value={form.vehicle_type} onChange={set("vehicle_type")}>
                    <option value="">Not set</option>
                    {(options?.vehicle_types || Object.keys(VEHICLE_LABEL)).map((v) => <option key={v} value={v}>{VEHICLE_LABEL[v] || v}</option>)}
                  </Select>
                </FormControl>
                <FormControl isInvalid={!!errors.odometer_reading} isDisabled={!attendanceEditable}>
                  <FormLabel fontSize="13px">Odometer Reading</FormLabel>
                  <Input size="sm" inputMode="numeric" maxLength={6} value={form.odometer_reading}
                    onChange={(e) => set("odometer_reading")(e.target.value.replace(/[^\d]/g, ""))} placeholder="012345" />
                  {errors.odometer_reading ? <Text fontSize="11px" color="red.500">{errors.odometer_reading}</Text> : null}
                </FormControl>
                <FormControl isInvalid={!!errors.day_over_odometer_reading} isDisabled={!attendanceEditable}>
                  <FormLabel fontSize="13px">Day-Over Odometer</FormLabel>
                  <Input size="sm" inputMode="numeric" maxLength={6} value={form.day_over_odometer_reading}
                    onChange={(e) => set("day_over_odometer_reading")(e.target.value.replace(/[^\d]/g, ""))} placeholder="012345" />
                  {errors.day_over_odometer_reading ? <Text fontSize="11px" color="red.500">{errors.day_over_odometer_reading}</Text> : null}
                </FormControl>
                <FormControl isDisabled={!attendanceEditable}>
                  <FormLabel fontSize="13px">Total KM</FormLabel>
                  <Input size="sm" inputMode="numeric" value={totalKm} onChange={onTotalKm} placeholder="-" />
                  <FormHelperText fontSize="11px">Day-Over − Odometer; typing here sets the Day-Over reading</FormHelperText>
                </FormControl>
              </SimpleGrid>

              <Text fontWeight="600" fontSize="14px" mb={2}>Location</Text>
              <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3} mb={4}>
                <FormControl isInvalid={!!errors.location_off_count}>
                  <FormLabel fontSize="13px">Location Off Count</FormLabel>
                  <Input size="sm" type="number" min={0} max={99} value={form.location_off_count} onChange={set("location_off_count")} />
                  <FormHelperText fontSize="11px" color={errors.location_off_count ? "red.500" : undefined}>
                    {errors.location_off_count || "At 3 or more the employee cannot log in to the app on this date"}
                  </FormHelperText>
                </FormControl>
              </SimpleGrid>

              <Divider mb={3} />
              <FormControl isRequired mb={2}>
                <FormLabel fontSize="13px">Reason for the change</FormLabel>
                <Textarea size="sm" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500}
                  placeholder="e.g. Employee forgot Day Over; logout confirmed by manager" />
              </FormControl>
              {hasChanges ? (
                <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)">
                  Changing: {Object.keys(payload).filter((k) => k !== "logout_next_day").map((k) => ({
                    login_time: "Login Time", logout_time: "Logout Time", attendance_unit: "Attendance Unit",
                  }[k] || LABELS[k] || k)).join(", ")}
                  {payload.login_time || payload.logout_time ? " · working hours, late login and unit are recalculated" : ""}
                </Text>
              ) : <Text fontSize="12px" color="gray.500">No changes yet</Text>}

              <Box mt={4}>
                <Button size="xs" variant="link" onClick={() => setShowHistory((v) => !v)}>
                  {showHistory ? "Hide" : "Show"} edit history ({history.length})
                </Button>
                <Collapse in={showHistory} animateOpacity>
                  <Box mt={2} maxH="220px" overflowY="auto" border="1px solid var(--chakra-colors-dkbd-hedf0f3)" borderRadius="md" p={2}>
                    {history.length === 0 ? <Text fontSize="12px" color="gray.500">No edits yet</Text> : history.map((h) => (
                      <Box key={h.id} fontSize="12px" mb={2} pb={2} borderBottom="1px dashed var(--chakra-colors-dkbd-he2e8f0)">
                        <Text fontWeight="600">{h.edited_by_name || `User ${h.edited_by}`} · {h.edited_at ? h.edited_at.replace("T", " ") : ""}
                          {h.salary_regenerated === true ? " · salary regenerated" : h.salary_regenerated === false ? " · salary NOT regenerated" : ""}
                        </Text>
                        {(h.changed_fields || []).map((k) => (
                          <Text key={k}>{LABELS[k] || k}: {showValue(k, h.before_values?.[k])} → {showValue(k, h.after_values?.[k])}</Text>
                        ))}
                        <Text color="var(--chakra-colors-tx-gray-600)">Reason: {h.reason}</Text>
                      </Box>
                    ))}
                  </Box>
                </Collapse>
              </Box>
            </>
          )}
        </ModalBody>
        <ModalFooter gap={2}>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button colorScheme="blue" onClick={save} isLoading={saving} isDisabled={!canSave}>Save changes</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default EditAttendanceModal;
