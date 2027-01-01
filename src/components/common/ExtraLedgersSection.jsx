// components/common/ExtraLedgersSection.jsx — NEW (1 Jan 2027, Package 10)
// The "Extra Ledgers" section of the Credit Note forms (direct Credit Note, Credit Note request,
// Credit Note approval). Same rows, look and rules as the Sales voucher's Extra Ledgers:
//   Ledger | Amount | + / − | Comments | add / remove
//   - the amount and + / − are usable only after a ledger is chosen (utils/extraLedgerRules)
//   - clearing the ledger clears the amount and sets the row back to "+"
//   - a row counts in the totals only when its ledger is chosen
// PLUS adds to the credit note total, MINUS (Less) deducts from it, e.g. freight recovered on a return.
//
//   <ExtraLedgersSection rows={extraLedgers} ledgers={customerList} onChange={(rows) => ...} />
//   <ExtraLedgerSummaryLines rows={extraLedgers} ledgers={customerList} />   (Tax Summary lines)
import React from "react";
import { Box, Button, Flex, Input, Table, Tbody, Td, Text, Th, Thead, Tr } from "@chakra-ui/react";
import SearchableSelect from "./SearchableSelect";
import { countedRows, hasAmount, missingLedger, LEDGER_FIRST, ROW_NEEDS_LEDGER } from "../../utils/extraLedgerRules";

export const emptyExtraLedger = () => ({ ledger_id: "", amount: "", comments: "", operation: "PLUS" });

// the section always shows at least this many rows
export const DEFAULT_EXTRA_LEDGER_ROWS = 4;

// keeps the given rows and adds blank ones until there are DEFAULT_EXTRA_LEDGER_ROWS
const withDefaultRows = (rows) => {
  const list = rows || [];
  const missing = Math.max(0, DEFAULT_EXTRA_LEDGER_ROWS - list.length);
  return [...list, ...Array.from({ length: missing }, emptyExtraLedger)];
};

// + PLUS rows − MINUS rows (rows with a ledger only), 2 decimals
export const extraLedgerNet = (rows) =>
  Number(
    countedRows(rows)
      .reduce((s, r) => s + (r.operation === "MINUS" ? -Number(r.amount || 0) : Number(r.amount || 0)), 0)
      .toFixed(2),
  );

// the rows sent to the server (ledger and amount), like Sales
export const extraLedgersToSend = (rows) =>
  (rows || [])
    .filter((r) => r.ledger_id && Number(r.amount) > 0)
    .map((r) => ({ ledger_id: r.ledger_id, amount: Number(r.amount), operation: r.operation === "MINUS" ? "MINUS" : "PLUS", comments: r.comments || "" }));

// rows loaded back (draft / approval payload / edit): always at least one (empty) row
// (the section itself pads them to DEFAULT_EXTRA_LEDGER_ROWS when editable)
export const extraLedgersFrom = (list) =>
  Array.isArray(list) && list.length
    ? list.map((l) => ({
        ledger_id: l.ledger_id === null || l.ledger_id === undefined ? "" : String(l.ledger_id),
        amount: l.amount === null || l.amount === undefined ? "" : l.amount,
        comments: l.comments || "",
        operation: l.operation === "MINUS" ? "MINUS" : "PLUS",
      }))
    : [emptyExtraLedger()];

export const ExtraLedgersSection = ({ rows, ledgers, onChange, isReadOnly = false, headerBg = "#4f9190", sx }) => {
  // read-only views show only the saved rows; editable forms show at least 5
  const list = isReadOnly ? (rows && rows.length ? rows : [emptyExtraLedger()]) : withDefaultRows(rows);
  const set = (index, patch) => onChange(list.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  return (
    <Box
      bg="var(--chakra-colors-surface-card)"
      border="1px solid var(--chakra-colors-dkbd-hd0d7de)"
      borderRadius="6px"
      mb={3}
      boxShadow="0 1px 3px rgba(0,0,0,0.06)"
      sx={sx}
      data-testid="credit-note-extra-ledgers"
    >
      <Flex bg={headerBg} color="white" px={4} py={2} justify="space-between" align="center" borderTopRadius="6px">
        <Text fontWeight="500" fontSize="sm">Extra Ledgers</Text>
        {/* <Text fontSize="11px" opacity={0.9}>+ adds to the credit note · − deducts (e.g. freight recovered)</Text> */}
      </Flex>
      <Table size="sm">
        <Thead>
          <Tr>
            <Th>Ledger</Th>
            <Th>Amount</Th>
            <Th>+ / -</Th>
            <Th>Comments</Th>
            <Th></Th>
          </Tr>
        </Thead>
        <Tbody>
          {list.map((row, index) => (
            <Tr key={index}>
              <Td minW="220px">
                <SearchableSelect
                  value={row.ledger_id}
                  isInvalid={missingLedger(row)}
                  isDisabled={isReadOnly}
                  onChange={(e) => {
                    const v = e.target.value;
                    // no ledger -> no amount (and back to "+"), as in Sales
                    set(index, v ? { ledger_id: v } : { ledger_id: "", amount: "", operation: "PLUS" });
                  }}
                >
                  <option value="">Select</option>
                  {(ledgers || []).map((l) => (
                    <option key={l.id} value={l.id}>{l.ledger_name}</option>
                  ))}
                </SearchableSelect>
                {missingLedger(row) && <Text fontSize="11px" color="red.500" mt="2px">{ROW_NEEDS_LEDGER}</Text>}
              </Td>
              <Td>
                <Input
                  size="sm"
                  type="number"
                  value={row.amount}
                  isDisabled={isReadOnly || (!row.ledger_id && !hasAmount(row))}
                  placeholder={row.ledger_id ? "0.00" : LEDGER_FIRST}
                  isInvalid={missingLedger(row)}
                  onChange={(e) => set(index, { amount: e.target.value })}
                />
              </Td>
              <Td>
                <Button
                  size="sm"
                  colorScheme={row.operation === "PLUS" ? "red" : "green"}
                  isDisabled={isReadOnly || !row.ledger_id}
                  title={row.ledger_id ? (row.operation === "PLUS" ? "Adds to the credit note — click to deduct instead" : "Deducted from the credit note — click to add instead") : LEDGER_FIRST}
                  onClick={() => set(index, { operation: row.operation === "PLUS" ? "MINUS" : "PLUS" })}
                >
                  {row.operation === "PLUS" ? "−" : "+"}
                </Button>
              </Td>
              <Td>
                <Input size="sm" value={row.comments} isDisabled={isReadOnly} onChange={(e) => set(index, { comments: e.target.value })} />
              </Td>
              <Td>
                <Flex gap={2}>
                  <Button
                    size="sm"
                    colorScheme="teal"
                    isDisabled={isReadOnly || !row.ledger_id}
                    title={row.ledger_id ? "Add another ledger row" : "Select a ledger in this row first"}
                    onClick={() => onChange([...list, emptyExtraLedger()])}
                  >
                    +
                  </Button>
                  {!isReadOnly && (list.length > DEFAULT_EXTRA_LEDGER_ROWS || row.ledger_id || row.comments || hasAmount(row)) && (
                    <Button size="sm" colorScheme="red" variant="ghost" onClick={() => onChange(list.filter((_, i) => i !== index))}>
                      ×
                    </Button>
                  )}
                </Flex>
              </Td>
            </Tr>
          ))}
        </Tbody>
      </Table>
    </Box>
  );
};

// the extra ledger lines of the Tax Summary (between Subtotal and Total), as in Sales
export const ExtraLedgerSummaryLines = ({ rows, ledgers }) => (
  <>
    {(rows || [])
      .filter((row) => row.ledger_id && Number(row.amount) !== 0 && row.amount !== "")
      .map((row, i) => {
        const name = (ledgers || []).find((l) => String(l.id) === String(row.ledger_id))?.ledger_name || "Extra";
        const isPlus = row.operation !== "MINUS";
        const color = isPlus ? "var(--chakra-colors-tx-green-600)" : "red.500";
        return (
          <Flex
            key={i}
            justify="space-between"
            align="center"
            px={3}
            py="6px"
            borderBottom="1px solid var(--chakra-colors-dkbd-hf0f4f0)"
            bg={isPlus ? "var(--chakra-colors-dkbg-hf0fdf4)" : "var(--chakra-colors-dkbg-hfff5f5)"}
          >
            <Text fontSize="12px" color={color} fontWeight="500">{isPlus ? "＋" : "－"} {name}</Text>
            <Text fontSize="12px" color={color} fontWeight="600">{isPlus ? "+" : "-"}₹{Number(row.amount || 0).toFixed(2)}</Text>
          </Flex>
        );
      })}
  </>
);

export default ExtraLedgersSection;