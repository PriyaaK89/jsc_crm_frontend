// pages/Reports/ledgerStatementExport.js — NEW (Package X, Dec 2026)
// Party Ledger statement: PDF (jsPDF, already used by the CRM) and Excel (ExcelJS + file-saver,
// as in EmpSalaryReport). Input = the /get-party-ledger-report response for the WHOLE filter
// (page 1, every row). The PDF table is drawn with jsPDF only (no autotable plugin needed).
import jsPDF from "jspdf";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";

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

const money = (n) =>
  Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dmy = (v) => {
  const s = String(v || "").slice(0, 10);
  const [y, m, d] = s.split("-");
  return y && m && d ? `${d}-${m}-${y}` : s || "-";
};
const safeName = (s) => String(s || "party").replace(/[^A-Za-z0-9 _.-]+/g, "").trim().replace(/\s+/g, "_") || "party";
const fileBase = (meta) => `Ledger_Statement_${safeName(meta.partyName)}_${meta.fromDate}_to_${meta.toDate}`;

// rows for both formats: opening balance first, then every transaction
export const statementRows = (report, meta) => {
  const opening = report.opening_balance || { amount: 0, type: "Cr" };
  const rows = [
    {
      date: dmy(meta.fromDate),
      particulars: "Opening Balance",
      type: "Opening",
      voucher: "-",
      debit: opening.type === "Dr" ? Number(opening.amount || 0) : 0,
      credit: opening.type === "Cr" ? Number(opening.amount || 0) : 0,
      balance: `${money(opening.amount)} ${opening.type || ""}`.trim(),
      opening: true,
    },
  ];
  for (const r of report.data || []) {
    rows.push({
      date: dmy(r.transaction_date),
      particulars: r.purchase_ledger_name || r.particulars || "-",
      type: typeLabel(r.transaction_type),
      voucher: r.voucher_no || "-",
      debit: Number(r.debit || 0),
      credit: Number(r.credit || 0),
      balance: `${money(r.balance)} ${r.balance_type || ""}`.trim(),
    });
  }
  return rows;
};

const headerLines = (report, meta) => {
  const t = report.totals || {};
  const ledger = report.ledger || {};
  return {
    title: "Party Ledger Statement",
    party: meta.partyName || ledger.ledger_name || "",
    period: `Period: ${dmy(meta.fromDate)} to ${dmy(meta.toDate)}`,
    filter: meta.typeText ? `Transaction type: ${meta.typeText}` : "",
    search: meta.search ? `Voucher search: ${meta.search}` : "",
    totals: `Total Debit: ${money(t.total_debit)}    Total Credit: ${money(t.total_credit)}    Closing Balance: ${money(t.closing_balance)} ${t.closing_type || ""}`,
  };
};

// ------------------------------------------------------------------ PDF
export const downloadLedgerPdf = (report, meta) => {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 10;
  const cols = [
    { key: "date", label: "Date", w: 24 },
    { key: "particulars", label: "Particulars", w: 78 },
    { key: "type", label: "Type", w: 26 },
    { key: "voucher", label: "Voucher No", w: 38 },
    { key: "debit", label: "Debit", w: 34, right: true, money: true },
    { key: "credit", label: "Credit", w: 34, right: true, money: true },
    { key: "balance", label: "Balance", w: 43, right: true },
  ];
  const h = headerLines(report, meta);
  const rows = statementRows(report, meta);
  let y = M;
  let page = 1;

  const drawHeader = (first) => {
    if (first) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.text(h.title, M, y + 5);
      doc.setFontSize(11);
      doc.text(h.party, M, y + 11);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text([h.period, h.filter, h.search].filter(Boolean).join("     "), M, y + 16);
      doc.text(`Generated: ${new Date().toLocaleString("en-IN")}`, W - M, y + 5, { align: "right" });
      y += 21;
    }
    doc.setFillColor(237, 242, 247);
    doc.rect(M, y, W - 2 * M, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    let x = M;
    for (const c of cols) {
      doc.text(c.label, c.right ? x + c.w - 2 : x + 2, y + 4.8, { align: c.right ? "right" : "left" });
      x += c.w;
    }
    y += 7;
    doc.setFont("helvetica", "normal");
  };
  const footer = () => {
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(`Page ${page}`, W - M, H - 5, { align: "right" });
    doc.setTextColor(0);
  };

  drawHeader(true);
  for (const r of rows) {
    const lines = doc.splitTextToSize(String(r.particulars), cols[1].w - 4);
    const rowH = Math.max(6, lines.length * 3.8 + 2.2);
    if (y + rowH > H - 22) {
      footer();
      doc.addPage();
      page += 1;
      y = M;
      drawHeader(false);
    }
    if (r.opening) {
      doc.setFillColor(247, 250, 252);
      doc.rect(M, y, W - 2 * M, rowH, "F");
      doc.setFont("helvetica", "bold");
    }
    doc.setFontSize(8.5);
    let x = M;
    for (const c of cols) {
      let v = r[c.key];
      if (c.money) v = Number(v) > 0 ? money(v) : "-";
      if (c.key === "particulars") doc.text(lines, x + 2, y + 4);
      else doc.text(String(v), c.right ? x + c.w - 2 : x + 2, y + 4, { align: c.right ? "right" : "left" });
      x += c.w;
    }
    doc.setFont("helvetica", "normal");
    doc.setDrawColor(226, 232, 240);
    doc.line(M, y + rowH, W - M, y + rowH);
    y += rowH;
  }
  if (y > H - 22) {
    footer();
    doc.addPage();
    page += 1;
    y = M;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(h.totals, W - M, y + 8, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`${rows.length - 1} transaction(s). Amounts in Rs.`, M, y + 8);
  footer();
  doc.save(`${fileBase(meta)}.pdf`);
};

// ------------------------------------------------------------------ Excel
export const downloadLedgerExcel = async (report, meta) => {
  const h = headerLines(report, meta);
  const rows = statementRows(report, meta);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Statement");
  ws.columns = [
    { key: "date", width: 13 },
    { key: "particulars", width: 42 },
    { key: "type", width: 14 },
    { key: "voucher", width: 22 },
    { key: "debit", width: 16 },
    { key: "credit", width: 16 },
    { key: "balance", width: 20 },
  ];
  ws.addRow([h.title]).font = { bold: true, size: 14 };
  ws.addRow([h.party]).font = { bold: true, size: 12 };
  ws.addRow([h.period]);
  if (h.filter) ws.addRow([h.filter]);
  if (h.search) ws.addRow([h.search]);
  ws.addRow([]);
  const head = ws.addRow(["Date", "Particulars", "Type", "Voucher No", "Debit", "Credit", "Balance"]);
  head.font = { bold: true };
  head.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEDF2F7" } };
    c.border = { bottom: { style: "thin" } };
  });
  for (const r of rows) {
    const row = ws.addRow([r.date, r.particulars, r.type, r.voucher, r.debit || null, r.credit || null, r.balance]);
    if (r.opening) row.font = { bold: true };
  }
  ws.getColumn(5).numFmt = "#,##0.00";
  ws.getColumn(6).numFmt = "#,##0.00";
  ws.getColumn(7).alignment = { horizontal: "right" };
  ws.addRow([]);
  const t = report.totals || {};
  const tr = ws.addRow(["", "Totals", "", "", Number(t.total_debit || 0), Number(t.total_credit || 0),
    `${money(t.closing_balance)} ${t.closing_type || ""}`.trim()]);
  tr.font = { bold: true };
  const buf = await wb.xlsx.writeBuffer();
  saveAs(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${fileBase(meta)}.xlsx`);
};
