// NEW (careers) — Career & Recruitment API calls (existing API client: token, 401 / 403 handling).
// The server checks every permission; the page only hides buttons the user cannot use.
import API from "./api";
import { API_ENDPOINTS as E } from "./endpoints";

const data = (res) => res?.data?.data;

// the server's message, or a field error, or a fallback
export const errorText = (e, fallback = "Something went wrong") => {
  const d = e?.response?.data;
  if (d?.errors && typeof d.errors === "object") {
    const first = Object.values(d.errors)[0];
    if (first) return String(first);
  }
  return d?.message || fallback;
};
export const fieldErrorsOf = (e) => e?.response?.data?.errors || {};

const clean = (params) =>
  Object.fromEntries(Object.entries(params || {}).filter(([, v]) => v !== "" && v !== null && v !== undefined));

export const careersApi = {
  meta: () => API.get(E.careers_meta).then(data),

  // job openings
  listJobs: (params) => API.get(E.careers_jobs, { params: clean(params) }).then(data),
  getJob: (id) => API.get(E.careers_job(id)).then(data),
  createJob: (body) => API.post(E.careers_jobs, body),
  updateJob: (id, body) => API.put(E.careers_job(id), body),
  setJobStatus: (id, status) => API.patch(E.careers_job_status(id), { status }),
  deleteJob: (id) => API.delete(E.careers_job(id)),

  // applications
  listApplications: (params) => API.get(E.careers_applications, { params: clean(params) }).then(data),
  getApplication: (id) => API.get(E.careers_application(id)).then(data),
  // setApplicationStatus: (id, status, remarks) => API.patch(E.careers_application_status(id), { status, remarks }),
  setApplicationStatus: (id, status, remarks, documents = []) =>
  API.patch(E.careers_application_status(id), { status, remarks, documents }),

  // the resume file itself (streamed by the server with the login token, never a public link)
  resumeBlob: (id, download = false) =>
    API.get(E.careers_application_resume(id), {
      params: download ? { download: 1 } : {},
      responseType: "blob",
    }).then((res) => res.data),
};

// a Blob error body (resume endpoint) -> readable message
export const blobErrorText = async (e, fallback) => {
  try {
    const b = e?.response?.data;
    if (b instanceof Blob) {
      const j = JSON.parse(await b.text());
      return j?.message || fallback;
    }
  } catch (_) {
    /* ignore */
  }
  return errorText(e, fallback);
};

export const JOB_STATUS_COLOR = { DRAFT: "gray", PUBLISHED: "green", CLOSED: "red" };
export const APP_STATUS_COLOR = {
  NEW: "blue",
  UNDER_REVIEW: "purple",
  SHORTLISTED: "teal",
  INTERVIEW_SCHEDULED: "orange",
  SELECTED: "green",
  REJECTED: "red",
};

export const fmtDate = (ymd) => (ymd ? String(ymd).slice(0, 10).split("-").reverse().join("-") : "-");
export const fmtDateTime = (s) => (s ? new Date(String(s).replace(" ", "T")).toLocaleString("en-IN") : "-");
export const fmtSize = (n) => {
  const b = Number(n) || 0;
  if (b >= 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(b / 1024))} KB`;
};
