// tabs/AdminTabs.jsx — Incentive Management · prototype renderSettings / renderAudit
// Settings: module switch, Admin approval threshold, default combination rule, monthly caps,
// Max pending-days (highlight only, decision 32) and the approval levels (moved here from the
// old Incentive Settings page: rename, switch on/off, minimum amount, skip when there is no
// reporting manager — the same rules as before, checked by the server). Audit History is read-only.
import React, { useState } from "react";
import { FiCheck, FiDownload, FiInfo, FiSettings, FiShield } from "react-icons/fi";
import { Badge, Banner, Card, Field, Hint, Loaded, TableShell, exportCSV, incMgmt, useInc, useLoad } from "../shared";

export const SettingsTab = () => {
  const { can, meta, toast, toastErr, reloadMeta } = useInc();
  const state = useLoad(() => incMgmt.settings(), []);
  return <Loaded state={state}>{(s) => <SettingsForm key={JSON.stringify(s.approval_levels)} s={s} can={can} meta={meta} toast={toast} toastErr={toastErr} reload={() => { state.reload(); reloadMeta(); }} />}</Loaded>;
};

const levelForm = (levels) => (levels || []).map((l) => ({
  level_no: l.level_no, level_name: l.level_name || "", is_enabled: !!l.is_enabled,
  min_amount: l.min_amount === null || l.min_amount === undefined ? "" : String(l.min_amount),
  skip_if_no_actor: !!l.skip_if_no_actor, actor_type: l.actor_type, permission_code: l.permission_code,
}));

const SettingsForm = ({ s, can, meta, toast, toastErr, reload }) => {
  const dv = s.defaults || {};
  const [f, setF] = useState({
    combination_rule: dv.combination_rule || "Allow Multiple", max_monthly: dv.max_monthly ?? "", max_per_employee: dv.max_per_employee ?? "",
    max_pending_days: dv.max_pending_days ?? "", final_admin_threshold: s.final_admin_threshold === null || s.final_admin_threshold === undefined ? "" : String(s.final_admin_threshold),
  });
  const [levels, setLevels] = useState(() => levelForm(s.approval_levels));
  const [savingLv, setSavingLv] = useState(false);
  const ro = !can.settings;
  const toggle = async () => {
    try { await incMgmt.updateSettings({ enabled: !s.enabled }); toast(`Module ${s.enabled ? "switched off" : "switched on"}`); reload(); } catch (e) { toastErr(e); }
  };
  const save = async () => {
    try {
      await incMgmt.updateSettings({
        final_admin_threshold: f.final_admin_threshold === "" ? null : Number(f.final_admin_threshold),
        defaults: { combination_rule: f.combination_rule, max_monthly: f.max_monthly === "" ? 0 : Number(f.max_monthly), max_per_employee: f.max_per_employee === "" ? 0 : Number(f.max_per_employee), max_pending_days: f.max_pending_days === "" ? null : Number(f.max_pending_days) },
      });
      toast("Settings saved");
      reload();
    } catch (e) { toastErr(e); }
  };
  const setLv = (no, k, v) => setLevels((ls) => ls.map((l) => (l.level_no === no ? { ...l, [k]: v } : l)));
  const saveLevels = async () => {
    setSavingLv(true);
    try {
      await incMgmt.updateLevels(levels.map((l) => ({
        level_no: l.level_no, level_name: l.level_name.trim(), is_enabled: l.is_enabled,
        min_amount: l.min_amount === "" ? null : Number(l.min_amount), ...(l.level_no === 1 ? { skip_if_no_actor: l.skip_if_no_actor } : {}),
      })));
      toast("Approval levels saved");
      reload();
    } catch (e) { toastErr(e); }
    setSavingLv(false);
  };
  return (
    <div className="inc-grid-2">
      <div>
        <Card title={<><FiSettings size={15} /> Module Controls</>}>
          <div className="toggle-row">
            <div><b style={{ fontSize: 13 }}>Module switch</b><div className="hint" style={{ margin: 0 }}>Off blocks every change at once (records stay readable). No data is deleted.</div></div>
            {ro ? <Badge status={s.enabled ? "Active" : "Paused"} /> : <button type="button" className={`toggle${s.enabled ? " on" : ""}`} role="switch" aria-checked={s.enabled} aria-label="Module switch" onClick={toggle} />}
          </div>
          <div className="inc-form-grid" style={{ marginTop: 12 }}>
            <Field label="Admin approval above ₹ (final level)"><input className="control" type="number" min="0" disabled={ro} value={f.final_admin_threshold} placeholder="blank = off" onChange={(e) => setF((x) => ({ ...x, final_admin_threshold: e.target.value }))} /></Field>
            <Field label="Default combination rule"><select className="control" disabled={ro} value={f.combination_rule} onChange={(e) => setF((x) => ({ ...x, combination_rule: e.target.value }))}>{meta.combination_rules.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Max combined ₹ / month (0 = uncapped)"><input className="control" type="number" min="0" disabled={ro} value={f.max_monthly} placeholder="0" onChange={(e) => setF((x) => ({ ...x, max_monthly: e.target.value }))} /></Field>
            <Field label="Max ₹ per employee / month (0 = uncapped)"><input className="control" type="number" min="0" disabled={ro} value={f.max_per_employee} placeholder="0" onChange={(e) => setF((x) => ({ ...x, max_per_employee: e.target.value }))} /></Field>
            <Field label="Max pending-days (highlight)"><input className="control" type="number" min="1" disabled={ro} value={f.max_pending_days} placeholder="blank = off" onChange={(e) => setF((x) => ({ ...x, max_pending_days: e.target.value }))} /></Field>
          </div>
          <Hint>Amounts above the admin threshold, and over-budget records, can be approved at the final level only by an Admin. Records waiting longer than Max pending-days are highlighted in the Approval tab; nothing is escalated or sent automatically.</Hint>
          {ro ? <Hint>Read-only — changing settings needs Manage Incentive Settings.</Hint> : <div style={{ marginTop: 12 }}><button type="button" className="btn btn-primary" onClick={save}><FiCheck size={14} /> Save Settings</button></div>}
        </Card>
        <Card title={<><FiShield size={15} /> Approval Levels</>} style={{ marginTop: 14 }}>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Level</th><th>Name</th><th>Kind</th><th>On</th><th>Only above ₹</th><th>Who acts</th></tr></thead>
              <tbody>
                {levels.map((l) => (
                  <tr key={l.level_no}>
                    <td>L{l.level_no}</td>
                    <td><input className="control" style={{ height: 32, minWidth: 150 }} disabled={ro} value={l.level_name} aria-label={`Level ${l.level_no} name`} onChange={(e) => setLv(l.level_no, "level_name", e.target.value)} /></td>
                    <td>{l.level_no <= 3 ? "Verify" : "Approve"}</td>
                    <td><input type="checkbox" disabled={ro} checked={l.is_enabled} aria-label={`Level ${l.level_no} switched on`} onChange={(e) => setLv(l.level_no, "is_enabled", e.target.checked)} /></td>
                    <td><input className="control" style={{ height: 32, width: 120 }} type="number" min="0" disabled={ro} value={l.min_amount} placeholder="every amount" aria-label={`Level ${l.level_no} minimum amount`} onChange={(e) => setLv(l.level_no, "min_amount", e.target.value)} /></td>
                    <td style={{ fontSize: 11 }}>
                      {l.actor_type === "REPORTING_MANAGER" ? "Employee's reporting manager" : l.permission_code || l.actor_type}
                      {l.level_no === 1 ? (
                        <label style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 4 }}>
                          <input type="checkbox" disabled={ro} checked={l.skip_if_no_actor} onChange={(e) => setLv(1, "skip_if_no_actor", e.target.checked)} /> skip when there is no manager
                        </label>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Hint>Who acts at each level is fixed (level 1 the reporting manager, levels 2–5 their permission). At least one switched-on level must apply to every amount. Changes apply to records submitted after saving.</Hint>
          {ro ? null : <div style={{ marginTop: 10 }}><button type="button" className="btn btn-primary btn-sm" disabled={savingLv} onClick={saveLevels}><FiCheck size={13} /> Save Approval Levels</button></div>}
        </Card>
      </div>
      <Card title={<><FiInfo size={15} /> Data Sources &amp; Rollback</>}>
        <div style={{ fontSize: 12, lineHeight: 1.65 }}>
          <p style={{ marginBottom: 8 }}><b>Read from your tables (never changed by this module):</b></p>
          <ul className="clean-list" style={{ marginBottom: 10 }}>
            <li>Sales invoices (approved, pre-tax subtotal) and credit notes — Sales, Crop-, Item-, Quantity-wise, Order Booking</li>
            <li>Receipts and their bill allocations — Collection and Overdue Payment Recovery</li>
            <li>Verified visits, beat plans, visit target templates and field demonstrations</li>
            <li>Advance Booking (ABS) bookings and advances; distributors (ledgers)</li>
            <li>Employee targets (My Targets), employee master, crops master, product master</li>
          </ul>
          <p style={{ marginBottom: 8 }}><b>Not available (shown disabled):</b> {meta.target_types.filter((t) => t.source === "NONE").map((t) => t.label).join(", ")}; Daily / Weekly frequencies; Company / Branch filters; Performance Rewards — No data source available.</p>
          <p style={{ marginBottom: 8 }}><b>Credit notes with no employee</b> are listed in Reports → Unattributed Credit Notes, so they are never silently ignored.</p>
          <p style={{ marginBottom: 8 }}><b>Module rollback:</b> switch the module off (left). Database changes are additive (incentive_* tables and columns); the delivered SQL package includes a rollback script with read-only checks first.</p>
          <p><b>Notifications:</b> scheme assigned, approved and paid go to the employee; disputes go to the resolvers — all in the bell's separate “Incentives” category.</p>
        </div>
      </Card>
    </div>
  );
};

export const AuditTab = () => {
  const [q, setQ] = useState("");
  const state = useLoad(() => incMgmt.audit({ limit: 500 }), []);
  return (
    <>
      <Banner icon={<FiShield size={15} />} style={{ marginBottom: 10 }}>Every scheme change, engine run, approval, payout, adjustment, dispute, target and setting change is logged with user and time. The log is append-only.</Banner>
      <Loaded state={state}>
        {(rows) => {
          const list = rows.filter((r) => !q || `${r.action} ${r.user_name} ${r.detail} ${r.entity}`.toLowerCase().includes(q.toLowerCase()));
          return (
            <>
              <div className="tbl-tools" style={{ marginBottom: 8 }}>
                <input className="control" style={{ minWidth: 280, width: 320 }} placeholder="Filter action / user / detail…" value={q} onChange={(e) => setQ(e.target.value)} />
                <button type="button" className="btn btn-outline btn-sm" onClick={() => exportCSV("incentive-audit.csv", [["When", "User", "Action", "Entity", "Entity ID", "Detail"], ...list.map((r) => [r.at, r.user_name || r.user_id, r.action, r.entity, r.entity_id, r.detail])])}><FiDownload size={13} /> Export CSV</button>
              </div>
              <TableShell headers={["When", "User", "Action", "Entity", "Detail"]} empty="No entries" foot={`${list.length} of ${rows.length} entr${rows.length === 1 ? "y" : "ies"}`}>
                {list.map((r) => (
                  <tr key={r.id}><td style={{ whiteSpace: "nowrap", fontSize: 11 }}>{String(r.at || "").replace("T", " ").slice(0, 19)}</td><td>{r.user_name || r.user_id}</td><td><b>{r.action}</b></td><td>{r.entity}{r.entity_id ? <> · <span className="code-pill">{r.entity_id}</span></> : null}</td><td style={{ fontSize: 11, maxWidth: 460, wordBreak: "break-word" }}>{r.detail}</td></tr>
                ))}
              </TableShell>
            </>
          );
        }}
      </Loaded>
    </>
  );
};
