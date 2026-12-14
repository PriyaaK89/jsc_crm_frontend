// tabs/DisputesTab.jsx — NEW (Incentive Management) · prototype renderDisputes
// A dispute on a record not yet approved moves it to Disputed until resolved (upheld → back to
// Provisional, rejected → previous status). A dispute on an Approved / Payout Scheduled / Paid
// record leaves its status and amount untouched: it gets a "Disputed" badge, Schedule and Mark
// Paid are blocked while it is open, and an upheld dispute creates a Suggested adjustment
// (decisions 29 and 40). Resolvers: Admin, Super Admin and Resolve Incentive Disputes holders (decision 45).
import React, { useState } from "react";
import { FiAlertTriangle, FiPlus, FiSend } from "react-icons/fi";
import { Badge, Banner, Card, Field, Loaded, MonthToolbar, TableShell, dateOnly, inr, incMgmt, useInc, useLoad } from "../shared";

const LOCKED_FROM = ["APPROVED", "PAYOUT_SCHEDULED", "PAID"];

const DisputesTab = () => {
  const { month, setMonth, meta, me, can, toast, toastErr, prompt } = useInc();
  const [form, setForm] = useState({ calc: "", reason: (meta.dispute_reasons || [])[0] || "Other", details: "" });
  const state = useLoad(async () => {
    const [disputes, calcs] = await Promise.all([incMgmt.disputes(), incMgmt.calculations({ month })]);
    return { disputes, calcs };
  }, [month]);
  const canResolve = !!(me.is_admin || can.resolve_disputes);
  const raise = async (calcs) => {
    const calcId = form.calc || (calcs[0] || {}).id;
    if (!calcId) { toast("No calculation record to dispute", "error"); return; }
    try {
      await incMgmt.raiseDispute({ calculation_id: Number(calcId), reason: form.reason, details: form.details.trim() || null });
      toast("Dispute raised — the resolvers have been notified");
      setForm((f) => ({ ...f, details: "" }));
      state.reload();
    } catch (e) { toastErr(e); }
  };
  const resolve = async (d, outcome) => {
    const resolution = await prompt({ title: outcome === "upheld" ? "Uphold dispute" : "Reject dispute", message: `${d.employee_name} · ${d.scheme_name} · ${d.period} · ${inr(d.amount)}`, label: outcome === "upheld" ? "Resolution note (what was corrected)" : "Reason for rejecting the dispute", required: true, ok: "Next" });
    if (!resolution) return;
    const body = { outcome, resolution };
    if (outcome === "upheld" && LOCKED_FROM.includes(d.from_status)) {
      const amt = await prompt({ title: "Adjustment for the locked record", message: "This record is approved or paid, so it is not reopened. Enter the correction; it becomes a Suggested adjustment for review in the Adjustment tab.", label: "Adjustment ₹ (+/-)", number: true, required: true, ok: "Uphold" });
      if (amt === null) return;
      body.adjustment_amount = Number(amt);
    }
    try {
      await incMgmt.resolveDispute(d.id, body);
      toast(outcome === "upheld" ? (body.adjustment_amount !== undefined ? "Dispute upheld — suggested adjustment created" : "Dispute upheld — record returned to Provisional") : "Dispute rejected — record restored");
      state.reload();
    } catch (e) { toastErr(e); }
  };
  return (
    <>
      <MonthToolbar month={month} onChange={setMonth} />
      <Banner icon={<FiAlertTriangle size={15} />} style={{ marginBottom: 10 }}>
        <b>Disputes:</b> a record still in calculation or approval becomes <b>Disputed</b> until resolved — upheld returns it to Provisional for correction, rejected restores its previous status. An approved, scheduled or paid record keeps its status and amount; it shows a Disputed badge, payout is blocked while the dispute is open, and an upheld dispute creates a suggested adjustment.
      </Banner>
      <Loaded state={state}>
        {({ disputes, calcs }) => (
          <>
            <Card title={<><FiPlus size={14} /> Raise Dispute</>} style={{ marginBottom: 14 }}>
              <div className="inc-form-grid">
                <Field label="Calculation record" cls="col-12">
                  <select className="control" value={form.calc} onChange={(e) => setForm((f) => ({ ...f, calc: e.target.value }))}>
                    {calcs.length ? calcs.map((c) => <option key={c.id} value={c.id}>{c.employee_name} — {c.scheme_name} — {c.period_label} — {inr(c.final_amount)} ({c.status})</option>) : <option value="">No records this period</option>}
                  </select>
                </Field>
                <Field label="Reason"><select className="control" value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}>{(meta.dispute_reasons || []).map((r) => <option key={r}>{r}</option>)}</select></Field>
                <Field label="Details"><input className="control" placeholder="What should be different?" value={form.details} onChange={(e) => setForm((f) => ({ ...f, details: e.target.value }))} /></Field>
              </div>
              <div style={{ marginTop: 10 }}><button type="button" className="btn btn-primary" onClick={() => raise(calcs)}><FiSend size={14} /> Raise Dispute</button></div>
            </Card>
            <TableShell headers={["ID", "Raised", "Employee", "Scheme", "Period", "Amount ₹", "Reason", "Status", "Action"]} right={[5]}>
              {disputes.map((d) => (
                <tr key={d.id}>
                  <td><span className="code-pill">#{d.id}</span></td><td>{dateOnly(d.created_at)}<div className="hint" style={{ margin: 0, fontSize: 10 }}>{d.raised_by_name}</div></td>
                  <td><b>{d.employee_name}</b></td><td>{d.scheme_name}</td><td>{d.period}</td><td style={{ textAlign: "right" }}>{inr(d.amount)}</td>
                  <td>{d.reason}{d.details ? <div className="hint" style={{ margin: 0 }}>{d.details}</div> : null}</td>
                  <td><Badge status={d.status} /></td>
                  <td>{d.status === "Open" && canResolve ? (
                    <><button type="button" className="btn btn-outline btn-xs" onClick={() => resolve(d, "upheld")}>Uphold</button> <button type="button" className="btn btn-ghost btn-xs" onClick={() => resolve(d, "rejected")}>Reject</button></>
                  ) : <span className="hint">{d.resolution || ""}{d.resolved_by_name ? ` — ${d.resolved_by_name}` : ""}</span>}</td>
                </tr>
              ))}
            </TableShell>
          </>
        )}
      </Loaded>
    </>
  );
};

export default DisputesTab;
