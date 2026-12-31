// pages/Reports/ledgerStatementExport.js — NEW (Package X), REWRITTEN (Package Y, Dec 2026)
// Party Ledger statement in the style of Tally's "Ledger Account":
//   PDF  (jsPDF): company logo + name + address, party block, period, Date / Particulars /
//         Vch Type / Vch No. / Debit / Credit / Balance, item lines and narration under each
//         voucher, Current Total + Closing Balance, page numbers. What appears is chosen in the
//         Export Ledger dialog (options below); A4 portrait or landscape.
//   Excel (ExcelJS + file-saver): logo + company header, party block, and EVERY detail
//         (voucher rows + item rows with qty / unit / rate / amount + narration), real numbers.
// Input = the /get-party-ledger-report response for the whole filter with include_details=1
// (page 1, every row: ledger, party, opening_balance, totals, data[].items, data[].narration).
import jsPDF from "jspdf";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import companyLogo from "../../assets/images/jsc_logo_.png";

export const TYPE_LABELS = {
  OPENING: "Opening",
  SALES: "Sales",
  PURCHASE: "Purchase",
  CREDIT_NOTE: "Credit Note",
  DEBIT_NOTE: "Debit Note",
  RECEIPT: "Receipt",
  PAYMENT: "Payment",
  JOURNAL: "Journal",
  CONTRA: "Contra",
  ADJUSTMENT: "Adjustment",
};
export const typeLabel = (t) => TYPE_LABELS[String(t || "").toUpperCase()] || String(t || "-");

// the company block printed on the vouchers (same text as the APK / CRM invoices)
export const COMPANY = {
  name: "JAMIDARA SEEDS CORPORATION",
  lines: [
    "P.B. Road Rane Bannure Distric-HAVERI, KARNATAKA",
    "REG. ADD. 73, GANESH NAGAR-MURLIPURA JAIPUR",
    "Phone: +91 9414429966  ·  Email: jamidaraseedscorporation@gmail.com",
    "GSTIN: 08AANFJ6936B1Z7  ·  State: Rajasthan",
  ],
};

// the Export Ledger dialog's choices (Tally-like); all on by default
export const DEFAULT_EXPORT_OPTIONS = {
  orientation: "portrait", // "portrait" | "landscape" (A4)
  showPartyAddress: true,
  showVoucherNumbers: true,
  showInventory: true,
  showNarrations: true,
  showRunningBalance: true,
  includeOpeningBalance: true,
  showBatchDetails: true, // NEW (29 Dec 2026): batch no. (+ qty, expiry) under each item
  showReferenceNumber: true, // NEW (29 Dec 2026): Ref. No. of the voucher (invoice ref / bills adjusted)
};

// NEW (29 Dec 2026): "B-101 × 10, B-102 × 5" (+ expiry when known)
const batchText = (it) => {
  const list = Array.isArray(it.batches) && it.batches.length ? it.batches : it.batch_no ? [{ batch_no: it.batch_no, qty: it.qty }] : [];
  return list
    .map((b) => {
      const exp = b.expiry_date ? ` (Exp ${dmy(b.expiry_date)})` : "";
      return `${b.batch_no}${list.length > 1 || Number(b.qty) !== Number(it.qty) ? ` × ${qtyText(b.qty)}` : ""}${exp}`;
    })
    .join(", ");
};

// app theme (APK AppColors)
const C = {
  green900: [14, 47, 33],
  green700: [24, 107, 69],
  green100: [225, 245, 233],
  green050: [240, 251, 244],
  gold500: [239, 180, 49],
  gold100: [251, 239, 210],
  ink: [28, 42, 34],
  slate600: [87, 99, 94],
  line: [228, 224, 208],
};
const hex = (rgb) => rgb.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();

const money = (n) =>
  Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qtyText = (n) => Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 3 });
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dmy = (v) => {
  const s = String(v || "").slice(0, 10);
  const [y, m, d] = s.split("-");
  return y && m && d ? `${d}-${m}-${y}` : s || "-";
};
const tallyDate = (v) => {
  const s = String(v || "").slice(0, 10);
  const [y, m, d] = s.split("-");
  return y && m && d ? `${Number(d)}-${MONTHS[Number(m) - 1]}-${y}` : s;
};
const safeName = (s) => String(s || "party").replace(/[^A-Za-z0-9 _.-]+/g, "").trim().replace(/\s+/g, "_") || "party";
const fileBase = (meta) => `Ledger_Statement_${safeName(meta.partyName)}_${meta.fromDate}_to_${meta.toDate}`;
const balText = (amount, type) => `${money(amount)} ${type || ""}`.trim();

// logo as data URL (cached); null when it cannot be read - the export then goes on without it
let logoCache;
const loadLogo = async () => {
  if (logoCache !== undefined) return logoCache;
  try {
    const blob = await (await fetch(companyLogo)).blob();
    const dataUrl = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
    const size = await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ w: img.naturalWidth || 436, h: img.naturalHeight || 141 });
      img.onerror = () => resolve({ w: 436, h: 141 });
      img.src = dataUrl;
    });
    logoCache = { dataUrl, base64: String(dataUrl).split(",")[1], ...size };
  } catch (e) {
    logoCache = null;
  }
  return logoCache;
};

// the statement lines: opening, vouchers (with items / narration), shared by PDF and Excel
export const statementRows = (report, meta) => {
  const opening = report.opening_balance || { amount: 0, type: "Cr" };
  const rows = [
    {
      kind: "opening",
      date: tallyDate(meta.fromDate),
      particulars: "Opening Balance",
      type: "",
      voucher: "",
      debit: opening.type === "Dr" ? Number(opening.amount || 0) : 0,
      credit: opening.type === "Cr" ? Number(opening.amount || 0) : 0,
      balance: balText(opening.amount, opening.type),
      items: [],
      lines: [], // NEW (31 Dec 2026)
      narration: null,
    },
  ];
  for (const r of report.data || []) {
    // CHANGED (29 Dec 2026): Tally particulars — "To <other ledger>" on debit, "By <other ledger>" on credit
    const other = r.particulars || r.purchase_ledger_name || "";
    const more = Number(r.particulars_more || 0);
    rows.push({
      kind: "voucher",
      date: tallyDate(r.transaction_date),
      particulars: other ? `${Number(r.debit || 0) > 0 ? "To" : "By"} ${other}${more > 0 ? ` (+${more} more)` : ""}` : "-",
      reference: r.reference_no || null,
      remarks: r.remarks && r.remarks !== other ? r.remarks : null,
      type: typeLabel(r.transaction_type),
      voucher: r.voucher_no || "",
      debit: Number(r.debit || 0),
      credit: Number(r.credit || 0),
      balance: balText(r.balance, r.balance_type),
      items: Array.isArray(r.items) ? r.items : [],
      lines: Array.isArray(r.voucher_lines) ? r.voucher_lines : [], // NEW (31 Dec 2026): freight / GST / discount lines
      narration: r.narration || null,
    });
  }
  return rows;
};

const partyLines = (report, meta, withAddress) => {
  const ledger = report.ledger || {};
  const party = report.party || {};
  const lines = [];
  if (withAddress) {
    if (party.firm_name && party.firm_name !== (meta.partyName || ledger.ledger_name)) lines.push(party.firm_name);
    const addr = [party.address, ledger.location, ledger.state].filter((x) => x && String(x).trim()).join(", ");
    if (addr) lines.push(addr);
    const ids = [ledger.gst_no ? `GSTIN: ${ledger.gst_no}` : "", party.contact ? `Mobile: ${party.contact}` : ""].filter(Boolean);
    if (ids.length) lines.push(ids.join("   ·   "));
  }
  return lines;
};

const filterText = (meta) =>
  [meta.typeText ? `Type: ${meta.typeText}` : "", meta.search ? `Voucher search: ${meta.search}` : ""].filter(Boolean).join("   ·   ");

// =====================================================================================
// PDF
// =====================================================================================
export const downloadLedgerPdf = async (report, meta, options = {}) => {
  const o = { ...DEFAULT_EXPORT_OPTIONS, ...options };
  const doc = new jsPDF({ orientation: o.orientation === "landscape" ? "landscape" : "portrait", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 10;
  const usable = W - 2 * M;
  const logo = await loadLogo();
  const totals = report.totals || {};
  const ledgerName = meta.partyName || report.ledger?.ledger_name || "";

  // columns (relative widths, scaled to the page); unticked options drop their column
  const defs = [
    { key: "date", label: "Date", w: 20 },
    { key: "particulars", label: "Particulars", w: 62, grow: true },
    { key: "type", label: "Vch Type", w: 20 },
    ...(o.showVoucherNumbers ? [{ key: "voucher", label: "Vch No.", w: 24 }] : []),
    { key: "debit", label: "Debit", w: 23, right: true, money: true },
    { key: "credit", label: "Credit", w: 23, right: true, money: true },
    ...(o.showRunningBalance ? [{ key: "balance", label: "Balance", w: 27, right: true }] : []),
  ];
  const fixed = defs.filter((d) => !d.grow).reduce((s, d) => s + d.w, 0);
  const grow = defs.find((d) => d.grow);
  grow.w = Math.max(40, usable - fixed);
  const scale = usable / defs.reduce((s, d) => s + d.w, 0);
  let x = M;
  for (const d of defs) {
    d.x = x;
    d.w *= scale;
    x += d.w;
  }
  const col = (k) => defs.find((d) => d.key === k);
  // item / narration lines span Particulars .. last column before Debit
  const spanStart = col("particulars").x;
  const spanEnd = col("debit").x;

  let y = M;
  const setText = (size, bold = false, color = C.ink, italic = false) => {
    doc.setFont("helvetica", bold ? (italic ? "bolditalic" : "bold") : italic ? "italic" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };

  const drawCompanyHeader = () => {
    const logoH = 14;
    let textX = M;
    if (logo) {
      const lw = Math.min(46, (logo.w / logo.h) * logoH);
      try {
        doc.addImage(logo.dataUrl, "PNG", M, y, lw, logoH);
        textX = M + lw + 6;
      } catch (e) {
        textX = M;
      }
    }
    setText(13, true, C.green900);
    doc.text(COMPANY.name, W - M, y + 4.5, { align: "right" });
    setText(7.5, false, C.slate600);
    COMPANY.lines.forEach((l, i) => doc.text(l, W - M, y + 8.6 + i * 3.4, { align: "right" }));
    y += Math.max(logoH, 8.6 + COMPANY.lines.length * 3.4) + 2;
    if (textX === M && !logo) y += 0;
    doc.setDrawColor(...C.gold500);
    doc.setLineWidth(0.8);
    doc.line(M, y, W - M, y);
    doc.setLineWidth(0.2);
    y += 6;

    setText(12, true, C.green900);
    doc.text("Ledger Account", W / 2, y, { align: "center" });
    y += 6;

    // party block (left) + period (right)
    setText(11, true, C.ink);
    doc.text(ledgerName, M, y);
    setText(9, true, C.green700);
    doc.text(`${tallyDate(meta.fromDate)} to ${tallyDate(meta.toDate)}`, W - M, y, { align: "right" });
    y += 4.4;
    setText(8.2, false, C.slate600);
    for (const l of partyLines(report, meta, o.showPartyAddress)) {
      const wrapped = doc.splitTextToSize(l, usable * 0.7);
      doc.text(wrapped, M, y);
      y += wrapped.length * 3.6;
    }
    const ft = filterText(meta);
    if (ft) {
      doc.text(ft, W - M, y - 0.2, { align: "right" });
    }
    y += 2;
  };

  // NEW (29 Dec 2026): thin column rules + frame from the table head to the current line
  let tableTop = 0;
  const drawColumnRules = () => {
    if (!tableTop || y <= tableTop) return;
    doc.setDrawColor(...C.line);
    doc.setLineWidth(0.15);
    for (const d of defs.slice(1)) doc.line(d.x, tableTop, d.x, y);
    doc.line(M, tableTop, M, y);
    doc.line(W - M, tableTop, W - M, y);
    doc.setLineWidth(0.2);
  };

  const drawTableHeader = () => {
    doc.setFillColor(...C.green900);
    doc.rect(M, y, usable, 7.2, "F");
    setText(8.5, true, [255, 255, 255]);
    for (const d of defs) {
      doc.text(d.label, d.right ? d.x + d.w - 1.8 : d.x + 1.8, y + 4.8, { align: d.right ? "right" : "left" });
    }
    y += 7.2;
    tableTop = y;
  };

  let page = 1;
  const pageBreak = (need) => {
    if (y + need <= H - 16) return;
    drawColumnRules(); // NEW (29 Dec 2026)
    doc.addPage();
    page += 1;
    y = M;
    setText(8, true, C.green900);
    doc.text(`${COMPANY.name}  ·  Ledger: ${ledgerName}  ·  ${tallyDate(meta.fromDate)} to ${tallyDate(meta.toDate)}`, M, y + 3);
    y += 6;
    drawTableHeader();
  };

  drawCompanyHeader();
  drawTableHeader();

  const rows = statementRows(report, meta).filter((r) => r.kind !== "opening" || o.includeOpeningBalance);
  let zebra = false;
  for (const r of rows) {
    const partLines = doc.splitTextToSize(String(r.particulars), col("particulars").w - 3.6);
    const mainH = Math.max(6, partLines.length * 3.7 + 2.4);
    const items = o.showInventory ? r.items : [];
    const narr = o.showNarrations && r.narration ? doc.splitTextToSize(`Narration: ${r.narration}`, spanEnd - spanStart - 8) : [];
    // NEW (29 Dec 2026): Ref. No. line and batch lines (print options)
    const refLine = o.showReferenceNumber && r.reference ? doc.splitTextToSize(`Ref. No.: ${r.reference}`, spanEnd - spanStart - 8) : [];
    const batchCount = o.showBatchDetails ? items.filter((it) => batchText(it)).length : 0;
    // NEW (31 Dec 2026): the voucher's other ledger lines (freight, GST, discount) under the items
    const vLines = items.length ? (r.lines || []) : [];
    const subH = refLine.length * 3.6 + items.length * 4.2 + vLines.length * 4.2 + batchCount * 3.6 + narr.length * 3.6
      + (items.length || narr.length || refLine.length ? 1.4 : 0);
    pageBreak(mainH + Math.min(subH, 40));

    const blockH = mainH + subH;
    if (r.kind === "opening") {
      doc.setFillColor(...C.gold100);
      doc.rect(M, y, usable, blockH, "F");
    } else if (zebra) {
      doc.setFillColor(...C.green050);
      doc.rect(M, y, usable, Math.min(blockH, H - 16 - y), "F");
    }
    zebra = r.kind === "opening" ? false : !zebra;

    const bold = r.kind === "opening";
    setText(8.4, bold, C.ink);
    for (const d of defs) {
      let v = r[d.key];
      if (d.key === "particulars") {
        setText(8.4, true, C.ink);
        doc.text(partLines, d.x + 1.8, y + 4);
        setText(8.4, bold, C.ink);
        continue;
      }
      if (d.money) v = Number(v) > 0 ? money(v) : "";
      doc.text(String(v ?? ""), d.right ? d.x + d.w - 1.8 : d.x + 1.8, y + 4, { align: d.right ? "right" : "left" });
    }
    y += mainH;

    // NEW (29 Dec 2026): the voucher's reference number
    if (refLine.length) {
      pageBreak(refLine.length * 3.6);
      setText(7.6, true, C.green700);
      doc.text(refLine, spanStart + 5, y + 2.8);
      y += refLine.length * 3.6;
    }
    // item lines: name (left) ... qty unit x rate = amount (right), Tally's inventory style
    for (const it of items) {
      pageBreak(4.2);
      setText(7.6, false, C.slate600, true);
      const right = `${qtyText(it.qty)} ${it.unit || ""}  @ ${money(it.rate)}  = ${money(it.amount)}`;
      const rightW = doc.getTextWidth(right);
      const name = doc.splitTextToSize(`•  ${it.item_name || "-"}`, Math.max(20, spanEnd - spanStart - rightW - 10))[0];
      doc.text(name, spanStart + 5, y + 2.9);
      doc.text(right, spanEnd - 1.8, y + 2.9, { align: "right" });
      y += 4.2;
      // NEW (29 Dec 2026): batch details under the item (option "Show Batch Details")
      const bt = o.showBatchDetails ? batchText(it) : "";
      if (bt) {
        pageBreak(3.6);
        setText(7, false, C.slate600);
        doc.text(doc.splitTextToSize(`Batch: ${bt}`, spanEnd - spanStart - 12)[0], spanStart + 9, y + 2.6);
        y += 3.6;
      }
    }
    // NEW (31 Dec 2026): "+ Transport Freight ... 400.00" — items + these lines = the voucher amount
    for (const ln of vLines) {
      pageBreak(4.2);
      setText(7.6, true, C.slate600);
      const right = `${ln.sign === "-" ? "- " : "+ "}${money(ln.amount)}`;
      const rightW = doc.getTextWidth(right);
      const name = doc.splitTextToSize(`${ln.sign === "-" ? "Less" : "Add"}: ${ln.name || "-"}`, Math.max(20, spanEnd - spanStart - rightW - 10))[0];
      doc.text(name, spanStart + 5, y + 2.9);
      doc.text(right, spanEnd - 1.8, y + 2.9, { align: "right" });
      y += 4.2;
    }
    if (narr.length) {
      pageBreak(narr.length * 3.6);
      setText(7.6, false, C.slate600, true);
      doc.text(narr, spanStart + 5, y + 2.8);
      y += narr.length * 3.6;
    }
    if (items.length || narr.length || refLine.length) y += 1.4;
    doc.setDrawColor(...C.line);
    doc.line(M, y, W - M, y);
  }
  drawColumnRules(); // NEW (29 Dec 2026): Tally-like ruled columns on the last page

  // totals (Tally: Current Total / Closing Balance)
  pageBreak(16);
  y += 1.5;
  const dr = col("debit");
  const cr = col("credit");
  const openingRow = rows.find((r) => r.kind === "opening");
  const totalDr = Number(totals.total_debit || 0) + (openingRow ? openingRow.debit : 0);
  const totalCr = Number(totals.total_credit || 0) + (openingRow ? openingRow.credit : 0);
  doc.setDrawColor(...C.green900);
  doc.setLineWidth(0.4);
  doc.line(dr.x, y, cr.x + cr.w, y);
  doc.setLineWidth(0.2);
  setText(8.8, true, C.ink);
  doc.text("Current Total", dr.x - 3, y + 4.6, { align: "right" });
  doc.text(money(totalDr), dr.x + dr.w - 1.8, y + 4.6, { align: "right" });
  doc.text(money(totalCr), cr.x + cr.w - 1.8, y + 4.6, { align: "right" });
  y += 6.4;
  const closingType = totals.closing_type || "";
  const closingAmt = Number(totals.closing_balance || 0);
  setText(9.2, true, C.green900);
  doc.text("Closing Balance", dr.x - 3, y + 4.6, { align: "right" });
  doc.text(money(closingAmt), (closingType === "Dr" ? dr : cr).x + (closingType === "Dr" ? dr : cr).w - 1.8, y + 4.6, { align: "right" });
  doc.text(closingType, (closingType === "Dr" ? dr : cr).x + 1.5, y + 4.6);
  y += 7;
  setText(7.5, false, C.slate600);
  doc.text(`${rows.filter((r) => r.kind === "voucher").length} voucher(s). Amounts in Rs.`, M, y);

  // footer on every page
  const pages = doc.internal.getNumberOfPages();
  const stamp = new Date().toLocaleString("en-IN");
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(...C.line);
    doc.line(M, H - 10, W - M, H - 10);
    setText(7, false, C.slate600);
    doc.text(`${COMPANY.name}  ·  Generated on ${stamp}`, M, H - 6);
    doc.text(`Page ${i} of ${pages}`, W - M, H - 6, { align: "right" });
  }
  doc.save(`${fileBase(meta)}.pdf`);
};

// =====================================================================================
// Excel (always every detail)
// =====================================================================================
export const downloadLedgerExcel = async (report, meta) => {
  const rows = statementRows(report, meta);
  const totals = report.totals || {};
  const ledgerName = meta.partyName || report.ledger?.ledger_name || "";
  const logo = await loadLogo();
  const wb = new ExcelJS.Workbook();
  wb.creator = COMPANY.name;
  const ws = wb.addWorksheet("Ledger Statement", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    views: [{ showGridLines: false }],
  });
  const COLS = [
    { key: "date", header: "Date", width: 13 },
    { key: "particulars", header: "Particulars", width: 38 },
    { key: "type", header: "Vch Type", width: 13 },
    { key: "voucher", header: "Vch No.", width: 18 },
    { key: "reference", header: "Ref. No.", width: 18 }, // NEW (29 Dec 2026)
    { key: "item", header: "Item", width: 32 },
    { key: "batch", header: "Batch", width: 22 },
    { key: "qty", header: "Qty", width: 10 },
    { key: "unit", header: "Unit", width: 8 },
    { key: "rate", header: "Rate", width: 12 },
    { key: "itemAmount", header: "Item Amount", width: 14 },
    { key: "debit", header: "Debit", width: 15 },
    { key: "credit", header: "Credit", width: 15 },
    { key: "balance", header: "Balance", width: 18 },
    { key: "narration", header: "Narration", width: 36 },
  ];
  ws.columns = COLS.map((c) => ({ key: c.key, width: c.width }));
  const last = COLS.length;
  const font = (extra = {}) => ({ name: "Calibri", size: 10, color: { argb: `FF${hex(C.ink)}` }, ...extra });
  const fill = (rgb) => ({ type: "pattern", pattern: "solid", fgColor: { argb: `FF${hex(rgb)}` } });

  // header block: logo (A1:B4) + company (right)
  for (let i = 1; i <= 5; i += 1) ws.getRow(i).height = 15;
  if (logo) {
    try {
      const id = wb.addImage({ base64: logo.base64, extension: "png" });
      ws.addImage(id, { tl: { col: 0, row: 0 }, ext: { width: 190, height: Math.round((190 * logo.h) / logo.w) } });
    } catch (e) {
      /* goes on without the logo */
    }
  }
  const put = (r, c, value, f, align) => {
    const cell = ws.getCell(r, c);
    cell.value = value;
    if (f) cell.font = f;
    if (align) cell.alignment = align;
    return cell;
  };
  ws.mergeCells(1, 4, 1, last);
  put(1, 4, COMPANY.name, font({ bold: true, size: 15, color: { argb: `FF${hex(C.green900)}` } }), { horizontal: "right" });
  COMPANY.lines.forEach((l, i) => {
    ws.mergeCells(2 + i, 4, 2 + i, last);
    put(2 + i, 4, l, font({ size: 9, color: { argb: `FF${hex(C.slate600)}` } }), { horizontal: "right" });
  });
  let r = 2 + COMPANY.lines.length;
  for (let c = 1; c <= last; c += 1) ws.getCell(r, c).border = { bottom: { style: "medium", color: { argb: `FF${hex(C.gold500)}` } } };
  r += 2;
  ws.mergeCells(r, 1, r, last);
  put(r, 1, "Ledger Account", font({ bold: true, size: 13, color: { argb: `FF${hex(C.green900)}` } }), { horizontal: "center" });
  r += 1;
  ws.mergeCells(r, 1, r, 9);
  put(r, 1, ledgerName, font({ bold: true, size: 12 }));
  ws.mergeCells(r, 10, r, last);
  put(r, 10, `${tallyDate(meta.fromDate)} to ${tallyDate(meta.toDate)}`, font({ bold: true, color: { argb: `FF${hex(C.green700)}` } }), { horizontal: "right" });
  for (const l of [...partyLines(report, meta, true), filterText(meta)].filter(Boolean)) {
    r += 1;
    ws.mergeCells(r, 1, r, last);
    put(r, 1, l, font({ size: 9, color: { argb: `FF${hex(C.slate600)}` } }));
  }
  r += 2;

  // table header
  const headRow = ws.getRow(r);
  COLS.forEach((c, i) => {
    const cell = headRow.getCell(i + 1);
    cell.value = c.header;
    cell.font = font({ bold: true, color: { argb: "FFFFFFFF" } });
    cell.fill = fill(C.green900);
    cell.alignment = { horizontal: ["qty", "rate", "itemAmount", "debit", "credit", "balance"].includes(c.key) ? "right" : "left", vertical: "middle" };
  });
  headRow.height = 20;
  ws.views = [{ state: "frozen", ySplit: r, showGridLines: false }];
  const firstDataRow = r + 1;

  const numFmt = "#,##0.00";
  let zebra = false;
  for (const row of rows) {
    const v = ws.addRow({
      date: row.date,
      particulars: row.particulars,
      type: row.type,
      voucher: row.voucher,
      reference: row.reference || "",
      debit: row.debit || null,
      credit: row.credit || null,
      balance: row.balance,
      narration: [row.narration, row.remarks].filter(Boolean).join("  ·  "),
    });
    v.font = font({ bold: row.kind === "opening" });
    if (row.kind === "opening") v.eachCell({ includeEmpty: true }, (c) => { c.fill = fill(C.gold100); });
    else if (zebra) v.eachCell({ includeEmpty: true }, (c) => { c.fill = fill(C.green050); });
    zebra = row.kind === "opening" ? false : !zebra;
    for (const it of row.items) {
      const ir = ws.addRow({
        particulars: "",
        item: `   ${it.item_name || "-"}`,
        batch: batchText(it), // CHANGED (29 Dec 2026): every batch of the line (+ qty / expiry)
        qty: Number(it.qty || 0),
        unit: it.unit || "",
        rate: Number(it.rate || 0),
        itemAmount: Number(it.amount || 0),
      });
      ir.font = font({ italic: true, size: 9, color: { argb: `FF${hex(C.slate600)}` } });
    }
    // NEW (31 Dec 2026): the voucher's other ledger lines (freight, GST, discount) under the items
    for (const ln of row.items.length ? (row.lines || []) : []) {
      const lr = ws.addRow({
        particulars: "",
        item: `   ${ln.sign === "-" ? "Less" : "Add"}: ${ln.name || "-"}`,
        itemAmount: ln.sign === "-" ? -Number(ln.amount || 0) : Number(ln.amount || 0),
      });
      lr.font = font({ bold: true, size: 9, color: { argb: `FF${hex(C.slate600)}` } });
    }
  }
  for (let i = firstDataRow; i <= ws.rowCount; i += 1) {
    const row = ws.getRow(i);
    ["rate", "itemAmount", "debit", "credit"].forEach((k) => { row.getCell(k).numFmt = numFmt; });
    row.getCell("qty").numFmt = "#,##0.###";
    ["qty", "rate", "itemAmount", "debit", "credit", "balance"].forEach((k) => { row.getCell(k).alignment = { horizontal: "right" }; });
    row.getCell("narration").alignment = { wrapText: true, vertical: "top" };
    for (let c = 1; c <= last; c += 1) row.getCell(c).border = { bottom: { style: "hair", color: { argb: `FF${hex(C.line)}` } } };
  }

  // totals
  const opening = rows[0];
  ws.addRow({});
  const t1 = ws.addRow({
    voucher: "Current Total",
    debit: Number(totals.total_debit || 0) + opening.debit,
    credit: Number(totals.total_credit || 0) + opening.credit,
  });
  const t2 = ws.addRow({
    voucher: "Closing Balance",
    [totals.closing_type === "Dr" ? "debit" : "credit"]: Number(totals.closing_balance || 0),
    balance: balText(totals.closing_balance, totals.closing_type),
  });
  for (const t of [t1, t2]) {
    t.font = font({ bold: true, color: { argb: `FF${hex(C.green900)}` } });
    ["debit", "credit"].forEach((k) => { t.getCell(k).numFmt = numFmt; });
    ["debit", "credit", "balance"].forEach((k) => { t.getCell(k).alignment = { horizontal: "right" }; });
    t.getCell("voucher").alignment = { horizontal: "right" };
  }
  t1.getCell("debit").border = { top: { style: "thin" } };
  t1.getCell("credit").border = { top: { style: "thin" } };
  ws.addRow({});
  const foot = ws.addRow({ particulars: `${COMPANY.name}  ·  Generated on ${new Date().toLocaleString("en-IN")}` });
  foot.font = font({ size: 8, italic: true, color: { argb: `FF${hex(C.slate600)}` } });

  const buf = await wb.xlsx.writeBuffer();
  saveAs(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${fileBase(meta)}.xlsx`);
};

export { dmy };
