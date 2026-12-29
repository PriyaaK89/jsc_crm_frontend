// Leave requests submitted from the APK, with approve / reject.
//   view: Admin / Super Admin, VIEW_LEAVE_REQUEST or APPROVE_LEAVE_REQUEST
//   approve / reject: Admin / Super Admin or APPROVE_LEAVE_REQUEST (the server checks every action)
// Approval writes the 'leave' attendance day by day (absent -> leave, empty day -> leave,
// worked days / Sundays / holidays / locked salary months skipped) and notifies the employee.
import React, { useEffect, useState } from "react";
import {
  Badge, Box, Breadcrumb, BreadcrumbItem, BreadcrumbLink, Button, Flex, FormControl, FormLabel, Heading, HStack,
  Input, InputGroup, InputRightElement, Modal, ModalBody, ModalCloseButton, ModalContent, ModalFooter, ModalHeader,
  ModalOverlay, Select, SimpleGrid, Spinner, Table, TableContainer, Tbody, Td, Text, Textarea, Th, Thead, Tr,
  useToast, VStack,
} from "@chakra-ui/react";
import { SearchIcon, RepeatIcon } from "@chakra-ui/icons";
import { GoHomeFill } from "react-icons/go";
import { Link, useSearchParams } from "react-router-dom";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import Pagination from "../../Pagination/Pagination";
import CustomDatePicker from "../../components/common/CustomDatepicker";
import { usePermissions } from "../../context/PermissionContext";
// NEW (Package X): holiday attendance requests, shown as a second tab of this page
import HolidayAttendanceRequests from "./HolidayAttendanceRequests";
import { HOL_TEAM_APPROVER } from "../../routes/routePermission"; // NEW (Dec 2026)
import { Tab, TabList, Tabs } from "@chakra-ui/react";

const STATUS_COLOR = { PENDING: "orange", APPROVED: "green", REJECTED: "red", CANCELLED: "gray" };
const DAY_COLOR = { PENDING: "orange", APPROVED: "green", REJECTED: "red", CANCELLED: "gray", SKIPPED: "purple" };
const ACTION_TEXT = {
  INSERTED: "Recorded as leave",
  CONVERTED: "Absent changed to leave",
  LINKED: "Already leave",
};
const STATUSES = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"];

const fmt = (ymd) => (ymd ? String(ymd).slice(0, 10).split("-").reverse().join("-") : "-");
const fmtDateTime = (s) => (s ? new Date(String(s).replace(" ", "T")).toLocaleString("en-IN") : "-");
const range = (r) => (r.from_date === r.to_date ? fmt(r.from_date) : `${fmt(r.from_date)} to ${fmt(r.to_date)}`);

const LeaveRequests = () => {
  const toast = useToast();
  const { can } = usePermissions();
  const canApprove = can(["APPROVE_LEAVE_REQUEST"]);
  const [params] = useSearchParams();

  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({ PENDING: 0, APPROVED: 0, REJECTED: 0, CANCELLED: 0 });
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("PENDING");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, total_pages: 1 });

  const [selected, setSelected] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [rejectMode, setRejectMode] = useState(false);
  const [deciding, setDeciding] = useState(false);
  // NEW (Dec 2026): "approve" | "reject" while the confirmation modal is open
  const [confirmAction, setConfirmAction] = useState(null);

  const notify = (title, s = "success", description) => toast({ title, description, status: s, duration: 5000, isClosable: true });

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await API.get(API_ENDPOINTS.leave_requests, {
        params: {
          status: status || undefined,
          search: debounced || undefined,
          from_date: fromDate || undefined,
          to_date: toDate || undefined,
          page: pagination.page,
          limit: pagination.limit,
        },
      });
      const d = res?.data?.data || {};
      setItems(d.items || []);
      setCounts(d.counts || counts);
      setPagination((p) => ({ ...p, total: d.pagination?.total || 0, total_pages: d.pagination?.total_pages || 1 }));
    } catch (e) {
      setItems([]);
      notify(e?.response?.data?.message || "Could not load leave requests", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, debounced, fromDate, toDate, pagination.page, pagination.limit]);

  // opened from the bell: /hr-mgmt/leave-requests?id=123
  useEffect(() => {
    const id = Number(params.get("id"));
    if (!id) return;
    API.get(API_ENDPOINTS.leave_request(id))
      .then((res) => res?.data?.data && openRequest(res.data.data))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const openRequest = (row) => {
    setSelected(row);
    setRemarks("");
    setRejectMode(false);
  };

  // NEW (Dec 2026): Approve / Reject first ask for confirmation; decide() runs only on Confirm
  const askConfirm = (approve) => {
    if (!selected) return;
    if (!approve && remarks.trim().length < 3) {
      notify("Please enter the reason for rejecting", "warning");
      return;
    }
    setConfirmAction(approve ? "approve" : "reject");
  };

  const confirmDecision = async () => {
    const approve = confirmAction === "approve";
    await decide(approve);
    setConfirmAction(null);
  };

  const decide = async (approve) => {
    if (!selected) return;
    if (!approve && remarks.trim().length < 3) {
      notify("Please enter the reason for rejecting", "warning");
      return;
    }
    setDeciding(true);
    try {
      const res = approve
        ? await API.patch(API_ENDPOINTS.leave_request_approve(selected.id), { remarks: remarks.trim() || null })
        : await API.patch(API_ENDPOINTS.leave_request_reject(selected.id), { reason: remarks.trim() });
      const skipped = res?.data?.data?.skipped || [];
      notify(
        res?.data?.message || (approve ? "Leave approved" : "Leave rejected"),
        "success",
        skipped.length ? skipped.map((s) => `${fmt(s.date)}: ${s.reason}`).join("; ") : undefined,
      );
      setSelected(null);
      load();
    } catch (e) {
      notify(e?.response?.data?.message || "Could not save the decision", "error");
    } finally {
      setDeciding(false);
    }
  };

  const reset = () => {
    setStatus("PENDING");
    setSearch("");
    setFromDate("");
    setToDate("");
    setPagination((p) => ({ ...p, page: 1 }));
  };

  return (
    <Box bg="surface.card" mt={{ base: 2, md: 5 }} px={{ base: 3, md: 6 }} py={{ base: 3, md: 5 }} borderRadius="16px" boxShadow="sm">
      <Breadcrumb color="#8B8D97" mb={1}>
        <BreadcrumbItem>
          <BreadcrumbLink as={Link} to="/dashboard"><GoHomeFill color="#5570F1" /></BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <BreadcrumbLink isCurrentPage color="#8B8D97" fontSize="13px">Leave Requests</BreadcrumbLink>
        </BreadcrumbItem>
      </Breadcrumb>
      <Heading size="md" color="var(--chakra-colors-dktx-h1a202c)" mb={4}>Leave Requests</Heading>

      <HStack spacing={2} mb={4} flexWrap="wrap">
        {STATUSES.map((s) => (
          <Button key={s} size="sm" variant={status === s ? "solid" : "outline"} colorScheme={STATUS_COLOR[s]}
            onClick={() => { setStatus(s); setPagination((p) => ({ ...p, page: 1 })); }}>
            {s.charAt(0) + s.slice(1).toLowerCase()} ({counts[s] || 0})
          </Button>
        ))}
        <Button size="sm" variant={status === "" ? "solid" : "outline"}
          onClick={() => { setStatus(""); setPagination((p) => ({ ...p, page: 1 })); }}>
          All
        </Button>
      </HStack>

      <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4} alignItems="end" mb={5}>
        <FormControl>
          <FormLabel fontSize="sm">Search employee / reason</FormLabel>
          <InputGroup>
            <Input value={search} onChange={(e) => { setSearch(e.target.value); setPagination((p) => ({ ...p, page: 1 })); }} placeholder="Name, mobile or reason" />
            <InputRightElement pointerEvents="none"><SearchIcon color="gray.400" /></InputRightElement>
          </InputGroup>
        </FormControl>
        <FormControl>
          <CustomDatePicker label="Leave from" value={fromDate} onChange={(d) => { setFromDate(d); setPagination((p) => ({ ...p, page: 1 })); }} placeholder="From" />
        </FormControl>
        <FormControl>
          <CustomDatePicker label="Leave to" value={toDate} onChange={(d) => { setToDate(d); setPagination((p) => ({ ...p, page: 1 })); }} placeholder="To" />
        </FormControl>
        <Flex justify="end"><Button leftIcon={<RepeatIcon />} onClick={reset}>Reset</Button></Flex>
      </SimpleGrid>

      {loading ? (
        <Flex justify="center" py={10}><Spinner /></Flex>
      ) : (
        <TableContainer border="1px solid var(--chakra-colors-dkbd-he2e8f0)" borderRadius="14px">
          <Table size="sm">
            <Thead bg="dkbg.hf8fafc">
              <Tr>
                <Th>S.No</Th><Th>Employee</Th><Th>Leave Dates</Th><Th isNumeric>Days</Th><Th>Reason</Th>
                <Th>Applied On</Th><Th>Status</Th><Th>Decided By</Th><Th>Action</Th>
              </Tr>
            </Thead>
            <Tbody>
              {items.length === 0 ? (
                <Tr><Td colSpan={9} textAlign="center" py={6} color="gray.500">No leave requests</Td></Tr>
              ) : (
                items.map((r, i) => (
                  <Tr key={r.id}>
                    <Td>{(pagination.page - 1) * pagination.limit + i + 1}</Td>
                    <Td>
                      <Text fontWeight="600">{r.employee_name || `#${r.employee_id}`}</Text>
                      <Text fontSize="11px" color="gray.500">{[r.job_role, r.department].filter(Boolean).join(" · ") || "-"}</Text>
                    </Td>
                    <Td>{range(r)}</Td>
                    <Td isNumeric>{r.total_days}</Td>
                    <Td maxW="240px" whiteSpace="normal">{r.reason}</Td>
                    <Td>{fmtDateTime(r.created_at)}</Td>
                    <Td><Badge colorScheme={STATUS_COLOR[r.status] || "gray"}>{r.status}</Badge></Td>
                    <Td>{r.decided_by_name ? `${r.decided_by_name}, ${fmtDateTime(r.decided_at)}` : "-"}</Td>
                    <Td>
                      <Button size="xs" colorScheme={r.status === "PENDING" && canApprove ? "blue" : "gray"} onClick={() => openRequest(r)}>
                        {r.status === "PENDING" && canApprove ? "Review" : "View"}
                      </Button>
                    </Td>
                  </Tr>
                ))
              )}
            </Tbody>
          </Table>
        </TableContainer>
      )}

      <Pagination
        page={pagination.page}
        limit={pagination.limit}
        totalItems={pagination.total}
        totalPages={pagination.total_pages}
        onPageChange={(p) => setPagination((x) => ({ ...x, page: p }))}
        onLimitChange={(l) => setPagination((x) => ({ ...x, limit: l, page: 1 }))}
      />

      <Modal isOpen={!!selected} onClose={() => setSelected(null)} size="lg" isCentered scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent mx="12px">
          <ModalHeader fontSize="16px">Leave request #{selected?.id}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {selected && (
              <VStack align="stretch" spacing={3} fontSize="14px">
                <Box p={3} bg="gray.50" borderRadius="md">
                  <Text><b>Employee:</b> {selected.employee_name} {selected.employee_contact ? `(${selected.employee_contact})` : ""}</Text>
                  <Text><b>Dates:</b> {range(selected)} - {selected.total_days} working day(s)</Text>
                  <Text><b>Reason:</b> {selected.reason}</Text>
                  <Text><b>Applied:</b> {fmtDateTime(selected.created_at)}</Text>
                  <HStack mt={1}><Text><b>Status:</b></Text><Badge colorScheme={STATUS_COLOR[selected.status]}>{selected.status}</Badge></HStack>
                  {selected.decided_by_name && (
                    <Text mt={1}><b>{selected.status === "REJECTED" ? "Rejected" : "Approved"} by:</b> {selected.decided_by_name} on {fmtDateTime(selected.decided_at)}</Text>
                  )}
                  {selected.decision_remarks && (
                    <Text><b>{selected.status === "REJECTED" ? "Rejection reason" : "Remarks"}:</b> {selected.decision_remarks}</Text>
                  )}
                </Box>

                <Text fontWeight="600">Days</Text>
                {(selected.days || []).map((d) => (
                  <Flex key={d.leave_date} justify="space-between" border="1px solid var(--chakra-colors-dkbd-heeeeee)" borderRadius="md" p={2} gap={2}>
                    <Text>{fmt(d.leave_date)}</Text>
                    <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)" flex="1" textAlign="right">
                      {d.skip_reason || ACTION_TEXT[d.attendance_action] || ""}
                    </Text>
                    <Badge colorScheme={DAY_COLOR[d.day_status] || "gray"}>{d.day_status}</Badge>
                  </Flex>
                ))}

                {selected.status === "PENDING" && canApprove && (
                  <>
                    <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)">
                      Approving records leave in attendance for each day (an absent day becomes leave). Days the employee
                      worked, Sundays, holidays and days in a locked salary month are skipped.
                    </Text>
                    <Textarea
                      placeholder={rejectMode ? "Reason for rejecting (required)" : "Remarks (optional)"}
                      value={remarks}
                      maxLength={500}
                      onChange={(e) => setRemarks(e.target.value)}
                      size="sm"
                    />
                  </>
                )}
              </VStack>
            )}
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={() => setSelected(null)}>Close</Button>
            {selected?.status === "PENDING" && canApprove && (
              rejectMode ? (
                <>
                  <Button mr={3} onClick={() => setRejectMode(false)}>Back</Button>
                  <Button colorScheme="red" onClick={() => askConfirm(false)} isDisabled={deciding}>Confirm Reject</Button>
                </>
              ) : (
                <>
                  <Button colorScheme="red" variant="outline" mr={3} onClick={() => setRejectMode(true)}>Reject</Button>
                  <Button colorScheme="green" onClick={() => askConfirm(true)} isDisabled={deciding}>Approve</Button>
                </>
              )
            )}
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* NEW (Dec 2026): confirmation before the leave is approved or rejected */}
      <Modal
        isOpen={!!confirmAction && !!selected}
        onClose={() => { if (!deciding) setConfirmAction(null); }}
        size="md"
        isCentered
        closeOnOverlayClick={!deciding}
      >
        <ModalOverlay />
        <ModalContent mx="12px">
          <ModalHeader fontSize="16px">
            {confirmAction === "approve" ? "Approve this leave?" : "Reject this leave?"}
          </ModalHeader>
          {!deciding && <ModalCloseButton />}
          <ModalBody>
            {selected && (
              <VStack align="stretch" spacing={2} fontSize="14px">
                <Text><b>Employee:</b> {selected.employee_name}</Text>
                <Text><b>Dates:</b> {range(selected)} - {selected.total_days} working day(s)</Text>
                {remarks.trim() ? (
                  <Text><b>{confirmAction === "reject" ? "Rejection reason" : "Remarks"}:</b> {remarks.trim()}</Text>
                ) : null}
                <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)">
                  {confirmAction === "approve"
                    ? "Leave will be recorded in attendance for each eligible day."
                    : "The employee will be told that the leave was rejected, with this reason."}
                </Text>
              </VStack>
            )}
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={() => setConfirmAction(null)} isDisabled={deciding}>Cancel</Button>
            <Button
              colorScheme={confirmAction === "approve" ? "green" : "red"}
              onClick={confirmDecision}
              isLoading={deciding}
              loadingText={confirmAction === "approve" ? "Approving" : "Rejecting"}
            >
              {confirmAction === "approve" ? "Yes, approve" : "Yes, reject"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

// NEW (Package X): page = Leave Requests (unchanged) + Holiday Attendance tab.
// The tab is shown to Admin / Super Admin and VIEW_ / APPROVE_HOLIDAY_ATTENDANCE holders
// (?tab=holiday-attendance opens it; the bell links there). Without that access the page is
// exactly the Leave Requests screen as before.
const LeaveRequestsPage = () => {
  const { can } = usePermissions();
  const [params, setParams] = useSearchParams();
  const canLeave = can(["VIEW_LEAVE_REQUEST", "APPROVE_LEAVE_REQUEST"]);
  // CHANGED (Dec 2026): + reporting managers (their team's requests only; the server scopes the list)
  const canHoliday = can(["VIEW_HOLIDAY_ATTENDANCE", "APPROVE_HOLIDAY_ATTENDANCE", HOL_TEAM_APPROVER]);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    if (!canHoliday) return;
    API.get(API_ENDPOINTS.holiday_attendance_access)
      .then((res) => setPending(Number(res?.data?.data?.pending || 0)))
      .catch(() => {});
  }, [canHoliday, params]);

  if (!canHoliday) return <LeaveRequests />;

  const holidayTab = params.get("tab") === "holiday-attendance" || !canLeave;
  const select = (i) => {
    const next = new URLSearchParams();
    if (i === 1) next.set("tab", "holiday-attendance");
    setParams(next, { replace: true });
  };

  return (
    <Box>
      {canLeave && (
        <Tabs index={holidayTab ? 1 : 0} onChange={select} variant="soft-rounded" colorScheme="blue" size="sm" mt={{ base: 2, md: 4 }}>
          <TabList gap={2}>
            <Tab>Leave Requests</Tab>
            <Tab>
              Holiday Attendance
              {pending > 0 && <Badge ml={2} colorScheme="orange" borderRadius="full">{pending}</Badge>}
            </Tab>
          </TabList>
        </Tabs>
      )}
      {holidayTab ? (
        <Box bg="surface.card" mt={{ base: 2, md: 4 }} px={{ base: 3, md: 6 }} py={{ base: 3, md: 5 }} borderRadius="16px" boxShadow="sm">
          <Breadcrumb color="#8B8D97" mb={1}>
            <BreadcrumbItem>
              <BreadcrumbLink as={Link} to="/dashboard"><GoHomeFill color="#5570F1" /></BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbItem>
              <BreadcrumbLink isCurrentPage color="#8B8D97" fontSize="13px">Holiday Attendance</BreadcrumbLink>
            </BreadcrumbItem>
          </Breadcrumb>
          <Heading size="md" color="var(--chakra-colors-dktx-h1a202c)" mb={2}>Holiday Attendance Requests</Heading>
          <HolidayAttendanceRequests />
        </Box>
      ) : (
        <LeaveRequests />
      )}
    </Box>
  );
};

export default LeaveRequestsPage;
