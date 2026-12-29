// NEW — Distributor Agreement requests (submitted by employees from the APK).
//   view:    Admin / Super Admin, APPROVE_DISTRIBUTOR_AGREEMENT, VIEW_DISTRIBUTOR_AGREEMENT or VIEW_DISTRIBUTOR
//   approve / reject: Admin / Super Admin or APPROVE_DISTRIBUTOR_AGREEMENT
// The server checks every action; this page only shows what it allows.
import React, { useEffect, useState } from "react";
import {
  Badge, Box, Breadcrumb, BreadcrumbItem, BreadcrumbLink, Button, Flex, FormControl, FormLabel, Heading, HStack,
  Input, InputGroup, InputRightElement, Modal, ModalBody, ModalCloseButton, ModalContent, ModalFooter, ModalHeader,
  ModalOverlay, SimpleGrid, Spinner, Table, TableContainer, Tbody, Td, Text, Textarea, Th, Thead, Tr,
  useToast, VStack,
} from "@chakra-ui/react";
import { AsyncButton } from "../../components/common/AsyncButton"; // NEW (Package F): spinner + no double click
import { SearchIcon, RepeatIcon } from "@chakra-ui/icons";
import { GoHomeFill } from "react-icons/go";
import { Link, useSearchParams } from "react-router-dom";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import Pagination from "../../Pagination/Pagination";
import { usePermissions } from "../../context/PermissionContext";

export const AGR_STATUS_COLOR = { PENDING: "orange", APPROVED: "green", REJECTED: "red", NOT_REQUESTED: "gray" };
const STATUSES = ["PENDING", "APPROVED", "REJECTED"];
const ACTION_TEXT = {
  SUBMITTED: "Submitted",
  RESUBMITTED: "Submitted again",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  LETTER_GENERATED: "Agreement letter generated",
};

const fmtDateTime = (s) => (s ? new Date(String(s).replace(" ", "T")).toLocaleString("en-IN") : "-");
const firm = (r) => r?.distributor?.firm_name || r?.distributor?.customer_name || `Distributor #${r?.distributor_id}`;
const titleCase = (s) => String(s || "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const AgreementRequests = () => {
  const toast = useToast();
  const { can } = usePermissions();
  const canApprove = can(["APPROVE_DISTRIBUTOR_AGREEMENT"]);
  const [params] = useSearchParams();

  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({ PENDING: 0, APPROVED: 0, REJECTED: 0 });
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("PENDING");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, total_pages: 1 });

  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [rejectMode, setRejectMode] = useState(false);
  const [deciding, setDeciding] = useState(false);

  const notify = (title, s = "success", description) =>
    toast({ title, description, status: s, duration: 5000, isClosable: true });

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await API.get(API_ENDPOINTS.agreement_requests, {
        params: {
          status: status || undefined,
          search: debounced || undefined,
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
      notify(e?.response?.data?.message || "Could not load agreement requests", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, debounced, pagination.page, pagination.limit]);

  const openRequest = async (row) => {
    setSelected(row);
    setRemarks("");
    setRejectMode(false);
    setHistory([]);
    setDetailLoading(true);
    try {
      const res = await API.get(API_ENDPOINTS.agreement_request(row.id));
      const d = res?.data?.data;
      if (d) {
        setSelected(d);
        setHistory(d.history || []);
      }
    } catch (e) {
      notify(e?.response?.data?.message || "Could not load the request", "error");
    } finally {
      setDetailLoading(false);
    }
  };

  // opened from the bell: /distributor/agreement-requests?id=123
  useEffect(() => {
    const id = Number(params.get("id"));
    if (!id) return;
    openRequest({ id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const decide = async (approve) => {
    if (!selected) return;
    if (!approve && remarks.trim().length < 3) {
      notify("Please enter the reason for rejecting", "warning");
      return;
    }
    setDeciding(true);
    try {
      const res = approve
        ? await API.patch(API_ENDPOINTS.agreement_request_approve(selected.id), { remarks: remarks.trim() || null })
        : await API.patch(API_ENDPOINTS.agreement_request_reject(selected.id), { reason: remarks.trim() });
      notify(res?.data?.message || (approve ? "Agreement request approved" : "Agreement request rejected"));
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
    setPagination((p) => ({ ...p, page: 1 }));
  };

  const pending = selected?.status === "PENDING";

  return (
    <Box bg="surface.card" mt={{ base: 2, md: 5 }} px={{ base: 3, md: 6 }} py={{ base: 3, md: 5 }} borderRadius="16px" boxShadow="sm">
      <Breadcrumb color="#8B8D97" mb={1}>
        <BreadcrumbItem>
          <BreadcrumbLink as={Link} to="/dashboard"><GoHomeFill color="#5570F1" /></BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <BreadcrumbLink isCurrentPage color="#8B8D97" fontSize="13px">Agreement Requests</BreadcrumbLink>
        </BreadcrumbItem>
      </Breadcrumb>
      <Flex justify="space-between" align="center" mb={4} wrap="wrap" gap={2}>
        <Heading size="md" color="var(--chakra-colors-dktx-h1a202c)">Distributor Agreement Requests</Heading>
        <Button as={Link} to="/distributor/approved-distributors" size="sm" colorScheme="green" variant="outline">
          Approved Distributors
        </Button>
      </Flex>

      <HStack spacing={2} mb={4} flexWrap="wrap">
        {STATUSES.map((s) => (
          <Button key={s} size="sm" variant={status === s ? "solid" : "outline"} colorScheme={AGR_STATUS_COLOR[s]}
            onClick={() => { setStatus(s); setPagination((p) => ({ ...p, page: 1 })); }}>
            {s.charAt(0) + s.slice(1).toLowerCase()} ({counts[s] || 0})
          </Button>
        ))}
        <Button size="sm" variant={status === "" ? "solid" : "outline"}
          onClick={() => { setStatus(""); setPagination((p) => ({ ...p, page: 1 })); }}>
          All
        </Button>
      </HStack>

      <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} alignItems="end" mb={5}>
        <FormControl gridColumn={{ md: "span 2" }}>
          <FormLabel fontSize="sm">Search distributor / employee</FormLabel>
          <InputGroup>
            <Input value={search} onChange={(e) => { setSearch(e.target.value); setPagination((p) => ({ ...p, page: 1 })); }}
              placeholder="Firm, customer, mobile, GST or employee" />
            <InputRightElement pointerEvents="none"><SearchIcon color="gray.400" /></InputRightElement>
          </InputGroup>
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
                <Th>S.No</Th><Th>Distributor</Th><Th>Mobile / GST</Th><Th>Firm Type</Th><Th>Requested By</Th>
                <Th>Requested On</Th><Th>Status</Th><Th>Decided By</Th><Th>Action</Th>
              </Tr>
            </Thead>
            <Tbody>
              {items.length === 0 ? (
                <Tr><Td colSpan={9} textAlign="center" py={6} color="gray.500">No agreement requests</Td></Tr>
              ) : (
                items.map((r, i) => (
                  <Tr key={r.id}>
                    <Td>{(pagination.page - 1) * pagination.limit + i + 1}</Td>
                    <Td>
                      <Text fontWeight="600">{firm(r)}</Text>
                      <Text fontSize="11px" color="gray.500">
                        {[r.distributor?.district, r.distributor?.state].filter(Boolean).join(", ") || "-"}
                      </Text>
                    </Td>
                    <Td>
                      <Text>{r.distributor?.contact_number || "-"}</Text>
                      <Text fontSize="11px" color="gray.500">{r.distributor?.gst_number || "No GST"}</Text>
                    </Td>
                    <Td>{titleCase(r.distributor?.firm_type) || "-"}</Td>
                    <Td>{r.requested_by_name || "-"}</Td>
                    <Td>{fmtDateTime(r.requested_at)}</Td>
                    <Td><Badge colorScheme={AGR_STATUS_COLOR[r.status] || "gray"}>{r.status}</Badge></Td>
                    <Td>{r.decided_by_name ? `${r.decided_by_name}, ${fmtDateTime(r.decided_at)}` : "-"}</Td>
                    <Td>
                      <AsyncButton size="xs" colorScheme={r.status === "PENDING" && canApprove ? "blue" : "gray"} onClick={() => openRequest(r)}>
                        {r.status === "PENDING" && canApprove ? "Review" : "View"}
                      </AsyncButton>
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
          <ModalHeader fontSize="16px">Agreement request #{selected?.id}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {detailLoading && !selected?.distributor ? (
              <Flex justify="center" py={6}><Spinner /></Flex>
            ) : selected && (
              <VStack align="stretch" spacing={3} fontSize="14px">
                <Box p={3} bg="gray.50" borderRadius="md">
                  <Text fontWeight="700" mb={1}>Distributor</Text>
                  <Text><b>Firm:</b> {firm(selected)}</Text>
                  <Text><b>Customer:</b> {selected.distributor?.customer_name || "-"}</Text>
                  <Text><b>Mobile:</b> {selected.distributor?.contact_number || "-"}</Text>
                  <Text><b>GST:</b> {selected.distributor?.gst_number || "-"}</Text>
                  <Text><b>Firm type:</b> {titleCase(selected.distributor?.firm_type) || "-"}</Text>
                  <Text><b>Area:</b> {[selected.distributor?.district, selected.distributor?.state].filter(Boolean).join(", ") || "-"}</Text>
                  <Text><b>Onboarded by:</b> {selected.distributor?.onboarded_by_name || "-"}</Text>
                </Box>
                <Box p={3} bg="gray.50" borderRadius="md">
                  <Text fontWeight="700" mb={1}>Request</Text>
                  <Text><b>Requested by:</b> {selected.requested_by_name || "-"} on {fmtDateTime(selected.requested_at)}</Text>
                  {selected.request_remarks && <Text><b>Remarks:</b> {selected.request_remarks}</Text>}
                  <HStack mt={1}><Text><b>Status:</b></Text><Badge colorScheme={AGR_STATUS_COLOR[selected.status]}>{selected.status}</Badge></HStack>
                  {selected.decided_by_name && (
                    <Text mt={1}><b>{selected.status === "REJECTED" ? "Rejected" : "Approved"} by:</b> {selected.decided_by_name} on {fmtDateTime(selected.decided_at)}</Text>
                  )}
                  {selected.decision_remarks && (
                    <Text><b>{selected.status === "REJECTED" ? "Rejection reason" : "Remarks"}:</b> {selected.decision_remarks}</Text>
                  )}
                </Box>

                <Text fontWeight="600">History</Text>
                {history.length === 0 ? (
                  <Text fontSize="12px" color="gray.500">{detailLoading ? "Loading..." : "No history"}</Text>
                ) : (
                  history.map((h) => (
                    <Flex key={h.id} justify="space-between" border="1px solid var(--chakra-colors-dkbd-heeeeee)" borderRadius="md" p={2} gap={2}>
                      <Box>
                        <Text fontWeight="600">{ACTION_TEXT[h.action] || h.action}</Text>
                        {h.remarks && <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)">{h.remarks}</Text>}
                      </Box>
                      <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)" textAlign="right">
                        {h.action_by_name || "-"}<br />{fmtDateTime(h.created_at)}
                      </Text>
                    </Flex>
                  ))
                )}

                {pending && canApprove && (
                  <Textarea
                    placeholder={rejectMode ? "Reason for rejecting (required)" : "Remarks (optional)"}
                    value={remarks}
                    maxLength={500}
                    onChange={(e) => setRemarks(e.target.value)}
                    size="sm"
                  />
                )}
              </VStack>
            )}
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={() => setSelected(null)}>Close</Button>
            {pending && canApprove && (
              rejectMode ? (
                <>
                  <Button mr={3} onClick={() => setRejectMode(false)}>Back</Button>
                  <Button colorScheme="red" onClick={() => decide(false)} isLoading={deciding}>Confirm Reject</Button>
                </>
              ) : (
                <>
                  <Button colorScheme="red" variant="outline" mr={3} onClick={() => setRejectMode(true)}>Reject</Button>
                  <Button colorScheme="green" onClick={() => decide(true)} isLoading={deciding}>Approve</Button>
                </>
              )
            )}
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default AgreementRequests;
