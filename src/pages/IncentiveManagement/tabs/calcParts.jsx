// tabs/calcParts.jsx — NEW (Incentive Management) · prototype calcRowsHTML / calcActionsHTML / wireCalcActions
// Approval buttons follow decision 1: Verify at verification levels (1–3: Reporting Manager,
// Accounts, HR), Approve at approval levels (4 Management, 5 Final). Buttons only appear for users
// who could act; the server decides whether this user may act at the record's current level.
import React, { useState } from "react";
import { FiEye } from "react-icons/fi";
import { AchBar, Badge, Loaded, Modal, TableShell, iNum, inr, incMgmt, useInc, useLoad } from "../shared";

export const canVerify = (me) => !!(me.is_admin || me.has_team || me.can?.verify_accounts || me.can?.verify_hr);
export const canApprove = (me) => !!(me.is_admin || me.can?.approve_management || me.can?.approve_final);

export const CalcStatus = ({ c }) => (
  <>
    <Badge status={c.status} />
    {c.dispute_open && c.status !== "Disputed" ? <> <span className="badge b-red">Disputed</span></> : null}
    {c.current_level ? <div className="hint" style={{ margin: "2px 0 0", fontSize: 10 }}>L{c.current_level.level_no} · {c.current_level.level_name}</div> : null}
    {c.pending_overdue ? <div className="hint" style={{ margin: "2px 0 0", fontSize: 10, color: "var(--amber-700)" }}>Pending {c.pending_days} day(s)</div> : null}
  </>
);

export const useCalcActions = (onDone) => {
  const { toast, toastErr, prompt } = useInc();
  return async (c, act) => {
    try {
      if (act === "reject") {
        const reason = await prompt({ title: `Reject — ${c.employee_name}`, message: `${c.scheme_name} · ${c.period_label} · ${inr(c.final_amount)}`, label: "Rejection reason", required: true, ok: "Reject" });
        if (!reason) return;
        await incMgmt.calcAction(c.id, "reject", { reason });
      } else if (act === "hold") {
        const note = await prompt({ title: `Hold — ${c.employee_name}`, label: "Hold note", required: true, ok: "Hold" });
        if (!note) return;
        await incMgmt.calcAction(c.id, "hold", { note });
      } else {
        await incMgmt.calcAction(c.id, act, {});
      }
      toast(`Done — ${act}`);
      onDone && onDone();
    } catch (e) { toastErr(e); }
  };
};

export const CalcActions = ({ c, onAct }) => {
  const { me, can } = useInc();
  const v = canVerify(me);
  const a = canApprove(me);
  const st = c.status;
  const out = [];
  const btn = (key, label, cls = "btn-ghost") => <button key={key} type="button" className={`btn ${cls} btn-xs`} onClick={() => onAct(c, key)}>{label}</button>;
  if ((st === "Provisional" || st === "Rejected") && can.run) out.push(btn("submit", "Submit", "btn-outline"));
  if (st === "Pending Verification" && v) out.push(btn("verify", "Verify", "btn-outline"));
  if (["Verified", "Pending Approval"].includes(st) && a) out.push(btn("approve", "Approve", "btn-primary"));
  if (["Pending Verification", "Verified", "Pending Approval"].includes(st) && (v || a)) out.push(btn("reject", "Reject…"));
  if (["Pending Verification", "Verified", "Pending Approval"].includes(st) && (v || a)) out.push(btn("hold", "Hold"));
  if (st === "On Hold" && (v || a)) out.push(btn("release", "Release"));
  return out.length ? <div className="inc-actions" style={{ marginTop: 4 }}>{out}</div> : null;
};

// ---------------------------------------------------------------- View (calculation detail)
// Moved from the old calculation detail page: how the figure was reached, every source transaction
// behind it (with voucher / booking reference), the approval history, adjustments and
// recalculation snapshots. Read-only; the server decides who may open the record.
const SOURCE_LABEL = {
  SALE: "Sales invoice", APPROVED_ORDER: "Approved order", CREDIT_NOTE: "Credit note", RECEIPT: "Receipt",
  RECEIPT_ALLOCATION: "Receipt → bill", ABS_BOOKING: "ABS booking", ABS_PAYMENT: "ABS advance", VISIT: "Visit",
  BEAT_PARTY: "Beat plan party", DEMO: "Field demo", DISTRIBUTOR: "Distributor", LEDGER: "Ledger", TARGET: "Target",
};
export const CalcDetailModal = ({ id, onClose }) => {
  const state = useLoad(() => incMgmt.calculation(id), [id]);
  return (
    <Modal width="xwide" icon={<FiEye size={17} />} title={state.data ? `${state.data.employee_name} · ${state.data.scheme_name} · ${state.data.period_label}` : "Calculation"} onClose={onClose}
      footer={<button type="button" className="btn btn-primary" onClick={onClose}>Close</button>}>
      <Loaded state={state}>
        {(c) => {
          const fm = c.formula || {};
          const inp = (fm.inputs && fm.inputs.primary) || null;
          const res = fm.result || {};
          const plus = (c.sources || []).filter((s) => s.sign >= 0).reduce((a, s) => a + Number(s.value || 0), 0);
          const minus = (c.sources || []).filter((s) => s.sign < 0).reduce((a, s) => a + Number(s.value || 0), 0);
          return (
            <>
              <div className="inc-kpi-grid" style={{ marginBottom: 12 }}>
                <div className="inc-kpi"><span>Status</span><b style={{ fontSize: 14 }}><Badge status={c.status} /></b>{c.current_level ? <small>L{c.current_level.level_no} · {c.current_level.level_name}</small> : null}</div>
                <div className="inc-kpi"><span>Target</span><b>{c.base_value === null ? "—" : iNum(c.base_value)}</b><small>{c.target_type || inp?.label || ""}</small></div>
                <div className="inc-kpi"><span>Achieved</span><b>{iNum(c.actual_value)}</b><small>{c.achievement_pct === null ? "" : `${Number(c.achievement_pct).toFixed(1)}%`}</small></div>
                <div className="inc-kpi"><span>Gross</span><b>{inr(c.gross_amount)}</b><small>{c.slab_label ? `slab ${c.slab_label}` : ""}</small></div>
                <div className="inc-kpi"><span>Adjustments</span><b>{inr(c.adjustment_amount)}</b><small>{c.combination_applied || ""}</small></div>
                <div className="inc-kpi"><span>Final</span><b>{inr(c.final_amount)}</b><small>{c.over_budget ? "over budget" : ""}</small></div>
              </div>
              <h4 style={{ fontSize: 12, color: "var(--green-900)", margin: "4px 0 6px" }}>How it was calculated</h4>
              <ul className="clean-list" style={{ marginBottom: 10 }}>
                <li><b>Scheme:</b> {fm.scheme ? `${fm.scheme.code} v${fm.scheme.version} · ${fm.scheme.method}` : c.scheme_code} · <b>Period:</b> {c.period_start} → {c.period_end} · <b>Formula version:</b> {fm.formula_version || "—"}</li>
                {(fm.steps || []).map((s, i) => <li key={`s${i}`}>{s}</li>)}
                {c.detail ? <li>{c.detail}</li> : null}
                {res.cap_applied ? <li>Cap applied: {inr(res.amount_before_cap)} → {inr(res.gross)}</li> : null}
                {(fm.notes || []).map((s, i) => <li key={`n${i}`} className="hint">{s}</li>)}
                {(fm.warnings || []).map((s, i) => <li key={`w${i}`} style={{ color: "var(--amber-700)" }}>⚠ {s}</li>)}
              </ul>
              <h4 style={{ fontSize: 12, color: "var(--green-900)", margin: "10px 0 6px" }}>Source transactions ({(c.sources || []).length})</h4>
              <TableShell headers={["Date", "Type", "Reference", "Party", "Value", "Note"]} right={[4]} empty="No source rows (for example a record with no target, or a count of zero)"
                foot={`Counted ${iNum(plus)}${minus ? ` · deducted ${iNum(minus)}` : ""}`}>
                {(c.sources || []).map((s, i) => (
                  <tr key={`${s.source_type}-${s.source_id}-${i}`}>
                    <td style={{ whiteSpace: "nowrap" }}>{s.source_date || "—"}</td><td>{SOURCE_LABEL[s.source_type] || s.source_type}</td>
                    <td>{s.reference || <span className="code-pill">#{s.source_id}</span>}</td><td>{s.party || ""}</td>
                    <td style={{ textAlign: "right", fontWeight: 700, color: s.sign < 0 ? "var(--red-700)" : undefined }}>{s.sign < 0 ? "−" : ""}{iNum(s.value)}</td>
                    <td style={{ fontSize: 11, color: "var(--muted)" }}>{s.note || ""}</td>
                  </tr>
                ))}
              </TableShell>
              <h4 style={{ fontSize: 12, color: "var(--green-900)", margin: "14px 0 6px" }}>Approval history</h4>
              <TableShell headers={["When", "Action", "Level", "By", "Status", "Amount ₹", "Remarks"]} empty="Not submitted yet">
                {(c.history || []).map((h) => <tr key={h.id}><td style={{ whiteSpace: "nowrap" }}>{String(h.created_at || "").slice(0, 16)}</td><td><b>{h.action}</b></td><td>{h.level_name || ""}</td><td>{h.actor_name || "System"}</td><td style={{ fontSize: 11 }}>{h.from_status} → {h.to_status}</td><td>{inr(h.amount)}</td><td>{h.remarks || ""}</td></tr>)}
              </TableShell>
              {(c.adjustments || []).length ? (
                <>
                  <h4 style={{ fontSize: 12, color: "var(--green-900)", margin: "14px 0 6px" }}>Adjustments</h4>
                  <TableShell headers={["Date", "Amount ₹", "Reason", "Source", "Status", "By"]}>
                    {c.adjustments.map((a) => <tr key={a.id}><td>{String(a.created_at || "").slice(0, 10)}</td><td>{inr(a.amount)}</td><td>{a.reason}</td><td>{a.source}</td><td><Badge status={a.status} /></td><td>{a.created_by_name || ""}</td></tr>)}
                  </TableShell>
                </>
              ) : null}
              {(c.snapshots || []).length ? (
                <>
                  <h4 style={{ fontSize: 12, color: "var(--green-900)", margin: "14px 0 6px" }}>Calculation runs</h4>
                  <TableShell headers={["When", "Run", "Achieved", "Final ₹", "By"]}>
                    {c.snapshots.map((s) => <tr key={s.id}><td>{String(s.created_at || "").slice(0, 16)}</td><td>#{s.run_id || "—"}</td><td>{iNum(s.achieved_value)}</td><td>{inr(s.final_amount)}</td><td>{s.created_by_name || ""}</td></tr>)}
                  </TableShell>
                </>
              ) : null}
            </>
          );
        }}
      </Loaded>
    </Modal>
  );
};
export const ViewButton = ({ id }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-ghost btn-xs" onClick={() => setOpen(true)}><FiEye size={12} /> View</button>
      {open ? <CalcDetailModal id={id} onClose={() => setOpen(false)} /> : null}
    </>
  );
};

// Employee · Scheme · Base · Actual · Achievement · Final ₹ · Status
export const CalcRow = ({ c, onAct, actions }) => (
  <tr className={c.pending_overdue ? "row-overdue" : undefined}>
    <td><b>{c.employee_name}</b><div className="hint" style={{ margin: 0, fontSize: 10 }}>{c.desig || ""}</div></td>
    <td>{c.scheme_name || ""}<div className="hint" style={{ margin: 0, fontSize: 10 }}>{c.method}{c.target_type ? ` · ${c.target_type}` : ""}</div></td>
    <td style={{ textAlign: "right" }}>{c.base_value === null ? "—" : iNum(Math.round(c.base_value || 0))}</td>
    <td style={{ textAlign: "right" }}>{iNum(Math.round(c.actual_value || 0))}</td>
    <td style={{ minWidth: 120 }}><AchBar pct={c.achievement_pct} /></td>
    <td style={{ textAlign: "right", fontWeight: 700 }}>
      {inr(c.final_amount)}{c.over_budget ? <> <span className="badge b-red">OVER BUDGET</span></> : null}
      {c.detail && /No target available/.test(c.detail) ? <div className="hint" style={{ margin: 0, fontSize: 10 }}>{c.detail}</div> : null}
    </td>
    <td><CalcStatus c={c} />{actions ? <CalcActions c={c} onAct={onAct} /> : null}<div><ViewButton id={c.id} /></div></td>
  </tr>
);
