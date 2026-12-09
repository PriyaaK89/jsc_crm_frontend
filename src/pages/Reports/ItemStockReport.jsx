// pages/Reports/ItemStockReport.jsx — REPLACED (stock-ledger, Dec 2026)
// The earlier file was an empty form with no data. This is the full Item Stock Report:
//   GET /reports/item-stock  (permission VIEW_INVENTORY_REPORT)
// Item-wise, godown-wise and batch-wise views; Opening, In, Out, Closing in the item's base unit;
// negative closing stock highlighted; search, group / category / godown filters, date range,
// "negative only", pagination and CSV download. Figures use the same calculation as the rest of
// the system: stock = sum of stock movements in − out.
import React, { useCallback, useEffect, useState } from "react";
import {
  Box, Breadcrumb, BreadcrumbItem, BreadcrumbLink, Button, Flex, FormControl, FormLabel, Heading, Input, Select,
  SimpleGrid, Table, TableContainer, Thead, Tbody, Tfoot, Tr, Th, Td, Text, Spinner, Checkbox, Badge, HStack,
  ButtonGroup, useToast,
} from "@chakra-ui/react";
import { GoHomeFill } from "react-icons/go";
import { Link } from "react-router-dom";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { fetchGodownList } from "../../Apis/commanApi";

const VIEWS = [
  { value: "ITEM", label: "Item-wise" },
  { value: "GODOWN", label: "Godown-wise" },
  { value: "BATCH", label: "Batch-wise" },
];

const fmt = (n) => {
  const v = Number(n || 0);
  return v.toLocaleString("en-IN", { maximumFractionDigits: 4 });
};

const csvCell = (v) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function ItemStockReport() {
  const toast = useToast();
  const [view, setView] = useState("ITEM");
  const [search, setSearch] = useState("");
  const [groupId, setGroupId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [godownId, setGodownId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [negativeOnly, setNegativeOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);

  const [groups, setGroups] = useState([]);
  const [categories, setCategories] = useState([]);
  const [godowns, setGodowns] = useState([]);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    API.get(API_ENDPOINTS.stock_group_list).then((r) => setGroups(r?.data?.data || [])).catch(() => setGroups([]));
    fetchGodownList().then((g) => setGodowns(g || []));
  }, []);

  useEffect(() => {
    setCategoryId("");
    if (!groupId) { setCategories([]); return; }
    API.get(`${API_ENDPOINTS.get_categories_by_stock_group}/${groupId}`)
      .then((r) => setCategories(r?.data?.data || []))
      .catch(() => setCategories([]));
  }, [groupId]);

  const buildParams = useCallback((overrides = {}) => {
    const p = new URLSearchParams();
    p.set("view", view);
    if (search.trim()) p.set("search", search.trim());
    if (groupId) p.set("stock_group_id", groupId);
    if (categoryId) p.set("stock_category_id", categoryId);
    if (godownId) p.set("godown_id", godownId);
    if (fromDate) p.set("from_date", fromDate);
    if (toDate) p.set("to_date", toDate);
    if (negativeOnly) p.set("negative_only", "1");
    p.set("page", String(overrides.page ?? page));
    p.set("limit", String(overrides.limit ?? limit));
    return p;
  }, [view, search, groupId, categoryId, godownId, fromDate, toDate, negativeOnly, page, limit]);

  const load = useCallback(async () => {
    if (fromDate && toDate && fromDate > toDate) {
      toast({ title: "From date must be on or before the to date", status: "warning", duration: 3000, isClosable: true });
      return;
    }
    setLoading(true);
    try {
      const r = await API.get(`${API_ENDPOINTS.item_stock_report}?${buildParams().toString()}`);
      setData(r?.data?.data || null);
    } catch (err) {
      setData(null);
      toast({ title: err?.response?.data?.message || "Failed to load the report", status: "error", duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
  }, [buildParams, fromDate, toDate, toast]);

  // reload on any filter change (search is debounced)
  useEffect(() => {
    const t = setTimeout(load, search ? 400 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, search, groupId, categoryId, godownId, fromDate, toDate, negativeOnly, page, limit]);

  const resetPage = (fn) => (v) => { setPage(1); fn(v); };

  const downloadCsv = async () => {
    setDownloading(true);
    try {
      const r = await API.get(`${API_ENDPOINTS.item_stock_report}?${buildParams({ page: 1, limit: 0 }).toString()}`);
      const rows = r?.data?.data?.rows || [];
      const head = ["Item", "Group", "Category"];
      if (view !== "ITEM") head.push("Godown");
      if (view === "BATCH") head.push("Batch");
      head.push("Opening", "In", "Out", "Closing", "Unit");
      const lines = [head.map(csvCell).join(",")];
      rows.forEach((x) => {
        const cells = [x.item_name, x.stock_group_name, x.stock_category_name];
        if (view !== "ITEM") cells.push(x.godown_name);
        if (view === "BATCH") cells.push(x.batch_no || "No batch");
        cells.push(x.opening_qty, x.in_qty, x.out_qty, x.closing_qty, x.unit);
        lines.push(cells.map(csvCell).join(","));
      });
      const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Item_Stock_Report_${view.toLowerCase()}_${fromDate || "all"}_${toDate || "today"}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast({ title: err?.response?.data?.message || "Download failed", status: "error", duration: 3000, isClosable: true });
    } finally {
      setDownloading(false);
    }
  };

  const rows = data?.rows || [];
  const totals = data?.totals;
  const pg = data?.pagination;
  const showGodown = view !== "ITEM";
  const showBatch = view === "BATCH";
  const colCount = 8 + (showGodown ? 1 : 0) + (showBatch ? 1 : 0);

  return (
    <Box bg="white" mt={{ base: 2, md: 5 }} px={{ base: 3, md: 6 }} py={{ base: 3, md: 4 }} borderRadius="lg" boxShadow="md">
      <Breadcrumb mb={6} fontSize="sm">
        <BreadcrumbItem>
          <BreadcrumbLink as={Link} to="/dashboard"><GoHomeFill color="#5570F1" size={20} /></BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem isCurrentPage><BreadcrumbLink> Item Stock Report </BreadcrumbLink></BreadcrumbItem>
      </Breadcrumb>

      <Flex justify="space-between" align="center" mb={4} flexWrap="wrap" gap={3}>
        <Heading size="md">Item Stock Report</Heading>
        <ButtonGroup size="sm" isAttached variant="outline">
          {VIEWS.map((v) => (
            <Button key={v.value} onClick={() => { setPage(1); setView(v.value); }}
              bg={view === v.value ? "#4f9190" : undefined} color={view === v.value ? "white" : undefined}
              _hover={{ bg: view === v.value ? "#3f7f7e" : "gray.100" }}>
              {v.label}
            </Button>
          ))}
        </ButtonGroup>
      </Flex>

      <SimpleGrid columns={{ base: 1, md: 3, lg: 6 }} spacing={3} mb={3}>
        <FormControl>
          <FormLabel fontSize="12px">Search item</FormLabel>
          <Input size="sm" value={search} placeholder="Item name" onChange={(e) => resetPage(setSearch)(e.target.value)} />
        </FormControl>
        <FormControl>
          <FormLabel fontSize="12px">Item group</FormLabel>
          <Select size="sm" value={groupId} onChange={(e) => resetPage(setGroupId)(e.target.value)}>
            <option value="">All groups</option>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name || g.group_name}</option>)}
          </Select>
        </FormControl>
        <FormControl>
          <FormLabel fontSize="12px">Item category</FormLabel>
          <Select size="sm" value={categoryId} isDisabled={!groupId} onChange={(e) => resetPage(setCategoryId)(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name || c.category_name}</option>)}
          </Select>
        </FormControl>
        <FormControl>
          <FormLabel fontSize="12px">Godown</FormLabel>
          <Select size="sm" value={godownId} onChange={(e) => resetPage(setGodownId)(e.target.value)}>
            <option value="">All godowns</option>
            {godowns.map((g) => <option key={g.id} value={g.id}>{g.godown_name}</option>)}
          </Select>
        </FormControl>
        <FormControl>
          <FormLabel fontSize="12px">From date</FormLabel>
          <Input size="sm" type="date" value={fromDate} onChange={(e) => resetPage(setFromDate)(e.target.value)} />
        </FormControl>
        <FormControl>
          <FormLabel fontSize="12px">To date</FormLabel>
          <Input size="sm" type="date" value={toDate} onChange={(e) => resetPage(setToDate)(e.target.value)} />
        </FormControl>
      </SimpleGrid>

      <Flex justify="space-between" align="center" mb={3} flexWrap="wrap" gap={3}>
        <HStack spacing={4}>
          <Checkbox size="sm" isChecked={negativeOnly} onChange={(e) => resetPage(setNegativeOnly)(e.target.checked)}>
            Negative stock only
          </Checkbox>
          {totals && totals.negative_rows > 0 && (
            <Badge colorScheme="red">{totals.negative_rows} line{totals.negative_rows === 1 ? "" : "s"} below zero</Badge>
          )}
        </HStack>
        <HStack>
          <Text fontSize="12px" color="gray.500">
            {fromDate ? `Opening = balance before ${fromDate}` : "Opening = opening stock"} · all quantities in the item's unit
          </Text>
          <Button size="sm" variant="outline" colorScheme="teal" onClick={downloadCsv} isLoading={downloading} isDisabled={!rows.length}>
            Download CSV
          </Button>
        </HStack>
      </Flex>

      <TableContainer border="1px solid #E2E8F0" borderRadius="10px" overflowX="auto">
        <Table size="sm">
          <Thead bg="#F8FAFC">
            <Tr>
              <Th>Item</Th>
              <Th>Group</Th>
              <Th>Category</Th>
              {showGodown && <Th>Godown</Th>}
              {showBatch && <Th>Batch</Th>}
              <Th isNumeric>Opening</Th>
              <Th isNumeric>In</Th>
              <Th isNumeric>Out</Th>
              <Th isNumeric>Closing</Th>
              <Th>Unit</Th>
            </Tr>
          </Thead>
          <Tbody>
            {loading ? (
              <Tr><Td colSpan={colCount}><Flex justify="center" py={8}><Spinner /></Flex></Td></Tr>
            ) : rows.length === 0 ? (
              <Tr><Td colSpan={colCount}><Text textAlign="center" py={6} color="gray.500">No stock found for these filters.</Text></Td></Tr>
            ) : rows.map((r, i) => (
              <Tr key={`${r.stock_item_id}-${r.godown_id ?? ""}-${r.batch_no ?? ""}-${i}`} bg={r.is_negative ? "red.50" : undefined}>
                <Td fontWeight="600" fontSize="13px">{r.item_name}</Td>
                <Td fontSize="12px">{r.stock_group_name || "—"}</Td>
                <Td fontSize="12px">{r.stock_category_name || "—"}</Td>
                {showGodown && <Td fontSize="12px">{r.godown_name || "—"}</Td>}
                {showBatch && <Td fontSize="12px">{r.batch_no || <Text as="span" color="gray.500">No batch</Text>}</Td>}
                <Td isNumeric fontSize="13px" color={r.opening_qty < 0 ? "red.600" : undefined}>{fmt(r.opening_qty)}</Td>
                <Td isNumeric fontSize="13px" color="green.700">{fmt(r.in_qty)}</Td>
                <Td isNumeric fontSize="13px" color="orange.700">{fmt(r.out_qty)}</Td>
                <Td isNumeric fontSize="13px" fontWeight="700" color={r.is_negative ? "red.600" : "gray.800"}>
                  {fmt(r.closing_qty)}{r.is_negative && <Badge ml={2} colorScheme="red" fontSize="9px">Negative</Badge>}
                </Td>
                <Td fontSize="12px">{r.unit || "—"}</Td>
              </Tr>
            ))}
          </Tbody>
          {totals && rows.length > 0 && (
            <Tfoot bg="#F8FAFC">
              <Tr>
                <Th colSpan={3 + (showGodown ? 1 : 0) + (showBatch ? 1 : 0)}>Total (all pages, mixed units)</Th>
                <Th isNumeric>{fmt(totals.opening_qty)}</Th>
                <Th isNumeric>{fmt(totals.in_qty)}</Th>
                <Th isNumeric>{fmt(totals.out_qty)}</Th>
                <Th isNumeric color={totals.closing_qty < 0 ? "red.600" : undefined}>{fmt(totals.closing_qty)}</Th>
                <Th />
              </Tr>
            </Tfoot>
          )}
        </Table>
      </TableContainer>

      {pg && (
        <Flex justify="space-between" align="center" mt={3} flexWrap="wrap" gap={2}>
          <HStack>
            <Text fontSize="12px">Rows per page</Text>
            <Select size="xs" w="80px" value={limit} onChange={(e) => { setPage(1); setLimit(Number(e.target.value)); }}>
              {[20, 50, 100, 200].map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>
            <Text fontSize="12px" color="gray.600">{pg.total} line{pg.total === 1 ? "" : "s"}</Text>
          </HStack>
          <HStack>
            <Button size="xs" onClick={() => setPage((p) => Math.max(p - 1, 1))} isDisabled={page <= 1}>Previous</Button>
            <Text fontSize="12px">Page {pg.page} of {pg.total_pages}</Text>
            <Button size="xs" onClick={() => setPage((p) => Math.min(p + 1, pg.total_pages))} isDisabled={page >= pg.total_pages}>Next</Button>
          </HStack>
        </Flex>
      )}
    </Box>
  );
}

export default ItemStockReport;
