// pages/IncentiveManagement/shared.jsx — NEW (Incentive Management, prototype match, Dec 2026)
// Shared pieces of the 23 tabs: formatting, badges, bars, KPI tiles, table shell, month toolbar,
// modal, toasts and confirm / prompt dialogs — the prototype's helpers (views-incentive.js)
// rewritten as React. Every figure comes from /incentives/manage/* (services/incentiveManagementApi.js);
// nothing here stores or invents data.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiAlertTriangle, FiInfo, FiRefreshCw, FiX } from "react-icons/fi";
import { incMgmt, mgmtError } from "../../services/incentiveManagementApi";

export { incMgmt, mgmtError };

// ---------------------------------------------------------------------------- formatting
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const istToday = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
export const curMonth = () => istToday().slice(0, 7);
export const monthLabel = (ym) => {
  const [y, m] = String(ym || "").split("-").map(Number);
  return y && m ? `${MONTHS[m - 1]} ${y}` : "—";
};
export const daysLeftInMonth = (ym) => {
  const [y, m] = String(ym || "").split("-").map(Number);
  if (!y || !m) return 0;
  const end = Date.UTC(y, m, 0);
  const today = Date.parse(`${istToday()}T00:00:00Z`);
  return Math.max(0, Math.round((end - today) / 86400000));
};
const n = (v) => Number(v) || 0;
export const inr = (v) => `₹${n(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const INR0 = (v) => `₹${Math.round(n(v)).toLocaleString("en-IN")}`;
export const iNum = (v) => n(v).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const pct1 = (v) => `${n(v).toFixed(1)}%`;
export const dateOnly = (v) => String(v || "").slice(0, 10);
export const signedInr = (v) => `${n(v) >= 0 ? "+" : ""}${inr(v)}`;

// ---------------------------------------------------------------------------- small pieces
const BADGE = {
  Active: "b-green", Draft: "b-grey", Published: "b-blue", Paused: "b-gold", Closed: "b-grey", Archived: "b-grey", Expired: "b-grey",
  Provisional: "b-grey", "Pending Verification": "b-gold", Verified: "b-blue", "Pending Approval": "b-gold", Approved: "b-green",
  PayoutScheduled: "b-blue", Paid: "b-green", "On Hold": "b-gold", Rejected: "b-red", Disputed: "b-red", Open: "b-red",
  Upheld: "b-green", Scheduled: "b-blue", Unlocked: "b-blue", Delivered: "b-green", Suggested: "b-gold", Applied: "b-green",
  Dismissed: "b-grey", Cancelled: "b-grey", Inactive: "b-grey", Running: "b-blue", Ended: "b-grey", Upcoming: "b-blue",
};
const BADGE_TEXT = { PayoutScheduled: "Payout Scheduled" };
export const Badge = ({ status }) => <span className={`badge ${BADGE[status] || "b-grey"}`}>{BADGE_TEXT[status] || status || "—"}</span>;

export const barColor = (p) => (p >= 100 ? "var(--green-700)" : p >= 80 ? "var(--gold-600)" : "var(--red-600)");
export const PctBar = ({ pct, color }) => {
  const p = Math.min(100, Math.max(0, n(pct)));
  return <div className="inc-bar"><span style={{ width: `${p.toFixed(1)}%`, background: color || "var(--green-700)" }} /></div>;
};
// label · bar · right value (dashboard rows)
export const BarRow = ({ label, pct, color, right, labelWidth = 150 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "7px 0" }}>
    <div style={{ flex: `0 0 ${labelWidth}px`, fontSize: 11, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={label}>{label}</div>
    <div style={{ flex: 1 }}><PctBar pct={pct} color={color} /></div>
    <div style={{ flex: "0 0 88px", textAlign: "right", fontSize: 11, fontWeight: 700 }}>{right}</div>
  </div>
);
export const AchBar = ({ pct }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
    <div style={{ flex: 1 }}><PctBar pct={pct} color={barColor(n(pct))} /></div>
    <span style={{ fontSize: 10.5, minWidth: 38, textAlign: "right" }}>{pct === null || pct === undefined ? "—" : pct1(pct)}</span>
  </div>
);

export const Field = ({ label, req, cls, children, note }) => (
  <div className={`inc-field${cls ? ` ${cls}` : ""}`}>
    <label>{label}{req ? <span style={{ color: "var(--red-700)" }}> *</span> : null}</label>
    {children}
    {note ? <div className="inc-disabled-note">{note}</div> : null}
  </div>
);
export const Kpi = ({ label, value, sub }) => (
  <div className="inc-kpi"><span>{label}</span><b>{value}</b>{sub ? <small>{sub}</small> : null}</div>
);
export const Banner = ({ tone = "info", icon, children, style }) => (
  <div className={`inc-banner ${tone}`} style={style}>
    {icon || (tone === "info" ? <FiInfo size={15} /> : <FiAlertTriangle size={15} />)}
    <div>{children}</div>
  </div>
);
export const SectionTitle = ({ children, style }) => (
  <h3 style={{ fontSize: 13, color: "var(--green-900)", margin: "4px 0 8px", ...style }}>{children}</h3>
);
export const Card = ({ title, right, children, style, bodyStyle }) => (
  <div className="card" style={style}>
    {title || right ? <div className="card-h"><h3>{title}</h3>{right}</div> : null}
    <div className="card-b" style={bodyStyle}>{children}</div>
  </div>
);
export const Hint = ({ children, style }) => <p className="hint" style={style}>{children}</p>;

// prototype tableShell: headers, rows, "No records" row, optional foot note
export const TableShell = ({ headers, children, empty = "No records", foot, right = [], style }) => {
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <div className="table-wrap" style={style}>
      <table className="data">
        <thead><tr>{headers.map((h, i) => <th key={i} style={right.includes(i) ? { textAlign: "right" } : undefined}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.length ? rows : <tr><td colSpan={headers.length} className="hint" style={{ textAlign: "center", padding: 18 }}>{empty}</td></tr>}
        </tbody>
      </table>
      {foot ? <div className="table-foot"><div>{foot}</div></div> : null}
    </div>
  );
};

// prototype panelMonthToolbar
export const MonthToolbar = ({ month, onChange, children }) => (
  <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 10, flexWrap: "wrap" }}>
    <label style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)" }} htmlFor="incMonthPicker">Month</label>
    <input type="month" className="control" id="incMonthPicker" value={month} style={{ width: 170 }} onChange={(e) => onChange(e.target.value || curMonth())} />
    <span className="hint" style={{ margin: 0 }}>{daysLeftInMonth(month)} day(s) left · {monthLabel(month)}</span>
    {children}
  </div>
);

export const Skeleton = () => <div className="skel" style={{ height: 120, borderRadius: 12 }} />;

// prototype errCategory
export const errCategory = (err) => {
  const s = err && err.status;
  if (s === 403) return "Permission denied (your role cannot access this data).";
  if (s === 404) return "Not found on the server.";
  if (s === 400 || s === 422) return "Request rejected by the server (validation).";
  if (s === 409) return "Not allowed in the record's current state.";
  if (s === 503) return "Module disabled (switched off in Settings).";
  if (s === 0) return "Network / server unreachable.";
  if (s >= 500) return "Server error.";
  return "Load failed.";
};
export const PanelError = ({ error, onRetry }) => (
  <div className="inc-err">
    <FiAlertTriangle size={16} />
    <span style={{ flex: 1 }}><b>{errCategory(error)}</b> — {error?.message || "Unknown error"}</span>
    {onRetry ? <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}><FiRefreshCw size={14} /> Retry</button> : null}
  </div>
);

// loads data for a tab; reload() runs it again. Errors become { status, message }.
export const useLoad = (fn, deps) => {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const seq = useRef(0);
  const run = useCallback(async () => {
    const my = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await fn();
      if (my === seq.current) setState({ loading: false, data, error: null });
    } catch (e) {
      if (my === seq.current) setState({ loading: false, data: null, error: mgmtError(e) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { run(); }, [run]);
  return { ...state, reload: run };
};
// renders skeleton / error / children(data)
export const Loaded = ({ state, children }) => {
  if (state.error) return <PanelError error={state.error} onRetry={state.reload} />;
  if (state.loading && !state.data) return <Skeleton />;
  return children(state.data);
};

// ---------------------------------------------------------------------------- modal + dialogs + toasts
export const Modal = ({ title, icon, width, onClose, footer, children }) =>
  createPortal(
    <div className="inc-mgmt-layer overlay" role="dialog" aria-modal="true" onMouseDown={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}>
      <div className={`modal${width ? ` ${width}` : ""}`}>
        <div className="modal-h"><h3>{icon}{title}</h3><button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><FiX size={18} /></button></div>
        <div className="modal-b">{children}</div>
        {footer ? <div className="modal-f">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );

const IncCtx = createContext(null);
export const useInc = () => useContext(IncCtx);

let toastSeq = 0;
// one provider for the page: toast(), confirm(), prompt(), month, meta, tab switching
export const IncProvider = ({ value, children }) => {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const toast = useCallback((text, tone = "success") => {
    const id = ++toastSeq;
    setToasts((t) => [...t, { id, text: String(text || ""), tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 6500 : 3800);
  }, []);
  const toastErr = useCallback((e) => toast(mgmtError(e).message, "error"), [toast]);
  const confirm = useCallback((message, { title = "Please confirm", ok = "Confirm", danger = false } = {}) =>
    new Promise((resolve) => setDialog({ id: ++toastSeq, kind: "confirm", title, message, ok, danger, resolve })), []);
  // prompt({ title, label, required, placeholder, number }) -> string | null
  const prompt = useCallback((opts) => new Promise((resolve) => setDialog({ id: ++toastSeq, kind: "prompt", ...opts, resolve })), []);
  const ctx = useMemo(() => ({ ...value, toast, toastErr, confirm, prompt }), [value, toast, toastErr, confirm, prompt]);
  return (
    <IncCtx.Provider value={ctx}>
      {children}
      {dialog ? <Dialog key={dialog.id} d={dialog} close={(v) => { dialog.resolve(v); setDialog(null); }} /> : null}
      {createPortal(
        <div className="inc-mgmt-layer toasts" aria-live="polite">
          {toasts.map((t) => <div key={t.id} className={`toast ${t.tone}`}>{t.text}</div>)}
        </div>,
        document.body,
      )}
    </IncCtx.Provider>
  );
};
const Dialog = ({ d, close }) => {
  const [v, setV] = useState(d.initial || "");
  const [err, setErr] = useState("");
  const isPrompt = d.kind === "prompt";
  const submit = () => {
    if (!isPrompt) return close(true);
    const t = String(v).trim();
    if (d.required && !t) { setErr(`${d.label || "A value"} is required.`); return; }
    if (d.number && t !== "" && !Number.isFinite(Number(t))) { setErr("Enter a number."); return; }
    return close(t);
  };
  return (
    <Modal title={d.title} onClose={() => close(isPrompt ? null : false)}
      footer={<>
        <button type="button" className="btn btn-ghost" onClick={() => close(isPrompt ? null : false)}>Cancel</button>
        <button type="button" className={`btn ${d.danger ? "btn-danger" : "btn-primary"}`} onClick={submit}>{d.ok || "OK"}</button>
      </>}>
      {d.message ? <p style={{ fontSize: 13, lineHeight: 1.55, marginBottom: isPrompt ? 12 : 0 }}>{d.message}</p> : null}
      {isPrompt ? (
        <Field label={d.label || "Value"} req={d.required}>
          <input className="control" autoFocus type={d.number ? "number" : "text"} step={d.number ? "0.01" : undefined} value={v} placeholder={d.placeholder || ""}
            onChange={(e) => { setV(e.target.value); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") submit(); }} />
        </Field>
      ) : null}
      {err ? <div className="inc-err" style={{ marginTop: 10 }}>{err}</div> : null}
    </Modal>
  );
};

// ---------------------------------------------------------------------------- files
export const saveBlob = (blob, filename, print = false) => {
  const url = URL.createObjectURL(blob);
  if (print) { window.open(url, "_blank"); setTimeout(() => URL.revokeObjectURL(url), 60000); return; }
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
};
// prototype AI.exportCSV — rows of the screen the user is looking at, with a BOM for Excel
export const exportCSV = (filename, rows) => {
  const esc = (v) => { const s = v === null || v === undefined ? "" : String(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = `﻿${rows.map((r) => (r || []).map(esc).join(",")).join("\r\n")}`;
  saveBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), filename);
};

// ---------------------------------------------------------------------------- lists from /meta
export const METHOD_SLAB = ["achievement-slab", "progressive-slab", "target-percentage", "team", "weighted"];
export const methodLabel = (meta, id) => ((meta?.methods || []).find((m) => m.id === id) || {}).label || id || "—";
