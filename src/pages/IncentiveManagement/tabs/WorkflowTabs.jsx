// tabs/WorkflowTabs.jsx — NEW (Incentive Management) · prototype renderAchievement / renderCalculation / renderApproval
import React, { useState } from "react";
import { FiRefreshCw, FiShield } from "react-icons/fi";
import { AchBar, Banner, Hint, Kpi, Loaded, MonthToolbar, TableShell, inr, incMgmt, monthLabel, useInc, useLoad } from "../shared";
import { CalcActions, CalcRow, CalcStatus, ViewButton, canApprove, canVerify, useCalcActions } from "./calcParts";

// ---------------------------------------------------------------------------- Achievement
export const AchievementTab = () => {
  const { month, setMonth } = useInc();
  const state = useLoad(() => incMgmt.calculations({ month }), [month]);
  return (
    <>
      <MonthToolbar month={month} onChange={setMonth} />
      <Loaded state={state}>
        {(calcs) => {
          const avg = calcs.length ? calcs.reduce((a, c) => a + Number(c.achievement_pct || 0), 0) / calcs.length : 0;
          return (
            <>
              <div className="inc-kpi-grid" style={{ marginBottom: 12 }}>
                <Kpi label="Employees Evaluated" value={new Set(calcs.map((c) => c.employee_id)).size} sub={`${calcs.length} record(s)`} />
                <Kpi label="Avg Achievement" value={`${avg.toFixed(1)}%`} />
                <Kpi label="≥ 100% Achievement" value={calcs.filter((c) => Number(c.achievement_pct) >= 100).length} />
                <Kpi label="No Target" value={calcs.filter((c) => /No target available/.test(c.detail || "")).length} sub="paid ₹0" />
              </div>
              <TableShell headers={["Employee", "Scheme", "Target", "Base", "Actual", "Achievement", "Detail"]} right={[3, 4]}>
                {calcs.map((c) => (
                  <tr key={c.id}>
                    <td><b>{c.employee_name}</b></td><td>{c.scheme_name}</td><td>{c.target_type || "—"}</td>
                    <td style={{ textAlign: "right" }}>{c.base_value === null ? "—" : Math.round(c.base_value || 0).toLocaleString("en-IN")}</td>
                    <td style={{ textAlign: "right" }}>{Math.round(c.actual_value || 0).toLocaleString("en-IN")}</td>
                    <td style={{ minWidth: 130 }}><AchBar pct={c.achievement_pct} /></td>
                    <td style={{ fontSize: 11, color: "var(--muted)", maxWidth: 280 }}>{c.detail || "—"}</td>
                  </tr>
                ))}
              </TableShell>
            </>
          );
        }}
      </Loaded>
    </>
  );
};

// ---------------------------------------------------------------------------- Calculation (engine workbench)
export const CalculationTab = () => {
  const { month, setMonth, can, toast, toastErr } = useInc();
  const [picked, setPicked] = useState(null); // null = all active schemes ticked
  const [running, setRunning] = useState(false);
  const [out, setOut] = useState(null);
  const state = useLoad(async () => {
    const [schemes, calcs] = await Promise.all([incMgmt.schemes({ status: "Active" }), incMgmt.calculations({ month })]);
    return { schemes, calcs };
  }, [month]);
  const onAct = useCalcActions(state.reload);
  const run = async (schemes) => {
    const ids = picked === null ? schemes.map((s) => s.id) : [...picked];
    if (!ids.length) { toast("Select at least one scheme", "error"); return; }
    setRunning(true);
    try {
      const res = await incMgmt.calculate({ scheme_ids: ids, month });
      setOut(res);
      toast(`Engine run for ${monthLabel(month)} — ${(res.runs || []).reduce((a, r) => a + (r.created || 0) + (r.updated || 0), 0)} record(s)`);
      state.reload();
    } catch (e) { toastErr(e); }
    setRunning(false);
  };
  return (
    <>
      <MonthToolbar month={month} onChange={(m) => { setOut(null); setMonth(m); }} />
      <Loaded state={state}>
        {({ schemes, calcs }) => {
          const isOn = (id) => (picked === null ? true : picked.has(id));
          const toggle = (id) => setPicked((p) => { const nx = new Set(p === null ? schemes.map((s) => s.id) : p); if (nx.has(id)) nx.delete(id); else nx.add(id); return nx; });
          return (
            <>
              <div className="card" style={{ marginBottom: 12 }}>
                <div className="card-h"><h3><FiRefreshCw size={15} /> Calculation Engine</h3><span className="hint" style={{ margin: 0 }}>Repeatable · Approved / Paid records are never overwritten — a difference becomes an adjustment suggestion</span></div>
                <div className="card-b">
                  <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                    <span className="code-pill">{monthLabel(month)}</span>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {schemes.map((s) => <label key={s.id} className="inc-chip" style={{ cursor: "pointer" }} title={s.name}><input type="checkbox" checked={isOn(s.id)} onChange={() => toggle(s.id)} /> {s.code}</label>)}
                      {!schemes.length ? <span className="hint" style={{ margin: 0 }}>No active schemes.</span> : null}
                    </div>
                    {can.run ? <button type="button" className="btn btn-primary" disabled={running || !schemes.length} onClick={() => run(schemes)}><FiRefreshCw size={14} /> {running ? "Running…" : "Run Engine"}</button> : <span className="hint">Running the engine needs Run Incentive Calculation.</span>}
                  </div>
                  {out ? (
                    <Banner style={{ marginTop: 8 }}>
                      <div><b>Engine run complete — {out.label}.</b>
                        <div style={{ fontSize: 11 }}>
                          {(out.runs || []).map((r, i) => (
                            <div key={i}>• {r.code || r.scheme} {r.name ? `— ${r.name}` : ""}: {r.error ? <span style={{ color: "var(--red-700)" }}>{r.error}</span> : <>created {r.created || 0}, updated {r.updated || 0}, locked-skipped {r.unchanged || 0}, adjustments suggested {r.adjusted || 0}{r.period_label ? ` · ${r.period_label}` : ""}</>}
                              {(r.warnings || []).map((w, j) => <div key={j} style={{ marginLeft: 12, color: "var(--amber-700)" }}>⚠ {w}</div>)}
                              {r.note ? <div style={{ marginLeft: 12 }}>{r.note}</div> : null}
                            </div>
                          ))}
                          {(out.budget_notes || []).map((x, i) => <div key={`b${i}`}>{x}</div>)}
                        </div>
                      </div>
                    </Banner>
                  ) : null}
                </div>
              </div>
              <TableShell headers={["Employee", "Scheme", "Base", "Actual", "Achievement", "Final ₹", "Status · Actions"]} right={[2, 3, 5]} foot={`${calcs.length} record(s) for ${monthLabel(month)}`}>
                {calcs.map((c) => <CalcRow key={c.id} c={c} actions onAct={onAct} />)}
              </TableShell>
            </>
          );
        }}
      </Loaded>
    </>
  );
};

// ---------------------------------------------------------------------------- Approval
const PENDING = ["Provisional", "Pending Verification", "Verified", "Pending Approval", "On Hold"];
export const ApprovalTab = () => {
  const { month, setMonth, me, meta, toast, toastErr, prompt } = useInc();
  const [sel, setSel] = useState(() => new Set());
  const state = useLoad(async () => (await incMgmt.calculations({ month })).filter((c) => PENDING.includes(c.status)), [month]);
  const onAct = useCalcActions(state.reload);
  const v = canVerify(me);
  const a = canApprove(me);
  const canAct = v || a;
  const batch = async (action) => {
    const ids = [...sel];
    if (!ids.length) { toast("Select at least one record", "error"); return; }
    const extra = {};
    if (action === "reject") { const r = await prompt({ title: `Reject ${ids.length} record(s)`, label: "Rejection reason", required: true, ok: "Reject" }); if (!r) return; extra.reason = r; }
    if (action === "hold") { const r = await prompt({ title: `Hold ${ids.length} record(s)`, label: "Hold note", required: true, ok: "Hold" }); if (!r) return; extra.note = r; }
    try {
      const out = await incMgmt.calcBatch({ ids, action, ...extra });
      const failed = (out.results || []).filter((r) => !r.ok);
      toast(failed.length ? `${out.done} done, ${failed.length} not done — first: ${failed[0].error}` : `${ids.length} record(s) → ${action}`, failed.length ? "error" : "success");
      setSel(new Set());
      state.reload();
    } catch (e) { toastErr(e); }
  };
  return (
    <>
      <MonthToolbar month={month} onChange={(m) => { setSel(new Set()); setMonth(m); }} />
      <Banner icon={<FiShield size={15} />} style={{ marginBottom: 10 }}>
        <b>Configurable levels:</b> Verification (Reporting Manager → Accounts → HR) then Approval (Management → Final). Each person acts only at their own level. Over-budget records can be approved at the final step only by an Admin. Rejection and hold need a reason.
        {meta?.me?.management ? null : <> You see the records of your reporting team.</>}
      </Banner>
      <Loaded state={state}>
        {(rows) => {
          const allOn = rows.length > 0 && rows.every((c) => sel.has(c.id));
          return (
            <>
              {canAct ? (
                <div className="tbl-tools" style={{ marginBottom: 8 }}>
                  <b style={{ fontSize: 12 }}>Selected ({sel.size}):</b>
                  {v ? <button type="button" className="btn btn-outline btn-sm" onClick={() => batch("verify")}>Verify selected</button> : null}
                  {a ? <button type="button" className="btn btn-primary btn-sm" onClick={() => batch("approve")}>Approve selected</button> : null}
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => batch("hold")}>Hold selected</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => batch("reject")}>Reject selected…</button>
                </div>
              ) : null}
              <div className="table-wrap">
                <table className="data">
                  <thead><tr>
                    {canAct ? <th style={{ width: 38 }}><input type="checkbox" aria-label="Select all" checked={allOn} onChange={() => setSel(allOn ? new Set() : new Set(rows.map((c) => c.id)))} /></th> : null}
                    <th>Employee</th><th>Scheme</th><th style={{ textAlign: "right" }}>Final ₹</th><th>Status</th><th>Actions</th>
                  </tr></thead>
                  <tbody>
                    {rows.length ? rows.map((c) => (
                      <tr key={c.id} className={c.pending_overdue ? "row-overdue" : undefined}>
                        {canAct ? <td><input type="checkbox" aria-label={`Select ${c.employee_name}`} checked={sel.has(c.id)} onChange={() => setSel((s) => { const nx = new Set(s); if (nx.has(c.id)) nx.delete(c.id); else nx.add(c.id); return nx; })} /></td> : null}
                        <td><b>{c.employee_name}</b><div className="hint" style={{ margin: 0, fontSize: 10 }}>{c.desig || ""}</div></td>
                        <td>{c.scheme_name}<div className="hint" style={{ margin: 0, fontSize: 10 }}>{c.period_label}</div></td>
                        <td style={{ textAlign: "right", fontWeight: 700 }}>{inr(c.final_amount)}{c.over_budget ? <> <span className="badge b-red">OVER BUDGET</span></> : null}</td>
                        <td><CalcStatus c={c} /></td>
                        <td><CalcActions c={c} onAct={onAct} /><ViewButton id={c.id} /></td>
                      </tr>
                    )) : <tr><td colSpan={canAct ? 6 : 5} className="hint" style={{ textAlign: "center", padding: 18 }}>Nothing awaiting action for {monthLabel(month)}</td></tr>}
                  </tbody>
                </table>
                <div className="table-foot"><div>{rows.length} record(s) awaiting action for {monthLabel(month)}</div></div>
              </div>
              <Hint>Rows highlighted in amber have been pending longer than the Max pending-days in Settings (highlight only).</Hint>
            </>
          );
        }}
      </Loaded>
    </>
  );
};
