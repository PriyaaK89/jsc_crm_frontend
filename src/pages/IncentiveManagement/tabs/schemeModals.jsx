// tabs/schemeModals.jsx — NEW (Incentive Management) · prototype openSchemeView / openAssignModal + the
// Targets button (decision 31): typed scheme targets per employee, period and target type, with a
// duplicate check (server 409) and the full create / edit / delete history.
import React, { useMemo, useState } from "react";
import { FiCheck, FiClock, FiEdit2, FiEye, FiSearch, FiTarget, FiTrash2, FiUsers } from "react-icons/fi";
import { Badge, Field, Hint, Loaded, Modal, TableShell, iNum, inr, incMgmt, methodLabel, useInc, useLoad } from "../shared";

// ---------------------------------------------------------------------------- View
export const SchemeViewModal = ({ schemeId, onClose }) => {
  const { meta } = useInc();
  const state = useLoad(() => incMgmt.scheme(schemeId), [schemeId]);
  return (
    <Modal width="wide" icon={<FiEye size={17} />} title={state.data ? `${state.data.code} — ${state.data.name}` : "Scheme"} onClose={onClose}
      footer={<button type="button" className="btn btn-primary" onClick={onClose}>Close</button>}>
      <Loaded state={state}>
        {(s) => {
          const rule = s.rule || {};
          const cfg = rule.config || {};
          const isMs = (s.slabs || []).some((x) => x.unit_type === "milestone");
          return (
            <div style={{ fontSize: 12, lineHeight: 1.7 }}>
              {s.v1 ? <div className="warn-banner" style={{ marginBottom: 8 }}>Created with the earlier scheme form — its rules cannot be edited. It can be paused, closed or archived; create a new scheme for changes.</div> : null}
              <p><b>Status:</b> <Badge status={s.status} /> &nbsp; <b>Category:</b> {s.category || "—"} &nbsp; <b>Type:</b> {s.type || "—"} &nbsp; <b>Version:</b> v{s.version || 1}{s.draft_version ? ` (draft v${s.draft_version} open)` : ""}</p>
              <p><b>Frequency:</b> {s.frequency}{s.seasonal ? ` · ${s.season || ""}` : ""} &nbsp; <b>Reward:</b> {s.reward_type || "—"} &nbsp; <b>Period:</b> {s.start_date || "—"} → {s.end_date || "open"}</p>
              <p><b>Description:</b> {s.description || "—"}</p>
              <p><b>Method:</b> <code className="code-pill">{methodLabel(meta, rule.method)}</code> &nbsp; <b>Combination:</b> {s.combination_rule || "—"} &nbsp; <b>Max/emp ₹:</b> {s.max_per_employee ? iNum(s.max_per_employee) : "—"} &nbsp; <b>Max combined ₹:</b> {s.max_combined ? iNum(s.max_combined) : "—"}</p>
              {cfg.target_type || cfg.team_target_type ? <p><b>Target type:</b> {cfg.target_type || cfg.team_target_type} {cfg.exclusions ? <>&nbsp; <b>Exclusions:</b> {cfg.exclusions.join(", ")}</> : null}</p> : null}
              {cfg.weights ? <p><b>Weights:</b> {cfg.weights.map((w) => `${w.target_type} ${w.weight}`).join(" · ")}</p> : null}
              {rule.method === "per-unit" ? <p><b>Unit:</b> {cfg.unit} · ₹{iNum(cfg.rate)} per unit{cfg.count_stages ? ` · stages: ${cfg.count_stages.join(", ")}` : ""}{cfg.min_duration ? ` · min ${cfg.min_duration} min` : ""}{cfg.max_per_party ? ` · max ${cfg.max_per_party}/party` : ""}{cfg.require_gps ? " · location required" : ""}</p> : null}
              <div className="table-wrap" style={{ margin: "8px 0" }}>
                <table className="data">
                  <thead><tr><th>{isMs ? "Milestone" : "Slab"}</th><th>Label</th><th style={{ textAlign: "right" }}>{rule.method === "progressive-slab" ? "Rate %" : "₹"}</th></tr></thead>
                  <tbody>
                    {(s.slabs || []).length ? s.slabs.map((x, i) => (
                      <tr key={i}>
                        <td>{x.unit_type === "milestone" ? `${iNum(x.milestone_value)} ${cfg.basis === "amount" ? "₹" : cfg.basis === "count" ? "bookings" : "packets"}` : x.max_pct === null || x.max_pct === undefined ? `${iNum(x.min_pct)}%+` : `${iNum(x.min_pct)}% – ${iNum(x.max_pct)}%`}</td>
                        <td>{x.reward_label || x.label || ""}</td>
                        <td style={{ textAlign: "right" }}>{rule.method === "progressive-slab" ? `${iNum(x.amount)}%` : inr(x.amount)}</td>
                      </tr>
                    )) : <tr><td colSpan={3} className="hint">No slab / milestone rows</td></tr>}
                  </tbody>
                </table>
              </div>
              <p><b>Target mapping:</b> {(s.targetTypes || []).join(", ") || "—"} &nbsp; <b>Crop mapping:</b> {(s.crops || []).map((c) => c.name).join(", ") || "—"} &nbsp; <b>Products:</b> {(s.products || []).map((p) => p.name || p.productId).join(", ") || "—"}</p>
              <p><b>Assigned:</b> {iNum(s.assignmentCount || 0)} employee(s) · <b>Created:</b> {s.created_by_name || s.created_by || "—"} on {String(s.created_at || "").slice(0, 10)}</p>
              {(s.versions || []).length ? (
                <>
                  <h4 style={{ fontSize: 12, color: "var(--green-900)", margin: "10px 0 6px" }}>Version history</h4>
                  <TableShell headers={["Version", "Status", "Method", "Note", "By", "When"]}>
                    {s.versions.map((v) => <tr key={v.version}><td>v{v.version}</td><td>{v.version_status}</td><td>{v.method_v2 || v.method}</td><td>{v.note || ""}</td><td>{v.created_by_name || ""}</td><td>{String(v.created_at || "").slice(0, 16)}</td></tr>)}
                  </TableShell>
                </>
              ) : null}
            </div>
          );
        }}
      </Loaded>
    </Modal>
  );
};

// ---------------------------------------------------------------------------- Assign
// prototype openAssignModal + department / job-role filters (decision 3)
export const AssignModal = ({ schemeId, onClose, onDone }) => {
  const { toast, toastErr, meta } = useInc();
  const [picked, setPicked] = useState(() => new Set());
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("");
  const [role, setRole] = useState("");
  const [from, setFrom] = useState(`${meta.current_month}-01`);
  const [to, setTo] = useState("");
  const [saving, setSaving] = useState(false);
  const state = useLoad(async () => {
    const [s, employees, filters] = await Promise.all([incMgmt.scheme(schemeId), incMgmt.employees({ activeOnly: 1 }), incMgmt.filters().catch(() => ({ departments: [], job_roles: [] }))]);
    return { s, employees, filters };
  }, [schemeId]);
  const save = async () => {
    if (!picked.size) { toast("Select at least one employee", "error"); return; }
    setSaving(true);
    try {
      const out = await incMgmt.assign(schemeId, { employee_ids: [...picked], effective_from: from || null, effective_to: to || null });
      toast(`Assigned — ${out.added} new, ${out.reappointed} already active`);
      onDone && onDone();
      onClose();
    } catch (e) { toastErr(e); }
    setSaving(false);
  };
  return (
    <Modal width="wide" icon={<FiUsers size={17} />} title={state.data ? `Assign — ${state.data.s.code}` : "Assign"} onClose={onClose}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button type="button" className="btn btn-primary" disabled={saving} onClick={save}><FiCheck size={14} /> Assign</button></>}>
      <Loaded state={state}>
        {({ s, employees, filters }) => {
          const roles = (filters.job_roles || []).filter((r) => !dept || Number(r.department_id) === Number(dept));
          const list = employees.filter((e) => (!dept || Number(e.department_id) === Number(dept)) && (!role || Number(e.job_role_id) === Number(role))
            && (!q || `${e.id} ${e.name} ${e.desig || ""} ${e.hq || ""} ${e.department || ""}`.toLowerCase().includes(q.toLowerCase())));
          const allOn = list.length > 0 && list.every((e) => picked.has(e.id));
          return (
            <>
              <p style={{ fontSize: 12, marginBottom: 8 }}>Applicability for <b>{s.name}</b>. Pick the employees from the employee master; filter by department and job role.</p>
              <div className="inc-form-grid" style={{ marginBottom: 8 }}>
                <Field label="Department"><select className="control" value={dept} onChange={(e) => { setDept(e.target.value); setRole(""); }}><option value="">All departments</option>{(filters.departments || []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
                <Field label="Job role"><select className="control" value={role} onChange={(e) => setRole(e.target.value)}><option value="">All job roles</option>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
                <Field label="Search"><div style={{ position: "relative" }}><FiSearch size={14} style={{ position: "absolute", left: 10, top: 12, color: "var(--faint)" }} /><input className="control" style={{ paddingLeft: 30 }} placeholder="Filter by name, ID, designation, HQ…" value={q} onChange={(e) => setQ(e.target.value)} /></div></Field>
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, margin: "4px 0 6px" }}>
                <input type="checkbox" checked={allOn} onChange={() => setPicked((p) => { const nx = new Set(p); list.forEach((e) => (allOn ? nx.delete(e.id) : nx.add(e.id))); return nx; })} /> Select all shown ({list.length})
              </label>
              <div style={{ maxHeight: 260, overflow: "auto", border: "1px solid var(--line-soft)", borderRadius: 10, padding: 6 }}>
                {list.length ? list.map((e) => (
                  <label key={e.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", borderBottom: "1px solid var(--line-soft)", fontSize: 12, cursor: "pointer" }}>
                    <input type="checkbox" checked={picked.has(e.id)} onChange={() => setPicked((p) => { const nx = new Set(p); if (nx.has(e.id)) nx.delete(e.id); else nx.add(e.id); return nx; })} />
                    <span style={{ fontWeight: 700 }}>{e.name}</span>
                    <span className="hint" style={{ margin: 0 }}>{e.id} · {e.desig || "—"} · {e.department || "—"} · {e.hq || "—"}</span>
                  </label>
                )) : <p className="hint" style={{ padding: 8 }}>No match</p>}
              </div>
              <div className="inc-form-grid" style={{ marginTop: 10 }}>
                <Field label="Effective from"><input className="control" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
                <Field label="Effective to (blank = open)"><input className="control" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
              </div>
              <Hint>{picked.size} selected · each newly assigned employee gets an “Incentive scheme assigned” notification.</Hint>
            </>
          );
        }}
      </Loaded>
    </Modal>
  );
};

// ---------------------------------------------------------------------------- Targets (decision 31)
export const TargetsModal = ({ schemeId, employeeId, onClose }) => {
  const { can, toast, toastErr, prompt, confirm } = useInc();
  const [form, setForm] = useState({ employee_id: employeeId ? String(employeeId) : "", target_type: "", period_key: "", target_value: "", reason: "" });
  const [histFor, setHistFor] = useState(null);
  const [busy, setBusy] = useState(false);
  const state = useLoad(async () => {
    const [opt, rows, asg] = await Promise.all([incMgmt.targetOptions(schemeId), incMgmt.schemeTargets({ scheme_id: schemeId, employee_id: employeeId || undefined }), incMgmt.assignments({ scheme_id: schemeId })]);
    return { opt, rows, asg: asg.filter((a) => a.status === "Active") };
  }, [schemeId, employeeId]);
  const hist = useLoad(async () => (histFor ? incMgmt.schemeTargetHistory(histFor) : null), [histFor]);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const add = async (opt) => {
    const body = { scheme_id: schemeId, employee_id: Number(form.employee_id), target_type: form.target_type || (opt.types[0] || {}).label, period_key: form.period_key || (opt.periods[0] || {}).key, target_value: Number(form.target_value), reason: form.reason.trim() || null };
    if (!body.employee_id) { toast("Choose an employee", "error"); return; }
    if (!(body.target_value > 0)) { toast("Target value must be above 0", "error"); return; }
    setBusy(true);
    try { await incMgmt.createSchemeTarget(body); toast("Target saved"); setForm((f) => ({ ...f, target_value: "", reason: "" })); state.reload(); } catch (e) { toastErr(e); }
    setBusy(false);
  };
  const edit = async (t) => {
    const v = await prompt({ title: `Edit target — ${t.employee_name}`, message: `${t.target_type} · ${t.period_start} → ${t.period_end}. Current: ${iNum(t.target_value)} ${t.unit_label || ""}`, label: "New target value", number: true, required: true, initial: String(t.target_value), ok: "Next" });
    if (v === null) return;
    const reason = await prompt({ title: "Reason for the change", label: "Reason", placeholder: "optional", ok: "Save" });
    if (reason === null) return;
    try { await incMgmt.updateSchemeTarget(t.id, { target_value: Number(v), reason: reason || null }); toast("Target updated"); state.reload(); if (histFor === t.id) hist.reload(); } catch (e) { toastErr(e); }
  };
  const remove = async (t) => {
    if (!(await confirm(`Delete the ${t.target_type} target of ${t.employee_name} for ${t.period_start} → ${t.period_end}? The deletion is kept in the target history.`, { ok: "Delete", danger: true }))) return;
    const reason = await prompt({ title: "Reason for deleting", label: "Reason", placeholder: "optional", ok: "Delete" });
    if (reason === null) return;
    try { await incMgmt.deleteSchemeTarget(t.id, reason || null); toast("Target deleted"); state.reload(); } catch (e) { toastErr(e); }
  };
  return (
    <Modal width="xwide" icon={<FiTarget size={17} />} title={state.data ? `Targets — ${state.data.opt.scheme.code} · ${state.data.opt.scheme.name}` : "Targets"} onClose={onClose}
      footer={<button type="button" className="btn btn-primary" onClick={onClose}>Close</button>}>
      <Loaded state={state}>
        {({ opt, rows, asg }) => (
          <>
            {opt.note ? <div className="inc-banner info" style={{ marginBottom: 10 }}>{opt.note}</div> : null}
            {opt.types.length && can.edit ? (
              <div className="card" style={{ marginBottom: 12 }}><div className="card-b">
                <div className="inc-form-grid">
                  <Field label="Employee (assigned)" req>
                    <select className="control" value={form.employee_id} disabled={!!employeeId} onChange={(e) => set("employee_id", e.target.value)}>
                      <option value="">Choose…</option>
                      {asg.map((a) => <option key={a.employee_id} value={a.employee_id}>{a.employee_name} · {a.desig || ""}</option>)}
                    </select>
                  </Field>
                  <Field label="Target type" req><select className="control" value={form.target_type} onChange={(e) => set("target_type", e.target.value)}>{opt.types.map((t) => <option key={t.code} value={t.label}>{t.label} ({t.unit_label || t.unit})</option>)}</select></Field>
                  <Field label="Period" req><select className="control" value={form.period_key} onChange={(e) => set("period_key", e.target.value)}>{opt.periods.map((p) => <option key={p.key} value={p.key}>{p.label} ({p.start} → {p.end})</option>)}</select></Field>
                  <Field label="Target value" req><input className="control" type="number" min="0" step="0.01" value={form.target_value} onChange={(e) => set("target_value", e.target.value)} /></Field>
                  <Field label="Reason / note"><input className="control" value={form.reason} placeholder="optional" onChange={(e) => set("reason", e.target.value)} /></Field>
                </div>
                <div style={{ marginTop: 10 }}><button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => add(opt)}><FiCheck size={13} /> Save target</button></div>
                <Hint>One target per employee, target type and period — a second one is refused. A target cannot change once that employee's incentive for the period is in approval.</Hint>
              </div></div>
            ) : null}
            <TableShell headers={["Employee", "Target type", "Period", "Target", "Updated", ""]} right={[3]} foot={`${rows.length} target(s)`}>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td><b>{t.employee_name}</b></td><td>{t.target_type}</td><td>{t.period_start} → {t.period_end}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{t.unit === "INR" ? inr(t.target_value) : `${iNum(t.target_value)} ${t.unit_label || ""}`}</td>
                  <td className="hint">{t.updated_by_name || ""} · {String(t.updated_at || t.created_at || "").slice(0, 16)}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {can.edit ? <><button type="button" className="btn btn-ghost btn-xs" onClick={() => edit(t)}><FiEdit2 size={12} /> Edit</button> <button type="button" className="btn btn-ghost btn-xs" onClick={() => remove(t)}><FiTrash2 size={12} /> Delete</button> </> : null}
                    <button type="button" className="btn btn-ghost btn-xs" onClick={() => setHistFor(histFor === t.id ? null : t.id)}><FiClock size={12} /> History</button>
                  </td>
                </tr>
              ))}
            </TableShell>
            {histFor ? (
              <div style={{ marginTop: 12 }}>
                <h4 style={{ fontSize: 12, color: "var(--green-900)", marginBottom: 6 }}>Target history</h4>
                <Loaded state={hist}>
                  {(h) => (
                    <TableShell headers={["When", "Action", "Old", "New", "By", "Reason"]}>
                      {(h || []).map((x) => <tr key={x.id}><td>{String(x.changed_at || "").slice(0, 16)}</td><td><b>{x.action}</b></td><td>{x.old_value === null ? "—" : iNum(x.old_value)}</td><td>{x.new_value === null ? "—" : iNum(x.new_value)}</td><td>{x.changed_by_name || x.changed_by}</td><td>{x.reason || ""}</td></tr>)}
                    </TableShell>
                  )}
                </Loaded>
              </div>
            ) : null}
          </>
        )}
      </Loaded>
    </Modal>
  );
};

export const useSchemeModals = () => {
  const [modal, setModal] = useState(null); // { kind, schemeId, employeeId }
  const el = useMemo(() => {
    if (!modal) return null;
    const close = () => setModal(null);
    if (modal.kind === "view") return <SchemeViewModal schemeId={modal.schemeId} onClose={close} />;
    if (modal.kind === "assign") return <AssignModal schemeId={modal.schemeId} onClose={close} onDone={modal.onDone} />;
    if (modal.kind === "targets") return <TargetsModal schemeId={modal.schemeId} employeeId={modal.employeeId} onClose={close} />;
    return null;
  }, [modal]);
  return [el, setModal];
};
