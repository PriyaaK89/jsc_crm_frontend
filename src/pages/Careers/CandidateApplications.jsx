// NEW (careers) — Candidate Applications (HR Management).
//   view list / details / resume: Admin / Super Admin or VIEW_JOB_APPLICATIONS
//   change status:                Admin / Super Admin or MANAGE_JOB_APPLICATIONS
// Filters: job (or "General Application"), status, search (name / email / phone), applied date.
// Opened from the bell: /hr-mgmt/careers/applications?id=<application id>
// From Job Openings:     /hr-mgmt/careers/applications?job_id=<job id>
import React, { useEffect, useMemo, useState } from "react";
import {
  Badge, Box, Breadcrumb, BreadcrumbItem, BreadcrumbLink, Button, Flex, FormControl, FormLabel, Heading, Input,
  InputGroup, InputRightElement, Select, SimpleGrid, Spinner, Table, TableContainer, Tbody, Td, Text, Th, Thead, Tr,
  useToast, Wrap, WrapItem,
} from "@chakra-ui/react";
import { RepeatIcon, SearchIcon } from "@chakra-ui/icons";
import { GoHomeFill } from "react-icons/go";
import { Link, useSearchParams } from "react-router-dom";
import Pagination from "../../Pagination/Pagination";
import CustomDatePicker from "../../components/common/CustomDatepicker";
import { usePermissions } from "../../context/PermissionContext";
import { APP_STATUS_COLOR, careersApi, errorText, fmtDateTime } from "../../services/careersApi";
import ApplicationDetail from "./ApplicationDetail";

const GENERAL = "general";

const CandidateApplications = () => {
  const toast = useToast();
  const { can } = usePermissions();
  const canManage = can(["MANAGE_JOB_APPLICATIONS"]);
  const [params, setParams] = useSearchParams();

  const [meta, setMeta] = useState(null);
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(false);
  const [jobFilter, setJobFilter] = useState(params.get("job_id") || "");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, total_pages: 1 });
  const [openId, setOpenId] = useState(null);

  const notify = (title, s = "error") => toast({ title, status: s, duration: 5000, isClosable: true });
  const statuses = meta?.application_statuses || [];

  useEffect(() => {
    careersApi.meta().then(setMeta).catch((e) => notify(errorText(e, "Could not load the job list")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  // opened from the bell (?id=) or from Job Openings (?job_id=)
  useEffect(() => {
    const id = Number(params.get("id"));
    if (id) setOpenId(id);
    const job = params.get("job_id");
    if (job !== null) setJobFilter(job);
  }, [params]);

  const load = async () => {
    setLoading(true);
    try {
      const d = await careersApi.listApplications({
        job_id: jobFilter && jobFilter !== GENERAL ? jobFilter : "",
        general: jobFilter === GENERAL ? 1 : "",
        status,
        search: debounced,
        from: fromDate,
        to: toDate,
        page: pagination.page,
        limit: pagination.limit,
      });
      setItems(d?.items || []);
      setCounts(d?.counts || {});
      setPagination((p) => ({ ...p, total: d?.pagination?.total || 0, total_pages: d?.pagination?.total_pages || 1 }));
    } catch (e) {
      setItems([]);
      notify(errorText(e, "Could not load applications"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobFilter, status, debounced, fromDate, toDate, pagination.page, pagination.limit]);

  const page1 = () => setPagination((p) => ({ ...p, page: 1 }));

  const closeDetail = () => {
    setOpenId(null);
    if (params.get("id")) {
      const next = new URLSearchParams(params);
      next.delete("id");
      setParams(next, { replace: true });
    }
  };

  const reset = () => {
    setJobFilter("");
    setStatus("");
    setSearch("");
    setFromDate("");
    setToDate("");
    setParams({}, { replace: true });
    page1();
  };

  const jobOptions = useMemo(() => meta?.jobs || [], [meta]);

  return (
    <Box bg="surface.card" mt={{ base: 2, md: 5 }} px={{ base: 3, md: 6 }} py={{ base: 3, md: 5 }} borderRadius="16px" boxShadow="sm">
      <Breadcrumb color="#8B8D97" mb={1}>
        <BreadcrumbItem>
          <BreadcrumbLink as={Link} to="/dashboard"><GoHomeFill color="#5570F1" /></BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <BreadcrumbLink isCurrentPage color="#8B8D97" fontSize="13px">Candidate Applications</BreadcrumbLink>
        </BreadcrumbItem>
      </Breadcrumb>
      <Heading size="md" color="var(--chakra-colors-dktx-h1a202c)" mb={4}>Candidate Applications</Heading>

      <Wrap spacing={2} mb={4}>
        <WrapItem>
          <Button size="sm" variant={status === "" ? "solid" : "outline"} onClick={() => { setStatus(""); page1(); }}>
            All ({counts.ALL || 0})
          </Button>
        </WrapItem>
        {statuses.map((s) => (
          <WrapItem key={s.value}>
            <Button size="sm" variant={status === s.value ? "solid" : "outline"} colorScheme={APP_STATUS_COLOR[s.value] || "gray"}
              onClick={() => { setStatus(s.value); page1(); }}>
              {s.label} ({counts[s.value] || 0})
            </Button>
          </WrapItem>
        ))}
      </Wrap>

      <SimpleGrid columns={{ base: 1, md: 2, lg: 5 }} spacing={4} alignItems="end" mb={5}>
        <FormControl>
          <FormLabel fontSize="sm">Job</FormLabel>
          <Select value={jobFilter} onChange={(e) => { setJobFilter(e.target.value); page1(); }} placeholder="All jobs">
            <option value={GENERAL}>General Application</option>
            {jobOptions.map((j) => (
              <option key={j.id} value={j.id}>{j.title}{j.is_deleted ? " (removed)" : j.status !== "PUBLISHED" ? ` (${j.status.toLowerCase()})` : ""}</option>
            ))}
          </Select>
        </FormControl>
        <FormControl>
          <FormLabel fontSize="sm">Search candidate</FormLabel>
          <InputGroup>
            <Input value={search} onChange={(e) => { setSearch(e.target.value); page1(); }} placeholder="Name, email or phone" />
            <InputRightElement pointerEvents="none"><SearchIcon color="gray.400" /></InputRightElement>
          </InputGroup>
        </FormControl>
        <FormControl>
          <CustomDatePicker label="Applied from" value={fromDate} onChange={(d) => { setFromDate(d); page1(); }} placeholder="From" />
        </FormControl>
        <FormControl>
          <CustomDatePicker label="Applied to" value={toDate} onChange={(d) => { setToDate(d); page1(); }} placeholder="To" />
        </FormControl>
        <Flex justify={{ base: "stretch", lg: "end" }}><Button w={{ base: "100%", lg: "auto" }} leftIcon={<RepeatIcon />} onClick={reset}>Reset</Button></Flex>
      </SimpleGrid>

      {loading ? (
        <Flex justify="center" py={10}><Spinner /></Flex>
      ) : (
        <TableContainer border="1px solid var(--chakra-colors-dkbd-he2e8f0)" borderRadius="14px">
          <Table size="sm">
            <Thead bg="dkbg.hf8fafc">
              <Tr>
                <Th>S.No</Th><Th>Candidate</Th><Th>Applied For</Th><Th>Qualification / Experience</Th><Th>CTC</Th><Th>Applied On</Th><Th>Status</Th><Th>Resume</Th><Th>Action</Th>
              </Tr>
            </Thead>
            <Tbody>
              {items.length === 0 ? (
                <Tr><Td colSpan={9} textAlign="center" py={6} color="gray.500">No applications</Td></Tr>
              ) : (
                items.map((a, i) => (
                  <Tr key={a.id} bg={a.status === "NEW" ? "blue.50" : undefined}>
                    <Td>{(pagination.page - 1) * pagination.limit + i + 1}</Td>
                    <Td>
                      <Text fontWeight="600">{a.full_name}</Text>
                      <Text fontSize="11px" color="gray.500">{a.email} · {a.phone}</Text>
                      <Text fontSize="11px" color="gray.400">{a.reference}</Text>
                    </Td>
                    <Td maxW="240px" whiteSpace="normal">
                      {a.is_general ? <Badge colorScheme="purple">General Application</Badge> : (
                        <>
                          {a.job_title}
                          {a.job_is_deleted && <Badge ml={1} colorScheme="red" variant="outline">removed</Badge>}
                        </>
                      )}
                    </Td>
                    <Td maxW="200px" whiteSpace="normal" fontSize="12px">
                      <Text fontWeight="600">{a.highest_qualification || "-"}</Text>
                      <Text color="gray.500">
                        {(a.profile_type === "MARKETING" ? a.field_experience : a.total_experience) || "-"}
                      </Text>
                      {a.working_area && <Text color="gray.500">{a.working_area}</Text>}
                    </Td>
                    <Td maxW="170px" whiteSpace="normal" fontSize="12px">
                      <Text>Current: {a.current_ctc || "-"}</Text>
                      <Text>Expected: {a.expected_ctc || "-"}</Text>
                    </Td>
                    {/* <Td>{fmtDateTime(a.created_at)}</Td> */}
                    <Td>{fmtDateTime(a.created_at)}</Td>
                    <Td>
                      <Badge colorScheme={APP_STATUS_COLOR[a.status] || "gray"}>{a.status_label}</Badge>
                      {a.status_updated_by_name && <Text fontSize="11px" color="gray.500">{a.status_updated_by_name}</Text>}
                    </Td>
                    <Td maxW="180px" whiteSpace="normal" fontSize="12px">{a.resume_name}</Td>
                    <Td><Button size="xs" colorScheme="blue" onClick={() => setOpenId(a.id)}>View</Button></Td>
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

      <ApplicationDetail
        id={openId}
        isOpen={!!openId}
        onClose={closeDetail}
        canManage={canManage}
        statuses={statuses}
        onChanged={load}
      />
    </Box>
  );
};

export default CandidateApplications;