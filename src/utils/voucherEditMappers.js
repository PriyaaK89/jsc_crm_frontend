// utils/voucherEditMappers.js — NEW (31 Dec 2026): FULL edit of a CANCELLED voucher
//
// Turns GET /vouchers/:type/:id/full-edit-form into the SAME saved "formState" each transaction
// form already restores from a draft (see each form's useTransactionDraft onLoad), so the forms
// open the cancelled voucher with every field, item, ledger and bill filled in.
// Item rows are completed with the stock item's current details (unit names, GST, current stock),
// exactly as when the item is picked on the form; the SAVED quantities / rates / amounts win.
import API from "../services/api";
import { API_ENDPOINTS } from "../services/endpoints";
import { fetchStockItemDetailsByID } from "../Apis/commanApi";

// the forms' draft type -> the voucher type the server uses
export const DRAFT_TO_VOUCHER = {
  SALE: "SALES", PURCHASE: "PURCHASE", RECEIPT: "RECEIPT", PAYMENT: "PAYMENT",
  JOURNAL: "JOURNAL", CONTRA: "CONTRA", CREDIT_NOTE: "CREDIT_NOTE", DEBIT_NOTE: "DEBIT_NOTE",
};

// each form's create address (the full-edit address is used instead while editing)
export const CREATE_URL = {
  SALES: API_ENDPOINTS.CREATE_SALES_ORDER || "create-sales-order",
  PURCHASE: API_ENDPOINTS.CREATE_PURCHASE || "create-purchase-order",
  RECEIPT: API_ENDPOINTS.CREATE_RECEIPT || "createReceipt",
  PAYMENT: API_ENDPOINTS.CREATE_PAYMENT || "create-payment",
  JOURNAL: API_ENDPOINTS.CREATE_JOURNAL_ENTRY || "create-journal",
  CONTRA: API_ENDPOINTS.CREATE_CONTRA || "create-contra-entry",
  CREDIT_NOTE: API_ENDPOINTS.CREATE_CREDIT_NOTE || "create-credit-note",
  DEBIT_NOTE: API_ENDPOINTS.CREATE_DEBIT_NOTE || "create-debit-note",
};

// the form page of each voucher type (used by the "Full edit" button)
export const FORM_ROUTE = {
  SALES: "/transaction-master/sale", PURCHASE: "/transaction-master/purchase",
  RECEIPT: "/transaction-master/receipt", PAYMENT: "/transaction-master/payment",
  JOURNAL: "/transaction-master/journal", CONTRA: "/transaction-master/contra",
  CREDIT_NOTE: "/transaction-master/credit-note", DEBIT_NOTE: "/transaction-master/debit-note",
};

const s = (v) => (v === null || v === undefined ? "" : String(v));
const n = (v) => (v === null || v === undefined || v === "" ? 0 : Number(v));
const day = (v) => (v ? String(v).slice(0, 10) : "");
const r2 = (v) => Math.round(Number(v || 0) * 100) / 100;
const employeeChoice = (h) => (h.employee_under_id || h.assign_employee_id ? "Applicable" : "Not Applicable");
const employeeId = (h) => s(h.employee_under_id || h.assign_employee_id);

// stock item details, once per item
const itemDetails = async (rows) => {
  const ids = [...new Set((rows || []).map((r) => r.stock_item_id).filter(Boolean))];
  const map = {};
  await Promise.all(ids.map(async (id) => {
    try { map[id] = (await fetchStockItemDetailsByID(id)) || {}; } catch (e) { map[id] = {}; }
  }));
  return map;
};

// ledger details (balance, bill-by-bill), once per ledger
const ledgerDetails = async (ids) => {
  const map = {};
  await Promise.all([...new Set(ids.filter(Boolean).map(String))].map(async (id) => {
    try {
      const res = await API.get(`${API_ENDPOINTS.get_ledger_by_id}/${id}`);
      map[id] = res?.data?.data || {};
    } catch (e) { map[id] = {}; }
  }));
  return map;
};
const signed = (d) => {
  const b = Math.abs(Number(d?.current_balance || 0));
  return d?.balance_type === "Cr" ? -b : b;
};

const gstAmounts = (it) => ({
  amount: r2(it.amount), igst_percent: n(it.igst_percent), igst_amount: r2(it.igst_amount),
  cgst_percent: n(it.cgst_percent), cgst_amount: r2(it.cgst_amount),
  sgst_percent: n(it.sgst_percent), sgst_amount: r2(it.sgst_amount), total_amount: r2(it.total_amount),
});
const unitFields = (it, d) => ({
  unit_id: it.unit_id || d.unit_id || "",
  unit_name: d.unit_name || "",
  base_unit_value: d.base_unit_value || 1,
  alt_unit_id: it.alt_unit_id || d.alt_unit_id || null,
  alt_unit_qty: it.alt_unit_qty ?? null,
  alt_unit_name: d.alt_unit_name || "",
  alt_unit_value: d.alt_unit_value || 0,
  gst_applicable: d.gst_applicable || 0,
  rate_of_duty: d.rate_of_duty || 0,
});

const totalsOf = (h) => ({
  subtotal: r2(h.subtotal), igst_total: r2(h.igst_total), cgst_total: r2(h.cgst_total),
  sgst_total: r2(h.sgst_total), tax_total: r2(h.tax_total), total_amount: r2(h.total_amount),
});

// ─── SALES (Sales.jsx onLoad) ─────────────────────────────────────────────────
const sale = async (data) => {
  const h = data.header || {};
  const det = await itemDetails(data.items);
  const items = (data.items || []).map((it) => {
    const d = det[it.stock_item_id] || {};
    const perUnit = it.adr_request_item_id ? n(it.adr_discount_per_unit) : 0;
    return {
      stock_item_id: it.stock_item_id, godown_id: s(it.godown_id), batch_no: s(it.batch_no),
      available_qty: n(it.available_qty),
      total_qty: d.current_qty ?? d.available_qty ?? 0,
      billed_qty: n(it.billed_qty),
      // saved rate of an Additional Discount line is the NET rate; the form keeps the normal price
      rate: r2(n(it.rate) + perUnit),
      supercash_price: n(it.supercash_rate) || d.supercash_price || 0,
      ...unitFields(it, d),
      bulk_unit_id: it.bulk_unit_id || d.bulk_unit_id || "",
      bulk_unit_value: it.bulk_unit_value ?? d.bulk_unit_value ?? null,
      bulk_base_value: d.bulk_base_value || 0,
      bulk_unit_name: d.bulk_unit_name || "",
      calculated_alt_unit: s(it.calculated_alt_unit),
      calculated_bulk_unit: s(it.calculated_bulk_unit),
      ...gstAmounts(it),
      ...(it.adr_request_item_id ? { adr_request_item_id: it.adr_request_item_id, adr_discount_per_unit: perUnit } : {}),
    };
  });
  return {
    salesDate: day(h.sales_date), referenceNo: s(h.reference_no),
    customerLedgerId: s(h.customer_ledger_id), salesLedgerId: s(h.sales_ledger_id),
    isConsignee: String(n(h.is_consignee)) === "1" ? "1" : "0",
    assignEmployee: employeeChoice(h), employeeUnderId: employeeId(h),
    narration: s(h.narration), dealerName: s(h.dealer_name), proprietorName: s(h.proprietor_name),
    consigneeContact: s(h.consignee_contact_no), consigneeAddress: s(h.consignee_address), consigneeGstn: s(h.consignee_gstn_no),
    dispatchDocNo: s(h.dispatch_doc_no), transportName: s(h.transport_name), destination: s(h.destination),
    billTNo: s(h.bill_t_no), vehicleNo: s(h.vehicle_no),
    transportFreight: n(h.transport_freight), localFreight: n(h.local_freight), loadFreight: n(h.load_freight), unloadFreight: n(h.unload_freight),
    ewayNumber: s(h.eway_number), transporterGst: s(h.transporter_gst), deliveryPlace: s(h.delivery_place),
    taxMode: h.tax_mode || "CGST_SGST",
    extraLedgers: (data.extra_ledgers || []).map((l) => ({ ledger_id: s(l.ledger_id), amount: r2(l.amount), comments: s(l.comments), operation: l.operation || "PLUS" })),
    items,
    totals: totalsOf(h),
    isSuperCashSale: String(n(h.is_supercash_sale)) === "1",
  };
};

// ─── PURCHASE (Purchase.jsx onLoad: { formData, extraLedgers }) ───────────────
const purchase = async (data) => {
  const h = data.header || {};
  const det = await itemDetails(data.items);
  const bill = (data.own_bills || [])[0] || {};
  const items = (data.items || []).map((it) => {
    const d = det[it.stock_item_id] || {};
    return {
      stock_item_id: it.stock_item_id, godown_id: s(it.godown_id), batch_no: s(it.batch_no),
      available_qty: n(it.available_qty), billed_qty: n(it.billed_qty), rate: n(it.rate),
      ...unitFields(it, d),
      ...gstAmounts(it),
      mfg_date: day(it.mfg_date), expiry_date: day(it.expiry_date),
      remind_expiry: it.remind_expiry || "No", remind_date: day(it.remind_date),
    };
  });
  return {
    formData: {
      purchase_date: day(h.purchase_date), supplier_invoice_no: s(h.supplier_invoice_no),
      supplier_ledger_id: s(h.supplier_ledger_id), purchase_ledger_id: s(h.purchase_ledger_id),
      tax_mode: h.tax_mode || "IGST",
      assign_employee: employeeChoice(h), employee_under_id: employeeId(h),
      is_consignee: String(n(h.is_consignee)) === "1" ? "1" : "0",
      dealer_name: s(h.dealer_name), proprietor_name: s(h.proprietor_name), consignee_contact_no: s(h.consignee_contact_no),
      consignee_address: s(h.consignee_address), consignee_gstn_no: s(h.consignee_gstn_no),
      dispatch_doc_no: s(h.dispatch_doc_no), transport_name: s(h.transport_name), destination: s(h.destination),
      bill_t_no: s(h.bill_t_no), vehicle_no: s(h.vehicle_no), transport_freight: n(h.transport_freight),
      ...totalsOf(h),
      narration: s(h.narration),
      reference_type: bill.reference_type || "NEW REF",
      reference_no: s(bill.reference_no || h.supplier_invoice_no),
      due_date: day(bill.due_date),
      items,
    },
    // CHANGED (1 Jan 2027, Package 12): the purchase's Extra Ledger rows (were not stored before). Previous: extraLedgers: [],
    extraLedgers: (data.extra_ledgers || []).map((l) => ({ ledger_id: s(l.ledger_id), amount: r2(l.amount), comments: s(l.comments), operation: l.operation || "PLUS" })),
  };
};

// ─── RECEIPT / PAYMENT (Receipt.jsx / Payment.jsx onLoad: { formData }) ───────
const cashEntries = async (data, kind) => {
  const led = await ledgerDetails((data.entries || []).map((e) => e.ledger_id));
  return (data.entries || []).map((e) => {
    const d = led[String(e.ledger_id)] || {};
    const refs = (e.bill_references || []).map((b) => ({
      reference_type: b.reference_type, reference_no: s(b.reference_no),
      reference_amount: r2(b.reference_amount), due_date: day(b.due_date),
      dr_cr: b.dr_cr || (kind === "RECEIPT" ? "Cr" : "Dr"),
      ...(kind === "RECEIPT"
        ? { sales_bill_reference_id: b.sales_bill_reference_id || null }
        : { purchase_bill_reference_id: b.purchase_bill_reference_id || null }),
    }));
    return {
      ledger_id: s(e.ledger_id), current_balance: signed(d), amount: r2(e.amount),
      transaction_type: s(e.transaction_type), transaction_no: s(e.transaction_no), bank_name: s(e.bank_name),
      bill_references: refs,
      maintain_bill_by_bill: Number(d.maintain_bill_by_bill ?? (refs.length ? 1 : 0)),
    };
  });
};
const receipt = async (data) => {
  const h = data.header || {};
  const acc = (await ledgerDetails([h.account_ledger_id]))[String(h.account_ledger_id)] || {};
  return {
    formData: {
      receipt_date: day(h.receipt_date), account_ledger_id: s(h.account_ledger_id), employee_under_id: s(h.employee_under_id),
      current_balance: signed(acc), total_amount: r2(h.total_amount), narration: s(h.narration),
      entries: await cashEntries(data, "RECEIPT"),
    },
  };
};
const payment = async (data) => {
  const h = data.header || {};
  return {
    formData: {
      payment_date: day(h.payment_date), account_ledger_id: s(h.account_ledger_id), employee_under_id: s(h.employee_under_id),
      total_amount: r2(h.total_amount), narration: s(h.narration),
      entries: await cashEntries(data, "PAYMENT"),
    },
  };
};

// ─── JOURNAL (Journal.jsx onLoad: { formData, showSecondRow }) ────────────────
const journal = async (data) => {
  const h = data.header || {};
  const led = await ledgerDetails((data.entries || []).map((e) => e.ledger_id));
  const entries = (data.entries || []).map((e) => {
    const d = led[String(e.ledger_id)] || {};
    const refs = (e.bill_references || []).map((b) => ({
      reference_type: b.reference_type, reference_no: s(b.reference_no), amount: r2(b.amount),
      due_date: day(b.due_date), entry_type: b.entry_type || e.entry_type,
    }));
    return {
      entry_type: e.entry_type, ledger_id: s(e.ledger_id),
      current_balance: s(d.current_balance), balance_type: d.balance_type || "Dr",
      debit: e.entry_type === "Dr" ? r2(e.amount) : "", credit: e.entry_type === "Cr" ? r2(e.amount) : "",
      remarks: s(e.remarks), bill_references: refs,
      maintain_bill_by_bill: Number(d.maintain_bill_by_bill ?? (refs.length ? 1 : 0)),
    };
  });
  return {
    formData: { journal_date: day(h.journal_date), employee_under_id: s(h.employee_under_id), narration: s(h.narration), entries },
    showSecondRow: entries.length > 1,
  };
};

// ─── CONTRA (Contra.jsx onLoad: { formData }) ─────────────────────────────────
const contra = async (data) => {
  const h = data.header || {};
  const led = await ledgerDetails([h.account_ledger_id, ...(data.entries || []).map((e) => e.ledger_id)]);
  const acc = led[String(h.account_ledger_id)] || {};
  return {
    formData: {
      contra_date: day(h.contra_date), account_ledger_id: s(h.account_ledger_id), employee_under_id: s(h.employee_under_id),
      current_balance: acc.current_balance || 0, balance_type: acc.balance_type || "Dr", narration: s(h.narration),
      entries: (data.entries || []).map((e) => {
        const d = led[String(e.ledger_id)] || {};
        return {
          ledger_id: s(e.ledger_id), current_balance: d.current_balance || 0, balance_type: d.balance_type || "Dr",
          amount: r2(e.amount), transaction_type: s(e.transaction_type), bank_name: s(e.bank_name),
        };
      }),
    },
  };
};

// ─── CREDIT NOTE (CreditNote.jsx onLoad) ──────────────────────────────────────
const creditNote = async (data) => {
  const h = data.header || {};
  const det = await itemDetails(data.items);
  let sold = [];
  if (h.original_sale_id) {
    try {
      const res = await API.get(`${API_ENDPOINTS.GET_SALE_ITEMS_BY_ID || "/sales"}/${h.original_sale_id}/items`);
      sold = res?.data?.data || [];
    } catch (e) { sold = []; }
  }
  const items = (data.items || []).map((it) => {
    const d = det[it.stock_item_id] || {};
    const si = sold.find((x) => String(x.stock_item_id) === String(it.stock_item_id) && s(x.batch_no) === s(it.batch_no))
      || sold.find((x) => String(x.stock_item_id) === String(it.stock_item_id));
    return {
      stock_item_id: it.stock_item_id, godown_id: s(it.godown_id), batch_no: s(it.batch_no),
      available_qty: n(it.available_qty), return_qty: n(it.return_qty), rate: n(it.rate),
      ...unitFields(it, d),
      ...gstAmounts(it),
      ...(si ? { sold_qty: n(si.billed_qty), available_to_return: n(si.billed_qty) } : {}),
    };
  });
  const os = data.original_sale || null;
  const invoiceNo = os ? (os.voucher_no || os.reference_no || String(os.id)) : "";
  return {
    creditNoteDate: day(h.credit_note_date), customerLedgerId: s(h.customer_ledger_id), salesReturnLedgerId: s(h.sales_return_ledger_id),
    originalSaleId: s(h.original_sale_id), originalInvoiceNo: invoiceNo,
    assignEmployee: employeeChoice(h), employeeUnderId: employeeId(h), narration: s(h.narration),
    dispatchDocNo: s(h.dispatch_doc_no), transportName: s(h.transport_name), destination: s(h.destination),
    billTNo: s(h.bill_t_no), vehicleNo: s(h.vehicle_no), transportFreight: n(h.transport_freight),
    ewayNumber: s(h.eway_number), transporterGst: s(h.transporter_gst), deliveryPlace: s(h.delivery_place),
    selectedInvoice: os, invoiceSearchQuery: invoiceNo,
    items, showItemsTable: items.length > 0,
    // NEW (1 Jan 2027, Package 10): the credit note's Extra Ledger rows
    extraLedgers: (data.extra_ledgers || []).map((l) => ({ ledger_id: s(l.ledger_id), amount: r2(l.amount), comments: s(l.comments), operation: l.operation || "PLUS" })),
    totals: totalsOf(h),
    billRefRows: (data.bill_references || []).map((b) => ({
      // CHANGED (31 Dec 2026): + row type (Agst Ref / New Ref / Advance / On Account)
      reference_type: b.reference_type || (b.sales_bill_reference_id ? "AGST REF" : "ON ACCOUNT"),
      reference_no: b.sales_bill_reference_id ? "" : s(b.reference_no), due_date: day(b.due_date),
      sales_bill_reference_id: b.sales_bill_reference_id || "", bill_no: s(b.bill_no), bill_date: day(b.bill_date),
      original_amount: r2(b.original_amount), pending_amount: r2(b.pending_amount), amount: r2(b.amount),
    })),
  };
};

// ─── DEBIT NOTE (DebitNote.jsx onLoad: { formData }) ──────────────────────────
const debitNote = async (data) => {
  const h = data.header || {};
  const det = await itemDetails(data.items);
  return {
    formData: {
      debit_note_date: day(h.debit_note_date), original_purchase_id: s(h.original_purchase_id),
      supplier_ledger_id: s(h.supplier_ledger_id), purchase_return_ledger_id: s(h.purchase_return_ledger_id),
      assign_employee: employeeChoice(h), employee_under_id: employeeId(h),
      dispatch_doc_no: s(h.dispatch_doc_no), transport_name: s(h.transport_name), destination: s(h.destination),
      bill_t_no: s(h.bill_t_no), vehicle_no: s(h.vehicle_no), transport_freight: n(h.transport_freight),
      eway_number: s(h.eway_number), transporter_gst: s(h.transporter_gst), delivery_place: s(h.delivery_place),
      ...totalsOf(h),
      narration: s(h.narration),
      items: (data.items || []).map((it) => {
        const d = det[it.stock_item_id] || {};
        return {
          stock_item_id: it.stock_item_id, godown_id: s(it.godown_id), batch_no: s(it.batch_no),
          available_qty: n(it.available_qty), return_qty: n(it.return_qty), rate: n(it.rate),
          ...unitFields(it, d),
          ...gstAmounts(it),
          mfg_date: day(it.mfg_date), expiry_date: day(it.expiry_date), remind_expiry: it.remind_expiry || "No", remind_date: day(it.remind_date),
        };
      }),
    },
    // NEW (1 Jan 2027, Package 12): the debit note's Extra Ledger rows
    extraLedgers: (data.extra_ledgers || []).map((l) => ({ ledger_id: s(l.ledger_id), amount: r2(l.amount), comments: s(l.comments), operation: l.operation || "PLUS" })),
  };
};

const MAPPERS = {
  SALES: sale, PURCHASE: purchase, RECEIPT: receipt, PAYMENT: payment,
  JOURNAL: journal, CONTRA: contra, CREDIT_NOTE: creditNote, DEBIT_NOTE: debitNote,
};

// full-edit-form data -> the form's saved formState
export const toFormState = async (voucherType, data) => {
  const m = MAPPERS[voucherType];
  if (!m) throw new Error(`Full edit is not available for ${voucherType}`);
  return m(data || {});
};

// "Full edit" button: the voucher's own form in a new tab (the report stays as it is and refreshes
// itself when the edit is saved: see hook/useVoucherFullEdit.js and PartyTransactionReport.jsx)
export const FULL_EDIT_SAVED_MESSAGE = "voucher-full-edit-saved";
export const openFullEdit = (voucherType, id) => {
  const type = String(voucherType || "").toUpperCase();
  const route = FORM_ROUTE[type];
  if (!route || !id) return false;
  const url = `${route}?edit=${type}:${id}&from=report`;
  const w = window.open(url, "_blank");
  if (!w) window.location.assign(url); // pop-ups blocked: same tab
  return true;
};
