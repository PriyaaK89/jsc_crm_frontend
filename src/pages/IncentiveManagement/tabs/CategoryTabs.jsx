// tabs/CategoryTabs.jsx — NEW (Incentive Management) · prototype renderMonthly / renderTarget / renderCrop /
// renderItem / renderAbs / renderTeam / renderCampaign. Sources are your own tables (sales, credit
// notes, receipts, employee targets, visit templates, beat plans, ABS bookings, crops and products
// masters) read by the backend — there are no stand-in adapters.
import React from "react";
import { FiInfo, FiPlus } from "react-icons/fi";
import { AchBar, Badge, Banner, Hint, Kpi, Loaded, MonthToolbar, SectionTitle, TableShell, iNum, inr, incMgmt, monthLabel, useInc, useLoad } from "../shared";
import { CalcRow } from "./calcParts";
import { SchemeCard, shownStatus } from "./SchemesTab";

// ---------------------------------------------------------------------------- Monthly
export const MonthlyTab = () => {
  const { month, setMonth } = useInc();
  const state = useLoad(() => incMgmt.calculations({ month }), [month]);
  return (
    <>
      <MonthToolbar month={month} onChange={setMonth} />
      <Loaded state={state}>
        {(calcs) => {
          const tot = calcs.reduce((a, c) => a + Number(c.final_amount || 0), 0);
          const paid = calcs.filter((c) => c.status === "Paid").reduce((a, c) => a + Number(c.final_amount || 0), 0);
          return (
            <>
              <div className="inc-kpi-grid" style={{ marginBottom: 12 }}>
                <Kpi label="Records" value={calcs.length} sub={monthLabel(month)} />
                <Kpi label="Total Incentive" value={inr(tot)} />
                <Kpi label="Paid" value={inr(paid)} />
                <Kpi label="Pending" value={inr(tot - paid)} />
              </div>
              <TableShell headers={["Employee", "Scheme", "Base", "Actual", "Achievement", "Final ₹", "Status"]} right={[2, 3, 5]} foot="Incentive records of the month — calculation engine on sales, receipts, visits and ABS data">
                {calcs.map((c) => <CalcRow key={c.id} c={c} />)}
              </TableShell>
            </>
          );
        }}
      </Loaded>
    </>
  );
};

// ---------------------------------------------------------------------------- Target-Based
export const TargetBasedTab = () => {
  const { month, setMonth } = useInc();
  const state = useLoad(() => incMgmt.targets({ month }), [month]);
  return (
    <>
      <MonthToolbar month={month} onChange={setMonth} />
      <Banner style={{ marginBottom: 10 }}>
        <b>Sources:</b> employee targets (My Targets), visit target templates, approved beat plans and scheme targets (the Targets button). Achievement is read from the same registers the calculation engine uses.
      </Banner>
      <Loaded state={state}>
        {(rows) => (
          <TableShell headers={["Employee", "Target Type", "Target", "Assigned", "Actual", "Achievement %", "Status"]} right={[3, 4]} foot={`${rows.length} target(s) · ${monthLabel(month)}`}>
            {rows.map((t) => {
              const p = t.assigned > 0 ? (t.actual / t.assigned) * 100 : null;
              const money = t.unit === "INR";
              return (
                <tr key={t.key}>
                  <td><b>{t.employee_name}</b></td><td>{t.target_type}</td><td style={{ fontSize: 11 }}>{t.target_name}</td>
                  <td style={{ textAlign: "right" }}>{money ? inr(t.assigned) : iNum(t.assigned)}</td>
                  <td style={{ textAlign: "right" }}>{money ? inr(t.actual) : iNum(t.actual)}</td>
                  <td style={{ minWidth: 130 }}><AchBar pct={p} /></td>
                  <td><Badge status={t.status} /></td>
                </tr>
              );
            })}
          </TableShell>
        )}
      </Loaded>
    </>
  );
};

// ---------------------------------------------------------------------------- Crop Season
export const CropSeasonTab = () => {
  const { month, setMonth, can, toast, toastErr } = useInc();
  const state = useLoad(async () => {
    const [rep, crop, abs] = await Promise.all([incMgmt.report("crop-season", { month }), incMgmt.report("crop-wise", { month }), incMgmt.schemes({ category: "ABS" })]);
    const season = await incMgmt.schemes({ category: "Crop Season" });
    return { rep, crop, schemes: [...season, ...abs.filter((s) => s.seasonal)] };
  }, [month]);
  const runScheme = async (s) => {
    try {
      const out = await incMgmt.calculate({ scheme_ids: [s.id], month });
      const r = (out.runs || [])[0] || {};
      if (r.error) toast(r.error, "error"); else toast(`Engine run — ${r.code}: created ${r.created || 0}, updated ${r.updated || 0}`);
      state.reload();
    } catch (e) { toastErr(e); }
  };
  return (
    <>
      <MonthToolbar month={month} onChange={setMonth} />
      <Banner style={{ marginBottom: 10 }}><b>Crops come from the crops master</b> and their seasons from the crop–season mapping. Seasonal schemes use their own start and end dates as the period; several seasons can run at the same time.</Banner>
      <Loaded state={state}>
        {({ rep, crop, schemes }) => (
          <>
            <SectionTitle>Seasonal Schemes</SectionTitle>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(320px,1fr))", gap: 12, marginBottom: 16 }}>
              {schemes.length ? schemes.map((s) => (
                <SchemeCard key={s.id} s={s} actions={can.run && shownStatus(s) === "Active" && !s.v1 ? <div className="inc-actions" style={{ marginTop: 6 }}><button type="button" className="btn btn-outline btn-xs" onClick={() => runScheme(s)}>Run engine</button></div> : null} />
              )) : <p className="hint">No crop-season schemes yet — create one with Category “Crop Season”.</p>}
            </div>
            <SectionTitle>Crop Season Incentive</SectionTitle>
            <TableShell headers={rep.headers} style={{ marginBottom: 16 }}>
              {rep.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j}>{j === 5 ? <Badge status={v} /> : j === 4 ? inr(v) : v}</td>)}</tr>)}
            </TableShell>
            <SectionTitle>ABS Bookings by Crop — {monthLabel(month)}</SectionTitle>
            <TableShell headers={crop.headers} right={[1, 2, 3, 4]}>
              {crop.rows.map((r, i) => <tr key={i}><td><b>{r[0]}</b></td><td style={{ textAlign: "right" }}>{iNum(r[1])}</td><td style={{ textAlign: "right" }}>{iNum(r[2])}</td><td style={{ textAlign: "right" }}>{inr(r[3])}</td><td style={{ textAlign: "right" }}>{iNum(r[4])}</td></tr>)}
            </TableShell>
          </>
        )}
      </Loaded>
    </>
  );
};

// ---------------------------------------------------------------------------- Item-Wise
export const ItemWiseTab = () => {
  const { month, setMonth } = useInc();
  const state = useLoad(async () => {
    const [rep, map] = await Promise.all([incMgmt.report("product-wise", { month }), incMgmt.report("item-wise", { month })]);
    return { rep, map };
  }, [month]);
  return (
    <>
      <MonthToolbar month={month} onChange={setMonth} />
      <Banner style={{ marginBottom: 10 }}><b>Products come from the product master</b> (stock items) — never duplicated. Item-wise schemes count only the mapped products; credit-note returns are deducted when the scheme's exclusion boxes say so.</Banner>
      <Loaded state={state}>
        {({ rep, map }) => (
          <>
            <SectionTitle>ABS Performance by Item — {monthLabel(month)}</SectionTitle>
            <TableShell headers={rep.headers} right={[2, 3, 4]} style={{ marginBottom: 14 }}>
              {rep.rows.map((r, i) => <tr key={i}><td><b>{r[0]}</b></td><td>{r[1]}</td><td style={{ textAlign: "right" }}>{iNum(r[2])}</td><td style={{ textAlign: "right" }}>{iNum(r[3])}</td><td style={{ textAlign: "right" }}>{inr(r[4])}</td></tr>)}
            </TableShell>
            <SectionTitle>Item → Scheme Incentive Mapping</SectionTitle>
            <TableShell headers={map.headers}>
              {map.rows.map((r, i) => <tr key={i}><td><b>{r[0]}</b></td><td>{r[1]}</td><td>{r[2]}</td><td style={{ fontSize: 10, color: "var(--muted)" }}>{r[3]}</td></tr>)}
            </TableShell>
          </>
        )}
      </Loaded>
    </>
  );
};

// ---------------------------------------------------------------------------- ABS
export const AbsTab = () => {
  const { month, setMonth } = useInc();
  const state = useLoad(async () => {
    const [rep, schemes] = await Promise.all([incMgmt.report("abs-register", { month }), incMgmt.schemes({ category: "ABS" })]);
    return { rep, schemes };
  }, [month]);
  return (
    <>
      <MonthToolbar month={month} onChange={setMonth} />
      <Banner style={{ marginBottom: 10 }}><b>Source: Advance Booking (ABS) bookings.</b> Only the statuses a scheme counts are used (default: confirmed and later); draft, submitted, returned, rejected and cancelled bookings never count. Milestone ladders are configured per scheme.</Banner>
      <Loaded state={state}>
        {({ rep, schemes }) => (
          <>
            <SectionTitle>ABS Schemes</SectionTitle>
            {schemes.length ? schemes.map((s) => (
              <div key={s.id} className="card card-pad" style={{ marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <div><span className="code-pill">{s.code}</span> <b style={{ color: "var(--green-900)" }}>{s.name}</b><div className="hint" style={{ margin: "2px 0" }}>{s.description || ""}</div></div>
                  <Badge status={shownStatus(s)} />
                </div>
                {(s.slabs || []).some((x) => x.unit_type === "milestone") ? (
                  <table className="data" style={{ marginTop: 8 }}>
                    <thead><tr><th>Milestone</th><th>Reward</th><th style={{ textAlign: "right" }}>Cash ₹</th></tr></thead>
                    <tbody>{s.slabs.filter((x) => x.unit_type === "milestone").map((ms, i) => <tr key={i}><td>{iNum(ms.milestone_value)} {(s.rule?.config?.basis === "count" && "bookings") || (s.rule?.config?.basis === "amount" && "₹") || "packets"}</td><td>{ms.reward_label || ms.label}</td><td style={{ textAlign: "right" }}>{inr(ms.amount)}</td></tr>)}</tbody>
                  </table>
                ) : <Hint>Method: {s.rule ? s.rule.method : "—"}</Hint>}
              </div>
            )) : <p className="hint">No ABS schemes yet.</p>}
            <SectionTitle style={{ margin: "14px 0 8px" }}>ABS Register — {monthLabel(month)}</SectionTitle>
            <TableShell headers={rep.headers} right={[4, 5]}>
              {rep.rows.map((r, i) => <tr key={i}><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td><td style={{ textAlign: "right" }}>{iNum(r[4])}</td><td style={{ textAlign: "right" }}>{inr(r[5])}</td><td>{r[6]}</td><td><span className="badge b-grey">{String(r[7] || "").replace(/_/g, " ")}</span></td></tr>)}
            </TableShell>
          </>
        )}
      </Loaded>
    </>
  );
};

// ---------------------------------------------------------------------------- Team
export const TeamTab = () => {
  const { month, setMonth } = useInc();
  const state = useLoad(() => incMgmt.team({ month }), [month]);
  if (state.error && state.error.status === 403) {
    return (
      <Banner icon={<FiInfo size={16} />} style={{ marginTop: 4 }}>
        <b>No reporting hierarchy for your user.</b> Team views show the whole company for users who may see all incentives, or the direct + indirect reports of a manager in the employee master. Nobody reports to you — see <b>My Incentives</b> for your own records.
      </Banner>
    );
  }
  return (
    <>
      <MonthToolbar month={month} onChange={setMonth} />
      <Loaded state={state}>
        {(d) => (
          <>
            <Banner style={{ marginBottom: 10 }}><b>Scope: {d.scope === "all" ? "all employees (management view)" : "your reporting hierarchy (direct + indirect)"}</b> — visibility follows the existing reporting hierarchy.</Banner>
            <div className="inc-kpi-grid" style={{ marginBottom: 12 }}>
              <Kpi label="Members in scope" value={d.members.length} />
              <Kpi label="Total Incentive" value={inr(d.totals.amount)} />
              <Kpi label="Records" value={d.totals.records} />
            </div>
            <TableShell headers={["Employee", "Designation", "Records", "Total ₹", "Paid ₹", "Pending ₹"]} right={[2, 3, 4, 5]}>
              {d.employees.map((r) => <tr key={r.employee_id}><td><b>{r.employee_name}</b></td><td>{r.desig || ""}</td><td style={{ textAlign: "right" }}>{r.count}</td><td style={{ textAlign: "right", fontWeight: 700 }}>{inr(r.total)}</td><td style={{ textAlign: "right" }}>{inr(r.paid)}</td><td style={{ textAlign: "right" }}>{inr(r.pending)}</td></tr>)}
            </TableShell>
          </>
        )}
      </Loaded>
    </>
  );
};

// ---------------------------------------------------------------------------- Special Campaigns
export const CampaignTab = () => {
  const { can, setTab, setEditId } = useInc();
  const state = useLoad(() => incMgmt.schemes({ category: "Special Campaign" }), []);
  return (
    <>
      <Banner style={{ marginBottom: 10 }}><b>Special campaigns</b> are time-boxed incentive pushes (new product launch, seasonal push, festival stock build-up). Create them with Category “Special Campaign” — they stack with regular schemes subject to combination rules and caps.</Banner>
      {can.create ? <div style={{ marginBottom: 10 }}><button type="button" className="btn btn-primary" onClick={() => { setEditId(null); setTab("create"); }}><FiPlus size={14} /> New Special Campaign</button></div> : null}
      <Loaded state={state}>
        {(schemes) => (schemes.length ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(320px,1fr))", gap: 12 }}>
            {schemes.map((s) => <SchemeCard key={s.id} s={s} />)}
          </div>
        ) : <p className="hint">No special campaigns yet.</p>)}
      </Loaded>
    </>
  );
};
