import { Badge, Box, Button, FormControl, FormLabel, Heading, Input, Select, SimpleGrid, Table, Thead, Tbody, Tr, Th, Td, TableContainer, Text, Spinner, Center, Tooltip, } from "@chakra-ui/react";
import { useState, useEffect } from "react";
import useUsersapi from "../../Apis/GetUsersapi";
import { fetchLedgerDropdown } from "../../Apis/commanApi";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import Pagination from "../../Pagination/Pagination";
import CustomDatePicker from "../../components/common/CustomDatepicker";
import { useDisclosure } from "@chakra-ui/react";
import CancelVoucherModal from "../../components/models/CancelVoucherModal"; // NEW (Dec 2026): Tally-like cancellation
import VoucherActionModal from "../../components/models/VoucherActionModal"; // NEW (29 Dec 2026): reactivate / permanent delete
import EditCancelledVoucherModal from "../../components/models/EditCancelledVoucherModal"; // NEW (31 Dec 2026): edit details of a cancelled voucher
import { openFullEdit, FULL_EDIT_SAVED_MESSAGE } from "../../utils/voucherEditMappers"; // NEW (31 Dec 2026): full edit of a cancelled voucher
import ContraInvoice from "./Invoice/ContraInvoice";
import JournalInvoice from "./Invoice/JournalInvoice";
import DebitNoteInvoice from "./Invoice/DebitNoteInvoice";
import ReceiptInvoice from "./Invoice/ReceiptInvoice";
import CreditNoteInvoice from "./Invoice/CreditNoteInvoice";
import SalesInvoice from "./Invoice/SalesInvoice";
import PaymentInvoice from "./Invoice/PaymentInvoice";
import PurchaseInvoice from "./Invoice/PurchaseInvoice";
import { Link } from "react-router-dom";
import { usePermissions } from "../../context/PermissionContext";
import SearchableSelect from "../../components/common/SearchableSelect"; // NEW (31 Dec 2026, Package 9): type-to-search party / stock item lists

const TRANSACTION_TYPES = [
  "PURCHASE",
  "SALES",
  "CREDIT_NOTE",
  "DEBIT_NOTE",
  "RECEIPT",
  "PAYMENT",
  "JOURNAL",
  "CONTRA",
];

function PartyTransactionReport() {
  const { users } = useUsersapi();

  const { can } = usePermissions();
  const [ledgers, setLedgers] = useState([]);
  const [bills, setBills] = useState([]);

  const [formData, setFormData] = useState({
    transaction_type: "",
    employee_id: "",
    ledger_id: "",
    voucher_no: "",
    bill_id: "",
    startDate: null,
    endDate: null,
    voucher_status: "ACTIVE", // NEW (Dec 2026): ACTIVE | CANCELLED | ALL
  });

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [reportData, setReportData] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [grandTotal, setGrandTotal] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
  const { isOpen: isDebitNoteModalOpen, onOpen: onDebitNoteModalOpen, onClose: onDebitNoteModalClose } = useDisclosure();
  const { isOpen: isJournalModalOpen, onOpen: onJournalModalOpen, onClose: onJournalModalClose } = useDisclosure();
  const { isOpen: isContraModalOpen, onOpen: onContraModalOpen, onClose: onContraModalClose } = useDisclosure();

  // Load party (ledger) dropdown once on mount
  useEffect(() => {
    const loadLedgers = async () => {
      const data = await fetchLedgerDropdown();
      setLedgers(data);
    };
    loadLedgers();
  }, []);

  // Load "Choose Bill" dropdown whenever transaction_type or ledger_id changes
  useEffect(() => {
    const loadBills = async () => {
      if (!formData.transaction_type || !formData.ledger_id) {
        setBills([]);
        return;
      }
      try {
        const response = await API.get(API_ENDPOINTS.GET_PARTYTRANSACTION_BILLS, {
          params: {
            transaction_type: formData.transaction_type,
            ledger_id: formData.ledger_id,
          },
        });
        setBills(response?.data?.data || []);
      } catch (err) {
        console.log(err, "Error in fetching bill dropdown!");
        setBills([]);
      }
    };
    loadBills();
  }, [formData.transaction_type, formData.ledger_id]);

  const handleChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
      // Reset dependent "Choose Bill" selection when transaction/party changes
      ...(field === "transaction_type" || field === "ledger_id"
        ? { bill_id: "" }
        : {}),
    }));
  };

  const formatDate = (date) => {
    if (!date) return "";
    const d = new Date(date);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

  const fetchPartyTransactionReport = async (pageToFetch = 1, limitToUse = limit) => {
    if (!formData.transaction_type) {
      setError("Please select a transaction type.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const response = await API.get(API_ENDPOINTS.GET_PARTY_TRANSACTION_REPORT, {
        params: {
          transaction_type: formData.transaction_type,
          employee_id: formData.employee_id || undefined,
          ledger_id: formData.ledger_id || undefined,
          voucher_no: formData.voucher_no || undefined,
          bill_id: formData.bill_id || undefined,
          from_date: formatDate(formData.startDate) || undefined,
          to_date: formatDate(formData.endDate) || undefined,
          voucher_status: formData.voucher_status || "ACTIVE", // NEW (Dec 2026)
          page: pageToFetch,
          limit: limitToUse,
        },
      });

      const result = response?.data?.data;

      setReportData(result?.rows || []);
      setTotalItems(result?.totalRecords || 0);
      setTotalPages(result?.totalPages || 0);
      setPage(result?.currentPage || pageToFetch);
      setGrandTotal(Number(result?.grandTotal || 0));
    } catch (err) {
      console.log(err, "Error in fetching API response!");
      setError("Failed to fetch transaction report.");
      setReportData([]);
      setTotalItems(0);
      setTotalPages(0);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    setPage(1);
    fetchPartyTransactionReport(1, limit);
  };

  const handlePageChange = (newPage) => {
    setPage(newPage);
    fetchPartyTransactionReport(newPage, limit);
  };

  const handleLimitChange = (newLimit) => {
    setLimit(newLimit);
    setPage(1);
    fetchPartyTransactionReport(1, newLimit);
  };

  const { isOpen, onOpen, onClose } = useDisclosure();
  const [selectedRow, setSelectedRow] = useState(null);

  const handleDeleteClick = (row) => {
    setSelectedRow(row);
    onOpen();
  };

  const handleDeleteSuccess = () => {
    fetchPartyTransactionReport(page, limit); // refresh current page
  };

  // NEW (29 Dec 2026): Reactivate (cancelled vouchers) / Delete permanently
  const { isOpen: isActionOpen, onOpen: onActionOpen, onClose: onActionClose } = useDisclosure();
  const [action, setAction] = useState({ mode: "reactivate", row: null });
  const openAction = (mode, row) => {
    setAction({ mode, row });
    onActionOpen();
  };

  // NEW (31 Dec 2026): edit the details of a cancelled voucher (EDIT_CANCELLED_VOUCHER)
  const { isOpen: isEditOpen, onOpen: onEditOpen, onClose: onEditClose } = useDisclosure();
  const [editRow, setEditRow] = useState(null);
  const openEdit = (row) => {
    setEditRow(row);
    onEditOpen();
  };

  // NEW (31 Dec 2026): a full edit saved in its own tab -> refresh this page of the report
  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== window.location.origin || e.data?.type !== FULL_EDIT_SAVED_MESSAGE) return;
      fetchPartyTransactionReport(page, limit);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  });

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
    else if (transactionType === "JOURNAL") {
      setSelectedJournal(referenceId);
      onJournalModalOpen();
    }
    else if (transactionType === "CONTRA") {
      setSelectedContra(referenceId);
      onContraModalOpen();
    }
  };

  return (
    <Box>
      {/* Form Card */}
      <Box bg="surface.card" p={6} borderRadius="md" border="1px solid" borderColor="bd.gray.300">

        <PurchaseInvoice isOpen={isPurchaseModalOpen} onClose={onPurchaseModalClose} invoiceId={selectedInvoiceId} />
        <PaymentInvoice isOpen={isPaymentModalOpen} onClose={onPaymentModalClose} paymentId={selectedPaymentId} />
        <SalesInvoice isOpen={isSalesModalOpen} onClose={onSalesModalClose} invoiceId={selectedSalesId} />
        <CreditNoteInvoice isOpen={isCreditNoteModalOpen} onClose={onCreditNoteModalClose} creditNoteId={selectedCreditNoteId} />
        <ReceiptInvoice isOpen={isReceiptModalOpen} onClose={onReceiptModalClose} receiptId={selectedReceiptId} />
        <DebitNoteInvoice isOpen={isDebitNoteModalOpen} onClose={onDebitNoteModalClose} debitNoteId={selectedDebitNoteId} />
        <JournalInvoice isOpen={isJournalModalOpen} onClose={onJournalModalClose} journalId={selectJournal} />
        <ContraInvoice isOpen={isContraModalOpen} onClose={onContraModalClose} contraId={selectContra} />


        <CancelVoucherModal
          isOpen={isOpen}
          onClose={onClose}
          transactionType={selectedRow?.transaction_type}
          referenceId={selectedRow?.reference_id}
          voucherNo={selectedRow?.voucher_no}
          onSuccess={handleDeleteSuccess}
        />
        {/* NEW (29 Dec 2026) */}
        <VoucherActionModal
          isOpen={isActionOpen}
          onClose={onActionClose}
          mode={action.mode}
          transactionType={action.row?.transaction_type}
          referenceId={action.row?.reference_id}
          voucherNo={action.row?.voucher_no}
          onSuccess={handleDeleteSuccess}
        />
        {/* NEW (31 Dec 2026) */}
        <EditCancelledVoucherModal
          isOpen={isEditOpen}
          onClose={onEditClose}
          transactionType={editRow?.transaction_type}
          referenceId={editRow?.reference_id}
          voucherNo={editRow?.voucher_no}
          onSuccess={handleDeleteSuccess}
        />


        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
          <FormControl isRequired>
            <FormLabel>Select Transaction</FormLabel>
            <Select
              placeholder="--Please Select--"
              value={formData.transaction_type}
              onChange={(e) => handleChange("transaction_type", e.target.value)} >
              {TRANSACTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type.replace("_", " ")}
                </option>
              ))}
            </Select>
          </FormControl>

          <FormControl>
            <FormLabel>Select Bills Under Employee</FormLabel>
            <Select
              placeholder="--Please Select--"
              value={formData.employee_id}
              onChange={(e) => handleChange("employee_id", e.target.value)}
            >
              {users?.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </Select>
          </FormControl>

          <FormControl>
            <FormLabel>Select Party</FormLabel>
            <SearchableSelect
              placeholder="--Please Select--"
              value={formData.ledger_id}
              onChange={(e) => handleChange("ledger_id", e.target.value)}
            >
              {ledgers?.map((ledger) => (
                <option key={ledger.id} value={ledger.id}>
                  {ledger.ledger_name}
                </option>
              ))}
            </SearchableSelect>
          </FormControl>

          <FormControl>
            <FormLabel>Enter Voucher No</FormLabel>
            <Input
              placeholder="Voucher Number"
              value={formData.voucher_no}
              onChange={(e) => handleChange("voucher_no", e.target.value)}
            />
          </FormControl>

          <FormControl>
            <FormLabel>Choose Bill</FormLabel>
            <Select
              placeholder="No Bills"
              value={formData.bill_id}
              onChange={(e) => handleChange("bill_id", e.target.value)}
              isDisabled={!bills.length}
            >
              {bills.map((bill) => (
                <option key={bill.id} value={bill.id}>
                  {bill.reference_no || bill.linked_bill_id}
                </option>
              ))}
            </Select>
          </FormControl>

          {/* NEW (Dec 2026): cancelled vouchers are hidden unless asked for */}
          <FormControl>
            <FormLabel>Voucher Status</FormLabel>
            <Select value={formData.voucher_status} onChange={(e) => handleChange("voucher_status", e.target.value)} data-testid="voucher-status">
              <option value="ACTIVE">Active vouchers</option>
              <option value="CANCELLED">Cancelled vouchers</option>
              <option value="ALL">All (cancelled marked)</option>
            </Select>
          </FormControl>

          <FormControl>
            <SimpleGrid columns={2} spacing={4}>
              <CustomDatePicker
                label="From Date"
                name="startDate"
                value={formData.startDate}
                onChange={(date) => handleChange("startDate", date)}
              />
              <CustomDatePicker
                label="To Date"
                name="endDate"
                value={formData.endDate}
                onChange={(date) => handleChange("endDate", date)}
              />
            </SimpleGrid>
          </FormControl>
        </SimpleGrid>

        {error && (
          <Text color="red.500" mt={3} fontSize="sm">
            {error}
          </Text>
        )}

        {/* Search Button */}
        <Box textAlign="right" mt={6}>
          <Button colorScheme="blue" onClick={handleSearch} isLoading={loading} fontWeight="500" fontSize="14px">
            Search
          </Button>
        </Box>
      </Box>

      {/* Results Table */}
      <Box bg="surface.card" mt={10}>
        <Heading fontSize="18px" mb={4}> Transaction Report </Heading>

        {loading ? (
          <Center py={10}>
            <Spinner size="lg" color="blue.500" />
          </Center>
        ) : (
          <>
            <TableContainer borderRadius="8px">
              <Table size="sm" variant="simple" className="productsTable" borderRadius="8px">
                <Thead bg="dkbg.hecf1f1">
                  <Tr>
                    <Th>Bill Date</Th>
                    <Th>Ledger Name</Th>
                    <Th>Under Emp</Th>
                    <Th>Txn Type</Th>
                    <Th>Sub Ledger</Th>
                    <Th>Voucher No</Th>
                    <Th>Type of Ref</Th>
                    <Th>Bill Used</Th>
                    <Th isNumeric>Bill Amount</Th>
                    <Th isNumeric>Bill Due Amount</Th>
                    <Th>Entry Type</Th>
                    <Th>Action</Th>
                    {/* <Th>Sales Bill</Th> */}
                  </Tr>
                </Thead>
                <Tbody fontSize="10px">
                  {reportData.length === 0 ? (
                    <Tr>
                      <Td colSpan={11}>
                        <Center py={6}>
                          <Text color="gray.500">No records found</Text>
                        </Center>
                      </Td>
                    </Tr>
                  ) : (
                    <>
                      <Tr bg="gray.50" fontWeight="bold">
                        <Td></Td>
                        <Td></Td>
                        <Td></Td>
                        <Td></Td>
                        <Td></Td>
                        <Td></Td>
                        <Td></Td>
                        <Td color="red.500" textAlign="right"> Total Amount{formData.voucher_status !== "ACTIVE" ? " (cancelled not added)" : ""} </Td>
                        <Td isNumeric> {grandTotal.toFixed(2)} </Td>
                        <Td></Td>
                        <Td></Td>
                      </Tr>

                      {reportData.map((row) => (
                        <Tr key={`${row.transaction_type}-${row.id}`} opacity={row.is_cancelled ? 0.75 : 1} bg={row.is_cancelled ? "cancelled.rowBg" : undefined}>
                          <Td> {row.bill_date ? formatDate(row.bill_date) : ""} </Td>
                          <Td>{row.ledger_name}</Td>
                          <Td> {row.employee_name || "-"} </Td>
                          <Td>{row.transaction_type}</Td>
                          <Td>{row.sub_ledger}</Td>
                          <Td color='var(--chakra-colors-tx-blue-700) !important' fontWeight="600">
                            {/* {row.voucher_no} */}
                            <Link
                              onClick={() => openVoucher(row.transaction_type, row.reference_id,)}>
                              {row.voucher_no}
                            </Link>
                            {/* NEW (Dec 2026): cancelled voucher, Tally-like */}
                            {row.is_cancelled && (
                              <Tooltip
                                hasArrow
                                label={`Cancelled${row.cancelled_by_name ? ` by ${row.cancelled_by_name}` : ""}${row.cancelled_at ? ` on ${String(row.cancelled_at).slice(0, 16).replace("T", " ")}` : ""}${row.cancel_reason ? ` — ${row.cancel_reason}` : ""}`}
                              >
                                <Badge ml={2} colorScheme="red" variant="solid" fontSize="9px" data-testid="cancelled-badge">CANCELLED</Badge>
                              </Tooltip>
                            )}
                          </Td>
                          <Td>{row.reference_type}</Td>
                          <Td>{row.bill_used}</Td>
                          <Td isNumeric textDecoration={row.is_cancelled ? "line-through" : undefined}> {Number(row.bill_amount).toFixed(2)} </Td>
                          <Td isNumeric> {Number(row.bill_due_amount).toFixed(2)} </Td>
                          <Td>{row.entry_type}</Td>
                          <Td>
                            {!row.is_cancelled && can("EDIT_ACTIVE_VOUCHER") && (
                              <Button size="xs" marginRight={3} colorScheme="purple" variant="outline" ml={1} onClick={() => openFullEdit(row.transaction_type, row.reference_id)} data-testid="full-edit-active-btn">
                                Edit
                              </Button>
                            )}
                            {/* CHANGED (Dec 2026): Tally-like Cancel (CANCEL_VOUCHER, or the old DELETE_TRANSACTION) */}
                            {!row.is_cancelled && (can("CANCEL_VOUCHER") || can("DELETE_TRANSACTION")) && (<Button size="xs" colorScheme="red" variant="outline" onClick={() => handleDeleteClick(row)}>
                              Cancel
                            </Button>)}
                            {/* NEW (31 Dec 2026): Edit (details) / Full edit of an ACTIVE voucher (EDIT_ACTIVE_VOUCHER) */}
                            {/* {!row.is_cancelled && can("EDIT_ACTIVE_VOUCHER") && (
                              <Button size="xs" colorScheme="blue" variant="outline" ml={1} onClick={() => openEdit(row)} data-testid="edit-active-btn">
                                Edit
                              </Button>
                            )} */}
                            
                            {row.is_cancelled && (
                              <Text as="span" fontSize="10px" color="text.muted" noOfLines={2} maxW="160px" whiteSpace="normal">
                                {row.cancel_reason || "Cancelled"}
                              </Text>
                            )}
                            {/* NEW (31 Dec 2026): Edit details of a cancelled voucher (EDIT_CANCELLED_VOUCHER) */}
                            {/* {row.is_cancelled && can("EDIT_CANCELLED_VOUCHER") && (
                              <Button size="xs" colorScheme="blue" variant="outline" mt={1} mr={1} onClick={() => openEdit(row)} data-testid="edit-cancelled-btn">
                                Edit
                              </Button>
                            )} */}
                            {/* NEW (31 Dec 2026): Full edit (items, ledgers, amounts ...) of a cancelled voucher, on its own form */}
                            {row.is_cancelled && can("EDIT_CANCELLED_VOUCHER") && (
                              <Button size="xs" colorScheme="purple" variant="outline" mt={1} mr={1} onClick={() => openFullEdit(row.transaction_type, row.reference_id)} data-testid="full-edit-cancelled-btn">
                                Edit
                              </Button>
                            )}
                            {/* NEW (29 Dec 2026): Reactivate (REACTIVATE_VOUCHER) / Delete permanently (DELETE_VOUCHER) */}
                            {row.is_cancelled && can("REACTIVATE_VOUCHER") && (
                              <Button size="xs" colorScheme="green" variant="outline" mt={1} mr={1} onClick={() => openAction("reactivate", row)} data-testid="reactivate-btn">
                                Reactivate
                              </Button>
                            )}
                            {can("DELETE_VOUCHER") && (
                              <Button size="xs" colorScheme="red" variant="ghost" mt={row.is_cancelled ? 1 : 0} ml={row.is_cancelled ? 0 : 1} onClick={() => openAction("delete", row)} data-testid="delete-btn">
                                Delete
                              </Button>
                            )}
                          </Td>
                        </Tr>
                      ))}
                    </>
                  )}
                </Tbody>
              </Table>
            </TableContainer>

            {reportData.length > 0 && (
              <Pagination
                page={page}
                limit={limit}
                totalItems={totalItems}
                totalPages={totalPages}
                onPageChange={handlePageChange}
                onLimitChange={handleLimitChange}
              />
            )}
          </>
        )}
      </Box>
    </Box>
  );
}

export default PartyTransactionReport;