// NEW — Approved Distributors: only distributors whose agreement request received final
// approval. From here the existing agreement flow is used:
//   Generate Agreement Letter -> the distributor's edit page (existing PDF preview + upload)
//   Verify Agreement          -> the existing agreement modal (view / e-sign)
// The server refuses /upload-agreement and /distributor/send-esign for any distributor
// without an approved request, so these buttons cannot be bypassed.
import React, { useEffect, useState } from "react";
import {
  Badge, Box, Breadcrumb, BreadcrumbItem, BreadcrumbLink, Button, Flex, FormControl, FormLabel, Heading,
  HStack, Input, InputGroup, InputRightElement, Spinner, Table, TableContainer, Tbody, Td, Text, Th, Thead, Tr,
  useDisclosure, useToast,
} from "@chakra-ui/react";
import { SearchIcon } from "@chakra-ui/icons";
import { GoHomeFill } from "react-icons/go";
import { Link, useNavigate } from "react-router-dom";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import Pagination from "../../Pagination/Pagination";
import { usePermissions } from "../../context/PermissionContext";
import DistributorAgreementModel from "../../components/Distributors/DistributorAgreementModel";

const fmtDateTime = (s) => (s ? new Date(String(s).replace(" ", "T")).toLocaleString("en-IN") : "-");
const titleCase = (s) => String(s || "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const ApprovedDistributors = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const { can } = usePermissions();
  const canGenerate = can(["UPDATE_DISTRIBUTOR"]);
  const agreementModal = useDisclosure();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, total_pages: 1 });
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await API.get(API_ENDPOINTS.approved_distributors, {
        params: { search: debounced || undefined, page: pagination.page, limit: pagination.limit },
      });
      const d = res?.data?.data || {};
      setItems(d.items || []);
      setPagination((p) => ({ ...p, total: d.pagination?.total || 0, total_pages: d.pagination?.total_pages || 1 }));
    } catch (e) {
      setItems([]);
      toast({
        title: e?.response?.data?.message || "Could not load approved distributors",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, pagination.page, pagination.limit]);

  return (
    <Box bg="surface.card" mt={{ base: 2, md: 5 }} px={{ base: 3, md: 6 }} py={{ base: 3, md: 5 }} borderRadius="16px" boxShadow="sm">
      <DistributorAgreementModel
        isOpen={agreementModal.isOpen}
        onClose={agreementModal.onClose}
        selectedId={selected?.distributor_id}
        firm_name={selected?.distributor?.firm_name}
      />
      <Breadcrumb color="#8B8D97" mb={1}>
        <BreadcrumbItem>
          <BreadcrumbLink as={Link} to="/dashboard"><GoHomeFill color="#5570F1" /></BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <BreadcrumbLink isCurrentPage color="#8B8D97" fontSize="13px">Approved Distributors</BreadcrumbLink>
        </BreadcrumbItem>
      </Breadcrumb>
      <Flex justify="space-between" align="center" mb={4} wrap="wrap" gap={2}>
        <Heading size="md" color="var(--chakra-colors-dktx-h1a202c)">Approved Distributors</Heading>
        <Button as={Link} to="/distributor/agreement-requests" size="sm" variant="outline">Agreement Requests</Button>
      </Flex>
      <Text fontSize="13px" color="var(--chakra-colors-tx-gray-600)" mb={4}>
        Only distributors whose agreement request has received final approval are listed here.
      </Text>

      <FormControl maxW="420px" mb={5}>
        <FormLabel fontSize="sm">Search</FormLabel>
        <InputGroup>
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPagination((p) => ({ ...p, page: 1 })); }}
            placeholder="Firm, customer, mobile, GST or employee" />
          <InputRightElement pointerEvents="none"><SearchIcon color="gray.400" /></InputRightElement>
        </InputGroup>
      </FormControl>

      {loading ? (
        <Flex justify="center" py={10}><Spinner /></Flex>
      ) : (
        <TableContainer border="1px solid var(--chakra-colors-dkbd-he2e8f0)" borderRadius="14px">
          <Table size="sm">
            <Thead bg="dkbg.hf8fafc">
              <Tr>
                <Th>S.No</Th><Th>Distributor</Th><Th>Mobile / GST</Th><Th>Firm Type</Th><Th>Requested By</Th>
                <Th>Approved By</Th><Th>Agreement Letter</Th><Th>Action</Th>
              </Tr>
            </Thead>
            <Tbody>
              {items.length === 0 ? (
                <Tr><Td colSpan={8} textAlign="center" py={6} color="gray.500">No approved distributors yet</Td></Tr>
              ) : (
                items.map((r, i) => (
                  <Tr key={r.id}>
                    <Td>{(pagination.page - 1) * pagination.limit + i + 1}</Td>
                    <Td>
                      <Text fontWeight="600">{r.distributor?.firm_name || r.distributor?.customer_name || `#${r.distributor_id}`}</Text>
                      <Text fontSize="11px" color="gray.500">{[r.distributor?.district, r.distributor?.state].filter(Boolean).join(", ") || "-"}</Text>
                    </Td>
                    <Td>
                      <Text>{r.distributor?.contact_number || "-"}</Text>
                      <Text fontSize="11px" color="gray.500">{r.distributor?.gst_number || "No GST"}</Text>
                    </Td>
                    <Td>{titleCase(r.distributor?.firm_type) || "-"}</Td>
                    <Td>{r.requested_by_name || "-"}</Td>
                    <Td>{r.decided_by_name ? `${r.decided_by_name}, ${fmtDateTime(r.decided_at)}` : "-"}</Td>
                    <Td>
                      {r.agreement_generated_at
                        ? <Badge colorScheme="green">Generated {fmtDateTime(r.agreement_generated_at)}</Badge>
                        : <Badge colorScheme="gray">Not generated</Badge>}
                    </Td>
                    <Td>
                      <HStack spacing={2}>
                        <Button size="xs" colorScheme="green" isDisabled={!canGenerate}
                          title={canGenerate ? "" : "Needs the UPDATE_DISTRIBUTOR permission"}
                          onClick={() => navigate(`/distributor/distributorlist/edit-distributor/${r.distributor_id}`)}>
                          Generate Agreement Letter
                        </Button>
                        <Button size="xs" colorScheme="yellow" onClick={() => { setSelected(r); agreementModal.onOpen(); }}>
                          Verify Agreement
                        </Button>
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
    </Box>
  );
};

export default ApprovedDistributors;
