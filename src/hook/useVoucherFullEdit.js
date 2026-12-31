// hooks/useVoucherFullEdit.js — NEW (31 Dec 2026): FULL edit of a CANCELLED voucher
//
// Opened with ?edit=<VOUCHER_TYPE>:<id> on the voucher's usual form address (the "Full edit" button
// in Party Transaction Report). Used by useTransactionDraft, so every transaction form gets it
// without changes of its own:
//   - the form is filled with the cancelled voucher (same shape as opening a draft: onLoad)
//   - the form's voucher number shows the voucher's OWN number (not the next one)
//   - the form's existing Save posts to POST /vouchers/:type/:id/full-edit with the reason
//     (same checks, GST, stock, ledgers and bills as create; the voucher keeps its id and number
//     and stays CANCELLED until it is reactivated)
//   - after the save the user goes back to where Full edit was clicked
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useToast } from "@chakra-ui/react";
import API from "../services/api";
import { API_ENDPOINTS } from "../services/endpoints";
import { DRAFT_TO_VOUCHER, CREATE_URL, toFormState, FULL_EDIT_SAVED_MESSAGE } from "../utils/voucherEditMappers";

// ─── the edit in progress ─────────────────────────────────────────────────────
// The address (?edit=TYPE:id) says which voucher is being edited, so a lost component state
// can never turn the Save into a new voucher. The hook stores the voucher's number and the reason.
const store = new Map(); // "TYPE:id" -> { voucherNo, voucherTypeId, reason, ready, resolve }

const editFromAddress = () => {
  try {
    const p = new URLSearchParams(window.location.search).get("edit") || "";
    const [t, id] = p.split(":");
    if (!t || !/^\d+$/.test(id || "")) return null;
    return { type: String(t).toUpperCase(), id: Number(id), key: `${String(t).toUpperCase()}:${Number(id)}` };
  } catch (_) { return null; }
};
const entryFor = (key) => {
  if (!store.has(key)) {
    let resolve;
    const ready = new Promise((r) => { resolve = r; });
    store.set(key, { voucherNo: "", voucherTypeId: "", reason: "", ready, resolve, loaded: false });
  }
  return store.get(key);
};

const cleanUrl = (u) => String(u || "").replace(/^https?:\/\/[^/]+/i, "").replace(/^\/+/, "").split("?")[0];
const reasonError = (config) => {
  const err = new Error("Give the reason for the change (at least 3 characters)");
  err.config = config;
  err.response = { status: 400, data: { success: false, message: err.message, code: "REASON_REQUIRED", error_type: "REASON_REQUIRED" }, config };
  return err;
};
const sameUrl = (url, target) => { const t = cleanUrl(target); return url === t || url.endsWith(`/${t}`); };
// NEW (31 Dec 2026): the forms' pending-bill lists (Receipt, Payment, Journal, Credit Note)
const BILL_LISTS = [
  API_ENDPOINTS.GET_PENDING_BILLS || "getPendingBills",
  API_ENDPOINTS.GET_BILL_REFERENCE || "bill-references",
  API_ENDPOINTS.GET_JOURNAL_BILL_REFERENCE || "get-journal-bill-references",
  API_ENDPOINTS.GET_SALES_BILL_REFERENCES || "sales-bill-references",
];
const FLASH_KEY = "voucherFullEditSaved";
const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);

let installed = false;
const install = () => {
  if (installed) return;
  installed = true;
  API.interceptors.request.use(async (config) => {
    const where = editFromAddress();
    if (!where || !CREATE_URL[where.type]) return config;
    const url = cleanUrl(config.url);
    const method = String(config.method || "get").toLowerCase();

    // NEW (31 Dec 2026): the pending-bill lists count this voucher's own adjustments back in
    // (an ACTIVE voucher being edited; the server ignores it for a cancelled one)
    if (method === "get" && BILL_LISTS.some((u) => url.startsWith(cleanUrl(u)) || url.includes(`/${cleanUrl(u)}`))) {
      return { ...config, params: { ...(config.params || {}), edit_voucher: `${where.type}:${where.id}` } };
    }

    // the form asks for the next voucher number -> the edited voucher's own number
    if (method === "get" && sameUrl(url, API_ENDPOINTS.GET_NEXTVOUCHER_NO || "next-voucher-no")) {
      const e = entryFor(where.key);
      await withTimeout(e.ready, 20000);
      if (!e.loaded || !editFromAddress()) return config; // could not open the voucher: the normal number
      const body = { success: true, voucher_no: e.voucherNo, voucher_type_id: e.voucherTypeId, nextSequence: null,
        data: { voucher_no: e.voucherNo, voucher_type_id: e.voucherTypeId }, edit: true };
      return { ...config, adapter: async () => ({ data: body, status: 200, statusText: "OK", headers: {}, config, request: {} }) };
    }

    // the form's own Save -> full edit of this voucher (never a new voucher)
    if (method === "post" && sameUrl(url, CREATE_URL[where.type])) {
      const e = entryFor(where.key);
      if (e.done || !e.loaded) {
        const err = reasonError(config);
        err.message = e.done ? "This edit is already saved (or closed). Open the voucher again to change it." : "The voucher is still opening; try again in a moment.";
        err.response.data = { success: false, message: err.message, code: "EDIT_CLOSED", error_type: "EDIT_CLOSED" };
        return Promise.reject(err);
      }
      const reason = String(e.reason || "").trim();
      if (reason.length < 3) return Promise.reject(reasonError(config));
      const next = { ...config, url: `vouchers/${where.type}/${where.id}/full-edit` };
      const d = config.data;
      if (typeof FormData !== "undefined" && d instanceof FormData) {
        d.delete("draft_id"); d.delete("request_key"); d.delete("edit_reason");
        d.append("edit_reason", reason);
      } else if (typeof d === "string") {
        try { next.data = JSON.stringify({ ...JSON.parse(d), edit_reason: reason }); } catch (_) { /* leave as is */ }
      } else {
        next.data = { ...(d || {}), edit_reason: reason };
      }
      return next;
    }
    return config;
  });
};
install();

// ─── the hook ─────────────────────────────────────────────────────────────────
export default function useVoucherFullEdit(draftType, { onLoad } = {}) {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const voucherType = DRAFT_TO_VOUCHER[draftType] || draftType;
  const param = searchParams.get("edit") || "";
  const [pType, pId] = param.split(":");
  const wanted = pType && pId && String(pType).toUpperCase() === voucherType && /^\d+$/.test(pId) ? Number(pId) : null;
  const back = searchParams.get("back") || "";
  const fromReport = searchParams.get("from") === "report";

  const onLoadRef = useRef(onLoad);
  onLoadRef.current = onLoad;
  const [info, setInfo] = useState(null);   // the voucher being edited (from the server)
  const [loading, setLoading] = useState(!!wanted);
  const [reason, setReasonState] = useState("");
  const flashLabel = useRef("Voucher");
  const flashActive = useRef(false); // NEW (31 Dec 2026): an active voucher is being edited

  const key = wanted ? `${voucherType}:${wanted}` : null;
  if (key) entryFor(key); // before the form asks for its voucher number

  // leaving edit mode always loads a clean, empty form (a filled form must never be saved as a new voucher)
  const leave = useCallback((how = "error") => { // "saved" | "cancel" | "error"
    const saved = how === "saved";
    if (key) {
      const e = entryFor(key);
      e.done = true; // no second save of this edit
      e.resolve();
    }
    let opener = null;
    try { opener = fromReport && window.opener && !window.opener.closed ? window.opener : null; } catch (_) { opener = null; }
    const target = back || window.location.pathname;
    if (opener && how !== "error") {
      // opened from the report in a new tab: tell the report, close this tab
      try { if (saved) opener.postMessage({ type: FULL_EDIT_SAVED_MESSAGE, voucherType, id: wanted }, window.location.origin); } catch (_) { /* ignore */ }
      setTimeout(() => {
        try { window.close(); } catch (_) { /* ignore */ }
        setTimeout(() => window.location.replace(target), 300); // the tab could not be closed
      }, saved ? 1800 : 0);
      return;
    }
    const delay = how === "error" ? 2500 : 0; // the message stays readable for a moment
    if (saved) {
      try { sessionStorage.setItem(FLASH_KEY, JSON.stringify({ title: `${flashLabel.current} updated`, description: flashActive.current ? "The new figures are posted." : "It stays cancelled until you reactivate it." })); } catch (_) { /* ignore */ }
    }
    setTimeout(() => window.location.replace(target), delay);
  }, [key, back, fromReport, voucherType, wanted]);

  // a full edit saved in this tab: its message after the clean form has loaded
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(FLASH_KEY);
      if (!raw) return;
      sessionStorage.removeItem(FLASH_KEY);
      const m = JSON.parse(raw);
      toast({ title: m.title, description: m.description, status: "success", duration: 5000, isClosable: true });
    } catch (_) { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!wanted) return undefined;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await API.get(`vouchers/${voucherType}/${wanted}/full-edit-form`);
        const d = res?.data?.data;
        if (cancelled || !d) return;
        if (!d.can_edit) {
          toast({ title: "This voucher cannot be edited", description: d.problem || "", status: "warning", duration: 6000, isClosable: true });
          leave();
          return;
        }
        const e = entryFor(key);
        e.voucherNo = d.voucher_no || "";
        e.voucherTypeId = d.voucher_type_id || "";
        e.loaded = true;
        e.resolve();
        const formState = await toFormState(voucherType, d);
        if (cancelled) return;
        setInfo(d);
        flashLabel.current = `${d.voucher_label} ${d.voucher_no || `#${d.voucher_id}`}`;
        flashActive.current = !!d.is_active_edit; // NEW (31 Dec 2026)
        if (onLoadRef.current) await onLoadRef.current(formState, null);
        toast({ title: `${d.voucher_label} ${d.voucher_no || `#${d.voucher_id}`} opened for editing`,
          description: d.is_active_edit // CHANGED (31 Dec 2026): active vouchers too
            ? "It is active; saving posts the new figures at once (with the usual stock and bill checks)."
            : "It is cancelled; saving keeps it cancelled until you reactivate it.", status: "info", duration: 4000, isClosable: true });
      } catch (err) {
        if (cancelled) return;
        toast({ title: err?.response?.data?.message || "Could not open the voucher for editing", status: "error", duration: 5000, isClosable: true });
        leave();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, voucherType]);

  const setReason = useCallback((v) => {
    setReasonState(v);
    if (key) entryFor(key).reason = v;
  }, [key]);

  // the form's Save succeeded (the form shows its own "created" message first: replaced here)
  const handleSaved = useCallback(() => {
    const label = info ? `${info.voucher_label} ${info.voucher_no || `#${info.voucher_id}`}` : "Voucher";
    toast.closeAll();
    toast({ title: `${label} updated`, description: info && info.is_active_edit ? "The new figures are posted." : "It stays cancelled until you reactivate it.", status: "success", duration: 5000, isClosable: true }); // CHANGED (31 Dec 2026)
    leave("saved");
  }, [info, toast, leave]);

  return {
    isEditing: !!wanted,
    editLoading: !!wanted && loading,
    editInfo: info,
    editReason: reason,
    setEditReason: setReason,
    handleSaved,
    cancelEdit: () => leave("cancel"),
  };
}
