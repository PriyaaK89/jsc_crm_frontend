// pages/TransactionMaster/TransactionDrafts.jsx — NEW (transaction drafts, Dec 2026)
// All saved drafts of the eight direct transactions: filter, open (edit), post (opens the
// form for review and the existing Save), delete. Users see their own drafts; Admin and
// Super Admin see everyone's (the server decides).
import React, { useCallback, useEffect, useState } from "react";
import {
  Box, Flex, Grid, Select, Input, Button, Table, Thead, Tbody, Tr, Th, Td, Text, Spinner, HStack, Tooltip,
} from "@chakra-ui/react";
import { useNavigate } from "react-router-dom";
import { usePermissions } from "../../context/PermissionContext";
import { getRoutePermissions } from "../../routes/routePermission";
import { listDrafts, draftFormPath, DRAFT_TYPES } from "../../services/transactionDraftApi";
import DraftStatusBadge from "../../components/Drafts/DraftStatusBadge";
import DeleteDraftDialog from "../../components/Drafts/DeleteDraftDialog";
import Pagination from "../../Pagination/Pagination"; // NEW (Dec 2026): shared pagination with Items per page

const money = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const when = (v) => (v ? new Date(String(v).replace(" ", "T")).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "");

const TransactionDrafts = () => {
  const navigate = useNavigate();
  const [type, setType] = useState("");
  const [status, setStatus] = useState("DRAFT");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20); // NEW (Dec 2026): Items per page
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false); // true = sees every user's drafts (Admin / MANAGE_ALL / REVIEW_ALL)
  const [owner, setOwner] = useState(""); // "" = all users, "me" = only mine (users who see all)
  const { can } = usePermissions();
  // Post opens the transaction form, so the user must also be allowed to open that form
  const canOpenForm = (type) => {
    const required = getRoutePermissions(DRAFT_TYPES[type]?.path || "");
    return required !== null && can(required);
  };
  const [loading, setLoading] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listDrafts({
        transaction_type: type, status, from_date: fromDate, to_date: toDate, search, page, limit,
        ...(owner ? { created_by: owner } : {}),
      });
      setRows(res?.data?.data || []);
      setPagination(res?.data?.pagination || null);
      setIsAdmin(!!res?.data?.can_see_all);
    } catch (e) {
      setRows([]);
      setPagination(null);
    } finally {
      setLoading(false);
    }
  }, [type, status, fromDate, toDate, search, page, limit, owner]);

  useEffect(() => {
    const t = setTimeout(load, search ? 400 : 0);
    return () => clearTimeout(t);
  }, [load, search]);

  const resetPage = (fn) => (e) => { setPage(1); fn(e.target.value); };

  return (
    <Box>
      <Grid templateColumns={{ base: "1fr", md: `repeat(${isAdmin ? 6 : 5}, 1fr)` }} gap={3} mb={4}>
        {isAdmin && (
          <Select size="sm" value={owner} onChange={resetPage(setOwner)}>
            <option value="">All users' drafts</option>
            <option value="me">Only my drafts</option>
          </Select>
        )}
        <Select size="sm" value={type} onChange={resetPage(setType)}>
          <option value="">All transaction types</option>
          {Object.entries(DRAFT_TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
        <Select size="sm" value={status} onChange={resetPage(setStatus)}>
          <option value="DRAFT">Draft</option>
          <option value="POSTED">Posted</option>
          <option value="DISCARDED">Deleted</option>
          <option value="ALL">All statuses</option>
        </Select>
        <Input size="sm" type="date" value={fromDate} onChange={resetPage(setFromDate)} title="Voucher date from" />
        <Input size="sm" type="date" value={toDate} onChange={resetPage(setToDate)} title="Voucher date to" />
        <Input size="sm" placeholder="Search party, note, voucher or draft #" value={search} onChange={resetPage(setSearch)} />
      </Grid>

      <Box border="1px solid var(--chakra-colors-dkbd-he2e8f0)" borderRadius="10px" overflowX="auto">
        <Table size="sm">
          <Thead bg="dkbg.hf8fafc">
            <Tr>
              <Th>Draft #</Th>
              <Th>Type</Th>
              <Th>Party</Th>
              <Th>Voucher date</Th>
              <Th isNumeric>Amount (₹)</Th>
              <Th>Note</Th>
              {isAdmin && <Th>Owner</Th>}
              <Th>Last saved</Th>
              <Th>Status</Th>
              <Th>Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {loading ? (
              <Tr><Td colSpan={isAdmin ? 10 : 9}><Flex justify="center" py={6}><Spinner /></Flex></Td></Tr>
            ) : rows.length === 0 ? (
              <Tr><Td colSpan={isAdmin ? 10 : 9}><Text textAlign="center" py={6} color="gray.500">No drafts found.</Text></Td></Tr>
            ) : rows.map((d) => (
              <Tr key={d.id}>
                <Td fontSize="13px" fontWeight="600">#{d.id}</Td>
                <Td fontSize="13px">{DRAFT_TYPES[d.transaction_type]?.label || d.transaction_type}</Td>
                <Td fontSize="13px">{d.party_name || "—"}</Td>
                <Td fontSize="13px">{d.voucher_date || "—"}</Td>
                <Td fontSize="13px" isNumeric>{money(d.total_amount)}</Td>
                <Td fontSize="12px" maxW="220px" whiteSpace="normal">{d.summary || "—"}</Td>
                {isAdmin && <Td fontSize="12px">{d.created_by_name || d.created_by}</Td>}
                <Td fontSize="12px">{when(d.updated_at)}<Text fontSize="11px" color="gray.500">{d.updated_by_name || ""}</Text></Td>
                <Td>
                  <DraftStatusBadge status={d.status} />
                  {d.status === "POSTED" && <Text fontSize="11px" mt={1}>Voucher {d.posted_voucher_no}</Text>}
                  {d.status === "DISCARDED" && d.discard_reason && (
                    <Tooltip label={d.discard_reason}><Text fontSize="11px" mt={1} color="gray.500" noOfLines={1}>{d.discard_reason}</Text></Tooltip>
                  )}
                </Td>
                <Td>
                  {d.status === "DRAFT" ? (
                    <HStack spacing={1}>
                      {canOpenForm(d.transaction_type) ? (
                        <>
                          <Button size="xs" colorScheme="teal" variant="outline" onClick={() => navigate(draftFormPath(d.transaction_type, d.id))}>Open</Button>
                          {d.can_post && (
                            <Tooltip label="Opens the form for review; the existing Save/Post creates the voucher">
                              <Button size="xs" colorScheme="teal" onClick={() => navigate(draftFormPath(d.transaction_type, d.id))}>Post</Button>
                            </Tooltip>
                          )}
                        </>
                      ) : (
                        <Tooltip label={`You do not have permission to open the ${DRAFT_TYPES[d.transaction_type]?.label || ""} form`}>
                          <Text fontSize="11px" color="gray.500">No form access</Text>
                        </Tooltip>
                      )}
                      {d.can_delete && (
                        <Button size="xs" colorScheme="red" variant="outline" onClick={() => setToDelete(d)}>Delete</Button>
                      )}
                    </HStack>
                  ) : (
                    <Text fontSize="12px" color="gray.500">—</Text>
                  )}
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </Box>

      {/* CHANGED (Dec 2026): shared pagination (Items per page 10 / 20 / 50 / 100) */}
      {pagination && pagination.total > 0 && (
        <Box mt={3}>
          <Pagination
            page={page}
            limit={limit}
            totalItems={pagination.total}
            totalPages={pagination.total_pages || 1}
            onPageChange={(p) => setPage(Math.min(Math.max(1, p), pagination.total_pages || 1))}
            onLimitChange={(n) => { setLimit(n); setPage(1); }}
          />
        </Box>
      )}

      <DeleteDraftDialog draft={toDelete} onClose={() => setToDelete(null)} onDeleted={() => load()} />
    </Box>
  );
};

export default TransactionDrafts;
