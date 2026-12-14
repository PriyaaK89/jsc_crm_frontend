// tabs/DashboardTab.jsx — NEW (Incentive Management) · prototype renderDashboard
// Filters: Financial Year, From/To, State, Employee, Designation, Scheme (live); Company and Branch
// are shown disabled — "No data source available" (decision 11). Region grouping uses the
// employee's HQ (users.headquarter). Every figure is read from /incentives/manage for the chosen filters.
import React, { useState } from "react";
import { FiDownload, FiRefreshCw } from "react-icons/fi";
import {
  Badge, BarRow, Card, Field, Hint, Kpi, Loaded, MonthToolbar, INR0, barColor, exportCSV, iNum, inr, incMgmt, monthLabel, useInc, useLoad,
} from "../shared";

const EMPTY = { fy: "", from: "", to: "", state: "", employee: "", desig: "", scheme: "" };
const fyRange = (fy) => {
  const m = /(\d{4})-(\d{2})/.exec(fy || "");
  return m ? [`${m[1]}-04-01`, `${Number(m[1]) + 1}-03-31`] : ["", ""];
};
const shiftMonth = (ym, k) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + k, 1));
  return d.toISOString().slice(0, 7);
};

const DashboardTab = () => {
  const { month, setMonth, can, meta, setTab, toast, toastErr } = useInc();
  const [df, setDf] = useState(EMPTY);
  const [running, setRunning] = useState(false);
  const usingRange = !!(df.from && df.to);
  const common = { scheme_id: df.scheme, employee_id: df.employee, desig: df.desig, state: df.state };
  const state = useLoad(async () => {
    const range = usingRange ? { from: df.from, to: df.to } : { month };
    const months = [5, 4, 3, 2, 1, 0].map((i) => shiftMonth(month, -i));
    const [d, employees, schemes, filters, targets, budget, crop, calcs, trend] = await Promise.all([
      incMgmt.dashboard({ ...range, ...common }),
      incMgmt.employees({ activeOnly: 1 }).catch(() => []),
      incMgmt.schemes().catch(() => []),
      incMgmt.filters().catch(() => ({ states: [] })),
      incMgmt.targets({ month }).catch(() => []),
      incMgmt.budget(month).catch(() => null),
      incMgmt.report("crop-wise", range).catch(() => null),
      incMgmt.calculations({ ...range, ...common }).catch(() => []),
      Promise.allSettled(months.map((m) => incMgmt.dashboard({ month: m, scheme_id: df.scheme, employee_id: df.employee, desig: df.desig, state: df.state }))),
    ]);
    const trendRows = trend.map((t, i) => ({ month: months[i], value: t.status === "fulfilled" ? Number(t.value.kpis.totalCalculated || 0) : 0 }));
    return { d, employees, schemes, filters, targets, budget, crop, calcs, trendRows };
  }, [month, df.from, df.to, df.scheme, df.employee, df.desig, df.state]);

  const change = (k, v) => {
    setDf((f) => {
      const next = { ...f, [k]: v };
      if (k === "fy") { const [a, b] = fyRange(v); next.from = a; next.to = b; }
      return next;
    });
  };
  const run = async () => {
    setRunning(true);
    try {
      const out = await incMgmt.calculate(usingRange ? { from: df.from, to: df.to } : { month });
      const written = (out.runs || []).reduce((a, r) => a + (r.created || 0) + (r.updated || 0), 0);
      (out.budget_notes || []).forEach((x) => toast(x, "info"));
      const failed = (out.runs || []).filter((r) => r.error);
      toast(`Engine run complete — ${written} record(s) written${failed.length ? `, ${failed.length} scheme(s) with errors` : ""}`, failed.length ? "error" : "success");
      state.reload();
    } catch (e) { toastErr(e); }
    setRunning(false);
  };

  return (
    <Loaded state={state}>
      {({ d, employees, schemes, filters, targets, budget, crop, calcs, trendRows }) => {
        const k = d.kpis;
        const desigs = [...new Set(employees.map((e) => e.desig).filter(Boolean))].sort();
        const selectable = schemes.filter((s) => ["Active", "Published", "Paused"].includes(s.status));
        const fyOptions = d.fy_options || [];
        const trendMax = Math.max(1, ...trendRows.map((t) => t.value));
        const achv = calcs.map((c) => ({ name: `${c.employee_name} · ${String(c.scheme_name || "").slice(0, 22)}`, pct: Number(c.achievement_pct || 0) })).slice(0, 10);
        const byHq = {};
        calcs.forEach((c) => { const key = c.hq || "HQ not mapped"; byHq[key] = byHq[key] || { n: 0, sum: 0 }; byHq[key].sum += Number(c.achievement_pct || 0); byHq[key].n += 1; });
        const hqRows = Object.entries(byHq).sort((a, b) => b[1].sum / b[1].n - a[1].sum / a[1].n);
        const approvedAmt = calcs.filter((c) => ["Approved", "PayoutScheduled"].includes(c.status)).reduce((a, c) => a + Number(c.final_amount || 0), 0);
        const paidAmt = calcs.filter((c) => c.status === "Paid").reduce((a, c) => a + Number(c.final_amount || 0), 0);
        const monthly = budget && budget.monthly ? budget.monthly.find((b) => b.key === month) : null;
        const salesRows = targets.filter((t) => t.target_type === "Sales Target" && t.assigned > 0).slice(0, 5);
        const collRows = targets.filter((t) => t.target_type === "Collection Target" && t.assigned > 0).slice(0, 5);
        const empName = (id) => (employees.find((e) => e.id === Number(id)) || {}).name || id;
        const schemeName = (id) => (schemes.find((s) => s.id === Number(id)) || {}).name || id;
        const active = Object.entries(df).some(([key, v]) => v && key !== "fy");
        const exportDash = () => {
          const rows = [["Jamidara Seeds Corporation — Incentive Dashboard Export"], ["Generated (UTC)", new Date().toISOString()], ["Period", d.period.label],
            ["State", df.state || "All"], ["Employee", df.employee ? empName(df.employee) : "All"], ["Designation", df.desig || "All"], ["Scheme", df.scheme ? schemeName(df.scheme) : "All"], [], ["KPI", "Value"],
            ["Total schemes", k.totalSchemes], ["Active schemes", k.activeSchemes], ["Participating employees", k.participatingEmployees], ["Total calculated ₹", k.totalCalculated],
            ["Provisional / pending ₹", k.pending], ["Approved / scheduled ₹", k.approved], ["Paid ₹", k.paid], ["Monthly budget ₹", k.monthlyBudget === null ? "Not set" : k.monthlyBudget],
            ["Seasonal budget ₹", k.seasonalBudget === null ? "Not set" : k.seasonalBudget], [], ["Status", "Records", "Amount ₹"],
            ...d.byStatus.filter((s) => s.count > 0).map((s) => [s.status, s.count, s.amount]), [], ["Scheme", "Total ₹"], ...d.schemeTotals.map(([nm, t]) => [nm, t]),
            [], ["Top employee", "Total ₹"], ...d.topEmployees.map(([nm, t]) => [nm, t])];
          exportCSV(`incentive-dashboard-${d.period.key || "export"}.csv`, rows);
        };
        return (
          <>
            <MonthToolbar month={month} onChange={setMonth} />
            <div className="card card-pad" style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <b style={{ fontSize: 12, color: "var(--green-900)" }}>Dashboard filters</b>
                <div className="inc-actions">
                  <button type="button" className="btn btn-outline btn-sm" onClick={state.reload}><FiRefreshCw size={13} /> Refresh</button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={exportDash}><FiDownload size={13} /> Export Dashboard</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTab("reports")}>View detailed report →</button>
                </div>
              </div>
              <div className="inc-form-grid" style={{ marginTop: 10 }}>
                <Field label="Financial Year">
                  <select className="control" value={df.fy} onChange={(e) => change("fy", e.target.value)}>
                    <option value="">Month view ({monthLabel(month)})</option>
                    {fyOptions.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </Field>
                <Field label="From"><input className="control" type="date" value={df.from} onChange={(e) => change("from", e.target.value)} /></Field>
                <Field label="To"><input className="control" type="date" value={df.to} onChange={(e) => change("to", e.target.value)} /></Field>
                <Field label="Company" note={meta?.dashboard_filters?.company?.reason}><select className="control" disabled><option>All companies</option></select></Field>
                <Field label="Branch" note={meta?.dashboard_filters?.branch?.reason}><select className="control" disabled><option>All branches</option></select></Field>
                <Field label="State">
                  <select className="control" value={df.state} onChange={(e) => change("state", e.target.value)}>
                    <option value="">All states</option>
                    {(filters.states || []).map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="Employee">
                  <select className="control" value={df.employee} onChange={(e) => change("employee", e.target.value)}>
                    <option value="">All employees</option>
                    {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                  </select>
                </Field>
                <Field label="Designation">
                  <select className="control" value={df.desig} onChange={(e) => change("desig", e.target.value)}>
                    <option value="">All designations</option>
                    {desigs.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </Field>
                <Field label="Scheme">
                  <select className="control" value={df.scheme} onChange={(e) => change("scheme", e.target.value)}>
                    <option value="">All schemes</option>
                    {selectable.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </Field>
              </div>
              <Hint style={{ margin: "8px 0 0" }}>State, Employee, Designation, Scheme and period filters recompute every figure from the incentive records. Company and Branch have no data source in the employee master, so they are disabled.</Hint>
              {active ? (
                <div className="hint" style={{ margin: "6px 0 0" }}>
                  Filters active: {[usingRange ? `${df.from} → ${df.to}` : monthLabel(month), df.scheme && `Scheme · ${schemeName(df.scheme)}`, df.employee && `Employee · ${empName(df.employee)}`, df.desig && `Designation · ${df.desig}`, df.state && `State · ${df.state}`].filter(Boolean).join(" | ")}
                  <button type="button" className="btn btn-ghost btn-xs" style={{ marginLeft: 6 }} onClick={() => setDf(EMPTY)}>Clear</button>
                </div>
              ) : null}
            </div>
            <div className="inc-kpi-grid" style={{ marginBottom: 14 }}>
              <Kpi label="Total Schemes" value={schemes.length} sub={`${schemes.filter((s) => s.status === "Active").length} active`} />
              <Kpi label="Active Schemes" value={k.activeSchemes} sub="published & running" />
              <Kpi label="Upcoming / Draft" value={`${schemes.filter((s) => s.status === "Published").length} / ${schemes.filter((s) => s.status === "Draft").length}`} sub="published · drafts" />
              <Kpi label="Participating Employees" value={k.participatingEmployees} sub="active assignments" />
              <Kpi label="Total Calculated" value={INR0(k.totalCalculated)} sub={d.period.label} />
              <Kpi label="Provisional / Pending" value={INR0(k.pending)} sub="awaiting verification & approval" />
              <Kpi label="Approved / Scheduled" value={INR0(k.approved)} sub="ready for payout" />
              <Kpi label="Paid" value={INR0(k.paid)} sub="released to employees" />
              <Kpi label="Monthly Budget" value={k.monthlyBudget === null ? "Not set" : INR0(k.monthlyBudget)} sub={k.monthlyBudget === null ? "set in Budget tab" : `remaining ${INR0(k.remainingMonthlyBudget)}`} />
              <Kpi label="Seasonal Budget" value={k.seasonalBudget === null ? "Not set" : INR0(k.seasonalBudget)} sub="season pool" />
            </div>
            <div className="inc-grid-2">
              <Card title={`Scheme-wise Incentive — ${d.period.label}`} right={can.run ? <button type="button" className="btn btn-primary btn-sm" disabled={running} onClick={run}><FiRefreshCw size={13} /> {running ? "Running engine…" : "Run Calculation Engine"}</button> : null}>
                {d.schemeTotals.length ? d.schemeTotals.map(([name, total]) => {
                  const max = Math.max(1, ...d.schemeTotals.map((x) => x[1]));
                  return <BarRow key={name} label={name} pct={(total / max) * 100} right={inr(total)} labelWidth={260} />;
                }) : <Hint>No calculations yet for this period — run the engine.</Hint>}
              </Card>
              <Card title="Status Breakdown">
                <table className="data" style={{ minWidth: 0 }}>
                  <thead><tr><th>Status</th><th style={{ textAlign: "right" }}>Records</th><th style={{ textAlign: "right" }}>Amount</th></tr></thead>
                  <tbody>{d.byStatus.filter((s) => s.count > 0).map((s) => <tr key={s.status}><td><Badge status={s.status} /></td><td style={{ textAlign: "right" }}>{s.count}</td><td style={{ textAlign: "right" }}>{inr(s.amount)}</td></tr>)}</tbody>
                </table>
                <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div style={{ border: "1px solid var(--line-soft)", borderRadius: 10, padding: 10 }}><div className="hint" style={{ margin: "0 0 4px" }}>APPROVED (unpaid)</div><b style={{ fontSize: 15, color: "var(--green-800)" }}>{inr(approvedAmt)}</b></div>
                  <div style={{ border: "1px solid var(--line-soft)", borderRadius: 10, padding: 10 }}><div className="hint" style={{ margin: "0 0 4px" }}>PAID (released)</div><b style={{ fontSize: 15, color: "var(--gold-700)" }}>{inr(paidAmt)}</b></div>
                </div>
                <h4 style={{ margin: "16px 0 6px", fontSize: 12, color: "var(--green-900)" }}>Top Earners — {d.period.label}</h4>
                {d.topEmployees.length ? d.topEmployees.slice(0, 5).map(([name, total]) => (
                  <div key={name} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "5px 2px", borderBottom: "1px solid var(--line-soft)" }}><span>{name}</span><b>{inr(total)}</b></div>
                )) : <Hint>—</Hint>}
              </Card>
            </div>
            <div className="inc-grid-2" style={{ marginTop: 14 }}>
              <Card title="Monthly Incentive Trend — last 6 months">
                {trendRows.map((t) => <BarRow key={t.month} label={t.month.split("-").reverse().join("/")} pct={(t.value / trendMax) * 100} color={t.month === month ? "var(--green-700)" : "#9cc0ac"} right={INR0(t.value)} />)}
                <Hint style={{ margin: "6px 0 0" }}>Total calculated incentive per month (gross), after the active filters.</Hint>
              </Card>
              <Card title={`Budget vs Actual — ${monthLabel(month)}`}>
                {monthly ? (
                  <>
                    <BarRow label="Utilized" pct={monthly.amount > 0 ? (monthly.used / monthly.amount) * 100 : 0} color={monthly.used > monthly.amount ? "var(--red-600)" : "var(--gold-600)"} right={inr(monthly.used)} />
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginTop: 4 }}><span>Monthly budget</span><b>{inr(monthly.amount)}</b></div>
                  </>
                ) : <Hint>No monthly budget set for {monthLabel(month)} — set one in the Budget tab.</Hint>}
                {budget && budget.seasonal && budget.seasonal.length ? (
                  <>
                    <h4 style={{ margin: "14px 0 6px", fontSize: 12, color: "var(--green-900)" }}>Seasonal pool</h4>
                    {budget.seasonal.map((b) => <div key={b.key} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "4px 2px", borderBottom: "1px solid var(--line-soft)" }}><span>{b.key}</span><b>{inr(b.amount)}</b></div>)}
                  </>
                ) : null}
              </Card>
            </div>
            <div className="inc-grid-2" style={{ marginTop: 14 }}>
              <Card title="Sales vs Collection Performance">
                <h4 style={{ margin: "0 0 4px", fontSize: 11, color: "var(--green-900)" }}>SALES TARGET — {monthLabel(month)}</h4>
                {salesRows.length ? salesRows.map((t) => { const p = (t.actual / t.assigned) * 100; return <BarRow key={t.key} label={t.employee_name} pct={p} color={p >= 100 ? "var(--green-700)" : "var(--gold-600)"} right={`${(Math.round(p * 10) / 10)}%`} />; }) : <Hint>—</Hint>}
                <h4 style={{ margin: "12px 0 4px", fontSize: 11, color: "var(--green-900)" }}>COLLECTION TARGET — {monthLabel(month)}</h4>
                {collRows.length ? collRows.map((t) => { const p = (t.actual / t.assigned) * 100; return <BarRow key={t.key} label={t.employee_name} pct={p} color={p >= 100 ? "var(--green-700)" : "var(--gold-600)"} right={`${(Math.round(p * 10) / 10)}%`} />; }) : <Hint>—</Hint>}
                <Hint>From employee targets (My Targets) and the sales / receipt registers.</Hint>
              </Card>
              <Card title={`Employee-wise Achievement — ${d.period.label}`}>
                {achv.length ? achv.map((a, i) => <BarRow key={i} label={a.name} pct={a.pct} color={barColor(a.pct)} right={`${a.pct.toFixed(1)}%`} />) : <Hint>No calculations yet — run the engine.</Hint>}
              </Card>
            </div>
            <div className="inc-grid-2" style={{ marginTop: 14 }}>
              <Card title="Achievement by HQ">
                {hqRows.length ? hqRows.map(([hq, v]) => <BarRow key={hq} label={hq} pct={v.sum / v.n} right={`${(v.sum / v.n).toFixed(1)}% avg`} />) : <Hint>—</Hint>}
                <Hint>Grouped by the employee's headquarter (employee master).</Hint>
              </Card>
              <Card title="Crop-wise ABS Performance">
                {crop && crop.rows && crop.rows.length ? crop.rows.map((r) => {
                  const maxPk = Math.max(1, ...crop.rows.map((x) => Number(x[2]) || 0));
                  return <BarRow key={r[0]} label={String(r[0])} pct={((Number(r[2]) || 0) / maxPk) * 100} right={`${iNum(r[2])} pkts`} />;
                }) : <Hint>No ABS bookings for the current period.</Hint>}
              </Card>
            </div>
          </>
        );
      }}
    </Loaded>
  );
};

export default DashboardTab;
