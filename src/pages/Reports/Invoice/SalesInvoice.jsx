import React, { useEffect, useRef, useState } from "react";
import { Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalCloseButton, Box, Flex, Text, Table, Thead, Tbody, Tr, Td, Th, Button, Spinner, Divider, VStack, Img, HStack,} from "@chakra-ui/react";
import API from "../../../services/api";
import { API_ENDPOINTS } from "../../../services/endpoints";
import stamp_img from "../../../assets/images/stamp_jsc.png";
import jamidara_seeds_logo from "../../../assets/images/jsc_logo_.png";
import { useLocation } from "react-router-dom";

const SalesInvoice = ({ isOpen, onClose, invoiceId }) => {
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const printRef = useRef();
console.log(invoiceId,"invoiceid")
  const location = useLocation();

console.log(location.pathname ,"pathname")

  const fetchInvoice = async () => {
    if (!invoiceId) return;
    try {
      setLoading(true);
      const response = await API.get(
        `${API_ENDPOINTS.GET_SALES_INVOICE}/${invoiceId}`
      );
      if (response.status === 200) {
        setInvoice(response.data.data);
      }
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && invoiceId) {
      fetchInvoice();
    }
    if (!isOpen) {
      setInvoice(null);
    }
  }, [isOpen, invoiceId]);

  const handleDownloadPdf = async () => {
    try {
      setDownloading(true);
      const html2pdf = (await import("html2pdf.js")).default;
      const element = printRef.current;
      const options = {
        margin: 5,
        filename: `Sales_Invoice_${invoice?.sale?.voucher_no || invoiceId}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      };
      await html2pdf().set(options).from(element).save();
    } catch (error) {
      console.log("PDF download error:", error);
    } finally {
      setDownloading(false);
    }
  };

  const numberToWords = (num) => {
    const ones = [
      "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight",
      "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen",
      "Sixteen", "Seventeen", "Eighteen", "Nineteen",
    ];
    const tens = [
      "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy",
      "Eighty", "Ninety",
    ];

    const convert = (n) => {
      if (n === 0) return "";
      if (n < 20) return ones[n] + " ";
      if (n < 100)
        return tens[Math.floor(n / 10)] + (n % 10 ? " " + ones[n % 10] : "") + " ";
      if (n < 1000)
        return ones[Math.floor(n / 100)] + " Hundred " + convert(n % 100);
      if (n < 100000)
        return convert(Math.floor(n / 1000)) + "Thousand " + convert(n % 1000);
      if (n < 10000000)
        return convert(Math.floor(n / 100000)) + "Lakh " + convert(n % 100000);
      return (
        convert(Math.floor(n / 10000000)) + "Crore " + convert(n % 10000000)
      );
    };

    const intPart = Math.floor(num);
    const result = convert(intPart).trim();
    return result ? "Rupees " + result + " Only" : "Rupees Zero Only";
  };

  const renderInvoiceContent = () => {
    if (!invoice) return null;

    const sale = invoice.sale;
    const items = invoice.items;
    const extraLedgers = invoice.extraLedgers || [];

    // ── Consignee Details ───────────────────────────────────────
    const hasValue = (value) =>
      !["", "-", "null", "undefined"].includes(
        String(value ?? "").trim().toLowerCase()
      );

    const consigneeFields = [
      { label: "Dealer", value: sale.consignee_dealer },
      { label: "Proprietor", value: sale.consignee_proprietor },
      { label: "Contact no.", value: sale.consignee_contact },
      { label: "Address", value: sale.consignee_address },
      { label: "GSTN", value: sale.consignee_gstn_no },
    ];

    const hasConsignee = consigneeFields.some((field) => hasValue(field.value));

    // ── Totals ──────────────────────────────────────────────────
    const totalQty = items.reduce(
      (sum, item) => sum + parseFloat(item.billed_qty || 0),
      0
    );
    const totalAmount = items.reduce(
      (sum, item) => sum + parseFloat(item.amount || 0),
      0
    );
    const totalTaxAmount = items.reduce(
      (sum, item) =>
        sum +
        parseFloat(item.igst_amount || 0) +
        parseFloat(item.cgst_amount || 0) +
        parseFloat(item.sgst_amount || 0),
      0
    );

    const itemsTotal = items.reduce(
      (sum, item) => sum + parseFloat(item.amount || 0),
      0
    );
    const taxTotal = items.reduce(
      (sum, item) =>
        sum +
        parseFloat(item.igst_amount || 0) +
        parseFloat(item.cgst_amount || 0) +
        parseFloat(item.sgst_amount || 0),
      0
    );

    // Extra ledger amounts (e.g. freight, discount, etc.)
 

    const extraLedgersTotal =
  invoice.extraLedgersNet ??
  extraLedgers.reduce((sum, el) => sum + parseFloat(el.signed_amount ?? el.amount ?? 0), 0);

const grossTotal = itemsTotal + taxTotal + extraLedgersTotal;
    const finalTotal = Math.round(grossTotal);
    const roundOff = finalTotal - grossTotal;

    return (
      <Box
        ref={printRef}
        bg="white"
        maxW="900px"
        mx="auto"
        fontFamily="serif"
        fontSize="13px"
        p={0}
      >
        {/* ===== COMPANY HEADER ===== */}
        <Box py={0}>
          <img
            src={jamidara_seeds_logo}
            alt="logo"
            style={{ width: "140px" }}
          />
        </Box>

        <Text textAlign="center" fontSize="16px" fontWeight="900" color="brown" textDecoration="underline" fontFamily="serif" mb={2}>
          INVOICE
        </Text>

        <Box mb={2}>
          <Text fontFamily="serif" color="black" fontSize="10px" fontWeight="900"> JAMIDARA SEEDS CORPORATION </Text>
          <Text fontFamily="serif" color="black" fontSize="10px"> P.B. Road Rane Bannure Distric-HAVERI,KARNATAKA </Text>
          <Text fontFamily="serif" color="black" fontSize="10px"> REG.ADD. 73,GANESH NAGAR-MURLIPURA JAIPUR </Text>
          <Text fontFamily="serif" color="black" fontSize="10px"> Phone no: +919414429966 </Text>
          <Text fontFamily="serif" color="black" fontSize="10px"> Email: jamidaraseedscorporation@gmail.com </Text>
          <Text fontFamily="serif" color="black" fontSize="10px"> GSTIN: 08AANFJ6936B1Z7 </Text>
          <Text fontFamily="serif" color="black" fontSize="10px"> State: Rajasthan </Text>
        </Box>

        {/* ===== BILL TO + CONSIGNEE + TRANSPORT DETAILS ===== */}
        <Table size="sm" variant="unstyled" mb={1}>
          <Thead>
            <Tr>
              <Th fontSize="10px">Bill To:</Th>
              {hasConsignee && <Th fontSize="10px">Consignee Details</Th>}
              <Th fontSize="10px">Transportation Details</Th>
              <Th fontSize="10px"></Th>
            </Tr>
          </Thead>
          <Tbody>
            <Tr>
              {/* Bill To */}
              <Td verticalAlign="top">
                <Text fontFamily="serif" color="black" fontSize="10px" fontWeight="900">
                  {sale.firm_name}
                </Text>
                <Text fontFamily="serif" color="black" fontSize="10px">
                  Contact No.: {sale.customer_mobile || "-"}
                </Text>
                <Text fontFamily="serif" color="black" fontSize="10px">
                  Address: {sale.customer_address || "-"}
                </Text>
                <Text fontFamily="serif" color="black" fontSize="10px">
                  GSTN No.: {sale.customer_gst || "-"}
                </Text>
              </Td>

              {/* Consignee Details */}
              {hasConsignee && (
                <Td verticalAlign="top">
                  {consigneeFields.map((field) => (
                    <Text key={field.label} fontFamily="serif" color="black" fontSize="10px">
                      {field.label}: {hasValue(field.value) ? field.value : "-"}
                    </Text>
                  ))}
                </Td>
              )}

              {/* Transport Details */}
              <Td verticalAlign="top">
                <Text fontFamily="serif" color="black" fontSize="10px">
                  Transport Name: By {sale.transport_name || "-"}
                </Text>
                <Text fontFamily="serif" color="black" fontSize="10px">
                  E-Way No.: {sale.eway_number || "-"}
                </Text>
                <Text fontFamily="serif" color="black" fontSize="10px">
                  Transport GST.: {sale.transporter_gst || "-"}
                </Text>
                <Text fontFamily="serif" color="black" fontSize="10px">
                  Delivery Place.: {sale.delivery_place || "-"}
                </Text>
                <Text fontFamily="serif" color="black" fontSize="10px">
                  Vehicle No.: {sale.vehicle_no || "-"}
                </Text>
                <Text fontFamily="serif" color="black" fontSize="10px">
                  Delivery Dt.:{" "}
                  {sale.sales_date
                    ? new Date(sale.sales_date).toLocaleDateString("en-GB")
                    : "-"}
                </Text>
                <Text fontFamily="serif" color="black" fontSize="10px">
                  Delivery Loc.: {sale.destination || "-"}
                </Text>
              </Td>

              {/* Right Meta Column */}
              <Td verticalAlign="top">
                <Text fontFamily="serif" color="black" fontSize="10px" fontWeight="900">
                  Under Emp.: {sale.employee_under_name || "-"}
                </Text>
                <Text fontFamily="serif" color="black" fontSize="10px" fontWeight="900">
                  Party Id.: {sale.party_id || "-"}
                </Text>
                <Text fontFamily="serif" color="black" fontSize="10px" fontWeight="900">
                  Order No.: {sale.order_no || "-"}
                </Text>
                <Text fontFamily="serif" color="black" fontSize="10px" fontWeight="900">
                  Order Date:{" "}
                  {sale.sales_date
                    ? new Date(sale.sales_date).toLocaleDateString("en-GB")
                    : "-"}
                </Text>
                <Text fontFamily="serif" color="black" fontSize="10px" fontWeight="900">
                  Bill No.: {sale.voucher_no}
                </Text>
                <Text fontFamily="serif" color="black" fontSize="10px" fontWeight="900">
                  Bill Date:{" "}
                  {sale.sales_date
                    ? new Date(sale.sales_date).toLocaleDateString("en-GB")
                    : "-"}
                </Text>
              </Td>
            </Tr>
          </Tbody>
        </Table>

        <Divider borderColor="#4e4e4e" />

        {/* ===== ITEMS TABLE ===== */}
        <Box overflowX="auto">
          <Table
            size="sm"
            variant="unstyled"
            sx={{ borderCollapse: "collapse" }}
            className="purchase_invoice_table" >
            <Thead>
              <Tr borderTop="1px solid #4e4e4e" borderBottom="1px solid #4e4e4e">
                <Th>S.N.</Th>
                <Th>Item name</Th>
                <Th>HSN Code</Th>
                <Th>Quantity</Th>
                <Th>Price</Th>
                <Th>Unit</Th>
                <Th>Case/Bag</Th>
                <Th>Amount</Th>
                <Th>GST</Th>
                <Th>Tax Amount</Th>
              </Tr>
            </Thead>
            <Tbody>
              {items.map((item, index) => {
                const igstPct = parseFloat(item.igst_percent || 0);
                const cgstPct = parseFloat(item.cgst_percent || 0);
                const sgstPct = parseFloat(item.sgst_percent || 0);
                const taxPct = igstPct || cgstPct + sgstPct;
                const taxAmount =
                  parseFloat(item.igst_amount || 0) +
                  parseFloat(item.cgst_amount || 0) +
                  parseFloat(item.sgst_amount || 0);

                const batchInfo = [
                  item.batch_no ? `${item.batch_no}` : null,
                  item.mfg_date
                    ? `MFG: ${new Date(item.mfg_date).toLocaleDateString("en-GB")}`
                    : null,
                  item.expiry_date
                    ? `EXP: ${new Date(item.expiry_date).toLocaleDateString("en-GB")}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" | ");

                return (
                  <Tr key={item.id} borderBottom="1px solid #ccc">
                    <Td>{index + 1}</Td>
                    <Td>
                      <Text fontFamily="serif" color="black" fontWeight="semibold">
                        {item.item_name}
                      </Text>
                      {batchInfo && (
                        <Text fontFamily="serif" color="black" fontSize="11px">
                          ({batchInfo})
                        </Text>
                      )}
                    </Td>
                    <Td textAlign="center">{item.hsn_code || "-"}</Td>
                    <Td textAlign="center">
                      {parseFloat(item.billed_qty).toFixed(0)}
                    </Td>
                    <Td textAlign="center">
                      {parseFloat(item.rate).toFixed(2)}
                    </Td>
                    <Td textAlign="center">{item.unit_name || "-"}</Td>
                    <Td textAlign="center">{item.calculated_bulk_unit || "-"}</Td>
                    <Td textAlign="right">
                      {parseFloat(item.amount).toFixed(2)}
                    </Td>
                    <Td textAlign="center">
                      {taxPct > 0 ? `${taxPct.toFixed(1)} %` : "Not Applicable"}
                    </Td>
                    <Td textAlign="right">{taxAmount.toFixed(2)}</Td>
                  </Tr>
                );
              })}

              {/* Totals Row */}
              <Tr borderTop="1px solid #4e4e4e" fontWeight="bold" bg="gray.50">
                <Td fontSize="10px" border="1px solid #ddd" padding="4px" />
                <Td fontSize="10px" border="1px solid #ddd" padding="4px" fontWeight="bold">
                  TOTAL
                </Td>
                <Td fontSize="10px" border="1px solid #ddd" padding="4px" />
                <Td fontSize="10px" border="1px solid #ddd" padding="4px" textAlign="center">
                  {totalQty.toFixed(0)}
                </Td>
                <Td fontSize="10px" border="1px solid #ddd" padding="4px" />
                <Td fontSize="10px" border="1px solid #ddd" padding="4px" />
                <Td fontSize="10px" border="1px solid #ddd" padding="4px" />
                <Td fontSize="10px" border="1px solid #ddd" padding="4px" textAlign="right">
                  {totalAmount.toFixed(2)}
                </Td>
                <Td fontSize="10px" border="1px solid #ddd" padding="4px" />
                <Td fontSize="10px" border="1px solid #ddd" padding="4px" textAlign="right">
                  {totalTaxAmount.toFixed(2)}
                </Td>
              </Tr>
            </Tbody>
          </Table>
        </Box>

        {/* ===== EXTRA LEDGERS (Particulars section) ===== */}
        {extraLedgers.length > 0 && (
          <Box mt={2}>
            <Table size="sm"
            variant="unstyled"
            sx={{ borderCollapse: "collapse" }}
            className="purchase_invoice_table">
              <Thead>
                <Tr borderTop="1px solid #4e4e4e" borderBottom="1px solid #4e4e4e">
                  <Th fontSize="10px">S.N.</Th>
                  <Th fontSize="10px">Particulars</Th>
                  <Th fontSize="10px" textAlign="right">Amount</Th>
                </Tr>
              </Thead>
              <Tbody>
                {extraLedgers.map((el, index) => {
  const isPlus = el.operation === "PLUS";
  const amt = parseFloat(el.amount || 0);
  return (
    <Tr key={el.id} borderBottom="1px solid #ccc">
      <Td fontSize="10px">{index + 1}</Td>
      <Td fontSize="10px">{el.ledger_name}</Td>
      <Td fontSize="10px" textAlign="right" color={isPlus ? "green.600" : "red.600"}>
        {isPlus ? "+" : "-"}{amt.toFixed(2)}
      </Td>
    </Tr>
  );
})}
              </Tbody>
            </Table>
          </Box>
        )}

     {/* ===== GST SUMMARY ===== */}
<Flex justify="flex-end" mt={2} pb={1}>
  <Box minW="260px">

    {sale?.tax_mode === "CGST_SGST" && (
      <>
        <Flex justify="space-between">
          <Text fontSize="12px" fontWeight="600">CGST :</Text>
          <Text fontSize="12px" fontWeight="600">
            {Number(sale?.cgst_total || 0).toFixed(2)}
          </Text>
        </Flex>

        <Flex justify="space-between">
          <Text fontSize="12px" fontWeight="600">SGST :</Text>
          <Text fontSize="12px" fontWeight="600">
            {Number(sale?.sgst_total || 0).toFixed(2)}
          </Text>
        </Flex>
      </>
    )}

    {sale?.tax_mode === "IGST" && (
      <Flex justify="space-between">
        <Text fontSize="12px" fontWeight="600">IGST :</Text>
        <Text fontSize="12px" fontWeight="600">
          {Number(sale?.igst_total || 0).toFixed(2)}
        </Text>
      </Flex>
    )}

  </Box>
</Flex>

        {/* ===== TOTALS ===== */}
      
        <Divider borderColor="#4e4e4e" mt={1} />

        <Flex justify="space-between" px={2} py={1} fontWeight="bold" fontSize="12px">
          <Text>TOTAL :</Text>
          <Text>{finalTotal.toFixed(2)}</Text>
        </Flex>

        <Divider borderColor="#4e4e4e" mt={1} />

        {/* ===== AMOUNT IN WORDS ===== */}
        <Flex gap={2} py={1} borderBottom="1px solid #4e4e4e" fontSize="11px">
          <Text fontFamily="serif" color="black" fontWeight="bold" minW="fit-content">
            Amount In Words :
          </Text>
          <Text>{numberToWords(finalTotal)}</Text>
        </Flex>

        {/* ===== NARRATION ===== */}
        <Flex gap={2} py={1} borderBottom="1px solid #4e4e4e" fontSize="11px">
          <Text fontFamily="serif" color="black" fontWeight="bold" minW="fit-content">
            Narration :
          </Text>
          <Text>{sale.narration || "-"}</Text>
        </Flex>

        {/* ===== SIGNATURES ===== */}
        <Flex justify="space-between" mt="10px" mb="8px" px={4} alignItems="end">
          <Text fontFamily="serif" color="black" fontWeight="bold" fontSize="14px">
            Receiver's Signature
          </Text>
          <VStack>
            <Img src={stamp_img} width="70px" />
            <Text fontFamily="serif" color="black" fontWeight="bold" fontSize="14px">
              Authorizer Signature
            </Text>
          </VStack>
        </Flex>

        {/* ===== BANK DETAILS ===== */}
        <Box
          borderTop="1px solid #000"
          pt={3}
          pb={2}
          borderBottom="1px solid #4e4e4e"
          fontSize="10px"
        >
          <Text fontFamily="serif" color="black" fontWeight="bold" mb={1}>
            Bank Details :
          </Text>
          <HStack justifyContent="space-between" alignItems="baseline">
            <VStack alignItems="baseline" gap={0}>
          <Text>Company Name : JAMIDARA SEEDS CORPORATION</Text>
          <Text>Bank Name : STATE BANK OF INDIA</Text>
          <Text>Bank Name : ICICI BANK</Text>
          </VStack>
          <VStack alignItems="baseline" gap={0}>
          <Text>Account No. : 61180709821</Text>
          <Text>Account No. : JSCRAJP53</Text>
          </VStack>
          <VStack alignItems="baseline" gap={0}>
          <Text>IFSC Code : SBIN0031764</Text>
          <Text>IFSC Code : ICIC0000106</Text>
          </VStack>
          </HStack>
        </Box>

        {/* ===== RULES & REGULATIONS ===== */}
        <Box border="1px solid #000" mt={3} p={1} fontSize="8px">
          <Text fontFamily="serif" color="black" fontWeight="bold" textDecoration="underline" mb={1}>
            Rules & Regulations
          </Text>
          <Text fontFamily="serif" color="black" mt="1px">
            ❖ All cash discount plans and other plans shall be valid as per the
            rules and conditions of the company.
          </Text>
          <Text fontFamily="serif" color="black" mt="1px">
            ❖ If any goods packet is received by the distributor, it will have
            to be reported to the company within three days of receipt of the
            goods, after which the complaint will not be valid.
          </Text>
          <Text fontFamily="serif" color="black" mt="1px">
            ❖ The freight fare for the goods will be paid by the company only
            for the price marked on the Bill-T.
          </Text>
          <Text fontFamily="serif" color="black" mt="1px">
            ❖ Transport fare will be paid by the company to the distributor only
            after the borrowing time of the bill is paid within 45 days.
          </Text>
          <Text fontFamily="serif" color="black" mt="1px">
            ❖ Company has full rights to do changes in the value of any product
            & schemes at any time.
          </Text>
          <Text fontFamily="serif" color="black" mt="1px">
            ❖ Distributor has to send the notice to the company within 7 days if
            any complaint regarding the product or anything, otherwise it will
            be discarded.
          </Text>
          <Text fontFamily="serif" color="black" mt="1px">
            ❖ Goods once sold will not be taken back.
          </Text>
          <Text fontFamily="serif" color="black" mt="1px">
            ❖ Interest @24% P.A. will be charged on late payment after 45 Days.
          </Text>
          <Text fontFamily="serif" color="black" mt="1px">
            ❖ Supercash bill payment is mandatory within 7 days from bill date!
            If bill is not paid within the time period, the bill automatically
            will be converted to regular price.
          </Text>
        </Box>
      </Box>
    );
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="5xl">
      <ModalOverlay />
      <ModalContent maxW="960px">

        {/* MODAL HEADER */}
        <ModalHeader borderBottom="1px solid #e2e8f0" py={3}>
          <Flex justify="space-between" align="center" pr={8}>
            <Text fontSize="16px" fontWeight="600">{location.pathname === "/report/party-ledger-report" ? "Sales Invoice" : "Bill of Supply"}  </Text>
            <Button
              colorScheme="green"
              size="sm"
              fontSize="12px"
              height="34px"
              fontWeight="500"
              isLoading={downloading}
              loadingText="Downloading..."
              isDisabled={!invoice || loading}
              onClick={handleDownloadPdf}
            >
              Download PDF
            </Button>
          </Flex>
        </ModalHeader>

        <ModalCloseButton />

        {/* MODAL BODY */}
        <ModalBody p={4}>
          {loading ? (
            <Flex justify="center" align="center" py={16}>
              <Spinner size="xl" />
            </Flex>
          ) : !invoice ? (
            <Text fontFamily="serif" color="black" p={10}> Invoice not found </Text>
          ) : (
            renderInvoiceContent()
          )}
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

export default SalesInvoice;