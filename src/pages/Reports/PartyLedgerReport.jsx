import React, { useEffect, useState } from "react";
import { Badge, Box, Button, Flex, FormControl, FormLabel, Heading, HStack, Input, Select, SimpleGrid, Spinner, Table, Tbody, Td, Text, Th, Thead, Tr, useDisclosure, useToast, VStack, } from "@chakra-ui/react";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { Link } from "react-router-dom";
import PurchaseInvoice from "./Invoice/PurchaseInvoice";
import PaymentInvoice from "./Invoice/PaymentInvoice";
import SalesInvoice from "./Invoice/SalesInvoice";
import CreditNoteInvoice from "./Invoice/CreditNoteInvoice";
import ReceiptInvoice from "./Invoice/ReceiptInvoice";
import DebitNoteInvoice from "./Invoice/DebitNoteInvoice";
import JournalInvoice from "./Invoice/JournalInvoice";
import ContraInvoice from "./Invoice/ContraInvoice";
// NEW (Package X): statement download (PDF / Excel) + transaction type names
import { downloadLedgerExcel, downloadLedgerPdf, TYPE_LABELS, typeLabel } from "./ledgerStatementExport";
import LedgerExportDialog from "./LedgerExportDialog"; // NEW (Package Y): Tally-style export options
import Pagination from "../../Pagination/Pagination"; // NEW (Dec 2026): shared pagination with Items per page
import SearchableSelect from "../../components/common/SearchableSelect"; // NEW (31 Dec 2026, Package 9): type-to-search party / stock item lists

// NEW (Package X): date range presets. Financial year = 1 April .. 31 March (India).
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const presetRange = (preset) => {
  const now = new Date();
  const fyStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  switch (preset) {
    case "CURRENT_FY": return { from_date: `${fyStart}-04-01`, to_date: `${fyStart + 1}-03-31` };
    case "PREVIOUS_FY": return { from_date: `${fyStart - 1}-04-01`, to_date: `${fyStart}-03-31` };
    case "THIS_MONTH": return { from_date: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to_date: ymd(new Date(now.getFullYear(), now.getMonth() + 1, 0)) };
    case "LAST_MONTH": return { from_date: ymd(new Date(now.getFullYear(), now.getMonth() - 1, 1)), to_date: ymd(new Date(now.getFullYear(), now.getMonth(), 0)) };
    case "ALL": return { from_date: "2000-01-01", to_date: ymd(now) };
    default: return null; // CUSTOM: keep the dates the user typed
  }
};
const RANGE_OPTIONS = [
  ["CURRENT_FY", "Current Financial Year"],
  ["PREVIOUS_FY", "Previous Financial Year"],
  ["THIS_MONTH", "This Month"],
  ["LAST_MONTH", "Last Month"],
  ["ALL", "All Transactions"],
  ["CUSTOM", "Custom Range"],
];
// the types the statement filter offers (the same codes the ledger stores)
const TYPE_FILTER_OPTIONS = ["SALES", "PURCHASE", "CREDIT_NOTE", "DEBIT_NOTE", "RECEIPT", "PAYMENT", "JOURNAL", "CONTRA", "ADJUSTMENT"];
const inr = (n) => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const EXPORT_LIMIT = 100000; // statement = every matching row, not one page

function PartyLedgerReport() {
  const [ledgerList, setLedgerList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState([]);
  const [totals, setTotals] = useState({});
  const [pagination, setPagination] = useState({});
  const [openingBalance, setOpeningBalance] = useState({
    amount: 0,
    type: "Dr",
  });
  const [filters, setFilters] = useState({
    ledger_id: "",
    ...presetRange("CURRENT_FY"), // NEW (Package X): Current Financial Year by default (was empty)
    search: "",
    transaction_type: "", // NEW (Package X): "" = all types
    page: 1,
    limit: 20,
  });
  const [rangePreset, setRangePreset] = useState("CURRENT_FY"); // NEW (Package X)
  const [exporting, setExporting] = useState(""); // NEW (Package X): "PDF" / "EXCEL" while downloading
  const [loadedLedgerId, setLoadedLedgerId] = useState(""); // NEW (Package X): the report shown is for this party
  const toast = useToast();

  const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState(null);
  const [selectedSalesId, setSelectedSalesId] = useState(null);
  const [selectedCreditNoteId, setSelectedCreditNoteId] = useState(null);
  const [selectedReceiptId, setSelectedReceiptId] = useState(null);
  const [selectedDebitNoteId, setSelectedDebitNoteId] = useState(null);
  const [selectJournal, setSelectedJournal] = useState(null);
  const [selectContra, setSelectedContra] = useState(null);
  const { isOpen: isPurchaseModalOpen, onOpen: onPurchaseModalOpen, onClose: onPurchaseModalClose } = useDisclosure();
  const { isOpen: isPaymentModalOpen, onOpen: onPaymentModalOpen, onClose: onPaymentModalClose } = useDisclosure();
  const { isOpen: isSalesModalOpen, onOpen: onSalesModalOpen, onClose: onSalesModalClose } = useDisclosure();
  const { isOpen: isCreditNoteModalOpen, onOpen: onCreditNoteModalOpen, onClose: onCreditNoteModalClose } = useDisclosure();
  const { isOpen: isReceiptModalOpen, onOpen: onReceiptModalOpen, onClose: onReceiptModalClose } = useDisclosure();
  const {isOpen: isDebitNoteModalOpen, onOpen: onDebitNoteModalOpen, onClose: onDebitNoteModalClose} = useDisclosure();
  const {isOpen: isJournalModalOpen, onOpen:onJournalModalOpen, onClose: onJournalModalClose} = useDisclosure();
  const {isOpen: isContraModalOpen, onOpen:onContraModalOpen, onClose: onContraModalClose} = useDisclosure();

  const fetchLedgerDropdown = async () => {
    try {
      const response = await API.get(API_ENDPOINTS.GET_LEDGER_DROPDOWN);
      if (response.status === 200) {
        setLedgerList(response.data.data);
      }
    } catch (error) {
      console.log(error);
    }
  };

  // NEW (Package X): only the parameters the API knows; transaction_type only when chosen
  const queryParams = (f, extra = {}) => {
    const p = { ledger_id: f.ledger_id, from_date: f.from_date, to_date: f.to_date, search: f.search, page: f.page, limit: f.limit, ...extra };
    if (f.transaction_type) p.transaction_type = f.transaction_type;
    return p;
  };

  const fetchPartyLedgerReport = async (override) => {
    const f = { ...filters, ...(override || {}) }; // CHANGED (Package X): Apply Filters passes page 1 directly
    if (!f.ledger_id || !f.from_date || !f.to_date) {
      toast({ status: "warning", title: "Select a party and a date range", duration: 2500 });
      return;
    }
    try {
      setLoading(true);
      const response = await API.get(API_ENDPOINTS.GET_PARTY_LEDGER_REPORT, {
        params: queryParams(f),
      });
      if (response.status === 200) {
        setReportData(response.data.data);
        setTotals(response.data.totals);
        setPagination(response.data.pagination);
        setOpeningBalance(
          response.data.opening_balance || {
            amount: 0,
            type: "Dr",
          },
        );
        setLoadedLedgerId(String(f.ledger_id)); // NEW (Package X)
      }
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (name === "from_date" || name === "to_date") setRangePreset("CUSTOM"); // NEW (Package X)
  };

  // NEW (Package X): date range preset
  const handleRangePreset = (e) => {
    const preset = e.target.value;
    setRangePreset(preset);
    const range = presetRange(preset);
    if (range) setFilters((prev) => ({ ...prev, ...range }));
  };

  const applyFilters = () => {
    setFilters((prev) => ({ ...prev, page: 1 }));
    fetchPartyLedgerReport({ page: 1 });
  };

  const partyName = () =>
    (ledgerList.find((l) => String(l.id) === String(filters.ledger_id)) || {}).ledger_name || "";

  // NEW (Package Y): PDF / EXCEL open the Export Ledger dialog (format, page, details)
  const [exportDialog, setExportDialog] = useState(null); // null | "PDF" | "EXCEL"
  const openExportDialog = (format) => {
    if (!filters.ledger_id || !filters.from_date || !filters.to_date) {
      toast({ status: "warning", title: "Select a party and a date range first", duration: 2500 });
      return;
    }
    setExportDialog(format);
  };

  // NEW (Package X): statement = the complete history for the chosen filters (all pages)
  // CHANGED (Package Y): with item lines / narration / party details and the dialog's options
  const downloadStatement = async (format, options) => {
    if (!filters.ledger_id || !filters.from_date || !filters.to_date) {
      toast({ status: "warning", title: "Select a party and a date range first", duration: 2500 });
      return;
    }
    try {
      setExporting(format);
      const response = await API.get(API_ENDPOINTS.GET_PARTY_LEDGER_REPORT, {
        params: queryParams(filters, { page: 1, limit: EXPORT_LIMIT, include_details: 1 }),
      });
      const report = response.data || {};
      const meta = {
        partyName: partyName() || report.ledger?.ledger_name || "",
        fromDate: filters.from_date,
        toDate: filters.to_date,
        typeText: filters.transaction_type ? typeLabel(filters.transaction_type) : "",
        search: filters.search,
      };
      if (format === "PDF") await downloadLedgerPdf(report, meta, options);
      else await downloadLedgerExcel(report, meta);
      setExportDialog(null);
    } catch (error) {
      console.log(error);
      toast({ status: "error", title: "Could not download the statement", description: error?.response?.data?.message || error.message, duration: 3500 });
    } finally {
      setExporting("");
    }
  };

  const handlePageChange = (newPage) => {
    setFilters((prev) => ({
      ...prev,
      page: newPage,
    }));
  };

  useEffect(() => {
    fetchLedgerDropdown();
  }, []);

  useEffect(() => {
    if (filters.ledger_id && filters.from_date && filters.to_date) {
      fetchPartyLedgerReport();
    }
  }, [filters.page]);

  const openVoucher = (transactionType, referenceId) => {
    if (transactionType === "PURCHASE") {
      setSelectedInvoiceId(referenceId);
      onPurchaseModalOpen();
    }
    else if (transactionType === "PAYMENT") {
      setSelectedPaymentId(referenceId);
      onPaymentModalOpen();
    }
    else if (transactionType === "SALES") {
      setSelectedSalesId(referenceId);
      onSalesModalOpen();
    }
    else if (transactionType === "CREDIT_NOTE") {
      setSelectedCreditNoteId(referenceId);
      onCreditNoteModalOpen();
    }
    else if (transactionType === "RECEIPT") {
      setSelectedReceiptId(referenceId);
      onReceiptModalOpen();
    }
    else if (transactionType === "DEBIT_NOTE") {
      setSelectedDebitNoteId(referenceId);
      onDebitNoteModalOpen();
    }
    else if (transactionType === "JOURNAL"){
      setSelectedJournal(referenceId);
      onJournalModalOpen();
    }
    else if(transactionType === "CONTRA"){
      setSelectedContra(referenceId);
      onContraModalOpen();
    }
  };
  return (
    <Box>

      <PurchaseInvoice isOpen={isPurchaseModalOpen} onClose={onPurchaseModalClose} invoiceId={selectedInvoiceId} />
      <PaymentInvoice isOpen={isPaymentModalOpen} onClose={onPaymentModalClose} paymentId={selectedPaymentId} />
      <SalesInvoice isOpen={isSalesModalOpen} onClose={onSalesModalClose} invoiceId={selectedSalesId} />
      <CreditNoteInvoice isOpen={isCreditNoteModalOpen} onClose={onCreditNoteModalClose} creditNoteId={selectedCreditNoteId} />
      <ReceiptInvoice isOpen={isReceiptModalOpen} onClose={onReceiptModalClose} receiptId={selectedReceiptId} />
      <DebitNoteInvoice isOpen={isDebitNoteModalOpen} onClose={onDebitNoteModalClose} debitNoteId={selectedDebitNoteId} />
      <JournalInvoice isOpen={isJournalModalOpen} onClose={onJournalModalClose} journalId={selectJournal} />
      <ContraInvoice isOpen={isContraModalOpen} onClose={onContraModalClose} contraId={selectContra} />

      <Heading size="md" mb={5} color="var(--chakra-colors-dktx-h4d4d4d)">
        Party Ledger Report{" "}
      </Heading>

      <Box bg="surface.card" p={5} borderRadius="md" boxShadow="sm" border="1px solid var(--chakra-colors-dkbd-hdbdbdb)">
        <Text fontWeight="600" color="var(--chakra-colors-tx-gray-700)" mb={4}>Filters</Text>
        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={5}>
          <FormControl>
            <FormLabel>Select Party</FormLabel>
            <SearchableSelect
              placeholder="Select Party"
              name="ledger_id" height="40px" fontSize="14px"
              value={filters.ledger_id}
              onChange={handleChange}>
              {ledgerList.map((item) => (
                <option key={item.id} value={item.id}> {item.ledger_name} </option>
              ))}
            </SearchableSelect>
          </FormControl>

          {/* NEW (Package X): date range preset */}
          <FormControl>
            <FormLabel>Date Range</FormLabel>
            <Select name="range_preset" height="40px" fontSize="14px" value={rangePreset} onChange={handleRangePreset}>
              {RANGE_OPTIONS.map(([v, l]) => (<option key={v} value={v}>{l}</option>))}
            </Select>
          </FormControl>

          {/* NEW (Package X): transaction type */}
          <FormControl>
            <FormLabel>Transaction Type</FormLabel>
            <Select name="transaction_type" height="40px" fontSize="14px" value={filters.transaction_type} onChange={handleChange}>
              <option value="">All</option>
              {TYPE_FILTER_OPTIONS.map((t) => (<option key={t} value={t}>{TYPE_LABELS[t]}</option>))}
            </Select>
          </FormControl>

          <FormControl>
            <FormLabel>From Date</FormLabel>
            <Input type="date" name="from_date" value={filters.from_date} onChange={handleChange} height="40px"/>
          </FormControl>

          <FormControl>
            <FormLabel>To Date</FormLabel>
            <Input type="date" name="to_date" value={filters.to_date} height="40px" onChange={handleChange}/>
          </FormControl>

          {/* NEW (Package X): invoice / voucher number (same search the table box uses) */}
          <FormControl>
            <FormLabel>Invoice / Voucher No.</FormLabel>
            <Input placeholder="Search invoice / voucher no." name="search" value={filters.search} onChange={handleChange} height="40px"
              onKeyDown={(e) => { if (e.key === "Enter") applyFilters(); }} />
          </FormControl>

        </SimpleGrid>

        {/* BUTTONS */}
        <Flex justify="flex-end" mt={5} gap={3} wrap="wrap">
          <Button
            colorScheme="blue"
            fontSize="12px" height="34px"
            fontWeight="500"
            onClick={applyFilters}>
            APPLY FILTERS
          </Button>
          {/* NEW (Package X): complete statement downloads */}
          <Button colorScheme="red" variant="outline" fontSize="12px" height="34px" fontWeight="500"
            isLoading={exporting === "PDF"} isDisabled={!!exporting} onClick={() => openExportDialog("PDF")}>
            PDF
          </Button>
          <Button colorScheme="green" variant="outline" fontSize="12px" height="34px" fontWeight="500"
            isLoading={exporting === "EXCEL"} isDisabled={!!exporting} onClick={() => openExportDialog("EXCEL")}>
            EXCEL
          </Button>
        </Flex>
      </Box>

      {/* NEW (Package Y): Export Ledger dialog */}
      <LedgerExportDialog
        isOpen={!!exportDialog}
        initialFormat={exportDialog || "PDF"}
        onClose={() => setExportDialog(null)}
        partyName={partyName()}
        period={filters.from_date && filters.to_date ? `${filters.from_date.split("-").reverse().join("-")} to ${filters.to_date.split("-").reverse().join("-")}` : ""}
        busy={!!exporting}
        onExport={(format, options) => downloadStatement(format, options)}
      />

      {/* NEW (Package X): opening / closing summary before the transaction history */}
      {loadedLedgerId && !loading && (
        <Box mt={6} bg="surface.card" p={4} borderRadius="md" boxShadow="sm" border="1px solid var(--chakra-colors-dkbd-hdbdbdb)">
          <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
            <Box>
              <Text fontWeight="600" color="var(--chakra-colors-tx-gray-700)">Transaction History{partyName() ? ` - ${partyName()}` : ""}</Text>
              <HStack spacing={4} mt={1} fontSize="13px" color="var(--chakra-colors-tx-gray-600)" wrap="wrap">
                <Text>Opening: <Text as="span" fontWeight="600" color={openingBalance?.type === "Cr" ? "var(--chakra-colors-tx-green-600)" : "red.500"}>₹{inr(openingBalance?.amount)} {openingBalance?.type}</Text></Text>
                <Text>·</Text>
                <Text>Closing: <Text as="span" fontWeight="600" color={totals.closing_type === "Cr" ? "var(--chakra-colors-tx-green-600)" : "red.500"}>₹{inr(totals.closing_balance)} {totals.closing_type}</Text></Text>
                {filters.transaction_type && (<><Text>·</Text><Text>Type: {typeLabel(filters.transaction_type)}</Text></>)}
              </HStack>
            </Box>
            <Badge colorScheme="blue" fontSize="12px" px={3} py={1} borderRadius="full">
              {Number(pagination.total_records || 0)} entries
            </Badge>
          </Flex>
        </Box>
      )}

      <Box mt={6} bg="surface.card" borderRadius="md" p={5} boxShadow="sm" overflowX="auto">
        {loading ? (
          <Flex justify="center" py={10}> <Spinner size="xl" /> </Flex>) : (
          <>
            <VStack alignItems="end">
              <VStack width='40%' alignItems="start" gap={0} mb={3}>
                <Input
                  placeholder="Search Voucher..."
                  name="search"
                  value={filters.search}
                  onChange={handleChange} height="40px"
                />
              </VStack>
            </VStack>
            <Table variant="simple" size="sm">
              <Thead bg="gray.100" height="40px">
                <Tr>
                  <Th>Date</Th>
                  <Th>Particulars</Th>
                  <Th>Transaction Type</Th>
                  <Th>Voucher No</Th>
                  <Th isNumeric>Debit</Th>
                  <Th isNumeric>Credit</Th>
                  <Th isNumeric>Balance</Th>
                </Tr>
              </Thead>

              <Tbody>
                <Tr bg="gray.50">
                  <Td fontWeight="bold"> {filters.from_date ? new Date(filters.from_date).toLocaleDateString("en-GB") : "-"} </Td>
                  <Td fontWeight="bold" color="var(--chakra-colors-tx-blue-600)"> {" "} Opening Balance{" "} </Td>
                  <Td>-</Td>
                  <Td>-</Td>
                  <Td isNumeric color={openingBalance?.type === "Dr" ? 'red' : 'green'}>{openingBalance?.type === "Dr" ? Number(openingBalance?.amount || 0).toFixed(2) : "-"} </Td>
                  <Td isNumeric color={openingBalance?.type === "Cr" ? "green.500" : "red.500"}> {openingBalance?.type === "Cr" ? Number(openingBalance?.amount || 0).toFixed(2) : "-"} </Td>
                  <Td isNumeric>
                    <Text color={openingBalance?.type === "Cr" ? "green" : "red.500"} fontWeight="bold">
                      {Number(openingBalance?.amount || 0).toFixed(2)}{" "}
                      {openingBalance?.type}
                    </Text>
                  </Td>
                </Tr>

                {reportData.length > 0 ? (
                  reportData.map((item) => (
                    <Tr key={item.id}>
                      {/* DATE */}

                      <Td>
                        {item.transaction_date
                          ? new Date(item.transaction_date).toLocaleDateString(
                            "en-GB",
                          )
                          : "-"}
                      </Td>
                      {/* CHANGED (29 Dec 2026): Tally-style particulars — the voucher's other ledger ("To" on
                          debit, "By" on credit), the voucher's own text below */}
                      <Td>
                        <Text fontWeight="600">
                          {item.particulars || item.purchase_ledger_name
                            ? `${Number(item.debit) > 0 ? "To" : "By"} ${item.particulars || item.purchase_ledger_name}`
                            : "-"}
                          {item.particulars_more > 0 ? (
                            <Text as="span" fontSize="xs" color="gray.500" fontWeight="400"> (+{item.particulars_more} more)</Text>
                          ) : null}
                        </Text>
                        {item.remarks && item.remarks !== item.particulars ? (
                          <Text fontSize="xs" color="gray.500" noOfLines={2}>{item.remarks}</Text>
                        ) : null}
                      </Td>
                      <Td>{item.transaction_type ? typeLabel(item.transaction_type) : "-"}</Td>
                      <Td color="blue.500">
                        <Link
                          color="blue.500"
                          onClick={() => openVoucher(item.transaction_type, item.reference_id,)}>
                          {item.voucher_no}
                        </Link>
                      </Td>
                      <Td isNumeric>
                        {Number(item.debit) > 0 ? Number(item.debit).toFixed(2) : "-"}
                      </Td>

                      {/* CREDIT */}

                      <Td isNumeric>
                        {Number(item.credit) > 0 ? Number(item.credit).toFixed(2) : "-"}
                      </Td>

                      <Td isNumeric>
                        <Text
                          color={item.balance_type === "Cr" ? "green.500" : "red.500"}
                          fontWeight="bold">
                          {Number(item.balance || 0).toFixed(2)}{" "}
                          {item.balance_type}
                        </Text>
                      </Td>
                    </Tr>
                  ))
                ) : (
                  <Tr>
                    <Td colSpan={7} textAlign="center"> No Data Found </Td>
                  </Tr>
                )}
              </Tbody>
            </Table>

            <Box mt={6}>
              <VStack align="flex-end" spacing={2}>
                <Flex gap={8}>
                  <Text fontWeight="bold"> Total Debit: </Text>
                  <Text> {Number(totals.total_debit || 0).toFixed(2)}</Text>
                </Flex>

                <Flex gap={8}>
                  <Text fontWeight="bold"> Total Credit:</Text>
                  <Text>{Number(totals.total_credit || 0).toFixed(2)}</Text>
                </Flex>

                <Flex gap={8}>
                  <Text fontWeight="bold"> Closing Balance:</Text>
                  <Text
                    color={totals.closing_type === "Cr" ? "green.500" : "red.500"}
                    fontWeight="bold">
                    {Number(totals.closing_balance || 0).toFixed(2)}{" "}
                    {totals.closing_type}
                  </Text>
                </Flex>
              </VStack>
            </Box>

            {/* CHANGED (Dec 2026): shared pagination (Items per page 10 / 20 / 50 / 100) */}
            <Box mt={6}>
              <Pagination
                page={filters.page || 1}
                limit={filters.limit || 20}
                totalItems={pagination.total_records || 0}
                totalPages={pagination.total_pages || 1}
                onPageChange={(p) => { if (p >= 1 && p <= (pagination.total_pages || 1)) handlePageChange(p); }}
                onLimitChange={(n) => {
                  setFilters((prev) => ({ ...prev, limit: n, page: 1 }));
                  fetchPartyLedgerReport({ limit: n, page: 1 });
                }}
              />
            </Box>
          </>
        )}
      </Box>
    </Box>
  );
}

export default PartyLedgerReport;
