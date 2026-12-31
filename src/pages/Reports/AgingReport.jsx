// pages/Reports/AgingReport.jsx — NEW (31 Dec 2026, Package 9): CRM Ledger Aging Report
//
// Same figures and rules as the APK Aging Report (GET /reports/aging, models/agingReport.model):
//   a bill = a sales bill with an amount still to receive; due date = bill date + the party's
//   credit days; age = days past the due date (IST):
//   Not yet due · 0–30 · 30–60 · 60+ days overdue.
// Filters: search, State, District, Designation / Reporting team / Employee (+ his team).
// Views: party-wise list (click a party for its bills) or one age group's bills across parties.
// Excel: the party-wise list and every pending bill of the current filters.
// Who sees which parties: Admin, VIEW_FINANCIAL_REPORT and VIEW_ALL_DISTRIBUTORS — every party;
// a manager — the parties of his reporting team (the server decides).
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Box, Button, Center, Drawer, DrawerBody, DrawerCloseButton, DrawerContent, DrawerHeader, DrawerOverlay, Flex, HStack,
  Input, InputGroup, InputLeftElement, SimpleGrid, Spinner, Table, TableContainer, Tbody, Td, Text, Th, Thead, Tr, useToast,
} from "@chakra-ui/react";
import { MdAccessTime, MdAccountBalanceWallet, MdErrorOutline, MdGrass, MdHourglassEmpty, MdPeople, MdSearch, MdTimerOff } from "react-icons/md";
import { FaDownload } from "react-icons/fa";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import API from "../../services/api";
import {
  Chip, EmployeeFilter, EmptyState, Field, FilterPanel, KpiTile, LocationFilter, Pager, Panel, ReportHero, SplitBar,
  cleanParams, dmy, money, moneyShort, useTeamEmployees,
} from "./reportKit";

const URL = "reports/aging";
const BUCKETS = [
  { key: "NOT_DUE", label: "Not yet due", tone: "green", icon: MdHourglassEmpty },
  { key: "D0_30", label: "0–30 days", tone: "gold", icon: MdAccessTime },
  { key: "D31_60", label: "30–60 days", tone: "orange", icon: MdTimerOff },
  { key: "D60_PLUS", label: "60+ days", tone: "red", icon: MdErrorOutline },
];
const bucketMeta = (k) => BUCKETS.find((b) => b.key === k) || BUCKETS[0];
const EMPTY = { search: "", state_id: "", district_id: "", job_role_id: "", manager_id: "", employee_id: "", include_team: false };

// manager chosen without an employee = that manager and his whole team
const toQuery = (f) => cleanParams({
  search: f.search.trim(),
  state_id: f.state_id,
  district_id: f.district_id,
  employee_id: f.employee_id || f.manager_id,
  include_team: f.employee_id ? f.include_team : !!f.manager_id,
});

const BillsTable = ({ bills, showParty }) => (
  <TableContainer border="1px solid var(--chakra-colors-dkbd-hdbdbdb, #e2e8f0)" borderRadius="md">
    <Table size="sm">
      <Thead bg="green.50" _dark={{ bg: "whiteAlpha.100" }}>
        <Tr>
          {showParty && <Th>Party</Th>}
          <Th>Bill</Th><Th>Bill date</Th><Th>Due date</Th><Th isNumeric>Overdue</Th>
          <Th isNumeric>Bill amount</Th><Th isNumeric>Received</Th><Th isNumeric>Pending</Th><Th>Age</Th>
        </Tr>
      </Thead>
      <Tbody>
        {bills.map((b) => {
          const m = bucketMeta(b.bucket);
          return (
            <Tr key={b.id} data-testid={`aging-bill-${b.id}`}>
              {showParty && <Td maxW="240px" whiteSpace="normal"><Text fontWeight="600" fontSize="13px">{b.ledger_name}</Text><Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)">{b.location}</Text></Td>}
              <Td><Text fontWeight="600">{b.bill_no || "—"}</Text>{b.reference_no && b.reference_no !== b.bill_no ? <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)">Ref {b.reference_no}</Text> : null}</Td>
              <Td>{dmy(b.bill_date)}</Td>
              <Td>{dmy(b.due_date)}<Text fontSize="10px" color="var(--chakra-colors-tx-gray-600)">{b.credit_days} credit days</Text></Td>
              <Td isNumeric fontWeight="700" color={b.days_overdue > 0 ? "red.500" : "green.600"}>{b.days_overdue > 0 ? `${b.days_overdue} d` : "—"}</Td>
              <Td isNumeric>{money(b.bill_amount)}</Td>
              <Td isNumeric>{money(b.received_amount)}</Td>
              <Td isNumeric fontWeight="700">{money(b.pending_amount)}</Td>
              <Td><Chip tone={m.tone}>{m.label}</Chip></Td>
            </Tr>
          );
        })}
      </Tbody>
    </Table>
  </TableContainer>
);

const AgingReport = () => {
  const toast = useToast();
  const team = useTeamEmployees();
  const [form, setForm] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY);
  const [bucket, setBucket] = useState(""); // "" = party-wise list
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [party, setParty] = useState(null); // { ledger_id, ledger_name } of the open drawer
  const [partyData, setPartyData] = useState(null);
  const [exporting, setExporting] = useState(false);
  const limit = 25;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await API.get(URL, { params: { ...toQuery(applied), page, limit, ...(bucket ? { bucket } : {}) } });
      setData(res.data);
    } catch (e) {
      setData(null);
      toast({ title: e?.response?.data?.message || "Could not load the aging report", status: "error", duration: 4000, isClosable: true });
    } finally {
      setLoading(false);
    }
  }, [applied, page, bucket, toast]);

  useEffect(() => { load(); }, [load]);

  // the summary tiles always show the whole filtered set (party-wise call)
  const [summary, setSummary] = useState(null);
  useEffect(() => {
    if (!bucket && data?.summary) setSummary(data.summary);
  }, [data, bucket]);
  useEffect(() => {
    if (!bucket) return;
    let live = true;
    API.get(URL, { params: { ...toQuery(applied), page: 1, limit: 1 } })
      .then((res) => live && setSummary(res.data?.summary || null))
      .catch(() => {});
    return () => { live = false; };
  }, [applied, bucket]);

  const openParty = async (p) => {
    setParty(p);
    setPartyData(null);
    try {
      const res = await API.get(URL, { params: { ledger_id: p.ledger_id } });
      setPartyData(res.data);
    } catch (e) {
      setParty(null);
      toast({ title: e?.response?.data?.message || "Could not load the party's bills", status: "error", duration: 3500 });
    }
  };

  const apply = () => { setApplied(form); setPage(1); };
  const reset = () => { setForm(EMPTY); setApplied(EMPTY); setBucket(""); setPage(1); };
  const pickBucket = (k) => { setBucket((b) => (b === k ? "" : k)); setPage(1); };

  const s = summary;
  const filterText = useMemo(() => {
    const parts = [];
    const emp = team.data.find((e) => String(e.id) === String(applied.employee_id || applied.manager_id));
    if (emp) parts.push(`${emp.name}${(applied.employee_id ? applied.include_team : true) ? " + team" : ""}`);
    if (applied.search) parts.push(`"${applied.search}"`);
    if (applied.state_id) parts.push("State filter");
    if (applied.district_id) parts.push("District filter");
    return parts.join(" · ") || (data?.scope === "ALL" ? "All parties" : "Your reporting team's parties");
  }, [applied, team.data, data]);

  const exportExcel = async () => {
    setExporting(true);
    try {
      const q = toQuery(applied);
      const parties = [];
      for (let p = 1; p < 500; p += 1) {
        const r = await API.get(URL, { params: { ...q, page: p, limit: 100 } });
        parties.push(...(r.data?.parties || []));
        if (p >= (r.data?.pagination?.total_pages || 1)) break;
      }
      const bills = [];
      for (const b of BUCKETS) {
        for (let p = 1; p < 500; p += 1) {
          const r = await API.get(URL, { params: { ...q, bucket: b.key, page: p, limit: 100 } });
          bills.push(...(r.data?.bills || []));
          if (p >= (r.data?.pagination?.total_pages || 1)) break;
        }
      }
      const wb = new ExcelJS.Workbook();
      const head = (ws, cols) => {
        ws.addRow(["Ledger Aging Report"]).font = { bold: true, size: 14 };
        ws.addRow([`As on ${dmy(data?.as_on)}`, filterText]);
        ws.addRow([]);
        const h = ws.addRow(cols);
        h.font = { bold: true, color: { argb: "FFFFFFFF" } };
        h.eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF186B45" } }; });
      };
      const ws = wb.addWorksheet("Party-wise");
      head(ws, ["Party", "Location", "Officer", "Outstanding", "Not yet due", "0-30 days", "30-60 days", "60+ days", "Overdue", "Oldest overdue (days)", "Bills"]);
      parties.forEach((x) => ws.addRow([x.ledger_name, x.location, x.officer_name, x.total_outstanding, x.buckets.NOT_DUE.amount, x.buckets.D0_30.amount, x.buckets.D31_60.amount, x.buckets.D60_PLUS.amount, x.total_overdue, x.oldest_days_overdue, x.total_bills]));
      if (s) {
        const t = ws.addRow(["Total", "", "", s.total_outstanding, s.buckets.NOT_DUE.amount, s.buckets.D0_30.amount, s.buckets.D31_60.amount, s.buckets.D60_PLUS.amount, s.total_overdue, "", s.total_bills]);
        t.font = { bold: true };
      }
      ws.columns.forEach((c, i) => { c.width = i === 0 ? 38 : 15; if (i >= 3 && i <= 8) c.numFmt = "#,##0.00"; });
      const wb2 = wb.addWorksheet("Bills");
      head(wb2, ["Party", "Location", "Officer", "Bill", "Reference", "Bill date", "Credit days", "Due date", "Days overdue", "Bill amount", "Received", "Pending", "Age group"]);
      bills.forEach((b) => wb2.addRow([b.ledger_name, b.location, b.officer_name, b.bill_no, b.reference_no, dmy(b.bill_date), b.credit_days, dmy(b.due_date), b.days_overdue, b.bill_amount, b.received_amount, b.pending_amount, bucketMeta(b.bucket).label]));
      wb2.columns.forEach((c, i) => { c.width = i === 0 ? 38 : 14; if (i >= 9 && i <= 11) c.numFmt = "#,##0.00"; });
      const buf = await wb.xlsx.writeBuffer();
      saveAs(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `Aging_Report_${data?.as_on || ""}.xlsx`);
    } catch (e) {
      toast({ title: "Could not export the report", description: e?.response?.data?.message || e.message, status: "error", duration: 3500 });
    } finally {
      setExporting(false);
    }
  };

  const overduePct = s && s.total_outstanding > 0 ? (s.total_overdue / s.total_outstanding) * 100 : 0;
  const pg = data?.pagination;

  return (
    <Box data-testid="aging-report">
      <ReportHero
        title="Ledger Aging Report"
        subtitle={`Outstanding and overdue bills · as on ${dmy(data?.as_on)} · ${filterText}`}
        icon={MdGrass}
        right={(
          <Button size="sm" leftIcon={<FaDownload />} bg="#EFB431" color="#0E2F21" _hover={{ bg: "#F6C65B" }} onClick={exportExcel} isLoading={exporting} data-testid="aging-export">
            Export Excel
          </Button>
        )}
      />

      <FilterPanel onApply={apply} onReset={reset} busy={loading} columns={{ base: 1, sm: 2, lg: 3, xl: 6 }}>
        <Field label="Search">
          <InputGroup size="sm">
            <InputLeftElement pointerEvents="none"><MdSearch /></InputLeftElement>
            <Input placeholder="Party, place, bill no." value={form.search} onChange={(e) => setForm((f) => ({ ...f, search: e.target.value }))}
              onKeyDown={(e) => e.key === "Enter" && apply()} data-testid="aging-search" />
          </InputGroup>
        </Field>
        <LocationFilter value={form} onChange={(v) => setForm((f) => ({ ...f, ...v }))} />
        <EmployeeFilter team={team} value={form} onChange={(v) => setForm((f) => ({ ...f, ...v }))} />
      </FilterPanel>

      <SimpleGrid columns={{ base: 1, sm: 2, lg: 3, xl: 6 }} spacing={3} mb={3}>
        <KpiTile label="Total outstanding" value={s ? moneyShort(s.total_outstanding) : "—"} sub={s ? `${s.total_bills} bills · ${s.parties ?? "—"} parties` : ""} icon={MdAccountBalanceWallet} tone="teal" loading={!s && loading} onClick={() => { setBucket(""); setPage(1); }} active={!bucket} testId="kpi-outstanding" />
        <KpiTile label="Total overdue" value={s ? moneyShort(s.total_overdue) : "—"} sub={s ? `${s.overdue_bills} bills · ${overduePct.toFixed(1)}% of outstanding` : ""} icon={MdPeople} tone="red" loading={!s && loading} testId="kpi-overdue" />
        {BUCKETS.map((b) => (
          <KpiTile key={b.key} label={b.label} value={s ? moneyShort(s.buckets[b.key].amount) : "—"} sub={s ? `${s.buckets[b.key].bills} bills · click to list` : ""}
            icon={b.icon} tone={b.tone} loading={!s && loading} onClick={() => pickBucket(b.key)} active={bucket === b.key} testId={`kpi-${b.key}`} />
        ))}
      </SimpleGrid>

      {s && (
        <Panel p={3}>
          <Flex justify="space-between" mb={2} fontSize="12px" color="var(--chakra-colors-tx-gray-600)" flexWrap="wrap" gap={2}>
            <Text fontWeight="700">Where the money is</Text>
            <HStack spacing={3} flexWrap="wrap">
              {BUCKETS.map((b) => <HStack key={b.key} spacing={1}><Box w="10px" h="10px" borderRadius="2px" bg={b.tone === "gold" ? "#D69E2E" : b.tone === "green" ? "#2F855A" : b.tone === "orange" ? "#DD6B20" : "#C53030"} /><Text>{b.label}</Text></HStack>)}
            </HStack>
          </Flex>
          <SplitBar parts={BUCKETS.map((b) => ({ key: b.key, label: b.label, tone: b.tone, value: s.buckets[b.key].amount }))} />
        </Panel>
      )}

      <Panel
        title={bucket ? `${bucketMeta(bucket).label} — bills` : "Party-wise aging"}
        right={bucket ? <Button size="xs" variant="outline" onClick={() => { setBucket(""); setPage(1); }}>Back to party-wise</Button> : <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)">Most overdue first · click a party for its bills</Text>}
      >
        {loading && !data ? (
          <Center py={10}><Spinner color="green.500" /></Center>
        ) : bucket ? (
          (data?.bills || []).length ? <BillsTable bills={data.bills} showParty /> : <EmptyState icon={MdGrass} title="No bills in this age group" />
        ) : (data?.parties || []).length ? (
          <TableContainer border="1px solid var(--chakra-colors-dkbd-hdbdbdb, #e2e8f0)" borderRadius="md">
            <Table size="sm">
              <Thead bg="green.50" _dark={{ bg: "whiteAlpha.100" }}>
                <Tr>
                  <Th>Party</Th><Th>Officer</Th><Th isNumeric>Outstanding</Th>
                  {BUCKETS.map((b) => <Th key={b.key} isNumeric>{b.label}</Th>)}
                  <Th isNumeric>Oldest</Th><Th />
                </Tr>
              </Thead>
              <Tbody>
                {data.parties.map((p) => (
                  <Tr key={p.ledger_id} _hover={{ bg: "green.50", _dark: { bg: "whiteAlpha.50" } }} cursor="pointer" onClick={() => openParty(p)} data-testid={`aging-party-${p.ledger_id}`}>
                    <Td maxW="280px" whiteSpace="normal">
                      <Text fontWeight="700" fontSize="13px">{p.ledger_name}</Text>
                      <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)">{p.location || "—"} · {p.total_bills} bills</Text>
                    </Td>
                    <Td fontSize="12px">{p.officer_name || "—"}</Td>
                    <Td isNumeric fontWeight="700">{money(p.total_outstanding)}</Td>
                    {BUCKETS.map((b) => (
                      <Td key={b.key} isNumeric color={p.buckets[b.key].amount > 0 ? (b.key === "NOT_DUE" ? "green.600" : b.key === "D60_PLUS" ? "red.600" : b.key === "D31_60" ? "orange.600" : "yellow.700") : "var(--chakra-colors-tx-gray-600)"}>
                        {p.buckets[b.key].amount > 0 ? money(p.buckets[b.key].amount) : "—"}
                      </Td>
                    ))}
                    <Td isNumeric>{p.oldest_days_overdue > 0 ? <Chip tone={p.oldest_days_overdue > 60 ? "red" : p.oldest_days_overdue > 30 ? "orange" : "gold"}>{p.oldest_days_overdue} d</Chip> : <Chip tone="green">On time</Chip>}</Td>
                    <Td><Button size="xs" variant="ghost" colorScheme="green">Bills</Button></Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </TableContainer>
        ) : (
          <EmptyState icon={MdGrass} title="Nothing pending" text="No party in these filters has a bill left to receive." />
        )}
        <Pager page={pg?.page || 1} totalPages={pg?.total_pages} total={pg?.total} onPage={setPage} label={bucket ? "bills" : "parties"} />
      </Panel>

      <Drawer isOpen={!!party} placement="right" size="xl" onClose={() => setParty(null)}>
        <DrawerOverlay />
        <DrawerContent>
          <DrawerCloseButton color="white" />
          <DrawerHeader bgGradient="linear(120deg, #0E2F21, #186B45)" color="white">
            <Text fontSize="16px">{party?.ledger_name}</Text>
            <Text fontSize="12px" fontWeight="400" color="whiteAlpha.800">{party?.location || ""}{partyData?.party?.officer_name ? ` · Officer: ${partyData.party.officer_name}` : ""}</Text>
          </DrawerHeader>
          <DrawerBody py={4}>
            {!partyData ? <Center py={10}><Spinner color="green.500" /></Center> : (
              <>
                <SimpleGrid columns={{ base: 2, md: 3 }} spacing={3} mb={4}>
                  <KpiTile label="Outstanding" value={money(partyData.summary.total_outstanding)} sub={`${partyData.summary.total_bills} bills`} tone="teal" />
                  <KpiTile label="Overdue" value={money(partyData.summary.total_overdue)} sub={`${partyData.summary.overdue_bills} bills`} tone="red" />
                  {BUCKETS.map((b) => <KpiTile key={b.key} label={b.label} value={money(partyData.summary.buckets[b.key].amount)} tone={b.tone} />)}
                </SimpleGrid>
                {(partyData.bills || []).length ? <BillsTable bills={partyData.bills} /> : <EmptyState title="No pending bills" />}
              </>
            )}
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </Box>
  );
};

export default AgingReport;
