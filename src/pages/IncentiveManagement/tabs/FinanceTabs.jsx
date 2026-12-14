// tabs/FinanceTabs.jsx — NEW (Incentive Management) · prototype renderAdjustment / renderPayout / renderRewards / renderBudget
// Approved and paid records are never edited; corrections are adjustments (decision 29).
// An open dispute blocks Schedule and Mark Paid (decision 40); bank accounts are shown masked
// (decision 27). Buttons follow the five new permission codes; the server checks them again.
import React, { useState } from "react";
import { FiCheck, FiCheckCircle, FiCreditCard, FiLock, FiPlus, FiSend } from "react-icons/fi";
import {
  Badge, Banner, Card, Field, Hint, Kpi, Loaded, Modal, MonthToolbar, PctBar, SectionTitle, TableShell, dateOnly, inr, incMgmt, istToday, monthLabel, signedInr, useInc, useLoad,
} from "../shared";

// ---------------------------------------------------------------------------- Adjustment
export const AdjustmentTab = () => {
  const { month, setMonth, can, toast, toastErr } = useInc();
  const [form, setForm] = useState({ calc: "", amount: "", reason: "" });
  const state = useLoad(async () => {
    const [adjustments, calcs] = await Promise.all([incMgmt.adjustments(), incMgmt.calculations({ month })]);
    return { adjustments, calcs };
  }, [month]);
  const create = async (calcs) => {
    const calcId = form.calc || (calcs.find((c) => !["Paid", "PayoutScheduled"].includes(c.status)) || {}).id;
    const amount = Number(form.amount);
    if (!calcId) { toast("No calculation record selected", "error"); return; }
    if (!Number.isFinite(amount) || amount === 0) { toast("Enter a non-zero amount", "error"); return; }
    if (!form.reason.trim()) { toast("Reason is required", "error"); return; }
    try { await incMgmt.suggestAdjustment(calcId, { amount, reason: form.reason.trim() }); toast("Adjustment suggested"); setForm({ calc: "", amount: "", reason: "" }); state.reload(); } catch (e) { toastErr(e); }
  };
  const decide = async (a, action) => {
    try { await incMgmt.adjustmentAction(a.id, action); toast(`Adjustment ${action === "apply" ? "applied" : "dismissed"}`); state.reload(); } catch (e) { toastErr(e); }
  };
  return (
    <>
      <MonthToolbar month={month} onChange={setMonth} />
      <Banner tone="warn" style={{ marginBottom: 10 }}><b>Approved / Paid records are never edited.</b> Corrections are adjustments: the calculation keeps its figures and the adjustment is added with reason, user and time. Re-running the engine on a locked record creates a suggestion here; an upheld dispute on a locked record does the same.</Banner>
      <Loaded state={state}>
        {({ adjustments, calcs }) => {
          const suggested = adjustments.filter((a) => a.status === "Suggested");
          const editable = calcs.filter((c) => !["Paid", "PayoutScheduled"].includes(c.status));
          return (
            <>
              {can.adjustments ? (
                <Card title={<><FiPlus size={14} /> New Adjustment</>} style={{ marginBottom: 14 }}>
                  <div className="inc-form-grid">
                    <Field label="Calculation record" cls="col-12">
                      <select className="control" value={form.calc} onChange={(e) => setForm((f) => ({ ...f, calc: e.target.value }))}>
                        {editable.length ? editable.map((c) => <option key={c.id} value={c.id}>{c.employee_name} — {c.scheme_name} — {c.period_label} — {inr(c.final_amount)} ({c.status})</option>) : <option value="">No adjustable records this period</option>}
                      </select>
                    </Field>
                    <Field label="Adjustment ₹ (+/-)"><input className="control" type="number" step="0.01" placeholder="e.g. -1500 or 2500" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} /></Field>
                    <Field label="Reason (required)"><input className="control" placeholder="e.g. Credit note excluded incorrectly" value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} /></Field>
                  </div>
                  <div style={{ marginTop: 10 }}><button type="button" className="btn btn-primary" onClick={() => create(calcs)}><FiCheck size={14} /> Suggest Adjustment</button></div>
                  <Hint>Paid and payout-scheduled records cannot take an adjustment. You cannot apply an adjustment you suggested yourself.</Hint>
                </Card>
              ) : null}
              <SectionTitle>Suggested ({suggested.length})</SectionTitle>
              <TableShell headers={["Date", "Record", "Employee", "Amount ₹", "Reason", "Source", "By", "Action"]} right={[3]}>
                {suggested.map((a) => (
                  <tr key={a.id}>
                    <td>{dateOnly(a.created_at)}</td><td><span className="code-pill">#{a.calculation_id}</span><div className="hint" style={{ margin: 0, fontSize: 10 }}>{a.scheme_code} · {a.period_label}</div></td>
                    <td>{a.employee_name || "—"}</td>
                    <td style={{ textAlign: "right", fontWeight: 700, color: a.amount < 0 ? "var(--red-700)" : "var(--green-800)" }}>{signedInr(a.amount)}</td>
                    <td>{a.reason}</td><td>{a.source}</td><td>{a.created_by_name || a.created_by}</td>
                    <td>{can.adjustments ? <><button type="button" className="btn btn-outline btn-xs" onClick={() => decide(a, "apply")}>Apply</button> <button type="button" className="btn btn-ghost btn-xs" onClick={() => decide(a, "dismiss")}>Dismiss</button></> : <span className="hint">Manage Incentive Adjustments</span>}</td>
                  </tr>
                ))}
              </TableShell>
              <SectionTitle style={{ margin: "14px 0 8px" }}>History</SectionTitle>
              <TableShell headers={["Date", "Record", "Employee", "Amount ₹", "Reason", "Status", "By", "Decided by"]} right={[3]}>
                {adjustments.filter((a) => a.status !== "Suggested").slice(0, 100).map((a) => (
                  <tr key={a.id}><td>{dateOnly(a.created_at)}</td><td><span className="code-pill">#{a.calculation_id}</span></td><td>{a.employee_name || "—"}</td><td style={{ textAlign: "right", fontWeight: 700 }}>{signedInr(a.amount)}</td><td>{a.reason}</td><td><Badge status={a.status} /></td><td>{a.created_by_name || a.created_by}</td><td>{a.decided_by_name || "—"} {a.decided_at ? <span className="hint">· {dateOnly(a.decided_at)}</span> : null}</td></tr>
                ))}
              </TableShell>
            </>
          );
        }}
      </Loaded>
    </>
  );
};

// ---------------------------------------------------------------------------- Payout
export const PayoutTab = () => {
  const { month, setMonth, can, meta, toast, toastErr, confirm } = useInc();
  const [selA, setSelA] = useState(() => new Set());
  const [selS, setSelS] = useState(() => new Set());
  const [schedOpen, setSchedOpen] = useState(false);
  const [po, setPo] = useState({ payment_mode: "Bank Transfer", payment_date: istToday(), reference: "", narration: "" });
  const state = useLoad(async () => {
    const [calcs, payments] = await Promise.all([incMgmt.calculations({ month }), incMgmt.payouts()]);
    return { calcs, payments };
  }, [month]);
  const reset = () => { setSelA(new Set()); setSelS(new Set()); state.reload(); };
  const schedule = async () => {
    try {
      const ids = [...selA];
      const out = await incMgmt.schedulePayouts({ calculation_ids: ids, ...po });
      const failed = (out.results || []).filter((r) => !r.ok);
      toast(failed.length ? `${ids.length - failed.length} scheduled, ${failed.length} blocked: ${failed[0].error}` : `${ids.length} payout(s) scheduled`, failed.length ? "error" : "success");
      setSchedOpen(false); reset();
    } catch (e) { toastErr(e); }
  };
  const process = async () => {
    const ids = [...selS];
    if (!ids.length) { toast("Select the scheduled payouts to release", "error"); return; }
    if (!(await confirm(`Mark ${ids.length} payout(s) as Paid? This cannot be undone and each employee is notified.`, { ok: "Mark Paid" }))) return;
    try {
      const out = await incMgmt.processPayouts({ payment_ids: ids });
      const ok = (out.results || []).filter((r) => r.ok).length;
      const failed = (out.results || []).filter((r) => !r.ok);
      toast(`${ok} payout(s) marked Paid${failed.length ? ` — ${failed.length} skipped (${failed[0].error})` : ""}`, failed.length ? "error" : "success");
      reset();
    } catch (e) { toastErr(e); }
  };
  const one = async (p, action) => {
    if (action === "cancel" && !(await confirm("Cancel this scheduled payout? The calculation returns to Approved; the cancelled payout stays in history.", { ok: "Cancel payout", danger: true }))) return;
    try { await incMgmt.payoutAction(p.id, action); toast(`Payment ${action === "hold" ? "held" : action === "release" ? "released from hold" : "cancelled"}`); reset(); } catch (e) { toastErr(e); }
  };
  const payRows = (list, selectable) => list.slice(0, 100).map((p) => (
    <tr key={p.id}>
      {selectable ? <td><input type="checkbox" aria-label={`Select payment ${p.id}`} checked={selS.has(p.id)} onChange={() => setSelS((s) => { const nx = new Set(s); if (nx.has(p.id)) nx.delete(p.id); else nx.add(p.id); return nx; })} /></td> : null}
      <td><span className="code-pill">#{p.id}</span></td><td>{dateOnly(p.payment_date)}</td><td><b>{p.employee_name}</b></td><td>{p.scheme_name}</td><td>{p.period}</td>
      <td>{p.payment_mode}<div className="hint" style={{ margin: 0, fontSize: 10 }}>{p.bank_account_masked || ""}</div></td>
      <td style={{ textAlign: "right", fontWeight: 700 }}>{inr(p.amount)}</td><td><Badge status={p.status} /></td>
      <td style={{ whiteSpace: "nowrap" }}>{can.payouts && p.status !== "Paid" && p.status !== "Cancelled" ? <>
        {p.status === "Scheduled" ? <button type="button" className="btn btn-outline btn-xs" onClick={() => one(p, "hold")}>Hold</button> : null}
        {p.status === "On Hold" ? <button type="button" className="btn btn-outline btn-xs" onClick={() => one(p, "release")}>Release</button> : null}{" "}
        <button type="button" className="btn btn-ghost btn-xs" onClick={() => one(p, "cancel")}>Cancel</button></> : p.reference ? <span className="hint">{p.reference}</span> : null}</td>
    </tr>
  ));
  return (
    <>
      <MonthToolbar month={month} onChange={(m) => { setSelA(new Set()); setMonth(m); }} />
      <Banner icon={<FiCreditCard size={15} />} style={{ marginBottom: 10 }}><b>Incentive is paid separately from fixed salary.</b> A second active payout for the same calculation is refused by the server. Records with an open dispute cannot be scheduled or marked paid. Bank details come from the employee master and are shown masked.</Banner>
      <Loaded state={state}>
        {({ calcs, payments }) => {
          const approved = calcs.filter((c) => c.status === "Approved");
          const scheduled = payments.filter((p) => p.status === "Scheduled" || p.status === "On Hold");
          const paid = payments.filter((p) => p.status === "Paid");
          const allA = approved.length > 0 && approved.every((c) => sel(selA, c.id));
          const allS = scheduled.length > 0 && scheduled.every((p) => sel(selS, p.id));
          return (
            <>
              <SectionTitle>Approved — awaiting schedule ({approved.length})</SectionTitle>
              {can.payouts ? <div className="tbl-tools" style={{ marginBottom: 8 }}><button type="button" className="btn btn-primary btn-sm" onClick={() => (selA.size ? setSchedOpen(true) : toast("Select approved records first", "error"))}><FiCheck size={13} /> Schedule selected ({selA.size})</button></div> : null}
              <div className="table-wrap" style={{ marginBottom: 16 }}>
                <table className="data">
                  <thead><tr>{can.payouts ? <th style={{ width: 38 }}><input type="checkbox" aria-label="Select all approved" checked={allA} onChange={() => setSelA(allA ? new Set() : new Set(approved.filter((c) => !c.dispute_open).map((c) => c.id)))} /></th> : null}<th>Employee</th><th>Scheme</th><th>Period</th><th style={{ textAlign: "right" }}>Final ₹</th><th>Note</th></tr></thead>
                  <tbody>
                    {approved.length ? approved.map((c) => (
                      <tr key={c.id}>
                        {can.payouts ? <td><input type="checkbox" aria-label={`Select ${c.employee_name}`} disabled={c.dispute_open} checked={selA.has(c.id)} onChange={() => setSelA((s) => { const nx = new Set(s); if (nx.has(c.id)) nx.delete(c.id); else nx.add(c.id); return nx; })} /></td> : null}
                        <td><b>{c.employee_name}</b></td><td>{c.scheme_name}</td><td>{c.period_label}</td><td style={{ textAlign: "right", fontWeight: 700 }}>{inr(c.final_amount)}</td>
                        <td>{c.dispute_open ? <span className="badge b-red">Open dispute — blocked</span> : null}</td>
                      </tr>
                    )) : <tr><td colSpan={can.payouts ? 6 : 5} className="hint" style={{ textAlign: "center", padding: 16 }}>No approved records awaiting schedule for {monthLabel(month)}</td></tr>}
                  </tbody>
                </table>
              </div>
              <SectionTitle>Scheduled / On Hold ({scheduled.length})</SectionTitle>
              {can.payouts ? <div className="tbl-tools" style={{ marginBottom: 8 }}><button type="button" className="btn btn-primary btn-sm" onClick={process}><FiSend size={13} /> Mark selected Paid ({selS.size})</button></div> : null}
              <div className="table-wrap" style={{ marginBottom: 16 }}>
                <table className="data">
                  <thead><tr>{can.payouts ? <th style={{ width: 38 }}><input type="checkbox" aria-label="Select all scheduled" checked={allS} onChange={() => setSelS(allS ? new Set() : new Set(scheduled.map((p) => p.id)))} /></th> : null}<th>Payment</th><th>Date</th><th>Employee</th><th>Scheme</th><th>Period</th><th>Mode</th><th style={{ textAlign: "right" }}>Amount ₹</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>{scheduled.length ? payRows(scheduled, can.payouts) : <tr><td colSpan={10} className="hint" style={{ textAlign: "center", padding: 16 }}>Nothing scheduled</td></tr>}</tbody>
                </table>
              </div>
              <SectionTitle>Paid history (latest {Math.min(100, paid.length)})</SectionTitle>
              <TableShell headers={["Payment", "Date", "Employee", "Scheme", "Period", "Mode", "Amount ₹", "Status", "Reference"]} right={[6]}>{payRows(paid, false)}</TableShell>
              {schedOpen ? (
                <Modal icon={<FiCreditCard size={17} />} title={`Schedule Payout — ${selA.size} record(s)`} onClose={() => setSchedOpen(false)}
                  footer={<><button type="button" className="btn btn-ghost" onClick={() => setSchedOpen(false)}>Cancel</button><button type="button" className="btn btn-primary" onClick={schedule}><FiCheck size={14} /> Schedule</button></>}>
                  <div className="inc-form-grid">
                    <Field label="Payment mode"><select className="control" value={po.payment_mode} onChange={(e) => setPo((x) => ({ ...x, payment_mode: e.target.value }))}>{(meta.payment_modes || []).map((m) => <option key={m}>{m}</option>)}</select></Field>
                    <Field label="Payment date"><input className="control" type="date" value={po.payment_date} onChange={(e) => setPo((x) => ({ ...x, payment_date: e.target.value }))} /></Field>
                    <Field label="Bank reference / UTR"><input className="control" placeholder="optional" value={po.reference} onChange={(e) => setPo((x) => ({ ...x, reference: e.target.value }))} /></Field>
                    <Field label="Narration"><input className="control" placeholder={`Incentive payout — ${monthLabel(month)}`} value={po.narration} onChange={(e) => setPo((x) => ({ ...x, narration: e.target.value }))} /></Field>
                  </div>
                  <Hint>Duplicate payouts for the same calculation are refused. Salary is never touched.</Hint>
                </Modal>
              ) : null}
            </>
          );
        }}
      </Loaded>
    </>
  );
};
const sel = (set, id) => set.has(id);

// ---------------------------------------------------------------------------- Reward Management
export const RewardsTab = () => {
  const { can, toast, toastErr, confirm } = useInc();
  const state = useLoad(() => incMgmt.rewards(), []);
  const setStatus = async (r, status) => {
    if (status === "Cancelled" && !(await confirm(`Cancel the reward “${r.reward_details}” of ${r.employee_name}?`, { ok: "Cancel reward", danger: true }))) return;
    try { await incMgmt.rewardStatus(r.id, status); toast(`Reward → ${status}`); state.reload(); } catch (e) { toastErr(e); }
  };
  return (
    <>
      <Banner icon={<FiCheckCircle size={15} />} style={{ marginBottom: 10 }}><b>Milestone &amp; gift rewards</b> unlocked by the engine (for example an ABS ladder: Mixer Grinder → Air Cooler → Tour → Motorcycle). Cash incentives flow through Payout; physical rewards are tracked here until Delivered.</Banner>
      <Loaded state={state}>
        {(rows) => (
          <TableShell headers={["ID", "Employee", "Scheme", "Period", "Reward", "Type", "Status", "Action"]}>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><span className="code-pill">#{r.id}</span></td><td>{r.employee_name}</td><td>{r.scheme_code}<div className="hint" style={{ margin: 0, fontSize: 10 }}>{r.scheme_name}</div></td>
                <td>{r.period}</td><td>{r.reward_details}</td><td>{r.reward_type}</td><td><Badge status={r.status} /></td>
                <td>{can.rewards && r.status === "Unlocked" ? <><button type="button" className="btn btn-outline btn-xs" onClick={() => setStatus(r, "Delivered")}>Mark Delivered</button> <button type="button" className="btn btn-ghost btn-xs" onClick={() => setStatus(r, "Cancelled")}>Cancel</button></> : null}</td>
              </tr>
            ))}
          </TableShell>
        )}
      </Loaded>
    </>
  );
};

// ---------------------------------------------------------------------------- Budget
export const BudgetTab = () => {
  const { month, setMonth, can, toast, toastErr } = useInc();
  const [f, setF] = useState({ scope: "monthly", key: "", amount: "", label: "" });
  const state = useLoad(() => incMgmt.budget(month), [month]);
  const save = async () => {
    const key = f.key.trim() || (f.scope === "monthly" ? month : "");
    const amount = Number(f.amount);
    if (!key) { toast("Key is required", "error"); return; }
    if (f.amount === "" || !Number.isFinite(amount) || amount < 0) { toast("Valid amount required", "error"); return; }
    try { await incMgmt.setBudget({ scope: f.scope, key, amount, label: f.label.trim() }); toast(`Budget saved — ${f.scope}: ${key}`); setF({ scope: f.scope, key: "", amount: "", label: "" }); state.reload(); } catch (e) { toastErr(e); }
  };
  const usage = (b) => {
    const p = b.utilization_pct === null || b.utilization_pct === undefined ? (b.amount > 0 ? (Number(b.used || 0) / b.amount) * 100 : 0) : Number(b.utilization_pct);
    return <><PctBar pct={p} color={p >= 100 ? "var(--red-600)" : p >= 80 ? "var(--gold-600)" : "var(--green-700)"} /><div className="hint" style={{ margin: "2px 0 0" }}>{p.toFixed(1)}% utilized{b.used !== undefined ? ` · used ${inr(b.used)} · balance ${inr(b.balance)}` : ""}</div></>;
  };
  const placeholder = { monthly: `YYYY-MM, e.g. ${month}`, seasonal: "e.g. Rabi 2026-27", scheme: "scheme code, e.g. INC-00001" }[f.scope];
  return (
    <>
      <MonthToolbar month={month} onChange={setMonth} />
      <Loaded state={state}>
        {(d) => (
          <>
            <div className="inc-kpi-grid" style={{ marginBottom: 14 }}>
              <Kpi label="Monthly Budget (all set periods)" value={inr(d.monthly.reduce((a, b) => a + Number(b.amount || 0), 0))} />
              <Kpi label={`Used — ${monthLabel(d.month)}`} value={inr(d.monthly_usage)} />
              <Kpi label="Season" value={<span style={{ fontSize: 15 }}>{d.season || "—"}</span>} sub={(d.seasons || []).length > 1 ? `${d.seasons.length} active seasons` : undefined} />
            </div>
            <div className="inc-grid-2">
              <Card title="Monthly Budgets">
                {d.monthly.length ? d.monthly.map((b) => <div key={b.key} style={{ marginBottom: 12 }}><div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}><b>{monthLabel(b.key)}</b><span>{inr(b.amount)}</span></div>{usage(b)}</div>) : <Hint>No monthly budget set yet.</Hint>}
                <h4 style={{ fontSize: 12, color: "var(--green-900)", margin: "14px 0 6px" }}>Seasonal Budgets</h4>
                {d.seasonal.length ? d.seasonal.map((b) => <div key={b.key} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, borderBottom: "1px solid var(--line-soft)", padding: "6px 2px" }}><b>{b.key}</b><span>{inr(b.amount)}</span></div>) : <Hint>No seasonal budget set.</Hint>}
                <h4 style={{ fontSize: 12, color: "var(--green-900)", margin: "14px 0 6px" }}>Scheme-Specific Caps</h4>
                {d.scheme.length ? d.scheme.map((b) => <div key={b.key} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, borderBottom: "1px solid var(--line-soft)", padding: "6px 2px" }}><b>{b.key}</b><span>{inr(b.amount)}</span></div>) : <Hint>No scheme caps set.</Hint>}
              </Card>
              {can.budget ? (
                <Card title="Set / Update Budget">
                  <div className="inc-form-grid" style={{ gridTemplateColumns: "1fr" }}>
                    <Field label="Scope"><select className="control" value={f.scope} onChange={(e) => setF((x) => ({ ...x, scope: e.target.value, key: "" }))}><option value="monthly">Monthly</option><option value="seasonal">Seasonal</option><option value="scheme">Scheme cap</option></select></Field>
                    <Field label="Key"><input className="control" placeholder={placeholder} value={f.key} onChange={(e) => setF((x) => ({ ...x, key: e.target.value }))} /></Field>
                    <Field label="Budget ₹"><input className="control" type="number" min="0" step="0.01" placeholder="e.g. 500000" value={f.amount} onChange={(e) => setF((x) => ({ ...x, amount: e.target.value }))} /></Field>
                    <Field label="Label"><input className="control" placeholder="optional note" value={f.label} onChange={(e) => setF((x) => ({ ...x, label: e.target.value }))} /></Field>
                  </div>
                  <div style={{ marginTop: 10 }}><button type="button" className="btn btn-primary" onClick={save}><FiCheck size={14} /> Save Budget</button></div>
                  <Hint style={{ marginTop: 10 }}>The engine flags records “Over budget” when the month's total passes its budget; such records can be approved at the final step only by an Admin.</Hint>
                </Card>
              ) : <div className="warn-banner"><FiLock size={14} /><span>Setting budgets needs Manage Incentive Budget.</span></div>}
            </div>
          </>
        )}
      </Loaded>
    </>
  );
};
