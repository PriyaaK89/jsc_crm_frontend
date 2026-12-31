// pages/Reports/TeamLedgers.jsx — NEW (31 Dec 2026, Package 9): Team Ledgers
//
// For senior managers: pick an employee of your reporting team (filter by designation and by
// reporting manager), then see his — or his whole team's — distributors and retailers:
//   Distributors: balance (Dr / Cr), credit limit and how much of it is used, overdue; open the
//                 full party details or the ledger report (statement, with PDF / Excel export)
//   Retailers   : retailers assigned to or added by those employees, with their distributors
// Data: /team-ledgers/* (scoped by the server: a manager sees only his own team) and the existing
// GET /get-party-ledger-report (own / team ledger allowed).
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Avatar, Badge, Box, Button, Center, Checkbox, Divider, Drawer, DrawerBody, DrawerCloseButton, DrawerContent, DrawerHeader,
  DrawerOverlay, Flex, Grid, HStack, Input, InputGroup, InputLeftElement, SimpleGrid, Spinner, Tab, TabList, TabPanel, TabPanels,
  Table, TableContainer, Tabs, Tbody, Td, Text, Th, Thead, Tr, useToast,
} from "@chakra-ui/react";
import { MdAccountBalance, MdDescription, MdGrass, MdGroups, MdPayments, MdPerson, MdSearch, MdStorefront, MdTimerOff, MdTrendingUp } from "react-icons/md";
import { FaDownload, FaFilePdf } from "react-icons/fa";
import API from "../../services/api";
import SearchableSelect from "../../components/common/SearchableSelect";
import { downloadLedgerExcel, downloadLedgerPdf, typeLabel } from "./ledgerStatementExport";
import LedgerExportDialog from "./LedgerExportDialog";
import {
  Chip, EmptyState, Field, KpiTile, LocationFilter, Pager, Panel, ReportHero, UtilBar, cleanParams, descendantsOf, dmy,
  fyStartYmd, inr, money, moneyShort, todayYmd, useTeamEmployees,
} from "./reportKit";

const balanceText = (amt, type) => `${money(amt)} ${type || ""}`.trim();
const utilPct = (d) => (Number(d.credit_limit) > 0 && Number(d.balance) > 0 ? (Number(d.balance) / Number(d.credit_limit)) * 100 : Number(d.credit_limit) > 0 ? 0 : null);

/* ---------------------------------------------------------------- employee list (left) */
const EmployeeList = ({ team, sel, onSelect }) => {
  const [q, setQ] = useState("");
  const [jobRole, setJobRole] = useState("");
  const [manager, setManager] = useState("");
  const list = useMemo(() => {
    let l = team.data;
    if (jobRole) l = l.filter((e) => String(e.job_role_id) === String(jobRole));
    if (manager) {
      const ids = descendantsOf(team.data, manager);
      l = l.filter((e) => ids.has(e.id) && e.id !== Number(manager));
    }
    const t = q.trim().toLowerCase();
    if (t) l = l.filter((e) => `${e.name} ${e.job_role} ${e.manager_name} ${e.contact_no}`.toLowerCase().includes(t));
    return l;
  }, [team.data, q, jobRole, manager]);

  return (
    <Panel p={3} mb={0} testId="team-employees">
      <Text fontWeight="800" fontSize="14px" mb={2}>Choose an employee</Text>
      <Grid templateColumns="1fr" gap={2} mb={2}>
        <Field label="Designation / role">
          <SearchableSelect size="sm" placeholder="All designations" value={jobRole} onChange={(e) => setJobRole(e.target.value)} data-testid="tl-job-role">
            {team.options.job_roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </SearchableSelect>
        </Field>
        <Field label="Reporting team of">
          <SearchableSelect size="sm" placeholder="Any manager" value={manager} onChange={(e) => setManager(e.target.value)} data-testid="tl-manager">
            {team.options.managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </SearchableSelect>
        </Field>
        <InputGroup size="sm">
          <InputLeftElement pointerEvents="none"><MdSearch /></InputLeftElement>
          <Input placeholder="Search name / designation" value={q} onChange={(e) => setQ(e.target.value)} data-testid="tl-emp-search" />
        </InputGroup>
      </Grid>
      <Checkbox size="sm" colorScheme="green" mb={2} isChecked={sel.include_team} isDisabled={!sel.employee_id}
        onChange={(e) => onSelect({ ...sel, include_team: e.target.checked })} data-testid="tl-include-team">
        <Text fontSize="12px">Include the employee's reporting team</Text>
      </Checkbox>
      <Box maxH={{ base: "320px", lg: "calc(100vh - 380px)" }} overflowY="auto" pr={1}>
        <Box as="button" type="button" w="100%" textAlign="left" p={2} mb={1} borderRadius="md" border="1px solid"
          borderColor={!sel.employee_id ? "green.400" : "transparent"} bg={!sel.employee_id ? "green.50" : "transparent"} _dark={!sel.employee_id ? { bg: "whiteAlpha.100" } : {}}
          onClick={() => onSelect({ employee_id: "", include_team: false })} data-testid="tl-emp-all">
          <HStack><Avatar size="sm" icon={<MdGroups />} bg="green.600" color="white" /><Box><Text fontWeight="700" fontSize="13px">{team.scope === "ALL" ? "Everybody" : "My whole team"}</Text><Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)">{team.data.length} people</Text></Box></HStack>
        </Box>
        {team.loading ? <Center py={6}><Spinner size="sm" color="green.500" /></Center> : list.map((e) => {
          const on = String(sel.employee_id) === String(e.id);
          return (
            <Box key={e.id} as="button" type="button" w="100%" textAlign="left" p={2} mb={1} borderRadius="md" border="1px solid"
              borderColor={on ? "green.400" : "transparent"} bg={on ? "green.50" : "transparent"} _dark={on ? { bg: "whiteAlpha.100" } : {}}
              _hover={{ bg: on ? undefined : "blackAlpha.50" }}
              onClick={() => onSelect({ employee_id: String(e.id), include_team: e.direct_reports > 0 ? sel.include_team : false })}
              data-testid={`tl-emp-${e.id}`}>
              <HStack align="flex-start">
                <Avatar size="sm" name={e.name} bg="teal.600" color="white" />
                <Box minW={0} flex={1}>
                  <Text fontWeight="700" fontSize="13px" noOfLines={1}>{e.name}{e.is_me ? " (me)" : ""}</Text>
                  <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)" noOfLines={1}>{e.job_role || e.role || "—"}{e.manager_name ? ` · under ${e.manager_name}` : ""}</Text>
                  <HStack spacing={1} mt={1} flexWrap="wrap">
                    <Chip tone="green">{e.distributor_count} distributors</Chip>
                    <Chip tone="blue">{e.retailer_count} retailers</Chip>
                    {e.direct_reports > 0 && <Chip tone="purple">{e.direct_reports} reports</Chip>}
                  </HStack>
                </Box>
              </HStack>
            </Box>
          );
        })}
        {!team.loading && !list.length && <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)" p={2}>Nobody matches.</Text>}
      </Box>
    </Panel>
  );
};

/* ---------------------------------------------------------------- party details drawer */
const Row = ({ k, v }) => (v === null || v === undefined || v === "" ? null : (
  <Flex py={1.5} borderBottom="1px dashed var(--chakra-colors-dkbd-hdbdbdb, #e2e8f0)" gap={3}>
    <Text w="40%" fontSize="12px" color="var(--chakra-colors-tx-gray-600)">{k}</Text>
    <Text flex={1} fontSize="13px" fontWeight="600" wordBreak="break-word">{v}</Text>
  </Flex>
));

const DetailsDrawer = ({ ledger, onClose, onLedger }) => {
  const toast = useToast();
  const [d, setD] = useState(null);
  useEffect(() => {
    if (!ledger) return undefined;
    let live = true;
    setD(null);
    API.get(`team-ledgers/ledger/${ledger.id}`)
      .then((res) => live && setD(res.data?.data || {}))
      .catch((e) => { if (live) { toast({ title: e?.response?.data?.message || "Could not load the party details", status: "error", duration: 3500 }); onClose(); } });
    return () => { live = false; };
  }, [ledger, toast, onClose]);
  return (
    <Drawer isOpen={!!ledger} placement="right" size="md" onClose={onClose}>
      <DrawerOverlay />
      <DrawerContent>
        <DrawerCloseButton color="white" />
        <DrawerHeader bgGradient="linear(120deg, #0E2F21, #186B45)" color="white">
          <Text fontSize="16px">{ledger?.ledger_name}</Text>
          <Text fontSize="12px" fontWeight="400" color="whiteAlpha.800">Party details</Text>
        </DrawerHeader>
        <DrawerBody py={4}>
          {!d ? <Center py={10}><Spinner color="green.500" /></Center> : (
            <>
              <SimpleGrid columns={2} spacing={3} mb={4}>
                <KpiTile label="Ledger balance" value={balanceText(d.ledger_balance, d.balance_type)} tone={d.balance_type === "Cr" ? "green" : "teal"} />
                <KpiTile label="Overdue" value={money(d.overdue_amount)} sub={`${d.overdue_bills || 0} bills`} tone={Number(d.overdue_amount) > 0 ? "red" : "green"} />
                <KpiTile label="Credit limit" value={money(d.credit_limit)} sub={`${d.credit_days || 0} credit days`} tone="gold" />
                <KpiTile label="Status" value={d.ledger_status_label || "Active"} tone={d.ledger_status === "ACTIVE" ? "green" : "orange"} />
              </SimpleGrid>
              <Text fontWeight="800" fontSize="13px" mb={1} color="green.700" _dark={{ color: "green.300" }}>Firm</Text>
              <Row k="Firm name" v={d.firm_name} />
              <Row k="Contact person" v={d.contact_person} />
              <Row k="Mobile" v={(d.mobile_numbers || []).join(", ")} />
              <Row k="Email" v={d.email} />
              <Row k="GSTIN" v={d.gst_no} />
              <Row k="PAN" v={d.pan_no} />
              <Row k="Firm type" v={d.firm_type} />
              <Text fontWeight="800" fontSize="13px" mt={4} mb={1} color="green.700" _dark={{ color: "green.300" }}>Address</Text>
              <Row k="Address" v={d.address} />
              <Row k="State / District" v={[d.state, d.district, d.tehsil].filter(Boolean).join(" / ")} />
              <Row k="Pincode" v={d.pincode} />
              <Text fontWeight="800" fontSize="13px" mt={4} mb={1} color="green.700" _dark={{ color: "green.300" }}>Account</Text>
              <Row k="Group" v={[d.account_group, d.account_sub_group].filter(Boolean).join(" › ")} />
              <Row k="Officer" v={d.officer_name} />
              <Row k="Outstanding" v={money(d.outstanding_balance)} />
              <Row k="Seed licence" v={d.seed_licence_no} />
              <Row k="Fertilizer licence" v={d.fertilizer_licence_no} />
              <Row k="Pesticide licence" v={d.pesticide_licence_no} />
              <Row k="Transport" v={[d.transport_name_1, d.transport_name_2].filter(Boolean).join(", ")} />
              <Button mt={5} w="100%" colorScheme="green" leftIcon={<MdDescription />} onClick={() => onLedger(ledger)}>Open ledger report</Button>
            </>
          )}
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
};

/* ---------------------------------------------------------------- ledger report drawer */
const LedgerDrawer = ({ ledger, onClose }) => {
  const toast = useToast();
  const [range, setRange] = useState({ from: fyStartYmd(), to: todayYmd() });
  const [rep, setRep] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exportFmt, setExportFmt] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!ledger) return;
    setLoading(true);
    try {
      const res = await API.get("get-party-ledger-report", { params: { ledger_id: ledger.id, from_date: range.from, to_date: range.to, page: 1, limit: 100000 } });
      setRep(res.data || null);
    } catch (e) {
      setRep(null);
      toast({ title: e?.response?.data?.message || "Could not load the ledger", status: "error", duration: 3500 });
    } finally {
      setLoading(false);
    }
  }, [ledger, range, toast]);

  useEffect(() => { if (ledger) load(); }, [ledger, load]);

  const doExport = async (format, options) => {
    setBusy(true);
    try {
      const res = await API.get("get-party-ledger-report", { params: { ledger_id: ledger.id, from_date: range.from, to_date: range.to, page: 1, limit: 100000, include_details: 1 } });
      const meta = { partyName: ledger.ledger_name, fromDate: range.from, toDate: range.to, typeText: "", search: "" };
      if (format === "PDF") await downloadLedgerPdf(res.data || {}, meta, options);
      else await downloadLedgerExcel(res.data || {}, meta);
      setExportFmt(null);
    } catch (e) {
      toast({ title: "Could not download the statement", description: e?.response?.data?.message || e.message, status: "error", duration: 3500 });
    } finally {
      setBusy(false);
    }
  };

  const t = rep?.totals || {};
  const ob = rep?.opening_balance || {};
  return (
    <Drawer isOpen={!!ledger} placement="right" size="full" onClose={onClose}>
      <DrawerOverlay />
      <DrawerContent>
        <DrawerCloseButton color="white" />
        <DrawerHeader bgGradient="linear(120deg, #0E2F21, #186B45)" color="white">
          <Text fontSize="16px">{ledger?.ledger_name} — Ledger report</Text>
          <Text fontSize="12px" fontWeight="400" color="whiteAlpha.800">{dmy(range.from)} to {dmy(range.to)}</Text>
        </DrawerHeader>
        <DrawerBody py={4}>
          <Flex gap={3} align="flex-end" flexWrap="wrap" mb={4}>
            <Field label="From"><Input size="sm" type="date" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} /></Field>
            <Field label="To"><Input size="sm" type="date" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} /></Field>
            <Button size="sm" colorScheme="green" onClick={load} isLoading={loading}>Show</Button>
            <Box flex={1} />
            <Button size="sm" leftIcon={<FaFilePdf />} variant="outline" colorScheme="red" onClick={() => setExportFmt("PDF")} isDisabled={!rep}>PDF</Button>
            <Button size="sm" leftIcon={<FaDownload />} variant="outline" colorScheme="green" onClick={() => setExportFmt("EXCEL")} isDisabled={!rep}>Excel</Button>
          </Flex>
          {loading && !rep ? <Center py={10}><Spinner color="green.500" /></Center> : rep ? (
            <>
              <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3} mb={4}>
                <KpiTile label="Opening" value={balanceText(ob.amount, ob.type)} tone="gray" />
                <KpiTile label="Debit (period)" value={money(t.total_debit)} tone="teal" icon={MdTrendingUp} />
                <KpiTile label="Credit (period)" value={money(t.total_credit)} tone="green" icon={MdPayments} />
                <KpiTile label="Closing" value={balanceText(t.closing_balance, t.closing_type)} tone={t.closing_type === "Cr" ? "green" : "red"} />
              </SimpleGrid>
              <TableContainer border="1px solid var(--chakra-colors-dkbd-hdbdbdb, #e2e8f0)" borderRadius="md">
                <Table size="sm">
                  <Thead bg="green.50" _dark={{ bg: "whiteAlpha.100" }}>
                    <Tr><Th>Date</Th><Th>Particulars</Th><Th>Type</Th><Th>Vch No.</Th><Th isNumeric>Debit</Th><Th isNumeric>Credit</Th><Th isNumeric>Balance</Th></Tr>
                  </Thead>
                  <Tbody>
                    {(rep.data || []).map((r) => (
                      <Tr key={r.id}>
                        <Td whiteSpace="nowrap">{dmy(r.transaction_date)}</Td>
                        <Td maxW="320px" whiteSpace="normal" fontSize="12px">{r.particulars || "—"}{r.particulars_more ? ` (+${r.particulars_more} more)` : ""}</Td>
                        <Td fontSize="12px">{typeLabel(r.transaction_type)}</Td>
                        <Td fontSize="12px">{r.voucher_no}</Td>
                        <Td isNumeric>{Number(r.debit) > 0 ? inr(r.debit) : ""}</Td>
                        <Td isNumeric>{Number(r.credit) > 0 ? inr(r.credit) : ""}</Td>
                        <Td isNumeric whiteSpace="nowrap">{inr(r.balance)} {r.balance_type}</Td>
                      </Tr>
                    ))}
                    {!(rep.data || []).length && <Tr><Td colSpan={7}><Text textAlign="center" py={4} color="var(--chakra-colors-tx-gray-600)">No entries in this period</Text></Td></Tr>}
                  </Tbody>
                </Table>
              </TableContainer>
            </>
          ) : null}
          <LedgerExportDialog isOpen={!!exportFmt} initialFormat={exportFmt || "PDF"} onClose={() => setExportFmt(null)} partyName={ledger?.ledger_name}
            period={`${dmy(range.from)} to ${dmy(range.to)}`} busy={busy} onExport={doExport} />
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
};

/* ---------------------------------------------------------------- distributors tab */
const DistributorsTab = ({ sel, onDetails, onLedger }) => {
  const toast = useToast();
  const [f, setF] = useState({ search: "", state_id: "", district_id: "", balance_type: "" });
  const [applied, setApplied] = useState(f);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => { setPage(1); }, [sel]);
  useEffect(() => {
    let live = true;
    setLoading(true);
    API.get("team-ledgers/distributors", { params: cleanParams({ ...applied, ...sel, page, limit: 25 }) })
      .then((res) => live && setData(res.data?.data || null))
      .catch((e) => { if (live) { setData(null); toast({ title: e?.response?.data?.message || "Could not load the distributors", status: "error", duration: 3500 }); } })
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [applied, sel, page, toast]);

  const s = data?.summary;
  const pg = data?.pagination;
  return (
    <>
      <SimpleGrid columns={{ base: 2, xl: 4 }} spacing={3} mb={3}>
        <KpiTile label="Distributors" value={s ? s.total_dealers : "—"} icon={MdStorefront} tone="teal" loading={!s && loading} />
        <KpiTile label="To receive (Dr)" value={s ? moneyShort(s.total_debit) : "—"} sub="Parties who owe" icon={MdTrendingUp} tone="blue" loading={!s && loading}
          onClick={() => { setF((x) => ({ ...x, balance_type: "debit" })); setApplied((x) => ({ ...x, balance_type: x.balance_type === "debit" ? "" : "debit" })); setPage(1); }} active={applied.balance_type === "debit"} />
        <KpiTile label="Advance (Cr)" value={s ? moneyShort(s.total_credit) : "—"} sub="Paid in advance" icon={MdPayments} tone="green" loading={!s && loading}
          onClick={() => { setF((x) => ({ ...x, balance_type: "credit" })); setApplied((x) => ({ ...x, balance_type: x.balance_type === "credit" ? "" : "credit" })); setPage(1); }} active={applied.balance_type === "credit"} />
        <KpiTile label="Overdue" value={s ? moneyShort(s.total_overdue) : "—"} sub={s ? `${s.overdue_count} parties` : ""} icon={MdTimerOff} tone="red" loading={!s && loading}
          onClick={() => { setF((x) => ({ ...x, balance_type: "overdue" })); setApplied((x) => ({ ...x, balance_type: x.balance_type === "overdue" ? "" : "overdue" })); setPage(1); }} active={applied.balance_type === "overdue"} />
      </SimpleGrid>
      <SimpleGrid columns={{ base: 1, md: 2, xl: 4 }} spacing={3} mb={3}>
        <Field label="Search">
          <InputGroup size="sm">
            <InputLeftElement pointerEvents="none"><MdSearch /></InputLeftElement>
            <Input placeholder="Party, place, GSTIN, phone" value={f.search} onChange={(e) => setF((x) => ({ ...x, search: e.target.value }))}
              onKeyDown={(e) => { if (e.key === "Enter") { setApplied(f); setPage(1); } }} data-testid="tl-dist-search" />
          </InputGroup>
        </Field>
        <LocationFilter value={f} onChange={(v) => { setF((x) => ({ ...x, ...v })); setApplied((x) => ({ ...x, ...v })); setPage(1); }} />
        <Flex align="flex-end" gap={2}>
          <Button size="sm" colorScheme="green" onClick={() => { setApplied(f); setPage(1); }}>Search</Button>
          <Button size="sm" variant="ghost" onClick={() => { const e = { search: "", state_id: "", district_id: "", balance_type: "" }; setF(e); setApplied(e); setPage(1); }}>Reset</Button>
        </Flex>
      </SimpleGrid>
      {loading && !data ? <Center py={10}><Spinner color="green.500" /></Center> : (data?.items || []).length ? (
        <TableContainer border="1px solid var(--chakra-colors-dkbd-hdbdbdb, #e2e8f0)" borderRadius="md">
          <Table size="sm">
            <Thead bg="green.50" _dark={{ bg: "whiteAlpha.100" }}>
              <Tr><Th>Distributor</Th><Th>Officer</Th><Th isNumeric>Balance</Th><Th isNumeric>Credit limit</Th><Th>Used</Th><Th isNumeric>Overdue</Th><Th /></Tr>
            </Thead>
            <Tbody>
              {data.items.map((d) => (
                <Tr key={d.id} data-testid={`tl-dist-${d.id}`}>
                  <Td maxW="300px" whiteSpace="normal">
                    <HStack spacing={2}>
                      <Text fontWeight="700" fontSize="13px">{d.ledger_name}</Text>
                      {d.ledger_status && d.ledger_status !== "ACTIVE" && <Chip tone="orange">{d.ledger_status_label}</Chip>}
                    </HStack>
                    <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)">{[d.location, d.state].filter(Boolean).join(", ") || "—"}{(d.phones || []).length ? ` · ${d.phones[0]}` : ""}</Text>
                  </Td>
                  <Td fontSize="12px">{d.officer_name || "—"}</Td>
                  <Td isNumeric fontWeight="700" color={d.balance_type === "Cr" ? "green.600" : Number(d.balance_amount) > 0 ? "blue.600" : undefined}>{balanceText(d.balance_amount, d.balance_type)}</Td>
                  <Td isNumeric>{Number(d.credit_limit) > 0 ? money(d.credit_limit) : "—"}</Td>
                  <Td><UtilBar pct={utilPct(d)} w="90px" /></Td>
                  <Td isNumeric>{Number(d.overdue_amount) > 0 ? <Text color="red.500" fontWeight="700">{money(d.overdue_amount)}<Text as="span" fontSize="10px" fontWeight="400"> · {d.overdue_bills} bills</Text></Text> : <Chip tone="green">None</Chip>}</Td>
                  <Td>
                    <HStack spacing={1} justify="flex-end">
                      <Button size="xs" variant="outline" leftIcon={<MdPerson />} onClick={() => onDetails(d)}>Details</Button>
                      <Button size="xs" colorScheme="green" leftIcon={<MdAccountBalance />} onClick={() => onLedger(d)}>Ledger</Button>
                    </HStack>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </TableContainer>
      ) : <EmptyState icon={MdGrass} title="No distributors" text="Nobody chosen has a distributor in these filters." />}
      <Pager page={pg?.page || 1} totalPages={pg?.total_pages} total={pg?.total} onPage={setPage} label="distributors" />
    </>
  );
};

/* ---------------------------------------------------------------- retailers tab */
const RetailersTab = ({ sel }) => {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [applied, setApplied] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => { setPage(1); }, [sel]);
  useEffect(() => {
    let live = true;
    setLoading(true);
    API.get("team-ledgers/retailers", { params: cleanParams({ ...sel, search: applied, page, limit: 25 }) })
      .then((res) => live && setData(res.data?.data || null))
      .catch((e) => { if (live) { setData(null); toast({ title: e?.response?.data?.message || "Could not load the retailers", status: "error", duration: 3500 }); } })
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [sel, applied, page, toast]);
  const pg = data?.pagination;
  return (
    <>
      <Flex gap={2} mb={3} maxW="520px">
        <InputGroup size="sm">
          <InputLeftElement pointerEvents="none"><MdSearch /></InputLeftElement>
          <Input placeholder="Retailer, firm, phone, area" value={q} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { setApplied(q.trim()); setPage(1); } }} data-testid="tl-ret-search" />
        </InputGroup>
        <Button size="sm" colorScheme="green" onClick={() => { setApplied(q.trim()); setPage(1); }}>Search</Button>
      </Flex>
      {loading && !data ? <Center py={10}><Spinner color="green.500" /></Center> : (data?.items || []).length ? (
        <TableContainer border="1px solid var(--chakra-colors-dkbd-hdbdbdb, #e2e8f0)" borderRadius="md">
          <Table size="sm">
            <Thead bg="green.50" _dark={{ bg: "whiteAlpha.100" }}>
              <Tr><Th>Retailer</Th><Th>Contact</Th><Th>Area</Th><Th>Distributor(s)</Th><Th>Assigned to</Th><Th>Added by</Th></Tr>
            </Thead>
            <Tbody>
              {data.items.map((r) => (
                <Tr key={r.id} data-testid={`tl-ret-${r.id}`}>
                  <Td maxW="260px" whiteSpace="normal"><Text fontWeight="700" fontSize="13px">{r.firm_name || r.name}</Text>{r.firm_name && r.name ? <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)">{r.name}</Text> : null}</Td>
                  <Td fontSize="12px">{r.contact_number || "—"}</Td>
                  <Td fontSize="12px" maxW="200px" whiteSpace="normal">{[r.area, r.district, r.pincode].filter(Boolean).join(", ") || "—"}</Td>
                  <Td fontSize="12px" maxW="260px" whiteSpace="normal">{r.distributors || <Text as="span" color="var(--chakra-colors-tx-gray-600)">Not linked</Text>}</Td>
                  <Td fontSize="12px" maxW="200px" whiteSpace="normal">{r.assigned_to || "—"}</Td>
                  <Td fontSize="12px">{r.created_by_name || "—"}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </TableContainer>
      ) : <EmptyState icon={MdStorefront} title="No retailers" text="Retailers assigned to (or added by) the chosen employees appear here. Retailers have no ledger of their own." />}
      <Pager page={pg?.page || 1} totalPages={pg?.total_pages} total={pg?.total} onPage={setPage} label="retailers" />
    </>
  );
};

/* ---------------------------------------------------------------- page */
const TeamLedgers = () => {
  const team = useTeamEmployees();
  const [sel, setSel] = useState({ employee_id: "", include_team: false });
  const [details, setDetails] = useState(null);
  const [ledger, setLedger] = useState(null);
  const chosen = team.data.find((e) => String(e.id) === String(sel.employee_id));
  const closeDetails = useCallback(() => setDetails(null), []);

  return (
    <Box data-testid="team-ledgers">
      <ReportHero
        title="Team Ledgers"
        subtitle={chosen ? `${chosen.name}${chosen.job_role ? ` · ${chosen.job_role}` : ""}${sel.include_team ? " + reporting team" : ""}` : team.scope === "ALL" ? "Every employee's distributors and retailers" : "Your reporting team's distributors and retailers"}
        icon={MdGroups}
        right={chosen ? (
          <HStack spacing={2}>
            <Badge bg="whiteAlpha.300" color="white" px={2} py={1} borderRadius="md">{chosen.distributor_count} distributors</Badge>
            <Badge bg="whiteAlpha.300" color="white" px={2} py={1} borderRadius="md">{chosen.retailer_count} retailers</Badge>
          </HStack>
        ) : null}
      />
      {team.error ? <Panel><EmptyState title="Not available" text={team.error} /></Panel> : (
        <Grid templateColumns={{ base: "1fr", lg: "320px 1fr" }} gap={4} alignItems="start">
          <EmployeeList team={team} sel={sel} onSelect={setSel} />
          <Panel p={3} mb={0}>
            <Tabs colorScheme="green" variant="soft-rounded" isLazy>
              <TabList mb={3} gap={2} flexWrap="wrap">
                <Tab fontSize="13px"><HStack spacing={1}><MdStorefront /><Text>Distributors</Text></HStack></Tab>
                <Tab fontSize="13px"><HStack spacing={1}><MdGroups /><Text>Retailers</Text></HStack></Tab>
              </TabList>
              <Divider mb={3} />
              <TabPanels>
                <TabPanel p={0}><DistributorsTab sel={sel} onDetails={setDetails} onLedger={setLedger} /></TabPanel>
                <TabPanel p={0}><RetailersTab sel={sel} /></TabPanel>
              </TabPanels>
            </Tabs>
          </Panel>
        </Grid>
      )}
      <DetailsDrawer ledger={details} onClose={closeDetails} onLedger={(l) => { setDetails(null); setLedger(l); }} />
      <LedgerDrawer ledger={ledger} onClose={() => setLedger(null)} />
    </Box>
  );
};

export default TeamLedgers;
