// utils/billWiseAutoAllocate.js — NEW (1 Jan 2027, Package 12)
// CHANGED (1 Jan 2027, Package 14): Receipt and Payment now use the step-by-step flow at the end of
// this file (openFirstRows / selectBillStep / openNextRow / reallocateRows). autoAllocateBills below
// is kept unchanged but is no longer called by the pages.
// Bill-wise details of Receipt and Payment: the entry amount is allocated automatically.
//   1. the first row gets the first pending bill (the list is oldest first) and as much of the
//      amount as that bill still needs;
//   2. while money is left, the next row opens with the next unused bill already selected;
//   3. when no bills are left, one "On Account" row takes the rest (marked _auto, so it is
//      recalculated next time; typing its amount makes it yours).
// Rows the user made (Advance, New Ref, an On Account row he typed) keep their amount and are
// counted before the bills that come after them. A bill the user picked in a row stays picked;
// rows after it are rebuilt (fromIndex). Nothing here talks to the server.
//
//   autoAllocateBills({ rows, amount, bills, idKey: "sales_bill_reference_id", drCr: "Cr", fromIndex })
//     -> the new rows

const r2 = (v) => Math.round(Number(v || 0) * 100) / 100;
const dateOf = (v) => (v ? String(v).slice(0, 10) : "");

export const billRow = (bill, idKey, drCr, amount) => ({
  reference_type: "AGST REF",
  reference_no: bill.reference_no || bill.voucher_no || "",
  [idKey]: bill.id,
  reference_amount: r2(amount),
  due_date: dateOf(bill.due_date),
  dr_cr: drCr,
});

export const blankAgstRow = (idKey, drCr) => ({
  reference_type: "AGST REF", reference_no: "", [idKey]: null, reference_amount: 0, due_date: "", dr_cr: drCr,
});

export const onAccountRow = (amount, drCr) => ({
  reference_type: "ON ACCOUNT", reference_no: "", reference_amount: r2(amount), due_date: "", dr_cr: drCr, _auto: true,
});

const isAgst = (r) => r.reference_type === "AGST REF";

export const autoAllocateBills = ({ rows = [], amount, bills = [], idKey, drCr, fromIndex = null }) => {
  const total = r2(amount);
  const billById = new Map(bills.map((b) => [Number(b.id), b]));
  const pendingOf = (id) => r2((billById.get(Number(id)) || {}).pending_amount);

  // 1. the rows we keep
  let kept;
  if (fromIndex === null) {
    kept = rows.filter((r) => !r._auto && !(isAgst(r) && !r[idKey]));
  } else {
    const head = rows.slice(0, fromIndex + 1).filter((r, i) => i === fromIndex || (!r._auto && !(isAgst(r) && !r[idKey])));
    // after the changed row: keep only the user's own non-bill rows
    const tail = rows.slice(fromIndex + 1).filter((r) => !r._auto && !isAgst(r));
    kept = [...head, ...tail];
  }
  if (total <= 0) return kept.length ? kept : (bills.length ? [blankAgstRow(idKey, drCr)] : [onAccountRow(0, drCr)]);

  // 2. nothing picked yet -> the first bill
  if (!kept.some((r) => isAgst(r) && r[idKey]) && bills.length) {
    kept = [billRow(bills[0], idKey, drCr, 0), ...kept.filter((r) => !isAgst(r))];
  }

  // 3. allocate top to bottom
  let remaining = total;
  const used = new Set();
  let out = [];
  kept.forEach((r, i) => {
    if (isAgst(r) && r[idKey]) {
      used.add(Number(r[idKey]));
      const give = Math.max(0, Math.min(remaining, pendingOf(r[idKey])));
      remaining = r2(remaining - give);
      // a picked bill that gets nothing (amount already used up) is dropped, unless it is the row just changed
      if (give > 0 || i === fromIndex) out.push({ ...r, reference_amount: r2(give) });
    } else if (isAgst(r)) {
      if (i === fromIndex) out.push(r); // the user's empty row stays until he picks a bill
    } else {
      remaining = r2(remaining - Number(r.reference_amount || 0));
      out.push(r);
    }
  });

  // 4. money left -> next bills, then On Account
  for (const b of bills) {
    if (remaining <= 0.005) break;
    if (used.has(Number(b.id))) continue;
    const give = Math.min(remaining, r2(b.pending_amount));
    if (give <= 0) continue;
    used.add(Number(b.id));
    out.push(billRow(b, idKey, drCr, give));
    remaining = r2(remaining - give);
  }
  if (remaining > 0.005) out.push(onAccountRow(remaining, drCr));

  // an empty AGST row left over (no bill picked) is not needed any more
  out = out.filter((r) => !(isAgst(r) && !r[idKey]));
  return out.length ? out : [blankAgstRow(idKey, drCr)];
};

// allocated total of the rows (for "the amount changed" checks)
export const allocatedTotal = (rows) => r2((rows || []).reduce((s, r) => s + Number(r.reference_amount || 0), 0));


// ─────────────────────────────────────────────────────────────────────────────
// NEW (1 Jan 2027, Package 14): step-by-step bill-wise flow
//   1. The window opens with ONE empty Agst Ref row. The user picks the first bill himself.
//   2. After a bill is picked, if money is left and an unused pending bill exists, ONE next row
//      opens with the next bill (oldest first) already selected and as much as it needs.
//   3. If money is left but no pending bill is left, ONE next row opens as On Account with the rest.
//      (Package 14b) When the row just opened took the LAST pending bill and money is still left,
//      the On Account row with the rest opens straight after it.
//   4. Never more than one row is opened per step; the next step is the user's next action
//      (picking a bill in a row, or the + button).
// Rows the window opened by itself carry _auto: true. Picking a bill in a row makes it the user's
// (_auto: false). Picking in row N drops the automatic rows after N and opens one new next row.
// ─────────────────────────────────────────────────────────────────────────────

const hasBill = (r, idKey) => isAgst(r) && !!r[idKey];

// Re-allocates the amount over the rows, top to bottom:
//   a picked bill gets as much as it still needs; Advance / New Ref / a typed On Account keep their
//   amount; an automatic On Account row takes what is left. Automatic rows that get nothing are dropped.
export const reallocateRows = ({ rows = [], amount, bills = [], idKey }) => {
  const billById = new Map(bills.map((b) => [Number(b.id), b]));
  const pendingOf = (id) => r2((billById.get(Number(id)) || {}).pending_amount);
  let remaining = r2(amount);
  const out = [];
  rows.forEach((r) => {
    if (hasBill(r, idKey)) {
      const give = Math.max(0, Math.min(remaining, pendingOf(r[idKey])));
      remaining = r2(remaining - give);
      if (give > 0 || !r._auto) out.push({ ...r, reference_amount: r2(give) });
    } else if (isAgst(r)) {
      out.push({ ...r, reference_amount: 0 }); // empty Agst Ref row: waits for the user's bill
    } else if (r._auto && r.reference_type === "ON ACCOUNT") {
      const give = Math.max(0, remaining);
      remaining = r2(remaining - give);
      if (give > 0) out.push({ ...r, reference_amount: r2(give) });
    } else {
      remaining = r2(remaining - Number(r.reference_amount || 0));
      out.push(r);
    }
  });
  return out;
};

// Opens ONE next row when money is left: the next unused pending bill, else On Account.
// Nothing is opened while an Agst Ref row still has no bill, or when an automatic On Account row
// already takes the rest.
export const openNextRow = ({ rows = [], amount, bills = [], idKey, drCr }) => {
  const remaining = r2(r2(amount) - allocatedTotal(rows));
  if (remaining <= 0.005) return rows;
  if (rows.some((r) => isAgst(r) && !r[idKey])) return rows;
  const used = new Set(rows.filter((r) => hasBill(r, idKey)).map((r) => Number(r[idKey])));
  const next = bills.find((b) => !used.has(Number(b.id)) && r2(b.pending_amount) > 0);
  if (next) {
    const give = Math.min(remaining, r2(next.pending_amount));
    const withBill = [...rows, { ...billRow(next, idKey, drCr, give), _auto: true }];
    // CHANGED (Package 14b): that was the last pending bill and money is still left ->
    // the On Account row with the rest opens too. Previous: return withBill;
    const left = r2(remaining - give);
    used.add(Number(next.id));
    const anotherBill = bills.some((b) => !used.has(Number(b.id)) && r2(b.pending_amount) > 0);
    if (left > 0.005 && !anotherBill) return [...withBill, onAccountRow(left, drCr)];
    return withBill;
  }
  return [...rows, onAccountRow(remaining, drCr)];
};

// The window opens: saved rows are re-allocated (and one next row opened if money is left);
// no saved rows -> one empty Agst Ref row for the user to pick the first bill;
// no pending bills at all -> one On Account row with the amount.
export const openFirstRows = ({ savedRows = [], amount, bills = [], idKey, drCr }) => {
  if (savedRows.length) {
    if (r2(amount) <= 0) return savedRows;
    return openNextRow({ rows: reallocateRows({ rows: savedRows, amount, bills, idKey }), amount, bills, idKey, drCr });
  }
  if (bills.length) return [blankAgstRow(idKey, drCr)];
  return [onAccountRow(amount, drCr)];
};

// The user picked (or cleared) the bill of row `rowIndex`.
export const selectBillStep = ({ rows = [], rowIndex, bill, amount, bills = [], idKey, drCr }) => {
  const updated = rows.map((r, i) => (i !== rowIndex ? r : {
    ...r,
    reference_no: bill ? (bill.reference_no || bill.voucher_no || "") : "",
    [idKey]: bill ? bill.id : null,
    due_date: bill?.due_date ? dateOf(bill.due_date) : r.due_date,
    _auto: false,
  }));
  // the rows the window opened by itself after this row are rebuilt; a bill picked here that was
  // already in another row moves here (no bill is allocated twice)
  const kept = updated.filter((r, i) => i === rowIndex
    || ((i < rowIndex || !r._auto) && !(bill && hasBill(r, idKey) && Number(r[idKey]) === Number(bill.id))));
  const allocated = reallocateRows({ rows: kept, amount, bills, idKey });
  if (!bill) return allocated;
  return openNextRow({ rows: allocated, amount, bills, idKey, drCr });
};
