// services/incentiveManagementApi.js — NEW (Incentive Management, prototype match, Dec 2026)
// Calls to /incentives/manage/* (backend package incentive_management_backend_sql_20261214). Same axios
// instance as every other module (services/api.js: Bearer token, 401 -> login, 403 -> permission
// refresh). Every call resolves to `data` of the server's { success, data, message } envelope, so
// the screens read the same shapes the prototype's api.js returned.
// The server decides every permission and which employees' records come back; nothing here sends
// an employee id that the server trusts for identity.
import API from "./api";

const qs = (params = {}) => {
  const s = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") s.set(k, String(v));
  });
  const t = s.toString();
  return t ? `?${t}` : "";
};
const B = "incentives/manage";
const data = (p) => p.then((r) => (r.data && Object.prototype.hasOwnProperty.call(r.data, "data") ? r.data.data : r.data));

// error -> { status, message } (prototype errCategory reads err.status)
export const mgmtError = (err) => {
  const status = err?.response?.status ?? (err?.request ? 0 : undefined);
  const body = err?.response?.data;
  let message = body?.message || err?.message || "Request failed";
  if (body instanceof Blob) message = `Request failed (HTTP ${status})`;
  return { status, message, code: body?.code || null };
};

export const incMgmt = {
  health: () => data(API.get(`${B}/health`)),
  meta: () => data(API.get(`${B}/meta`)),
  targetTypes: () => data(API.get(`${B}/target-types`)),
  employees: (params) => data(API.get(`${B}/employees${qs(params)}`)),
  filters: () => data(API.get(`${B}/filters`)),
  crops: () => data(API.get(`${B}/crops`)),
  products: (q) => data(API.get(`${B}/products${qs({ q })}`)),
  targets: (params) => data(API.get(`${B}/targets${qs(params)}`)),
  dashboard: (params) => data(API.get(`${B}/dashboard${qs(params)}`)),
  // schemes
  schemes: (params) => data(API.get(`${B}/schemes${qs(params)}`)),
  scheme: (id) => data(API.get(`${B}/schemes/${id}`)),
  createScheme: (body) => data(API.post(`${B}/schemes`, body)),
  updateScheme: (id, body) => data(API.put(`${B}/schemes/${id}`, body)),
  schemeAction: (id, action) => data(API.post(`${B}/schemes/${id}/${action}`, {})), // publish|activate|resume|pause|close|archive|duplicate|version
  // assignments
  assignments: (params) => data(API.get(`${B}/assignments${qs(params)}`)),
  assign: (id, body) => data(API.post(`${B}/schemes/${id}/assign`, body)),
  unassign: (assignmentId) => data(API.delete(`${B}/assignments/${assignmentId}`)),
  // Targets button (typed scheme targets, with history)
  targetOptions: (schemeId) => data(API.get(`${B}/scheme-targets/options${qs({ scheme_id: schemeId })}`)),
  schemeTargets: (params) => data(API.get(`${B}/scheme-targets${qs(params)}`)),
  createSchemeTarget: (body) => data(API.post(`${B}/scheme-targets`, body)),
  updateSchemeTarget: (id, body) => data(API.put(`${B}/scheme-targets/${id}`, body)),
  deleteSchemeTarget: (id, reason) => data(API.delete(`${B}/scheme-targets/${id}`, { data: { reason } })),
  schemeTargetHistory: (id) => data(API.get(`${B}/scheme-targets/${id}/history`)),
  // engine and calculations
  calculate: (body) => data(API.post(`${B}/calculate`, body)),
  calculations: (params) => data(API.get(`${B}/calculations${qs(params)}`)),
  calculation: (id) => data(API.get(`${B}/calculations/${id}`)),
  calcAction: (id, action, body = {}) => data(API.post(`${B}/calculations/${id}/${action}`, body)), // submit|verify|approve|reject|hold|release
  calcBatch: (body) => data(API.post(`${B}/calculations/batch`, body)),
  // adjustments
  adjustments: (params) => data(API.get(`${B}/adjustments${qs(params)}`)),
  suggestAdjustment: (calcId, body) => data(API.post(`${B}/calculations/${calcId}/adjust`, body)),
  adjustmentAction: (id, action) => data(API.post(`${B}/adjustments/${id}/${action}`, {})), // apply|dismiss
  // payouts
  payouts: (params) => data(API.get(`${B}/payouts${qs(params)}`)),
  schedulePayouts: (body) => data(API.post(`${B}/payouts/schedule`, body)),
  processPayouts: (body) => data(API.post(`${B}/payouts/process`, body)),
  payoutAction: (id, action) => data(API.post(`${B}/payouts/${id}/${action}`, {})), // hold|release|cancel
  // rewards, disputes, budget, settings
  rewards: () => data(API.get(`${B}/rewards`)),
  rewardStatus: (id, status) => data(API.post(`${B}/rewards/${id}/status`, { status })),
  disputes: (params) => data(API.get(`${B}/disputes${qs(params)}`)),
  raiseDispute: (body) => data(API.post(`${B}/disputes`, body)),
  resolveDispute: (id, body) => data(API.post(`${B}/disputes/${id}/resolve`, body)),
  budget: (month) => data(API.get(`${B}/budget${qs({ month })}`)),
  setBudget: (body) => data(API.put(`${B}/budget`, body)),
  settings: () => data(API.get(`${B}/settings`)),
  updateSettings: (body) => data(API.put(`${B}/settings`, body)),
  updateLevels: (levels) => data(API.put(`${B}/approval-levels`, { levels })),
  // self service, team, audit, reports
  my: (params) => data(API.get(`${B}/my-incentives${qs(params)}`)),
  team: (params) => data(API.get(`${B}/team-incentives${qs(params)}`)),
  audit: (params) => data(API.get(`${B}/audit${qs(params)}`)),
  reports: () => data(API.get(`${B}/reports`)),
  report: (key, params) => data(API.get(`${B}/reports/${encodeURIComponent(key)}${qs(params)}`)),
  // csv | xls | print: the file as a Blob (with the login token, like every other call)
  reportFile: (key, format, params) =>
    API.get(`${B}/reports/${encodeURIComponent(key)}${qs({ ...params, format })}`, { responseType: "blob" }).then((r) => r.data),
};
