// tabs/MyIncentivesTab.jsx — NEW (Incentive Management) · prototype renderMy (employee self-service)
// The server answers for the logged-in user only (token) — never for an id sent from here.
// "Your Targets" shows live estimates for the current period (no record is written); a scheme
// without a target shows ₹0 with "No target available" (decision 24).
import React from "react";
import { Badge, Card, Hint, Kpi, Loaded, MonthToolbar, PctBar, TableShell, barColor, daysLeftInMonth, iNum, inr, incMgmt, monthLabel, useInc, useLoad } from "../shared";
import { ViewButton } from "./calcParts";

const MyIncentivesTab = () => {
  const { month, setMonth, setTab } = useInc();
  const state = useLoad(() => incMgmt.my({ month }), [month]);
  return (
    <>
      <MonthToolbar month={month} onChange={setMonth} />
      <Loaded state={state}>
        {(d) => {
          const t = d.totals;
          const k = d.kpis || {};
          const monthCalcs = (d.calculations || []).filter((c) => c.period === month || (c.period_start <= `${month}-31` && c.period_end >= `${month}-01`));
          return (
            <>
              <div className="inc-kpi-grid" style={{ marginBottom: 14 }}>
                <Kpi label="Total Calculated" value={inr(t.calculated)} />
                <Kpi label="Paid to You" value={inr(t.paid)} />
                <Kpi label="Pending" value={inr(t.pending)} />
                <Kpi label="Schemes Participating" value={t.schemes} />
                <Kpi label="Estimated (current period)" value={inr(k.todays_estimated_incentive)} sub="live estimate, not final" />
                <Kpi label="Previous Month" value={inr(k.previous_month)} />
                <Kpi label="Approved" value={inr(k.approved)} />
                <Kpi label="Upcoming Schemes" value={k.upcoming_schemes || 0} />
              </div>
              <div className="inc-grid-2">
                <div>
                  <Card title="Period History" style={{ marginBottom: 12 }}>
                    {d.byPeriod.length ? (
                      <TableShell headers={["Period", "Records", "Total ₹", "Paid ₹", "Pending ₹"]} right={[1, 2, 3, 4]}>
                        {d.byPeriod.map((p) => <tr key={p.period}><td><b>{p.label || p.period}</b></td><td style={{ textAlign: "right" }}>{p.count}</td><td style={{ textAlign: "right", fontWeight: 700 }}>{inr(p.total)}</td><td style={{ textAlign: "right" }}>{inr(p.paid)}</td><td style={{ textAlign: "right" }}>{inr(p.pending)}</td></tr>)}
                      </TableShell>
                    ) : <Hint>No incentive records yet — they appear here once you are assigned to a scheme and the engine runs.</Hint>}
                  </Card>
                  <Card title={`My Records — ${monthLabel(month)}`}>
                    <TableShell headers={["Scheme", "Target", "Achievement", "Final ₹", "Status", ""]} right={[3]}>
                      {monthCalcs.map((c) => (
                        <tr key={c.id}>
                          <td>{c.scheme_name}<div className="hint" style={{ margin: 0, fontSize: 10 }}>{c.period_label}</div></td>
                          <td>{c.target_type || "—"}<div className="hint" style={{ margin: 0, fontSize: 10 }}>{c.detail || ""}</div></td>
                          <td style={{ minWidth: 110 }}><PctBar pct={c.achievement_pct} color={barColor(Number(c.achievement_pct || 0))} /><span className="hint">{c.achievement_pct === null ? "—" : `${Number(c.achievement_pct).toFixed(1)}%`}</span></td>
                          <td style={{ textAlign: "right", fontWeight: 700 }}>{inr(c.final_amount)}</td>
                          <td><Badge status={c.status} />{c.dispute_open && c.status !== "Disputed" ? <> <span className="badge b-red">Disputed</span></> : null}</td>
                          <td style={{ whiteSpace: "nowrap" }}><ViewButton id={c.id} /> <button type="button" className="btn btn-ghost btn-xs" onClick={() => setTab("disputes")}>Dispute…</button></td>
                        </tr>
                      ))}
                    </TableShell>
                  </Card>
                </div>
                <div>
                  <Card title={`Your Targets & Next Slab — ${(d.targets[0] || {}).period || monthLabel(month)}`} style={{ marginBottom: 12 }}>
                    {d.targets.length ? d.targets.map((tg, i) => {
                      const p = tg.achievement_pct === null ? 0 : Number(tg.achievement_pct);
                      return (
                        <div key={i} style={{ marginBottom: 12 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, gap: 8 }}><span>{tg.scheme} · {tg.target_type || tg.method}</span><b>{tg.achievement_pct === null ? "—" : `${p.toFixed(1)}%`}</b></div>
                          <PctBar pct={p} color={barColor(p)} />
                          <div className="hint" style={{ margin: "2px 0 0" }}>
                            {tg.no_target ? <span style={{ color: "var(--amber-700)" }}>{tg.detail || "No target available"} — estimated ₹0</span> : (
                              <>{iNum(tg.actual_achievement)}{tg.assigned_target !== null ? ` of ${iNum(tg.assigned_target)}` : ""} · estimated {inr(tg.estimated_incentive)}{tg.current_slab ? ` · slab ${tg.current_slab}` : ""}</>
                            )}
                            {tg.next_slab ? <> · next: <b>{tg.next_slab}</b>{tg.next_slab_min_pct !== null && tg.next_slab_min_pct !== undefined ? ` at ≥ ${tg.next_slab_min_pct}%` : ""}{tg.remaining_for_next ? ` (${iNum(tg.remaining_for_next)} to go)` : ""}</> : tg.current_slab && !tg.no_target ? " · top slab reached" : null}
                            {` · ${tg.remaining_days ?? daysLeftInMonth(month)} day(s) left`}
                          </div>
                        </div>
                      );
                    }) : <Hint>No scheme assigned to you for the current period.</Hint>}
                  </Card>
                  <Card title="Active & Upcoming Schemes" style={{ marginBottom: 12 }}>
                    {[...(d.active_schemes || []), ...(d.upcoming_schemes || [])].length ? [...(d.active_schemes || []), ...(d.upcoming_schemes || [])].map((s) => (
                      <div key={`${s.scheme_id}-${s.status}`} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, padding: "6px 2px", borderBottom: "1px solid var(--line-soft)" }}>
                        <span><span className="code-pill">{s.code}</span> {s.name}<div className="hint" style={{ margin: 0 }}>{s.frequency} · {s.start_date} → {s.end_date || "open"}</div></span><Badge status={s.status} />
                      </div>
                    )) : <Hint>None.</Hint>}
                  </Card>
                  <Card title="My Rewards" style={{ marginBottom: 12 }}>
                    {d.rewards.length ? d.rewards.map((r) => <div key={r.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, padding: "6px 2px", borderBottom: "1px solid var(--line-soft)" }}><span>{r.reward_details || "Reward"}</span><Badge status={r.status} /></div>) : <Hint>No rewards unlocked yet.</Hint>}
                    <div className="hint" style={{ marginTop: 8 }}>Performance Rewards — {d.performance_rewards?.reason || "No data source available"}.</div>
                  </Card>
                  <Card title="My Payments">
                    {d.payments.length ? d.payments.map((p) => <div key={p.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, padding: "6px 2px", borderBottom: "1px solid var(--line-soft)" }}><span>{p.payment_date || ""} · {p.payment_mode || ""} {p.bank_account_masked ? <span className="hint">· {p.bank_account_masked}</span> : null}</span><span><b>{inr(p.amount)}</b> <Badge status={p.status} /></span></div>) : <Hint>No payouts yet.</Hint>}
                  </Card>
                </div>
              </div>
              <Hint style={{ marginTop: 10 }}>You see only your own records. Figures are final after verification and approval; raise a dispute from the Disputes tab.</Hint>
            </>
          );
        }}
      </Loaded>
    </>
  );
};

export default MyIncentivesTab;
