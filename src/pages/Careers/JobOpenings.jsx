// NEW (careers) — Job Openings (HR Management).
//   view:    Admin / Super Admin, VIEW_JOB_OPENINGS, MANAGE_JOB_OPENINGS or DELETE_JOB_OPENINGS
//   create / edit / publish / close / move to draft: MANAGE_JOB_OPENINGS
//   delete:  DELETE_JOB_OPENINGS (a job with applications is hidden, its applications are kept)
// A published job whose deadline has not passed is live on the public website (jsc-eweb).
import React, { useEffect, useRef, useState } from "react";
import {
  AlertDialog, AlertDialogBody, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogOverlay,
  Badge, Box, Breadcrumb, BreadcrumbItem, BreadcrumbLink, Button, Flex, FormControl, FormLabel, Heading, HStack,
  Input, InputGroup, InputRightElement, Select, SimpleGrid, Spinner, Table, TableContainer, Tbody, Td, Text, Th,
  Thead, Tooltip, Tr, useToast, Wrap, WrapItem,
} from "@chakra-ui/react";
import { AsyncButton } from "../../components/common/AsyncButton"; // NEW (Package F): spinner + no double click
import { AddIcon, RepeatIcon, SearchIcon } from "@chakra-ui/icons";
import { GoHomeFill } from "react-icons/go";
import { Link } from "react-router-dom";
import Pagination from "../../Pagination/Pagination";
import { usePermissions } from "../../context/PermissionContext";
import { careersApi, errorText, fmtDate, fmtDateTime, JOB_STATUS_COLOR } from "../../services/careersApi";
import JobOpeningForm from "./JobOpeningForm";

const TABS = [
  ["", "All", "ALL"],
  ["LIVE", "Live on website", "LIVE"],
  ["DRAFT", "Draft", "DRAFT"],
  ["PUBLISHED", "Published", "PUBLISHED"],
  ["CLOSED", "Closed", "CLOSED"],
  ["EXPIRED", "Expired", "EXPIRED"],
];

const JobOpenings = () => {
  const toast = useToast();
  const { can } = usePermissions();
  const canManage = can(["MANAGE_JOB_OPENINGS"]);
  const canDelete = can(["DELETE_JOB_OPENINGS"]);
  const canSeeApps = can(["VIEW_JOB_APPLICATIONS"]);

  const [meta, setMeta] = useState(null);
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, total_pages: 1 });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const cancelRef = useRef();

  const notify = (title, s = "success") => toast({ title, status: s, duration: 5000, isClosable: true });

  useEffect(() => {
    careersApi.meta().then(setMeta).catch((e) => notify(errorText(e, "Could not load departments"), "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  const load = async () => {
    setLoading(true);
    try {
      const d = await careersApi.listJobs({
        status,
        search: debounced,
        department_id: departmentId,
        page: pagination.page,
        limit: pagination.limit,
      });
      setItems(d?.items || []);
      setCounts(d?.counts || {});
      setPagination((p) => ({ ...p, total: d?.pagination?.total || 0, total_pages: d?.pagination?.total_pages || 1 }));
    } catch (e) {
      setItems([]);
      notify(errorText(e, "Could not load job openings"), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, debounced, departmentId, pagination.page, pagination.limit]);

  const changeStatus = async (job, next) => {
    setBusyId(job.id);
    try {
      const res = await careersApi.setJobStatus(job.id, next);
      notify(res?.data?.message || "Status changed");
      load();
    } catch (e) {
      notify(errorText(e, "Could not change the status"), "error");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    const job = toDelete;
    if (!job) return;
    setBusyId(job.id);
    try {
      const res = await careersApi.deleteJob(job.id);
      notify(res?.data?.message || "Job deleted");
      setToDelete(null);
      load();
    } catch (e) {
      notify(errorText(e, "Could not delete the job"), "error");
    } finally {
      setBusyId(null);
    }
  };

  const reset = () => {
    setStatus("");
    setSearch("");
    setDepartmentId("");
    setPagination((p) => ({ ...p, page: 1 }));
  };

  const page1 = () => setPagination((p) => ({ ...p, page: 1 }));

  return (
    <Box bg="surface.card" mt={{ base: 2, md: 5 }} px={{ base: 3, md: 6 }} py={{ base: 3, md: 5 }} borderRadius="16px" boxShadow="sm">
      <Breadcrumb color="#8B8D97" mb={1}>
        <BreadcrumbItem>
          <BreadcrumbLink as={Link} to="/dashboard"><GoHomeFill color="#5570F1" /></BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <BreadcrumbLink isCurrentPage color="#8B8D97" fontSize="13px">Job Openings</BreadcrumbLink>
        </BreadcrumbItem>
      </Breadcrumb>
      <Flex justify="space-between" align={{ base: "stretch", md: "center" }} direction={{ base: "column", md: "row" }} gap={3} mb={4}>
        <Box>
          <Heading size="md" color="var(--chakra-colors-dktx-h1a202c)">Job Openings</Heading>
          <Text fontSize="13px" color="gray.500">Published jobs with an open deadline appear on the website Career page.</Text>
        </Box>
        {canManage && (
          <Button leftIcon={<AddIcon />} colorScheme="blue" onClick={() => { setEditing(null); setFormOpen(true); }}>
            New job opening
          </Button>
        )}
      </Flex>

      <Wrap spacing={2} mb={4}>
        {TABS.map(([value, label, key]) => (
          <WrapItem key={key}>
            <Button size="sm" variant={status === value ? "solid" : "outline"} colorScheme={value === "LIVE" ? "green" : "blue"}
              onClick={() => { setStatus(value); page1(); }}>
              {label} ({counts[key] || 0})
            </Button>
          </WrapItem>
        ))}
      </Wrap>

      <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} alignItems="end" mb={5}>
        <FormControl>
          <FormLabel fontSize="sm">Search</FormLabel>
          <InputGroup>
            <Input value={search} onChange={(e) => { setSearch(e.target.value); page1(); }} placeholder="Job title or location" />
            <InputRightElement pointerEvents="none"><SearchIcon color="gray.400" /></InputRightElement>
          </InputGroup>
        </FormControl>
        <FormControl>
          <FormLabel fontSize="sm">Department</FormLabel>
          <Select value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); page1(); }} placeholder="All departments">
            {(meta?.departments || []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        </FormControl>
        <Flex justify={{ base: "stretch", md: "end" }}><Button w={{ base: "100%", md: "auto" }} leftIcon={<RepeatIcon />} onClick={reset}>Reset</Button></Flex>
      </SimpleGrid>

      {loading ? (
        <Flex justify="center" py={10}><Spinner /></Flex>
      ) : (
        <TableContainer border="1px solid var(--chakra-colors-dkbd-he2e8f0)" borderRadius="14px">
          <Table size="sm">
            <Thead bg="dkbg.hf8fafc">
              <Tr>
                <Th>S.No</Th><Th>Job</Th><Th>Type</Th><Th>Location</Th><Th isNumeric>Vacancies</Th><Th>Deadline</Th>
                <Th>Status</Th><Th isNumeric>Applications</Th><Th>Updated</Th><Th>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {items.length === 0 ? (
                <Tr><Td colSpan={10} textAlign="center" py={6} color="gray.500">No job openings</Td></Tr>
              ) : (
                items.map((j, i) => (
                  <Tr key={j.id}>
                    <Td>{(pagination.page - 1) * pagination.limit + i + 1}</Td>
                    <Td maxW="260px" whiteSpace="normal">
                      <Text fontWeight="600">{j.title}</Text>
                      <Text fontSize="11px" color="gray.500">{j.department || "No department"}</Text>
                    </Td>
                    <Td>{j.job_type_label}</Td>
                    <Td maxW="180px" whiteSpace="normal">{j.location}</Td>
                    <Td isNumeric>{j.vacancies}</Td>
                    <Td>{j.application_deadline ? fmtDate(j.application_deadline) : "Open"}</Td>
                    <Td>
                      <HStack spacing={1} flexWrap="wrap">
                        <Badge colorScheme={JOB_STATUS_COLOR[j.status] || "gray"}>{j.status_label}</Badge>
                        {j.is_live && <Badge colorScheme="green" variant="outline">Live</Badge>}
                        {j.status === "PUBLISHED" && j.is_expired && <Badge colorScheme="orange" variant="outline">Expired</Badge>}
                      </HStack>
                    </Td>
                    <Td isNumeric>
                      {canSeeApps ? (
                        <Button as={Link} to={`/hr-mgmt/careers/applications?job_id=${j.id}`} size="xs" variant="link" colorScheme="blue">
                          {j.applications_count}{j.new_applications_count ? ` (${j.new_applications_count} new)` : ""}
                        </Button>
                      ) : (
                        j.applications_count
                      )}
                    </Td>
                    <Td fontSize="12px">
                      {fmtDateTime(j.updated_at)}
                      {j.updated_by_name ? <Text fontSize="11px" color="gray.500">{j.updated_by_name}</Text> : null}
                    </Td>
                    <Td>
                      <HStack spacing={1}>
                        {canManage && (
                          <Button size="xs" onClick={() => { setEditing(j); setFormOpen(true); }} isDisabled={busyId === j.id}>Edit</Button>
                        )}
                        {canManage && j.status !== "PUBLISHED" && (
                          <Tooltip label={j.is_expired ? "Change the deadline first" : "Show on the website"} hasArrow>
                            <Button size="xs" colorScheme="green" isLoading={busyId === j.id} isDisabled={j.is_expired}
                              onClick={() => changeStatus(j, "PUBLISHED")}>
                              {j.status === "CLOSED" ? "Reopen" : "Publish"}
                            </Button>
                          </Tooltip>
                        )}
                        {canManage && j.status === "PUBLISHED" && (
                          <Button size="xs" colorScheme="orange" variant="outline" isLoading={busyId === j.id} onClick={() => changeStatus(j, "CLOSED")}>
                            Close
                          </Button>
                        )}
                        {canManage && j.status === "PUBLISHED" && (
                          <AsyncButton size="xs" variant="ghost" isDisabled={busyId === j.id} onClick={() => changeStatus(j, "DRAFT")}>
                            Unpublish
                          </AsyncButton>
                        )}
                        {canDelete && (
                          <Button size="xs" colorScheme="red" variant="ghost" isDisabled={busyId === j.id} onClick={() => setToDelete(j)}>
                            Delete
                          </Button>
                        )}
                      </HStack>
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

      <JobOpeningForm
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        job={editing}
        meta={meta}
        onSaved={() => {
          load();
          careersApi.meta().then(setMeta).catch(() => {});
        }}
      />

      <AlertDialog isOpen={!!toDelete} leastDestructiveRef={cancelRef} onClose={() => setToDelete(null)} isCentered>
        <AlertDialogOverlay>
          <AlertDialogContent mx="12px">
            <AlertDialogHeader fontSize="16px">Delete job opening</AlertDialogHeader>
            <AlertDialogBody fontSize="14px">
              <Text mb={2}><b>{toDelete?.title}</b></Text>
              {toDelete?.applications_count > 0 ? (
                <Text>
                  This job has {toDelete.applications_count} application(s). The job will be removed from the website and from
                  this list, and the applications are kept under Candidate Applications.
                </Text>
              ) : (
                <Text>This job has no applications and will be deleted permanently.</Text>
              )}
            </AlertDialogBody>
            <AlertDialogFooter>
              <Button ref={cancelRef} onClick={() => setToDelete(null)}>Cancel</Button>
              <Button colorScheme="red" ml={3} onClick={confirmDelete} isLoading={!!toDelete && busyId === toDelete.id}>Delete</Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default JobOpenings;
