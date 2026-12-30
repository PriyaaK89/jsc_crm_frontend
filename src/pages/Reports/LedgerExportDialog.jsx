// pages/Reports/LedgerExportDialog.jsx — NEW (Package Y, Dec 2026)
// "Export Ledger" dialog, like Tally's export screen: format (PDF / Excel), A4 page orientation
// and the details to show (checkboxes). The ticks control the PDF; Excel always has every detail.
import React, { useEffect, useState } from "react";
import {
  Box, Button, Checkbox, Divider, Flex, Modal, ModalBody, ModalCloseButton, ModalContent, ModalFooter,
  ModalHeader, ModalOverlay, Radio, RadioGroup, SimpleGrid, Stack, Text,
} from "@chakra-ui/react";
import { DEFAULT_EXPORT_OPTIONS } from "./ledgerStatementExport";

const CHECKS = [
  ["showPartyAddress", "Show party's address details also", "Address, GSTIN and mobile under the party name"],
  ["showVoucherNumbers", "Show voucher numbers also", "A Vch No. column"],
  ["showInventory", "Show inventory details", "Items, quantity, rate and amount under each Sales / Purchase / Credit / Debit note"],
  // NEW (29 Dec 2026)
  ["showBatchDetails", "Show batch details", "Batch number (with quantity and expiry) under each item"],
  ["showReferenceNumber", "Show reference number", "Invoice reference / supplier invoice no. / bills adjusted, under each voucher"],
  ["showNarrations", "Show narrations", "The voucher's narration under it"],
  ["showRunningBalance", "Show running balance", "A Balance column after every voucher"],
  ["includeOpeningBalance", "Include opening balance", "The balance at the start of the period as the first line"],
];

const LedgerExportDialog = ({ isOpen, onClose, initialFormat = "PDF", partyName, period, busy, onExport }) => {
  const [format, setFormat] = useState(initialFormat);
  const [opts, setOpts] = useState(DEFAULT_EXPORT_OPTIONS);

  useEffect(() => {
    if (isOpen) setFormat(initialFormat);
  }, [isOpen, initialFormat]);

  const isPdf = format === "PDF";
  const set = (k, v) => setOpts((p) => ({ ...p, [k]: v }));

  return (
    <Modal isOpen={isOpen} onClose={() => !busy && onClose()} size="xl" isCentered>
      <ModalOverlay />
      <ModalContent borderRadius="14px" overflow="hidden">
        <ModalHeader bg="#0E2F21" color="white" fontSize="16px" py={3}>
          Export Ledger
          {partyName ? (
            <Text fontSize="12px" fontWeight="500" color="#F5C863" mt={0.5}>
              {partyName}{period ? `  ·  ${period}` : ""}
            </Text>
          ) : null}
        </ModalHeader>
        <ModalCloseButton color="white" isDisabled={busy} />
        <ModalBody py={4}>
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <Box>
              <Text fontSize="11px" fontWeight="700" color="gray.500" textTransform="uppercase" mb={1.5}>Format</Text>
              <RadioGroup value={format} onChange={setFormat}>
                <Stack direction="row" spacing={5}>
                  <Radio value="PDF" colorScheme="green" data-testid="export-format-pdf">PDF</Radio>
                  <Radio value="EXCEL" colorScheme="green" data-testid="export-format-excel">Excel</Radio>
                </Stack>
              </RadioGroup>
            </Box>
            <Box opacity={isPdf ? 1 : 0.45}>
              <Text fontSize="11px" fontWeight="700" color="gray.500" textTransform="uppercase" mb={1.5}>Page (A4)</Text>
              <RadioGroup value={opts.orientation} onChange={(v) => set("orientation", v)} isDisabled={!isPdf}>
                <Stack direction="row" spacing={5}>
                  <Radio value="portrait" colorScheme="green">Portrait</Radio>
                  <Radio value="landscape" colorScheme="green">Landscape</Radio>
                </Stack>
              </RadioGroup>
            </Box>
          </SimpleGrid>
          <Divider my={4} />
          <Flex justify="space-between" align="baseline" mb={2}>
            <Text fontSize="11px" fontWeight="700" color="gray.500" textTransform="uppercase">Show in the statement</Text>
            {!isPdf && <Text fontSize="11px" color="gray.500">Excel always contains every detail (items, batches, Ref. No., narration)</Text>}
          </Flex>
          <Stack spacing={2.5} opacity={isPdf ? 1 : 0.45}>
            {CHECKS.map(([key, label, hint]) => (
              <Checkbox key={key} colorScheme="green" isChecked={!!opts[key]} isDisabled={!isPdf}
                onChange={(e) => set(key, e.target.checked)} data-testid={`export-opt-${key}`} alignItems="flex-start">
                <Text fontSize="14px" fontWeight="600" lineHeight="1.2">{label}</Text>
                <Text fontSize="12px" color="gray.500">{hint}</Text>
              </Checkbox>
            ))}
          </Stack>
        </ModalBody>
        <ModalFooter bg="gray.50" gap={2}>
          <Button size="sm" variant="ghost" onClick={onClose} isDisabled={busy}>Cancel</Button>
          <Button size="sm" bg="#1F8F56" color="white" _hover={{ bg: "#186B45" }} isLoading={busy}
            onClick={() => onExport(format, opts)} data-testid="export-confirm">
            {isPdf ? "Download PDF" : "Download Excel"}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default LedgerExportDialog;
