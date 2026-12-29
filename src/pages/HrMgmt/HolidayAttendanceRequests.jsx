// pages/HrMgmt/HolidayAttendanceRequests.jsx — NEW (Package X, Dec 2026)
// Requests from employees to mark attendance on a declared company holiday (a festival declared on a
// Sunday included; normal Sundays are not in the Holiday Calendar and need no request).
//   view: Admin / Super Admin, VIEW_HOLIDAY_ATTENDANCE or APPROVE_HOLIDAY_ATTENDANCE
//   approve / reject: Admin / Super Admin or APPROVE_HOLIDAY_ATTENDANCE (the server checks every action)
// The reporting manager is only informed; he cannot decide unless he has the permission.
// Shown as the "Holiday Attendance" tab of HR > Leave Requests (?tab=holiday-attendance&hid=ID).
import React, { useEffect, useState } from "react";
import {
  Badge, Box, Button, Flex, HStack, Input, InputGroup, InputRightElement, Modal, ModalBody, ModalCloseButton,
  ModalContent, ModalFooter, ModalHeader, ModalOverlay, Select, SimpleGrid, Spinner, Table, TableContainer, Tbody,
  Td, Text, Textarea, Th, Thead, Tr, useToast,
} from "@chakra-ui/react";
import { RepeatIcon, SearchIcon } from "@chakra-ui/icons";
import { useSearchParams } from "react-router-dom";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import Pagination from "../../Pagination/Pagination"; // NEW (Dec 2026): shared pagination with Items per page

const STATUS_COLOR = { PENDING: "orange", APPROVED: "green", REJECTED: "red", CANCELLED: "gray" };
const STATUSES = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"];
const fmt = (ymd) => (ymd ? String(ymd).slice(0, 10).split("-").reverse().join("-") : "-");
const fmtDateTime = (s) => (s ? new Date(String(s).replace(" ", "T")).toLocaleString("en-IN") : "-");
const LIMIT = 20;

const HolidayAttendanceRequests = () => {
  const toast = useToast();
  const [params] = useSearchParams();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [canApprove, setCanApprove] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("PENDING");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(LIMIT); // NEW (Dec 2026): Items per page
  const [selected, setSelected] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [confirmAction, setConfirmAction] = useState(null); // "approve" | "reject"
  const [deciding, setDeciding] = useState(false);

  const notify = (title, s = "success") => toast({ title, status: s, duration: 4000, isClosable: true });

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await API.get(API_ENDPOINTS.holiday_attendance_requests, {
        params: { status: status || undefined, search: debounced || undefined, page, limit },
      });
      const d = res?.data?.data || {};
      setItems(d.items || []);
      setTotal(Number(d.total || 0));
      setCanApprove(!!d.can_approve);
    } catch (e) {
      setItems([]);
      notify(e?.response?.data?.message || "Could not load holiday attendance requests", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, debounced, page, limit]);

  useEffect(() => setPage(1), [status, debounced]);

  // opened from the bell: ?tab=holiday-attendance&hid=12
  useEffect(() => {
    const id = Number(params.get("hid"));
    if (!id) return;
    API.get(API_ENDPOINTS.holiday_attendance_request(id))
      .then((res) => res?.data?.data && openRequest(res.data.data))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const openRequest = (row) => {
    setSelected(row);
    setRemarks("");
    setConfirmAction(null);
  };

  const askConfirm = (approve) => {
    if (!approve && remarks.trim().length < 3) {
      notify("Please enter the reason for rejecting", "warning");
      return;
    }
    setConfirmAction(approve ? "approve" : "reject");
  };

  const decide = async () => {
    if (!selected || !confirmAction) return;
    const approve = confirmAction === "approve";
    setDeciding(true);
    try {
      const res = approve
        ? await API.patch(API_ENDPOINTS.holiday_attendance_request_approve(selected.id), { remarks: remarks.trim() || null })
        : await API.patch(API_ENDPOINTS.holiday_attendance_request_reject(selected.id), { reason: remarks.trim() });
      notify(res?.data?.message || (approve ? "Request approved" : "Request rejected"));
      setConfirmAction(null);
      setSelected(null);
      load();
    } catch (e) {
      notify(e?.response?.data?.message || "Could not save the decision", "error");
      setConfirmAction(null);
    } finally {
      setDeciding(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const selectedCanDecide = selected && selected.status === "PENDING" && (selected.can_approve ?? canApprove);

  return (
    <Box>
      <Text fontSize="13px" color="var(--chakra-colors-tx-gray-600)" mb={4}>
        Employees must get approval before marking attendance on a holiday declared in the Holiday Calendar
        (a festival on a Sunday too). Normal Sundays need no request.
        Reporting managers are informed; only users with the approval permission can decide.
      </Text>

      <Flex gap={3} wrap="wrap" mb={4} align="center">
        <Select size="sm" w={{ base: "100%", md: "180px" }} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => (<option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>))}
        </Select>
        <InputGroup size="sm" w={{ base: "100%", md: "280px" }}>
          <Input placeholder="Search employee or holiday" value={search} onChange={(e) => setSearch(e.target.value)} />
          <InputRightElement><SearchIcon color="gray.400" /></InputRightElement>
        </InputGroup>
        <Button size="sm" leftIcon={<RepeatIcon />} variant="outline" onClick={load}>Refresh</Button>
        <Text fontSize="13px" color="gray.500" ml="auto">{total} request(s)</Text>
      </Flex>

      <TableContainer border="1px solid" borderColor="gray.100" borderRadius="12px">
        <Table size="sm">
          <Thead bg="gray.50">
            <Tr>
              <Th>Employee</Th>
              <Th>Holiday</Th>
              <Th>Reason</Th>
              <Th>Reporting manager</Th>
              <Th>Requested on</Th>
              <Th>Status</Th>
              <Th />
            </Tr>
          </Thead>
          <Tbody>
            {loading ? (
              <Tr><Td colSpan={7} textAlign="center" py={8}><Spinner /></Td></Tr>
            ) : items.length === 0 ? (
              <Tr><Td colSpan={7} textAlign="center" py={8} color="gray.500">No requests</Td></Tr>
            ) : (
              items.map((r) => (
                <Tr key={r.id} _hover={{ bg: "gray.50" }}>
                  <Td>
                    <Text fontWeight="600" fontSize="13px">{r.employee_name}</Text>
                    <Text fontSize="12px" color="gray.500">{r.job_role || ""}</Text>
                  </Td>
                  <Td>
                    <Text fontSize="13px">{fmt(r.holiday_date)}</Text>
                    <Text fontSize="12px" color="gray.500">{r.holiday_name}</Text>
                  </Td>
                  <Td maxW="260px" whiteSpace="normal"><Text fontSize="13px" noOfLines={2}>{r.reason}</Text></Td>
                  <Td fontSize="13px">{r.reporting_manager_name || "-"}</Td>
                  <Td fontSize="13px">{fmtDateTime(r.created_at)}</Td>
                  <Td><Badge colorScheme={STATUS_COLOR[r.status] || "gray"}>{r.status}</Badge></Td>
                  <Td textAlign="right">
                    {/* CHANGED (Dec 2026): per-request can_approve (a reporting manager decides only his team's) */}
                    <Button size="xs" colorScheme={r.status === "PENDING" && (r.can_approve ?? canApprove) ? "blue" : "gray"} variant={r.status === "PENDING" && (r.can_approve ?? canApprove) ? "solid" : "outline"} onClick={() => openRequest(r)}>
                      {r.status === "PENDING" && (r.can_approve ?? canApprove) ? "Review" : "View"}
                    </Button>
                  </Td>
                </Tr>
              ))
            )}
          </Tbody>
        </Table>
      </TableContainer>

      {/* CHANGED (Dec 2026): shared pagination (Items per page 10 / 20 / 50 / 100) */}
      {total > 0 && (
        <Box mt={3}>
          <Pagination
            page={page}
            limit={limit}
            totalItems={total}
            totalPages={totalPages}
            onPageChange={(p) => { if (p >= 1 && p <= totalPages) setPage(p); }}
            onLimitChange={(n) => { setLimit(n); setPage(1); }}
          />
        </Box>
      )}

      {/* details / decision */}
      <Modal isOpen={!!selected} onClose={() => setSelected(null)} size="lg" isCentered>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader fontSize="16px">Holiday attendance request</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {selected && (
              <>
                <SimpleGrid columns={2} spacing={3} fontSize="13px">
                  <Box><Text color="gray.500">Employee</Text><Text fontWeight="600">{selected.employee_name}</Text></Box>
                  <Box><Text color="gray.500">Status</Text><Badge colorScheme={STATUS_COLOR[selected.status]}>{selected.status}</Badge></Box>
                  <Box><Text color="gray.500">Holiday</Text><Text fontWeight="600">{fmt(selected.holiday_date)} - {selected.holiday_name}</Text></Box>
                  <Box><Text color="gray.500">Reporting manager</Text><Text>{selected.reporting_manager_name || "-"}</Text></Box>
                  <Box><Text color="gray.500">Requested on</Text><Text>{fmtDateTime(selected.created_at)}</Text></Box>
                  {selected.decided_at && (
                    <Box><Text color="gray.500">Decided</Text><Text>{selected.decided_by_name || "-"}, {fmtDateTime(selected.decided_at)}</Text></Box>
                  )}
                </SimpleGrid>
                <Box mt={4} p={3} bg="gray.50" borderRadius="md">
                  <Text fontSize="12px" color="gray.500">Reason</Text>
                  <Text fontSize="14px" whiteSpace="pre-wrap">{selected.reason}</Text>
                </Box>
                {selected.decision_remark && (
                  <Box mt={3} p={3} bg="gray.50" borderRadius="md">
                    <Text fontSize="12px" color="gray.500">Decision remark</Text>
                    <Text fontSize="14px" whiteSpace="pre-wrap">{selected.decision_remark}</Text>
                  </Box>
                )}
                {selectedCanDecide && (
                  <Box mt={4}>
                    <Text fontSize="13px" mb={1}>Remark (required to reject)</Text>
                    <Textarea size="sm" value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={500} />
                  </Box>
                )}
                {selected.status === "PENDING" && !selectedCanDecide && (
                  <Text mt={4} fontSize="13px" color="gray.500">You can view this request. Only users with the holiday attendance approval permission can decide it.</Text>
                )}
              </>
            )}
          </ModalBody>
          <ModalFooter>
            <HStack>
              <Button size="sm" variant="ghost" onClick={() => setSelected(null)}>Close</Button>
              {selectedCanDecide && (
                <>
                  <Button size="sm" colorScheme="red" variant="outline" onClick={() => askConfirm(false)}>Reject</Button>
                  <Button size="sm" colorScheme="green" onClick={() => askConfirm(true)}>Approve</Button>
                </>
              )}
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={!!confirmAction} onClose={() => !deciding && setConfirmAction(null)} size="sm" isCentered>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader fontSize="15px">{confirmAction === "approve" ? "Approve this request?" : "Reject this request?"}</ModalHeader>
          <ModalBody fontSize="14px">
            {selected && (confirmAction === "approve"
              ? `${selected.employee_name} will be able to mark attendance on ${fmt(selected.holiday_date)}.`
              : `${selected.employee_name} will not be able to mark attendance on ${fmt(selected.holiday_date)}.`)}
          </ModalBody>
          <ModalFooter>
            <Button size="sm" variant="ghost" mr={2} isDisabled={deciding} onClick={() => setConfirmAction(null)}>Cancel</Button>
            <Button size="sm" colorScheme={confirmAction === "approve" ? "green" : "red"} isLoading={deciding} onClick={decide}>Confirm</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default HolidayAttendanceRequests;
