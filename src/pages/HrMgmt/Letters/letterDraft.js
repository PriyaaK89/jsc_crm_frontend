// NEW (Dec 2026 - Package HR): saved drafts for the Offer / Joining Letter pages and the Create User
// form, plus small helpers shared by them. Server: /hr-drafts/* (backend routes/hrDraft.routes.js).
import { useCallback, useRef, useState } from "react";
import { toJpeg } from "html-to-image";
import jsPDF from "jspdf";
import API from "../../../services/api";
import { API_ENDPOINTS } from "../../../services/endpoints";

/* ---------------------------------------------------------------- helpers */

// JSON with sorted keys, so two copies of the same form compare equal whatever the key order.
export const stableStringify = (value) => {
  if (value === undefined) return "null";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  return `{${Object.keys(value)
    .filter((k) => value[k] !== undefined && typeof value[k] !== "function" && !(value[k] instanceof Blob))
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`)
    .join(",")}}`;
};

// Puts saved values back into the current form. Only keys the form already has are used, nested
// objects (month targets) are merged key by key, and arrays index by index, so an older draft
// never removes a field the form has today.
export const mergeDraftInto = (base, saved) => {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return base;
  const out = { ...base };
  Object.keys(base).forEach((k) => {
    if (!(k in saved) || saved[k] === undefined) return;
    const b = base[k];
    const v = saved[k];
    if (b && typeof b === "object" && !Array.isArray(b) && !(b instanceof Blob)) {
      out[k] = v && typeof v === "object" && !Array.isArray(v) ? mergeDraftInto(b, v) : b;
    } else if (Array.isArray(b)) {
      out[k] = Array.isArray(v) ? b.map((x, i) => (v[i] === undefined || v[i] === null ? x : v[i])) : b;
    } else if (b instanceof Blob) {
      // a file cannot be kept in a draft
    } else {
      out[k] = v === null ? "" : v;
    }
  });
  return out;
};

// The part of the form that goes into a draft (files are left out).
export const draftPayload = (form, omit = []) => {
  const out = {};
  Object.keys(form || {}).forEach((k) => {
    if (omit.includes(k)) return;
    const v = form[k];
    if (v instanceof Blob || typeof v === "function") return;
    out[k] = v === undefined ? null : v;
  });
  return out;
};

export const isDraftNotSetUp = (error) =>
  error?.response?.status === 503 && error?.response?.data?.code === "DRAFTS_NOT_SET_UP";

export const draftErrorMessage = (error, fallback) =>
  error?.response?.data?.message || fallback || "Something went wrong, please try again.";

export const formatSavedAt = (value) => {
  if (!value) return "";
  const d = new Date(String(value).includes("T") ? value : String(value).replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

/* ---------------------------------------------------------------- letter drafts */

const letterUrl = (draftType, employeeId) => `${API_ENDPOINTS.hr_letter_drafts}/${draftType}/${employeeId}`;

// One saved draft per employee per letter (offer_letter | joining_letter).
//   load()                 -> the draft (with form_data) or null
//   save(form, refNo)      -> the saved draft (throws on error)
//   markDownloaded()       -> records the download (never uploads)
//   discard()              -> removes the saved details
export const useLetterDraft = (draftType, employeeId) => {
  const [draft, setDraft] = useState(null);
  const [notSetUp, setNotSetUp] = useState(false);
  const savedJson = useRef(null);

  const remember = (d) => {
    setDraft(d || null);
    savedJson.current = d ? stableStringify(d.form_data || {}) : null;
  };

  const load = useCallback(async () => {
    if (!employeeId) return null;
    try {
      const res = await API.get(letterUrl(draftType, employeeId));
      const d = res?.data?.data || null;
      remember(d);
      return d;
    } catch (e) {
      if (isDraftNotSetUp(e)) setNotSetUp(true);
      else console.error("Draft load error:", e);
      return null;
    }
  }, [draftType, employeeId]);

  const save = useCallback(
    async (form, referenceNo) => {
      const payload = draftPayload(form);
      try {
        const res = await API.put(letterUrl(draftType, employeeId), {
          form_data: payload,
          reference_no: referenceNo || "",
        });
        const d = res?.data?.data || null;
        remember(d);
        return d;
      } catch (e) {
        if (isDraftNotSetUp(e)) setNotSetUp(true);
        throw e;
      }
    },
    [draftType, employeeId],
  );

  const markDownloaded = useCallback(async () => {
    try {
      const res = await API.post(`${letterUrl(draftType, employeeId)}/downloaded`);
      const d = res?.data?.data || null;
      if (d) setDraft((prev) => ({ ...(prev || {}), ...d }));
      return d;
    } catch (e) {
      console.error("Draft download mark error:", e);
      return null;
    }
  }, [draftType, employeeId]);

  const discard = useCallback(async () => {
    await API.delete(letterUrl(draftType, employeeId));
    remember(null);
  }, [draftType, employeeId]);

  // true when the form differs from the last saved draft (false when there is no draft yet)
  const isDirty = useCallback((form) => {
    if (!savedJson.current) return false;
    return stableStringify(draftPayload(form)) !== savedJson.current;
  }, []);

  return { draft, setDraft, notSetUp, load, save, markDownloaded, discard, isDirty };
};

/* ---------------------------------------------------------------- create-user drafts */

export const userDraftApi = {
  list: async () => (await API.get(API_ENDPOINTS.hr_user_drafts))?.data?.data || [],
  get: async (id) => (await API.get(`${API_ENDPOINTS.hr_user_drafts}/${id}`))?.data?.data || null,
  create: async (form) =>
    (await API.post(API_ENDPOINTS.hr_user_drafts, { form_data: draftPayload(form, ["profile_image"]) }))?.data?.data,
  update: async (id, form) =>
    (await API.put(`${API_ENDPOINTS.hr_user_drafts}/${id}`, { form_data: draftPayload(form, ["profile_image"]) }))?.data?.data,
  remove: async (id) => API.delete(`${API_ENDPOINTS.hr_user_drafts}/${id}`),
};

/* ---------------------------------------------------------------- PDF helpers (letters) */

// Builds the PDF from the preview pages (.pdf-page), the same way the letters were built before.
export const buildLetterPdfBlob = async () => {
  const pages = document.querySelectorAll(".pdf-page");
  if (!pages.length) throw new Error("The letter preview is not ready yet. Please try again.");
  const pdf = new jsPDF("p", "mm", "a4");
  for (let i = 0; i < pages.length; i++) {
    const dataUrl = await toJpeg(pages[i], { quality: 0.75, pixelRatio: 1.5, cacheBust: true });
    const imgProps = pdf.getImageProperties(dataUrl);
    const pdfWidth = 210;
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
    if (i > 0) pdf.addPage();
    pdf.addImage(dataUrl, "JPEG", 0, 0, pdfWidth, pdfHeight);
  }
  return pdf.output("blob");
};

export const saveBlobAs = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
};
