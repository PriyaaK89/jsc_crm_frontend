// pages/Reports/DistributorCreditReport.jsx — NEW (31 Dec 2026): Distributor Credit Report
//
// Filters
//   Report Type  : All · State-wise · District-wise · Area-wise · Territory-wise · Employee-wise
//   Credit Amount: Credit Limit (set on the ledger) or Outstanding (owed now) — from / to
//   Credit Days  : Credit Period (set on the ledger) or Overdue Days (oldest bill past due) — from / to
//   Show         : all · over limit · overdue · within limit;  search
// A grouped report lists the groups with their totals; click a group to see its distributors.
// Excel: the summary, the groups and every distributor of the current filters.
// Data: GET /reports/distributor-credit (VIEW_FINANCIAL_REPORT).
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Badge, Box, Button, Center, Flex, FormControl, FormLabel, HStack, Input, Select, SimpleGrid, Spinner,
  Stat, StatLabel, StatNumber, StatHelpText, Table, TableContainer, Tbody, Td, Text, Th, Thead, Tr, Tooltip, useToast,
} from "@chakra-ui/react";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import API from "../../services/api";
// NEW (31 Dec 2026, Package 9): modern layout pieces
import { InputGroup, InputLeftElement } from "@chakra-ui/react";
import { MdAccountBalanceWallet, MdCheckCircle, MdCreditCard, MdErrorOutline, MdGrass, MdSearch, MdStorefront, MdTimerOff } from "react-icons/md";
import { FaDownload } from "react-icons/fa";
import { Chip, EmptyState, Field, FilterPanel, KpiTile, Pager, Panel, ReportHero, SplitBar, UtilBar, dmy, moneyShort } from "./reportKit";

const URL = "reports/distributor-credit";
const TYPES = [
  { value: "ALL", label: "All distributors" },
  { value: "STATE", label: "State-wise" },
  { value: "DISTRICT", label: "District-wise" },
  { value: "AREA", label: "Area-wise" },
  { value: "TERRITORY", label: "Territory-wise" },
  { value: "EMPLOYEE", label: "Employee-wise" },
];
const GROUP_TITLE = { STATE: "State", DISTRICT: "District", AREA: "Area", TERRITORY: "Territory", EMPLOYEE: "Employee" };
const emptyFilters = {
  report_type: "ALL", amount_basis: "LIMIT", min_amount: "", max_amount: "",
  days_basis: "PERIOD", min_days: "", max_days: "", show: "ALL", search: "", sort: "outstanding",
};

const money = (v) => (v === null || v === undefined ? "—" : `₹${Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const pct = (v) => (v === null || v === undefined ? "—" : `${Number(v).toFixed(1)}%`);
const params = (f, extra = {}) => {
  const p = { ...extra };
  Object.entries(f).forEach(([k, v]) => { if (v !== "" && v !== null && v !== undefined) p[k] = v; });
  return p;
};
const colorOf = (p) => (p.over_limit ? "red" : p.utilization_pct !== null && p.utilization_pct >= 80 ? "orange" : "green");

const SummaryCard = ({ label, value, help, color }) => (
  <Stat bg="surface.card" border="1px solid" borderColor="gray.200" borderRadius="md" px={3} py={2}>
    <StatLabel fontSize="11px" color="text.muted">{label}</StatLabel>
    <StatNumber fontSize="16px" color={color}>{value}</StatNumber>
    {help && <StatHelpText fontSize="10px" mb={0}>{help}</StatHelpText>}
  </Stat>
);

const DistributorCreditReport = () => {
  const toast = useToast();
  const [form, setForm] = useState(emptyFilters);   // what is typed
  const [applied, setApplied] = useState(emptyFilters); // what is shown
  const [group, setGroup] = useState(null);          // { key, label } of the opened group
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const limit = 25;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await API.get(URL, { params: params(applied, { page, limit, ...(group ? { group_key: group.key } : {}) }) });
      setData(res.data);
    } catch (e) {
      toast({ title: e?.response?.data?.message || "Could not load the report", status: "error", duration: 4000, isClosable: true });
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [applied, page, group, toast]);

  useEffect(() => { load(); }, [load]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const apply = () => { setApplied(form); setGroup(null); setPage(1); };
  const reset = () => { setForm(emptyFilters); setApplied(emptyFilters); setGroup(null); setPage(1); };
  const grouped = applied.report_type !== "ALL";
  const s = data?.summary;
  const pg = data?.pagination;
  const showParties = !grouped || group;

  const filterText = useMemo(() => {
    const parts = [TYPES.find((t) => t.value === applied.report_type)?.label];
    if (applied.min_amount || applied.max_amount) parts.push(`${applied.amount_basis === "OUTSTANDING" ? "Outstanding" : "Credit limit"} ${applied.min_amount || 0} – ${applied.max_amount || "any"}`);
    if (applied.min_days || applied.max_days) parts.push(`${applied.days_basis === "OVERDUE" ? "Overdue days" : "Credit period"} ${applied.min_days || 0} – ${applied.max_days || "any"}`);
    if (applied.show !== "ALL") parts.push({ OVER_LIMIT: "Over limit", OVERDUE: "Overdue", WITHIN_LIMIT: "Within limit" }[applied.show]);
    if (applied.search) parts.push(`"${applied.search}"`);
    return parts.join(" · ");
  }, [applied]);

  const exportExcel = async () => {
    setExporting(true);
    try {
      const res = await API.get(URL, { params: params(applied, { limit: "all" }) });
      const d = res.data;
      const wb = new ExcelJS.Workbook();
      const head = (ws, cols) => {
        ws.addRow(["Distributor Credit Report"]).font = { bold: true, size: 14 };
        ws.addRow([`As on ${d.as_on}`, filterText]);
        ws.addRow([]);
        const h = ws.addRow(cols);
        h.font = { bold: true, color: { argb: "FFFFFFFF" } };
        h.eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F9190" } }; });
      };
      if (d.groups) {
        const g = wb.addWorksheet(`${GROUP_TITLE[d.report_type]}-wise`);
        head(g, [GROUP_TITLE[d.report_type], "Distributors", "Credit Limit", "Outstanding", "Available Credit", "Utilization %", "Overdue Amount", "Max Overdue Days", "Over Limit", "Overdue Parties"]);
        d.groups.forEach((x) => g.addRow([x.label, x.parties, x.credit_limit, x.outstanding, x.available_credit, x.utilization_pct, x.overdue_amount, x.max_overdue_days, x.over_limit, x.overdue_parties]));
        g.columns.forEach((c, i) => { c.width = i === 0 ? 28 : 16; });
      }
      const ws = wb.addWorksheet("Distributors");
      head(ws, ["Distributor", "State", "District", "Area", "Territory", "Employee", "Credit Limit", "Credit Period (days)", "Outstanding", "Available Credit", "Utilization %", "Overdue Amount", "Overdue Days", "Overdue Bills", "Over Limit"]);
      d.parties.forEach((p) => ws.addRow([p.ledger_name, p.state, p.district, p.area, p.territory, p.employee, p.credit_limit, p.credit_days, p.outstanding, p.available_credit, p.utilization_pct, p.overdue_amount, p.overdue_days, p.overdue_bills, p.over_limit ? "Yes" : "No"]));
      const t = ws.addRow(["Total", "", "", "", "", "", d.summary.credit_limit, "", d.summary.outstanding, d.summary.available_credit, d.summary.utilization_pct, d.summary.overdue_amount, d.summary.max_overdue_days, "", d.summary.over_limit]);
      t.font = { bold: true };
      ws.columns.forEach((c, i) => { c.width = i === 0 ? 32 : 15; });
      wb.worksheets.forEach((w) => w.eachRow((row, n) => { if (n > 4) row.eachCell((c) => { if (typeof c.value === "number") c.numFmt = "#,##0.00"; }); }));
      const buf = await wb.xlsx.writeBuffer();
      saveAs(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `Distributor_Credit_Report_${d.as_on}.xlsx`);
    } catch (e) {
      toast({ title: "Could not export the report", description: e?.response?.data?.message || "", status: "error", duration: 4000, isClosable: true });
    } finally {
      setExporting(false);
    }
  };

  // CHANGED (31 Dec 2026, Package 9): the original layout, kept as the "Classic view"
  const renderClassic = () => (
    <Box>
      {/* ── Filters ── */}
      <Box border="1px solid" borderColor="gray.200" borderRadius="md" p={3} mb={4}>
        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={3}>
          <FormControl>
            <FormLabel fontSize="12px" mb={1}>Report Type</FormLabel>
            <Select size="sm" value={form.report_type} onChange={set("report_type")}>
              {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </FormControl>
          <FormControl>
            <FormLabel fontSize="12px" mb={1}>Credit Amount</FormLabel>
            <HStack spacing={1}>
              <Select size="sm" value={form.amount_basis} onChange={set("amount_basis")} maxW="140px">
                <option value="LIMIT">Credit Limit</option>
                <option value="OUTSTANDING">Outstanding</option>
              </Select>
              <Input size="sm" type="number" placeholder="From ₹" value={form.min_amount} onChange={set("min_amount")} />
              <Input size="sm" type="number" placeholder="To ₹" value={form.max_amount} onChange={set("max_amount")} />
            </HStack>
          </FormControl>
          <FormControl>
            <FormLabel fontSize="12px" mb={1}>Credit Days</FormLabel>
            <HStack spacing={1}>
              <Select size="sm" value={form.days_basis} onChange={set("days_basis")} maxW="140px">
                <option value="PERIOD">Credit Period</option>
                <option value="OVERDUE">Overdue Days</option>
              </Select>
              <Input size="sm" type="number" placeholder="From" value={form.min_days} onChange={set("min_days")} />
              <Input size="sm" type="number" placeholder="To" value={form.max_days} onChange={set("max_days")} />
            </HStack>
          </FormControl>
          <FormControl>
            <FormLabel fontSize="12px" mb={1}>Show</FormLabel>
            <Select size="sm" value={form.show} onChange={set("show")}>
              <option value="ALL">All distributors</option>
              <option value="OVER_LIMIT">Over credit limit</option>
              <option value="OVERDUE">With overdue bills</option>
              <option value="WITHIN_LIMIT">Within credit limit</option>
            </Select>
          </FormControl>
          <FormControl>
            <FormLabel fontSize="12px" mb={1}>Search</FormLabel>
            <Input size="sm" placeholder="Distributor, place, employee, phone" value={form.search} onChange={set("search")} onKeyDown={(e) => e.key === "Enter" && apply()} />
          </FormControl>
          <FormControl>
            <FormLabel fontSize="12px" mb={1}>Sort by</FormLabel>
            <Select size="sm" value={form.sort} onChange={set("sort")}>
              <option value="outstanding">Outstanding (highest first)</option>
              <option value="overdue">Overdue amount</option>
              <option value="overdue_days">Overdue days</option>
              <option value="utilization">Limit used %</option>
              <option value="credit_limit">Credit limit</option>
              <option value="name">Name</option>
            </Select>
          </FormControl>
        </SimpleGrid>
        <Flex mt={3} gap={2} justify="flex-end" flexWrap="wrap">
          <Button size="sm" variant="outline" onClick={reset}>Reset</Button>
          <Button size="sm" colorScheme="teal" onClick={apply} isLoading={loading}>Apply</Button>
          <Button size="sm" colorScheme="green" variant="outline" onClick={exportExcel} isLoading={exporting} isDisabled={!data}>Excel</Button>
        </Flex>
      </Box>

      {/* ── Summary ── */}
      {s && (
        <SimpleGrid columns={{ base: 2, md: 3, lg: 6 }} spacing={2} mb={4}>
          <SummaryCard label="Distributors" value={s.parties} help={filterText} />
          <SummaryCard label="Credit Limit" value={money(s.credit_limit)} />
          <SummaryCard label="Outstanding" value={money(s.outstanding)} help={`${pct(s.utilization_pct)} of limit used`} />
          <SummaryCard label="Available Credit" value={money(s.available_credit)} />
          <SummaryCard label="Overdue" value={money(s.overdue_amount)} help={`${s.overdue_parties} distributors · oldest ${s.max_overdue_days} days`} color={s.overdue_amount > 0 ? "red.600" : undefined} />
          <SummaryCard label="Over Limit" value={s.over_limit} help="distributors above their credit limit" color={s.over_limit > 0 ? "red.600" : undefined} />
        </SimpleGrid>
      )}

      {loading && <Center py={6}><Spinner /></Center>}

      {/* ── Groups ── */}
      {!loading && grouped && !group && data?.groups && (
        <TableContainer border="1px solid" borderColor="gray.200" borderRadius="md">
          <Table size="sm">
            <Thead bg="gray.50">
              <Tr>
                <Th>{GROUP_TITLE[applied.report_type]}</Th><Th isNumeric>Distributors</Th><Th isNumeric>Credit Limit</Th>
                <Th isNumeric>Outstanding</Th><Th isNumeric>Available</Th><Th isNumeric>Used %</Th>
                <Th isNumeric>Overdue</Th><Th isNumeric>Max Overdue Days</Th><Th isNumeric>Over Limit</Th>
              </Tr>
            </Thead>
            <Tbody>
              {data.groups.length === 0 && <Tr><Td colSpan={9}><Center py={4} fontSize="13px">No distributors match these filters.</Center></Td></Tr>}
              {data.groups.map((g) => (
                <Tr key={g.key || "none"} _hover={{ bg: "gray.50", cursor: "pointer" }} onClick={() => { setGroup({ key: g.key, label: g.label }); setPage(1); }}>
                  <Td fontWeight="600" color="teal.700">{g.label}</Td>
                  <Td isNumeric>{g.parties}</Td>
                  <Td isNumeric>{money(g.credit_limit)}</Td>
                  <Td isNumeric fontWeight="600">{money(g.outstanding)}</Td>
                  <Td isNumeric>{money(g.available_credit)}</Td>
                  <Td isNumeric>{pct(g.utilization_pct)}</Td>
                  <Td isNumeric color={g.overdue_amount > 0 ? "red.600" : undefined}>{money(g.overdue_amount)}</Td>
                  <Td isNumeric>{g.max_overdue_days || "—"}</Td>
                  <Td isNumeric>{g.over_limit ? <Badge colorScheme="red">{g.over_limit}</Badge> : "—"}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </TableContainer>
      )}

      {/* ── Distributors ── */}
      {!loading && showParties && data && (
        <>
          {group && (
            <Flex align="center" gap={2} mb={2}>
              <Button size="xs" variant="outline" onClick={() => { setGroup(null); setPage(1); }}>← All {GROUP_TITLE[applied.report_type].toLowerCase()}s</Button>
              <Text fontSize="13px" fontWeight="600">{GROUP_TITLE[applied.report_type]}: {group.label}</Text>
            </Flex>
          )}
          <TableContainer border="1px solid" borderColor="gray.200" borderRadius="md">
            <Table size="sm">
              <Thead bg="gray.50">
                <Tr>
                  <Th>Distributor</Th><Th>Place</Th><Th>Employee</Th>
                  <Th isNumeric>Credit Limit</Th><Th isNumeric>Credit Period</Th><Th isNumeric>Outstanding</Th>
                  <Th isNumeric>Available</Th><Th isNumeric>Used %</Th><Th isNumeric>Overdue</Th><Th isNumeric>Overdue Days</Th>
                </Tr>
              </Thead>
              <Tbody>
                {data.parties.length === 0 && <Tr><Td colSpan={10}><Center py={4} fontSize="13px">No distributors match these filters.</Center></Td></Tr>}
                {data.parties.map((p) => (
                  <Tr key={p.ledger_id}>
                    <Td>
                      <Text fontWeight="600" fontSize="13px">{p.ledger_name}</Text>
                      {p.contact && <Text fontSize="11px" color="text.muted">{p.contact}</Text>}
                    </Td>
                    <Td fontSize="12px">
                      {[p.area, p.district, p.state].filter(Boolean).join(", ") || "—"}
                      {p.territory && <Text fontSize="11px" color="text.muted">Territory: {p.territory}</Text>}
                    </Td>
                    <Td fontSize="12px">{p.employee || "—"}</Td>
                    <Td isNumeric>{p.credit_limit > 0 ? money(p.credit_limit) : <Text as="span" color="text.muted">no limit</Text>}</Td>
                    <Td isNumeric>{p.credit_days ? `${p.credit_days} days` : "—"}</Td>
                    <Td isNumeric fontWeight="600">{money(p.outstanding)}</Td>
                    <Td isNumeric>{p.available_credit === null ? "—" : money(p.available_credit)}</Td>
                    <Td isNumeric>
                      {p.utilization_pct === null ? "—" : (
                        <Tooltip label={p.over_limit ? "Above the credit limit" : "Share of the credit limit in use"}>
                          <Badge colorScheme={colorOf(p)}>{pct(p.utilization_pct)}</Badge>
                        </Tooltip>
                      )}
                    </Td>
                    <Td isNumeric color={p.overdue_amount > 0 ? "red.600" : undefined}>{p.overdue_amount > 0 ? money(p.overdue_amount) : "—"}</Td>
                    <Td isNumeric>{p.overdue_days > 0 ? <Badge colorScheme={p.overdue_days > 60 ? "red" : p.overdue_days > 30 ? "orange" : "yellow"}>{p.overdue_days} days</Badge> : "—"}</Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </TableContainer>
          {pg && pg.total_pages > 1 && (
            <Flex justify="space-between" align="center" mt={3}>
              <Text fontSize="12px" color="text.muted">Page {pg.page} of {pg.total_pages} · {pg.total} distributors</Text>
              <HStack>
                <Button size="xs" onClick={() => setPage((p) => Math.max(1, p - 1))} isDisabled={pg.page <= 1}>Previous</Button>
                <Button size="xs" onClick={() => setPage((p) => Math.min(pg.total_pages, p + 1))} isDisabled={pg.page >= pg.total_pages}>Next</Button>
              </HStack>
            </Flex>
          )}
        </>
      )}
      {data && <Text fontSize="11px" color="text.muted" mt={3}>As on {data.as_on}. Outstanding = current balance (Dr). Overdue = pending bills past their due date (bill date + credit period), as in the Aging Report.</Text>}
    </Box>
  );

  // NEW (31 Dec 2026, Package 9): modern layout — same filters, data and Excel as before.
  // "Classic view" switches back to the original tables (renderClassic above).
  const [classic, setClassic] = useState(() => {
    try { return localStorage.getItem("dcr_view") === "classic"; } catch (e) { return false; }
  });
  const toggleView = () => setClassic((v) => {
    try { localStorage.setItem("dcr_view", v ? "modern" : "classic"); } catch (e) { /* browser storage not available */ }
    return !v;
  });
  if (classic) {
    return (
      <Box>
        <Flex justify="flex-end" mb={2}><Button size="xs" variant="outline" colorScheme="green" onClick={toggleView}>Modern view</Button></Flex>
        {renderClassic()}
      </Box>
    );
  }

  const typeTabs = TYPES.map((t) => (
    <Button key={t.value} size="sm" borderRadius="full" variant={form.report_type === t.value ? "solid" : "outline"} colorScheme="green"
      onClick={() => { const next = { ...form, report_type: t.value }; setForm(next); setApplied(next); setGroup(null); setPage(1); }}
      data-testid={`dcr-type-${t.value}`}>
      {t.label}
    </Button>
  ));

  return (
    <Box data-testid="dcr-modern">
      <ReportHero
        title="Distributor Credit Report"
        subtitle={`Credit limits, outstanding and overdue · ${data ? `as on ${dmy(data.as_on)}` : "loading…"} · ${filterText}`}
        icon={MdGrass}
        right={(
          <>
            <Button size="sm" leftIcon={<FaDownload />} bg="#EFB431" color="#0E2F21" _hover={{ bg: "#F6C65B" }} onClick={exportExcel} isLoading={exporting} isDisabled={!data}>
              Export Excel
            </Button>
            <Button size="sm" variant="outline" color="white" borderColor="whiteAlpha.600" _hover={{ bg: "whiteAlpha.200" }} onClick={toggleView}>Classic view</Button>
          </>
        )}
      />

      <HStack spacing={2} mb={3} flexWrap="wrap" rowGap={2}>{typeTabs}</HStack>

      <FilterPanel onApply={apply} onReset={reset} busy={loading} columns={{ base: 1, md: 2, xl: 5 }}>
        <Field label="Credit amount">
          <HStack spacing={1}>
            <Select size="sm" value={form.amount_basis} onChange={set("amount_basis")} maxW="130px">
              <option value="LIMIT">Credit Limit</option>
              <option value="OUTSTANDING">Outstanding</option>
            </Select>
            <Input size="sm" type="number" placeholder="From ₹" value={form.min_amount} onChange={set("min_amount")} />
            <Input size="sm" type="number" placeholder="To ₹" value={form.max_amount} onChange={set("max_amount")} />
          </HStack>
        </Field>
        <Field label="Credit days">
          <HStack spacing={1}>
            <Select size="sm" value={form.days_basis} onChange={set("days_basis")} maxW="130px">
              <option value="PERIOD">Credit Period</option>
              <option value="OVERDUE">Overdue Days</option>
            </Select>
            <Input size="sm" type="number" placeholder="From" value={form.min_days} onChange={set("min_days")} />
            <Input size="sm" type="number" placeholder="To" value={form.max_days} onChange={set("max_days")} />
          </HStack>
        </Field>
        <Field label="Show">
          <Select size="sm" value={form.show} onChange={set("show")}>
            <option value="ALL">All distributors</option>
            <option value="OVER_LIMIT">Over credit limit</option>
            <option value="OVERDUE">With overdue bills</option>
            <option value="WITHIN_LIMIT">Within credit limit</option>
          </Select>
        </Field>
        <Field label="Sort by">
          <Select size="sm" value={form.sort} onChange={set("sort")}>
            <option value="outstanding">Outstanding (highest first)</option>
            <option value="overdue">Overdue amount</option>
            <option value="overdue_days">Overdue days</option>
            <option value="utilization">Limit used %</option>
            <option value="credit_limit">Credit limit</option>
            <option value="name">Name</option>
          </Select>
        </Field>
        <Field label="Search">
          <InputGroup size="sm">
            <InputLeftElement pointerEvents="none"><MdSearch /></InputLeftElement>
            <Input placeholder="Distributor, place, employee, phone" value={form.search} onChange={set("search")} onKeyDown={(e) => e.key === "Enter" && apply()} />
          </InputGroup>
        </Field>
      </FilterPanel>

      <SimpleGrid columns={{ base: 2, md: 3, xl: 6 }} spacing={3} mb={4}>
        <KpiTile label="Distributors" value={s ? s.parties : "—"} sub={s ? `${s.over_limit} over limit` : ""} icon={MdStorefront} tone="teal" loading={!s && loading} />
        <KpiTile label="Credit limit" value={s ? moneyShort(s.credit_limit) : "—"} sub="Total sanctioned" icon={MdCreditCard} tone="blue" loading={!s && loading} />
        <KpiTile label="Outstanding" value={s ? moneyShort(s.outstanding) : "—"} sub={s ? `${pct(s.utilization_pct)} of limit used` : ""} icon={MdAccountBalanceWallet} tone="gold" loading={!s && loading} />
        <KpiTile label="Available credit" value={s ? moneyShort(s.available_credit) : "—"} sub="Limit still free" icon={MdCheckCircle} tone="green" loading={!s && loading} />
        <KpiTile label="Overdue" value={s ? moneyShort(s.overdue_amount) : "—"} sub={s ? `${s.overdue_parties} distributors · oldest ${s.max_overdue_days} d` : ""} icon={MdTimerOff} tone="red" loading={!s && loading}
          onClick={() => { const next = { ...form, show: "OVERDUE" }; setForm(next); setApplied(next); setGroup(null); setPage(1); }} active={applied.show === "OVERDUE"} />
        <KpiTile label="Over limit" value={s ? s.over_limit : "—"} sub="Above their credit limit" icon={MdErrorOutline} tone="orange" loading={!s && loading}
          onClick={() => { const next = { ...form, show: "OVER_LIMIT" }; setForm(next); setApplied(next); setGroup(null); setPage(1); }} active={applied.show === "OVER_LIMIT"} />
      </SimpleGrid>

      {s && Number(s.credit_limit) > 0 && (
        <Panel p={3}>
          <Flex justify="space-between" fontSize="12px" mb={2} color="var(--chakra-colors-tx-gray-600)" flexWrap="wrap" gap={2}>
            <Text fontWeight="700">Credit limit in use</Text>
            <Text>{money(s.outstanding)} of {money(s.credit_limit)}</Text>
          </Flex>
          <SplitBar h="14px" parts={[
            { key: "used", label: "Outstanding", tone: Number(s.utilization_pct) > 100 ? "red" : Number(s.utilization_pct) >= 80 ? "orange" : "gold", value: Math.min(Number(s.outstanding) || 0, Number(s.credit_limit) || 0) },
            { key: "free", label: "Available", tone: "green", value: Math.max(Number(s.available_credit) || 0, 0) },
          ]} />
        </Panel>
      )}

      {/* groups */}
      {grouped && !group && (
        <Panel title={`${GROUP_TITLE[applied.report_type]}-wise`} right={<Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)">Click a {GROUP_TITLE[applied.report_type].toLowerCase()} to see its distributors</Text>}>
          {loading && !data ? <Center py={8}><Spinner color="green.500" /></Center> : (data?.groups || []).length ? (
            <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} spacing={3}>
              {data.groups.map((g) => {
                const used = g.utilization_pct;
                return (
                  <Box key={g.key || "none"} as="button" type="button" textAlign="left" p={3} borderRadius="lg" border="1px solid var(--chakra-colors-dkbd-hdbdbdb, #e2e8f0)"
                    bg="surface.card" _hover={{ boxShadow: "md", borderColor: "green.300" }} transition="all .15s"
                    onClick={() => { setGroup({ key: g.key, label: g.label }); setPage(1); }} data-testid={`dcr-group-${g.key || "none"}`}>
                    <Flex justify="space-between" align="flex-start" mb={2} gap={2}>
                      <Box minW={0}>
                        <Text fontWeight="800" fontSize="14px" noOfLines={1}>{g.label}</Text>
                        <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)">{g.parties} distributors{g.over_limit ? ` · ${g.over_limit} over limit` : ""}</Text>
                      </Box>
                      {g.overdue_amount > 0 ? <Chip tone="red">Overdue {moneyShort(g.overdue_amount)}</Chip> : <Chip tone="green">No overdue</Chip>}
                    </Flex>
                    <SimpleGrid columns={3} spacing={2} fontSize="12px" mb={2}>
                      <Box><Text color="var(--chakra-colors-tx-gray-600)" fontSize="10px">LIMIT</Text><Text fontWeight="700">{moneyShort(g.credit_limit)}</Text></Box>
                      <Box><Text color="var(--chakra-colors-tx-gray-600)" fontSize="10px">OUTSTANDING</Text><Text fontWeight="700">{moneyShort(g.outstanding)}</Text></Box>
                      <Box><Text color="var(--chakra-colors-tx-gray-600)" fontSize="10px">AVAILABLE</Text><Text fontWeight="700">{moneyShort(g.available_credit)}</Text></Box>
                    </SimpleGrid>
                    <UtilBar pct={used} w="100%" />
                  </Box>
                );
              })}
            </SimpleGrid>
          ) : <EmptyState icon={MdGrass} title="No distributors match these filters" />}
        </Panel>
      )}

      {/* distributors */}
      {showParties && (
        <Panel
          title={group ? `${GROUP_TITLE[applied.report_type]}: ${group.label}` : "Distributors"}
          right={group ? <Button size="xs" variant="outline" onClick={() => { setGroup(null); setPage(1); }}>← All {GROUP_TITLE[applied.report_type].toLowerCase()}s</Button> : null}
        >
          {loading && !data ? <Center py={8}><Spinner color="green.500" /></Center> : (data?.parties || []).length ? (
            <TableContainer border="1px solid var(--chakra-colors-dkbd-hdbdbdb, #e2e8f0)" borderRadius="md">
              <Table size="sm">
                <Thead bg="green.50" _dark={{ bg: "whiteAlpha.100" }}>
                  <Tr>
                    <Th>Distributor</Th><Th>Employee</Th><Th isNumeric>Credit limit</Th><Th isNumeric>Outstanding</Th>
                    <Th>Limit used</Th><Th isNumeric>Available</Th><Th isNumeric>Overdue</Th><Th>Status</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {data.parties.map((p) => (
                    <Tr key={p.ledger_id} _hover={{ bg: "green.50", _dark: { bg: "whiteAlpha.50" } }} data-testid={`dcr-party-${p.ledger_id}`}>
                      <Td maxW="300px" whiteSpace="normal">
                        <Text fontWeight="700" fontSize="13px">{p.ledger_name}</Text>
                        <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)">
                          {[p.area, p.district, p.state].filter(Boolean).join(", ") || "—"}{p.territory ? ` · ${p.territory}` : ""}{p.contact ? ` · ${p.contact}` : ""}
                        </Text>
                      </Td>
                      <Td fontSize="12px">{p.employee || "—"}</Td>
                      <Td isNumeric>{p.credit_limit > 0 ? money(p.credit_limit) : <Chip tone="gray">No limit</Chip>}<Text fontSize="10px" color="var(--chakra-colors-tx-gray-600)">{p.credit_days ? `${p.credit_days} days` : ""}</Text></Td>
                      <Td isNumeric fontWeight="700">{money(p.outstanding)}</Td>
                      <Td><UtilBar pct={p.utilization_pct} w="100px" /></Td>
                      <Td isNumeric>{p.available_credit === null ? "—" : money(p.available_credit)}</Td>
                      <Td isNumeric>{p.overdue_amount > 0 ? (
                        <Box><Text color="red.500" fontWeight="700">{money(p.overdue_amount)}</Text><Text fontSize="10px" color="var(--chakra-colors-tx-gray-600)">{p.overdue_days} days · {p.overdue_bills} bills</Text></Box>
                      ) : "—"}</Td>
                      <Td>
                        {p.over_limit ? <Chip tone="red">Over limit</Chip> : p.overdue_amount > 0 ? <Chip tone={p.overdue_days > 60 ? "red" : p.overdue_days > 30 ? "orange" : "gold"}>Overdue</Chip>
                          : p.utilization_pct !== null && p.utilization_pct >= 80 ? <Chip tone="orange">Near limit</Chip> : <Chip tone="green">Healthy</Chip>}
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </TableContainer>
          ) : <EmptyState icon={MdGrass} title="No distributors match these filters" />}
          <Pager page={pg?.page || 1} totalPages={pg?.total_pages} total={pg?.total} onPage={setPage} label="distributors" />
        </Panel>
      )}
      {data && <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)" mt={1}>As on {dmy(data.as_on)}. Outstanding = current balance (Dr). Overdue = pending bills past their due date (bill date + credit period), as in the Aging Report.</Text>}
    </Box>
  );
};

export default DistributorCreditReport;
