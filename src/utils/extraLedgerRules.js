// utils/extraLedgerRules.js — NEW (1 Jan 2027): Extra / Additional ledger rows must have a ledger.
//
// Why: a row with an amount but no ledger was counted in the voucher total but dropped when saving
// (only rows with a ledger are sent), so the party was debited e.g. ₹15,590 while the Sales A/c got
// ₹16,050 — an unbalanced voucher. Now:
//   - a row counts in the totals only when its ledger is chosen (countedRows)
//   - the amount / + − are usable only after the ledger is chosen (the forms)
//   - saving is refused while a row has an amount without a ledger (extraLedgerError)

// the row has a non-zero amount
export const hasAmount = (row) => {
  if (!row || row.amount === "" || row.amount === null || row.amount === undefined) return false;
  const n = Number(row.amount);
  return !Number.isNaN(n) && n !== 0;
};

// an amount without a ledger (not allowed)
export const missingLedger = (row) => hasAmount(row) && !row.ledger_id;

// rows that count in the totals (ledger chosen)
export const countedRows = (rows) => (rows || []).filter((r) => r && r.ledger_id);

// null, or { index, message } for the first row with an amount but no ledger
export const extraLedgerError = (rows) => {
  const list = rows || [];
  const index = list.findIndex(missingLedger);
  if (index < 0) return null;
  const amt = Math.abs(Number(list[index].amount)).toFixed(2);
  return {
    index,
    message: `Extra ledger row ${index + 1}: select a ledger for ₹${amt}, or clear the amount.`,
  };
};

// the toast shown when saving is refused
export const extraLedgerToast = (err) => ({
  title: "Select a ledger",
  description: err.message,
  status: "error",
  duration: 5000,
  isClosable: true,
});

export const LEDGER_FIRST = "Select ledger first";
export const ROW_NEEDS_LEDGER = "Select a ledger for this amount";
