// tabs/SchemesTab.jsx — NEW (Incentive Management) · prototype renderActive (Active & Upcoming Schemes)
// Lifecycle Draft → Publish → Activate → Pause / Close / Archive, Duplicate, New Version (a draft
// version; the current version keeps running), Assign… and Targets…. Buttons follow the user's
// permissions (meta.me.can); the server checks every action again.
import React, { useMemo, useState } from "react";
import { FiDownload, FiInfo } from "react-icons/fi";
import { Badge, Banner, Loaded, exportCSV, iNum, incMgmt, useInc, useLoad } from "../shared";
import { useSchemeModals } from "./schemeModals";

const PILLS = ["All", "Active", "Published", "Paused", "Draft", "Closed", "Expired", "Archived"];
export const shownStatus = (s) => (s.expired && ["Active", "Published", "Paused"].includes(s.status) ? "Expired" : s.status);

export const SchemeCard = ({ s, actions }) => (
  <div className="card card-pad" style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
      <div>
        <span className="code-pill">{s.code}</span> <span className={`badge ${s.frequency === "Seasonal" ? "b-blue" : "b-grey"}`}>{s.frequency}</span>
        {s.v1 ? <> <span className="badge b-gold" title="Created with the earlier scheme form — view, pause, close or archive only">Earlier form</span></> : null}
        {s.draft_version ? <> <span className="badge b-gold">Draft v{s.draft_version}</span></> : null}
        <div style={{ fontWeight: 800, color: "var(--green-900)", marginTop: 6 }}>{s.name}</div>
        <div className="hint" style={{ margin: "2px 0 0" }}>{s.category || "—"} · v{s.version || 1} · {(s.targetTypes || [])[0] || "no target mapping"}</div>
        <div className="hint" style={{ margin: "2px 0 0" }}>{s.start_date || "—"}{s.end_date ? ` → ${s.end_date}` : " → open"}{s.seasonal && s.season ? ` · ${s.season}` : ""}</div>
      </div>
      <Badge status={shownStatus(s)} />
    </div>
    {s.description ? <div style={{ fontSize: 11, color: "var(--muted)" }}>{s.description}</div> : null}
    <div style={{ display: "flex", gap: 14, fontSize: 11, flexWrap: "wrap" }}>
      <span><b>{s.assignmentCount || 0}</b> assignee(s)</span>
      <span><b>{(s.slabs || []).length}</b> slab/milestone row(s)</span>
      <span>Combo: <b>{s.combination_rule || "—"}</b></span>
      {s.max_per_employee ? <span>Cap ₹{iNum(s.max_per_employee)}</span> : null}
    </div>
    {actions}
  </div>
);

const SchemesTab = () => {
  const { can, setTab, setEditId, setAssignSchemeId, toast, toastErr, confirm } = useInc();
  const [filt, setFilt] = useState({ status: "All", q: "" });
  const [busy, setBusy] = useState(null);
  const [modalEl, openModal] = useSchemeModals();
  const state = useLoad(() => incMgmt.schemes(), []);

  const act = async (s, act) => {
    if (act === "edit") { setEditId(s.id); setTab("create"); return; }
    if (act === "view") { openModal({ kind: "view", schemeId: s.id }); return; }
    if (act === "assign") { openModal({ kind: "assign", schemeId: s.id, onDone: state.reload }); return; }
    if (act === "targets") { openModal({ kind: "targets", schemeId: s.id }); return; }
    if (act === "assignments") { setAssignSchemeId(s.id); setTab("assignment"); return; }
    if (act === "archive" && !(await confirm("Archive this scheme? It disappears from pickers but stays in audit history. Blocked while approved or paid records exist.", { ok: "Archive", danger: true }))) return;
    if (act === "version" && !(await confirm("Create a new editable version? The current version keeps running until you publish the new one; past calculations keep their version.", { ok: "Create version" }))) return;
    if (act === "close" && !(await confirm("Close this scheme? It stops calculating for new periods; existing records stay.", { ok: "Close scheme" }))) return;
    const api = { dup: "duplicate" }[act] || act;
    setBusy(`${s.id}:${act}`);
    try {
      const out = await incMgmt.schemeAction(s.id, api);
      toast(act === "dup" ? `Duplicated as ${out.code}` : act === "version" ? `Draft version v${out.draft_version} opened — edit it from Create Scheme` : `Scheme ${out.status}`);
      state.reload();
    } catch (e) { toastErr(e); }
    setBusy(null);
  };

  return (
    <Loaded state={state}>
      {(schemes) => {
        const counts = {};
        schemes.forEach((s) => { const st = shownStatus(s); counts[st] = (counts[st] || 0) + 1; });
        const q = filt.q.toLowerCase();
        const visible = schemes.filter((s) => (filt.status === "All" || shownStatus(s) === filt.status)
          && (!q || `${s.code} ${s.name} ${s.category || ""} ${s.description || ""} ${s.frequency || ""}`.toLowerCase().includes(q)));
        const actions = (s) => {
          const st = s.status;
          const manageable = ["Draft", "Published", "Active", "Paused"].includes(st);
          const b = (key, label, cls = "btn-ghost", title) => (
            <button key={key} type="button" className={`btn ${cls} btn-xs`} title={title} disabled={busy === `${s.id}:${key}`} onClick={() => act(s, key)}>{label}</button>
          );
          const out = [b("view", "View")];
          if (!s.v1) {
            if (can.edit && (st === "Draft" || s.draft_version)) out.push(b("publish", s.draft_version && st !== "Draft" ? `Publish v${s.draft_version}` : "Publish", "btn-primary"));
            if (can.edit && (st === "Published" || st === "Draft")) out.push(b("activate", "Activate", "btn-outline"));
            if (can.edit && st === "Paused") out.push(b("resume", "Resume", "btn-outline"));
            if (can.edit && (st === "Active" || st === "Published")) out.push(b("pause", "Pause", "btn-outline"));
            if (can.edit && (st === "Active" || st === "Paused")) out.push(b("close", "Close"));
            if (can.edit && (st === "Draft" || s.draft_version)) out.push(b("edit", s.draft_version && st !== "Draft" ? `Edit v${s.draft_version}` : "Edit", "btn-outline"));
            if (can.create && manageable) out.push(b("dup", "Duplicate"));
            if (can.create && manageable && st !== "Draft" && !s.draft_version) out.push(b("version", "New Version"));
            if (can.edit && manageable) out.push(b("assign", "Assign…"));
            if (manageable) out.push(b("targets", "Targets…"));
            if (can.delete && !["Active", "Archived"].includes(st)) out.push(b("archive", "Archive", "btn-ghost", "Archive (blocked while approved or paid records exist)"));
          } else {
            // created with the earlier scheme form: no editing; it can still be paused, closed or archived
            if (can.edit && st === "Active") out.push(b("pause", "Pause", "btn-outline"));
            if (can.edit && st === "Paused") out.push(b("resume", "Resume", "btn-outline"));
            if (can.edit && (st === "Active" || st === "Paused")) out.push(b("close", "Close"));
            if (can.delete && !["Active", "Archived"].includes(st)) out.push(b("archive", "Archive", "btn-ghost", "Archive (blocked while approved or paid records exist)"));
          }
          return <div className="inc-actions" style={{ marginTop: 8 }}>{out}</div>;
        };
        const section = (title, rows, emptyMsg) => (
          <React.Fragment key={title}>
            <h3 style={{ fontSize: 13, color: "var(--green-900)", margin: "6px 0 8px" }}>{title} ({rows.length})</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(320px,1fr))", gap: 12, marginBottom: 16 }}>
              {rows.length ? rows.map((s) => <SchemeCard key={s.id} s={s} actions={actions(s)} />) : <p className="hint">{emptyMsg}{can.create ? <> <button type="button" className="btn btn-outline btn-xs" onClick={() => setTab("create")}>Create one →</button></> : null}</p>}
            </div>
          </React.Fragment>
        );
        const bucket = (st) => visible.filter((s) => shownStatus(s) === st);
        const exportRows = () => exportCSV("incentive-schemes.csv", [["Scheme Code", "Scheme Name", "Category", "Status", "Frequency", "Version", "Start", "End", "Assignees", "Slab Rows", "Combination Rule", "Max ₹ / emp", "Target Mapping"],
          ...visible.map((s) => [s.code, s.name, s.category, shownStatus(s), s.frequency, s.version || 1, s.start_date || "", s.end_date || "", s.assignmentCount || 0, (s.slabs || []).length, s.combination_rule || "", s.max_per_employee || "", (s.targetTypes || []).join("; ")])]);
        return (
          <>
            <Banner icon={<FiInfo size={15} />} style={{ marginBottom: 12 }}>
              <b>Lifecycle:</b> Draft → Publish → Activate → (Pause / Close / Archive). Published schemes are never edited in place — “New Version” opens a draft version while the current one keeps running. Historical calculations keep their original version. Archived schemes are hidden from pickers but remain for audit; schemes with approved or paid records cannot be archived.
            </Banner>
            <div className="tbl-tools" style={{ marginBottom: 10 }}>
              {PILLS.map((p) => (
                <button key={p} type="button" className={`inc-tab${filt.status === p ? " on" : ""}`} style={{ fontSize: 11, padding: "6px 12px", border: "1px solid var(--line-soft)" }} onClick={() => setFilt((f) => ({ ...f, status: p }))}>
                  {p} <b>{p === "All" ? schemes.length : counts[p] || 0}</b>
                </button>
              ))}
              <input className="control" placeholder="Search code, name, category…" style={{ minWidth: 220, width: 260, marginLeft: 8 }} value={filt.q} onChange={(e) => setFilt((f) => ({ ...f, q: e.target.value }))} />
              <button type="button" className="btn btn-outline btn-sm" style={{ marginLeft: "auto" }} onClick={exportRows}><FiDownload size={13} /> Export scheme details</button>
            </div>
            {filt.status === "All" ? (
              <>
                {section("Active", bucket("Active"), "No active schemes.")}
                {section("Upcoming / Published", bucket("Published"), "Nothing queued.")}
                {section("Paused", bucket("Paused"), "Nothing paused.")}
                {section("Drafts awaiting publish", bucket("Draft"), "No drafts.")}
                {bucket("Closed").length ? section("Closed", bucket("Closed"), "") : null}
                {bucket("Expired").length ? section("Expired", bucket("Expired"), "") : null}
                {bucket("Archived").length ? section("Archived", bucket("Archived"), "") : null}
              </>
            ) : section(filt.status, visible, `No ${filt.status.toLowerCase()} schemes match.`)}
            {modalEl}
          </>
        );
      }}
    </Loaded>
  );
};

export default SchemesTab;
