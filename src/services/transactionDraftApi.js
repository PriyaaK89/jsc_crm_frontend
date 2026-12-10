// services/transactionDraftApi.js — NEW (transaction drafts, Dec 2026)
// Calls for saving, reading, listing and deleting drafts of the eight direct transactions.
// Posting a draft is done by each form's existing create call with draft_id.
import API from "./api";
import { API_ENDPOINTS } from "./endpoints";

export const DRAFT_TYPES = {
  SALE: { label: "Sale", path: "/transaction-master/sale" },
  PURCHASE: { label: "Purchase", path: "/transaction-master/purchase" },
  CREDIT_NOTE: { label: "Credit Note", path: "/transaction-master/credit-note" },
  DEBIT_NOTE: { label: "Debit Note", path: "/transaction-master/debit-note" },
  RECEIPT: { label: "Receipt", path: "/transaction-master/receipt" },
  PAYMENT: { label: "Payment", path: "/transaction-master/payment" },
  CONTRA: { label: "Contra", path: "/transaction-master/contra" },
  JOURNAL: { label: "Journal", path: "/transaction-master/journal" },
};

export const draftFormPath = (type, id) => `${DRAFT_TYPES[type]?.path || "/"}?draft=${id}`;

// one random key per new draft, so a repeated first save returns the same draft
export const newDraftKey = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

const toFormData = ({ transactionType, clientKey, version, formState, summary = {}, files = {}, removeAttachments = [] }) => {
  const fd = new FormData();
  if (transactionType) fd.append("transaction_type", transactionType);
  if (clientKey) fd.append("client_request_key", clientKey);
  if (version) fd.append("version", String(version));
  fd.append("form_state", JSON.stringify(formState || {}));
  fd.append("form_state_version", "1");
  ["party_ledger_id", "party_name", "voucher_date", "total_amount", "summary"].forEach((k) => {
    const v = summary[k];
    if (v !== undefined && v !== null && v !== "") fd.append(k, String(v));
  });
  Object.entries(files || {}).forEach(([field, file]) => {
    if (file instanceof File || file instanceof Blob) fd.append(field, file);
  });
  if (removeAttachments.length) fd.append("remove_attachments", JSON.stringify(removeAttachments));
  return fd;
};

export const createDraft = (args) =>
  API.post(API_ENDPOINTS.transaction_drafts, toFormData(args), {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const updateDraft = (id, args) =>
  API.put(API_ENDPOINTS.transaction_draft(id), toFormData(args), {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const getDraft = (id) => API.get(API_ENDPOINTS.transaction_draft(id));

export const listDrafts = (params = {}) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  });
  return API.get(`${API_ENDPOINTS.transaction_drafts}?${q.toString()}`);
};

export const discardDraft = (id, reason) =>
  API.delete(API_ENDPOINTS.transaction_draft(id), { data: { reason: reason || "" } });
