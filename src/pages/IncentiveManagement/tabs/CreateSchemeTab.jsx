// tabs/CreateSchemeTab.jsx — NEW (Incentive Management) · prototype renderCreate / collectForm / saveSchemeForm
// 1 Basic information · 2 Calculation method & parameters · 3 Slabs / Milestones · 4 Mapping.
// Lists come from /meta (categories, methods, 19 target types, frequencies, units, stages ...).
// Target types and stages without a data source are shown but cannot be chosen ("No data source
// available", decisions 5/16); Daily / Weekly are disabled (decision 36); visit rules are blank by
// default and apply only when filled (decisions 7/25); GST and unapproved exclusions are locked on
// (decision 9). The server validates everything again.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { FiAlertTriangle, FiCheck, FiLock, FiPlus, FiTrash2 } from "react-icons/fi";
import { Field, Hint, Loaded, METHOD_SLAB, incMgmt, useInc, useLoad, mgmtError } from "../shared";

const H4 = ({ children }) => <h4 style={{ fontSize: 11, color: "var(--green-900)", textTransform: "uppercase", letterSpacing: ".05em", margin: "14px 0 8px" }}>{children}</h4>;
const blankSlab = () => ({ min_pct: "", max_pct: "", label: "", amount: "" });
const blankMs = () => ({ milestone_value: "", amount: "", label: "" });
const numOrEmpty = (v) => (v === null || v === undefined ? "" : String(v));

const initialForm = (meta, s) => {
  const editing = s || null;
  const src = editing && editing.draft ? editing.draft : editing;
  const rule = (src && src.rule) || {};
  const cfg = rule.config || {};
  const slabs = (src && src.slabs) || [];
  return {
    name: editing ? editing.name : "", category: editing ? editing.category || meta.categories[0] : meta.categories[0],
    type: editing ? editing.type : "Monetary", priority: editing ? String(editing.priority ?? 50) : "50",
    frequency: editing ? editing.frequency : "Monthly", reward_type: editing ? editing.reward_type : "Cash",
    start_date: editing ? editing.start_date || "" : `${meta.current_month}-01`, end_date: editing ? editing.end_date || "" : "",
    combination_rule: editing ? editing.combination_rule : "Allow Multiple",
    max_combined: editing ? numOrEmpty(editing.max_combined) : "", max_per_employee: editing ? numOrEmpty(editing.max_per_employee) : "",
    description: editing ? editing.description || "" : "", seasonal: editing ? !!editing.seasonal : false, season: editing ? editing.season || "" : "",
    method: rule.method || "achievement-slab",
    cfg: {
      target_type: cfg.target_type || cfg.team_target_type || "Sales Target",
      exclusions: cfg.exclusions || ["gst", "unapproved"], amount_mode: cfg.amount_mode || "fixed",
      rate_pct: numOrEmpty(cfg.rate_pct), amount: numOrEmpty(cfg.amount), min_achievement_pct: cfg.min_achievement_pct === undefined ? "100" : numOrEmpty(cfg.min_achievement_pct),
      point_step: cfg.point_step === undefined ? "10" : numOrEmpty(cfg.point_step), points_rate: numOrEmpty(cfg.points_rate),
      unit: cfg.unit || "visits", rate: numOrEmpty(cfg.rate), require_gps: !!cfg.require_gps, min_duration: numOrEmpty(cfg.min_duration),
      max_per_party: numOrEmpty(cfg.max_per_party), purpose: cfg.purpose || "",
      count_stages: cfg.count_stages || ["Distributor Created", "Distributor Approved"], crop_id: cfg.crop_id ? String(cfg.crop_id) : "",
      statuses: cfg.statuses || meta.abs_default_statuses, basis: cfg.basis || "count", milestone_mode: cfg.milestone_mode || "highest",
      weights: (cfg.weights || []).map((w) => ({ target_type: w.target_type, weight: String(w.weight) })),
    },
    slabs: slabs.filter((x) => x.unit_type !== "milestone").map((x) => ({ min_pct: numOrEmpty(x.min_pct), max_pct: numOrEmpty(x.max_pct), label: x.label || "", amount: numOrEmpty(x.amount) })),
    milestones: slabs.filter((x) => x.unit_type === "milestone").map((x) => ({ milestone_value: numOrEmpty(x.milestone_value), amount: numOrEmpty(x.amount), label: x.reward_label || x.label || "" })),
    target_types: editing ? editing.targetTypes || [] : [],
    crops: editing ? (editing.crops || []).map((c) => Number(c.id)) : [],
    products: editing ? (editing.products || []).map((p) => ({ id: p.id || p.productId, name: p.name, group: p.group })) : [],
  };
};

// prototype collectForm + body
const toBody = (f, meta) => {
  const m = meta.methods.find((x) => x.id === f.method) || {};
  const c = f.cfg;
  const num = (v) => (v === "" || v === null || v === undefined ? undefined : Number(v));
  const cfg = {};
  if (m.target) {
    cfg.target_type = c.target_type;
    cfg.exclusions = c.exclusions;
    if (["achievement-slab", "target-percentage"].includes(f.method)) cfg.amount_mode = c.amount_mode;
    if (f.method === "percentage") cfg.rate_pct = num(c.rate_pct);
    if (f.method === "fixed") { cfg.amount = num(c.amount); cfg.min_achievement_pct = num(c.min_achievement_pct); }
    if (f.method === "points") { cfg.point_step = num(c.point_step); cfg.points_rate = num(c.points_rate); }
  }
  if (f.method === "team") cfg.team_target_type = c.target_type;
  if (f.method === "per-unit") {
    cfg.unit = c.unit; cfg.rate = num(c.rate);
    if (c.unit === "visits") { cfg.require_gps = c.require_gps; cfg.min_duration = num(c.min_duration) ?? null; cfg.max_per_party = num(c.max_per_party) ?? null; cfg.purpose = c.purpose || null; }
    if (c.unit === "distributors") cfg.count_stages = c.count_stages;
    if (c.unit === "abs" || c.unit === "packets") { cfg.crop_id = num(c.crop_id) || null; cfg.statuses = c.statuses; }
  }
  if (f.method === "milestone") { cfg.basis = c.basis; cfg.crop_id = num(c.crop_id) || null; cfg.milestone_mode = c.milestone_mode; }
  if (f.method === "weighted") { cfg.weights = c.weights.filter((w) => Number(w.weight) > 0).map((w) => ({ target_type: w.target_type, weight: Number(w.weight) })); cfg.amount_mode = c.amount_mode; }
  const slabs = m.milestone
    ? f.milestones.map((s, i) => ({ unit_type: "milestone", milestone_value: num(s.milestone_value) ?? 0, amount: num(s.amount) ?? 0, label: s.label.trim(), reward_label: s.label.trim(), sort: i }))
    : METHOD_SLAB.includes(f.method) ? f.slabs.map((s, i) => ({ unit_type: "pct", min_pct: num(s.min_pct) ?? 0, max_pct: s.max_pct === "" ? null : Number(s.max_pct), label: s.label.trim(), amount: num(s.amount) ?? 0, sort: i })) : [];
  return {
    name: f.name.trim(), category: f.category, type: f.type, priority: Number(f.priority || 50), frequency: f.frequency, reward_type: f.reward_type,
    start_date: f.start_date || null, end_date: f.end_date || null, currency: "INR", combination_rule: f.combination_rule,
    max_combined: Number(f.max_combined || 0), max_per_employee: Number(f.max_per_employee || 0), seasonal: f.seasonal, season: f.seasonal ? f.season.trim() : null,
    description: f.description.trim(), rule: { method: f.method, config: cfg }, slabs,
    target_types: f.target_types, crops: f.crops.map((id) => ({ id })), products: f.products.map((p) => ({ id: p.id })),
  };
};

// prototype saveSchemeForm checks (the server repeats them)
const precheck = (f, meta) => {
  const m = meta.methods.find((x) => x.id === f.method) || {};
  if (f.name.trim().length < 3) return "Scheme name is required (min 3 characters).";
  if (!f.start_date) return "Start date is required.";
  if (m.milestone && !f.milestones.length) return "Add at least one milestone to the ladder.";
  if (m.slab && !f.slabs.length) return "Add at least one achievement slab.";
  if (f.method === "per-unit" && !(Number(f.cfg.rate) > 0)) return "Enter the ₹-per-unit rate.";
  if (f.method === "percentage" && !(Number(f.cfg.rate_pct) > 0)) return "Enter the rate % of achieved value.";
  if (f.method === "fixed" && !(Number(f.cfg.amount) > 0)) return "Enter the fixed ₹ amount.";
  if (f.method === "points" && !(Number(f.cfg.points_rate) > 0)) return "Enter the cash ₹ per point.";
  if (f.method === "weighted" && !f.cfg.weights.some((w) => Number(w.weight) > 0)) return "Add at least one weighted target.";
  return null;
};

const TargetTypeSelect = ({ meta, value, onChange, valueBasedOnly, id }) => (
  <select className="control" id={id} value={value} onChange={(e) => onChange(e.target.value)}>
    {meta.target_types.filter((t) => t.code !== "TEAM").map((t) => {
      const off = !t.selectable || (valueBasedOnly && !t.value_based);
      return <option key={t.code} value={t.label} disabled={off}>{t.label}{!t.selectable ? ` — ${t.reason}` : valueBasedOnly && !t.value_based ? " — not measured in ₹" : ""}</option>;
    })}
  </select>
);

const CreateSchemeTab = () => {
  const { meta, can, editId, setEditId, setTab, toast } = useInc();
  const state = useLoad(async () => {
    const [crops, editing] = await Promise.all([incMgmt.crops().catch(() => []), editId ? incMgmt.scheme(editId) : Promise.resolve(null)]);
    return { crops, editing };
  }, [editId]);

  if (!can.create && !can.edit) {
    return <div className="warn-banner" style={{ margin: "14px 0" }}><FiLock size={15} /><span><b>Restricted.</b> Creating and editing schemes needs Create / Edit Incentive Schemes. You can still view your own incentives and raise disputes.</span></div>;
  }
  return <Loaded state={state}>{({ crops, editing }) => <SchemeForm key={editing ? `e${editing.id}` : "new"} meta={meta} crops={crops} editing={editing} onDone={() => { setEditId(null); setTab("active"); }} onCancelEdit={() => setEditId(null)} toast={toast} />}</Loaded>;
};

const SchemeForm = ({ meta, crops, editing, onDone, onCancelEdit, toast }) => {
  const [f, setF] = useState(() => initialForm(meta, editing));
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const errRef = useRef(null);
  const method = meta.methods.find((x) => x.id === f.method) || {};
  const draftOfLive = !!(editing && editing.status !== "Draft" && editing.draft_version);
  const notEditable = !!(editing && !editing.editable);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const setC = (k, v) => setF((x) => ({ ...x, cfg: { ...x.cfg, [k]: v } }));
  const toggleIn = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const save = async () => {
    setErr("");
    const pre = precheck(f, meta);
    if (pre) { setErr(pre); errRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    setSaving(true);
    try {
      const body = toBody(f, meta);
      if (editing) { await incMgmt.updateScheme(editing.id, body); toast(`Draft updated — ${editing.code}`); }
      else { const created = await incMgmt.createScheme(body); toast(`Draft scheme created — ${created.code} (publish & activate from Active Schemes)`); }
      onDone();
    } catch (e) {
      setErr(mgmtError(e).message || "Save failed — your input is kept; fix it and retry.");
      errRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    setSaving(false);
  };

  const unitStages = useMemo(() => meta.distributor_stages || [], [meta]);
  const lockBasics = draftOfLive || notEditable;

  return (
    <div className="card" style={{ maxWidth: 1180 }}>
      <div className="card-h">
        <h3>{editing ? `Edit ${draftOfLive ? `Draft Version v${editing.draft_version}` : "Draft Scheme"} — ${editing.code}` : <><FiPlus size={16} /> Create Incentive Scheme</>}</h3>
        <div className="inc-actions">{editing ? <button type="button" className="btn btn-outline btn-sm" onClick={onCancelEdit}>Cancel edit</button> : null}</div>
      </div>
      <div className="card-b">
        {notEditable ? <div className="warn-banner" style={{ marginBottom: 10 }}><FiLock size={14} /><span>Only <b>Draft</b> schemes are editable in place. Use “New Version” from Active Schemes for published schemes — no retrospective changes.</span></div> : null}
        {draftOfLive ? <div className="warn-banner" style={{ marginBottom: 10 }}><FiLock size={14} /><span>You are editing the rules of draft version v{editing.draft_version}. Version v{editing.version} keeps running until you Publish this draft. Scheme details (name, dates, caps) apply to every version and are not changed here.</span></div> : null}
        <div ref={errRef}>{err ? <div className="inc-err" style={{ marginBottom: 10 }}><FiAlertTriangle size={16} /><span style={{ flex: 1 }}>{err}</span></div> : null}</div>

        <H4>1 · Basic Information</H4>
        <div className="inc-form-grid">
          <Field label="Scheme name" req cls="col-12"><input className="control" value={f.name} disabled={lockBasics} placeholder="e.g. Monthly Sales Champion Incentive" onChange={(e) => set("name", e.target.value)} /></Field>
          <Field label="Category" req><select className="control" value={f.category} disabled={lockBasics} onChange={(e) => set("category", e.target.value)}>{meta.categories.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Type"><select className="control" value={f.type} disabled={lockBasics} onChange={(e) => set("type", e.target.value)}>{meta.scheme_types.map((t) => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Priority (1 = highest)"><input className="control" type="number" min="1" max="99" value={f.priority} disabled={lockBasics} onChange={(e) => set("priority", e.target.value)} /></Field>
          <Field label="Frequency">
            <select className="control" value={f.frequency} disabled={lockBasics} onChange={(e) => set("frequency", e.target.value)}>
              {meta.frequencies.map((x) => <option key={x.code} value={x.label} disabled={!x.enabled}>{x.label}{x.enabled ? "" : ` — ${x.reason}`}</option>)}
            </select>
          </Field>
          <Field label="Reward type"><select className="control" value={f.reward_type} disabled={lockBasics} onChange={(e) => set("reward_type", e.target.value)}>{meta.reward_types.map((r) => <option key={r}>{r}</option>)}</select></Field>
          <Field label="Start date" req><input className="control" type="date" value={f.start_date} disabled={lockBasics} onChange={(e) => set("start_date", e.target.value)} /></Field>
          <Field label="End date (blank = open)"><input className="control" type="date" value={f.end_date} disabled={lockBasics} onChange={(e) => set("end_date", e.target.value)} /></Field>
          <Field label="Currency"><select className="control" disabled><option>INR</option></select></Field>
          <Field label="Combination rule"><select className="control" value={f.combination_rule} disabled={lockBasics} onChange={(e) => set("combination_rule", e.target.value)}>{meta.combination_rules.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Max combined ₹ / period (0 = no cap)"><input className="control" type="number" min="0" value={f.max_combined} disabled={lockBasics} placeholder="0" onChange={(e) => set("max_combined", e.target.value)} /></Field>
          <Field label="Max per employee ₹ / period (0 = no cap)"><input className="control" type="number" min="0" value={f.max_per_employee} disabled={lockBasics} placeholder="0" onChange={(e) => set("max_per_employee", e.target.value)} /></Field>
          <Field label="Description / internal note" cls="col-12"><input className="control" value={f.description} disabled={lockBasics} placeholder="Shown to approvers; not to employees" onChange={(e) => set("description", e.target.value)} /></Field>
        </div>
        <div className="toggle-row" style={{ margin: "8px 0 2px" }}>
          <div><b style={{ fontSize: 13 }}>Seasonal / Crop-linked</b><div className="hint" style={{ margin: 0 }}>Enable for Kharif / Rabi schemes (can run alongside regular schemes)</div></div>
          <button type="button" className={`toggle${f.seasonal ? " on" : ""}`} role="switch" aria-checked={f.seasonal} aria-label="Seasonal / Crop-linked" disabled={lockBasics} onClick={() => set("seasonal", !f.seasonal)} />
        </div>
        {f.seasonal ? (
          <div className="inc-form-grid" style={{ marginTop: 8 }}>
            <Field label="Season label"><input className="control" value={f.season} disabled={lockBasics} placeholder="e.g. Kharif 2026" onChange={(e) => set("season", e.target.value)} /></Field>
          </div>
        ) : null}
        {["Seasonal", "One-Time"].includes(f.frequency) ? <Hint>{f.frequency} schemes use their own start and end dates as the period (an end date is needed).</Hint> : null}

        <H4>2 · Calculation Method &amp; Parameters</H4>
        <div className="inc-form-grid">
          <Field label="Calculation method" req cls="col-12">
            <select className="control" value={f.method} onChange={(e) => set("method", e.target.value)}>{meta.methods.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
          </Field>
          {method.target || f.method === "team" ? (
            <Field label={f.method === "team" ? "Team target type" : "Target type"} cls="col-12">
              <TargetTypeSelect meta={meta} value={f.cfg.target_type} valueBasedOnly={f.method === "percentage"} onChange={(v) => setC("target_type", v)} />
            </Field>
          ) : null}
          {method.target ? (
            <div className="inc-field col-12">
              <label>Sales-value exclusions</label>
              <div style={{ padding: "6px 0" }}>
                {meta.exclusions.map((x) => (
                  <label key={x.id} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, marginRight: 14 }} title={x.locked ? "Always applied" : undefined}>
                    <input type="checkbox" checked={x.locked || f.cfg.exclusions.includes(x.id)} disabled={x.locked} onChange={() => setC("exclusions", toggleIn(f.cfg.exclusions, x.id))} /> {x.label}{x.locked ? " (always)" : ""}
                  </label>
                ))}
              </div>
              <div className="hint" style={{ margin: 0 }}>Values are pre-tax. “Exclude returns” deducts credit-note lines with a returned quantity; “Exclude credit notes” deducts every approved credit note. Ticking both deducts each credit note once.</div>
            </div>
          ) : null}
          {["achievement-slab", "target-percentage"].includes(f.method) ? (
            <Field label="Amount mode"><select className="control" value={f.cfg.amount_mode} onChange={(e) => setC("amount_mode", e.target.value)}><option value="fixed">Fixed slab amount ₹</option><option value="percent_of_achievement">% of achieved value</option></select></Field>
          ) : null}
          {f.method === "percentage" ? <Field label="Rate % of achieved value"><input className="control" type="number" min="0" step="0.01" value={f.cfg.rate_pct} placeholder="e.g. 1.5" onChange={(e) => setC("rate_pct", e.target.value)} /></Field> : null}
          {f.method === "fixed" ? (
            <>
              <Field label="Fixed ₹ on qualifying achievement"><input className="control" type="number" min="0" step="0.01" value={f.cfg.amount} placeholder="e.g. 25000" onChange={(e) => setC("amount", e.target.value)} /></Field>
              <Field label="Min achievement % to qualify"><input className="control" type="number" min="0" step="0.01" value={f.cfg.min_achievement_pct} onChange={(e) => setC("min_achievement_pct", e.target.value)} /></Field>
            </>
          ) : null}
          {f.method === "points" ? (
            <>
              <Field label="Point step (% per point)"><input className="control" type="number" min="1" step="1" value={f.cfg.point_step} onChange={(e) => setC("point_step", e.target.value)} /></Field>
              <Field label="Cash ₹ per point"><input className="control" type="number" min="0" step="0.01" value={f.cfg.points_rate} placeholder="e.g. 250" onChange={(e) => setC("points_rate", e.target.value)} /></Field>
            </>
          ) : null}
          {f.method === "per-unit" ? (
            <>
              <Field label="Unit"><select className="control" value={f.cfg.unit} onChange={(e) => setC("unit", e.target.value)}>{meta.per_unit_units.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}</select></Field>
              <Field label="₹ per unit"><input className="control" type="number" min="0" step="0.01" value={f.cfg.rate} placeholder="e.g. 150" onChange={(e) => setC("rate", e.target.value)} /></Field>
              <div style={{ gridColumn: "1/-1" }}>
                {f.cfg.unit === "visits" ? (
                  <div className="inc-form-grid">
                    <Field label="Require GPS location"><select className="control" value={f.cfg.require_gps ? "true" : "false"} onChange={(e) => setC("require_gps", e.target.value === "true")}><option value="false">No (not applied)</option><option value="true">Yes — visits with a check-in location only</option></select></Field>
                    <Field label="Minimum duration (minutes)"><input className="control" type="number" min="0" value={f.cfg.min_duration} placeholder="blank = not applied" onChange={(e) => setC("min_duration", e.target.value)} /></Field>
                    <Field label="Max visits per party counted / period"><input className="control" type="number" min="1" value={f.cfg.max_per_party} placeholder="blank = not applied" onChange={(e) => setC("max_per_party", e.target.value)} /></Field>
                    <Field label="Purpose filter (blank = any)"><select className="control" value={f.cfg.purpose} onChange={(e) => setC("purpose", e.target.value)}><option value="">Any purpose</option>{meta.visit_purposes.map((p) => <option key={p} value={p}>{p.replace(/_/g, " ").toLowerCase()}</option>)}</select></Field>
                    <Hint style={{ gridColumn: "1/-1", margin: 0 }}>Only verified visits count, one per party per day. Duration, location and per-party limits apply only when you fill them.</Hint>
                  </div>
                ) : null}
                {f.cfg.unit === "distributors" ? (
                  <div className="inc-field">
                    <label>Count a distributor from stage (onboarding pipeline)</label>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, padding: "6px 0" }}>
                      {unitStages.map((s) => (
                        <label key={s.label} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, opacity: s.supported ? 1 : 0.55 }} title={s.reason || undefined}>
                          <input type="checkbox" disabled={!s.supported} checked={s.supported && f.cfg.count_stages.includes(s.label)} onChange={() => setC("count_stages", toggleIn(f.cfg.count_stages, s.label))} /> {s.label}{s.supported ? "" : ` — ${s.reason}`}
                        </label>
                      ))}
                    </div>
                  </div>
                ) : null}
                {["abs", "packets"].includes(f.cfg.unit) ? (
                  <div className="inc-form-grid">
                    <Field label="Crop filter (blank = all)"><select className="control" value={f.cfg.crop_id} onChange={(e) => setC("crop_id", e.target.value)}><option value="">All crops</option>{crops.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
                    <div className="inc-field col-12"><label>Statuses counted</label>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, padding: "6px 0" }}>
                        {meta.abs_statuses.map((st) => <label key={st} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11 }}><input type="checkbox" checked={f.cfg.statuses.includes(st)} onChange={() => setC("statuses", toggleIn(f.cfg.statuses, st))} /> {st.replace(/_/g, " ").toLowerCase()}</label>)}
                      </div>
                    </div>
                  </div>
                ) : null}
                {f.cfg.unit === "orders" ? <Hint>Counts approved (ACTIVE) sales invoices of the period.</Hint> : null}
              </div>
            </>
          ) : null}
          {f.method === "milestone" ? (
            <>
              <Field label="Milestone basis"><select className="control" value={f.cfg.basis} onChange={(e) => setC("basis", e.target.value)}><option value="count">ABS booking count</option><option value="packets">ABS packets</option><option value="amount">ABS booking value ₹</option></select></Field>
              <Field label="Crop filter (blank = all)"><select className="control" value={f.cfg.crop_id} onChange={(e) => setC("crop_id", e.target.value)}><option value="">All crops</option>{crops.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
              <Field label="Milestone mode"><select className="control" value={f.cfg.milestone_mode} onChange={(e) => setC("milestone_mode", e.target.value)}><option value="highest">Highest milestone only</option><option value="cumulative">Cumulative (every crossed milestone pays)</option></select></Field>
            </>
          ) : null}
          {f.method === "weighted" ? (
            <>
              <div className="inc-field col-12">
                <label>Weight allocation per target type (weights need not total 100 — normalized)</label>
                {f.cfg.weights.map((w, i) => (
                  <div key={i} style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr auto", gap: 8, marginBottom: 6 }}>
                    <TargetTypeSelect meta={meta} value={w.target_type} onChange={(v) => setC("weights", f.cfg.weights.map((x, j) => (j === i ? { ...x, target_type: v } : x)))} />
                    <input className="control" type="number" min="0" step="1" placeholder="Weight" value={w.weight} onChange={(e) => setC("weights", f.cfg.weights.map((x, j) => (j === i ? { ...x, weight: e.target.value } : x)))} />
                    <button type="button" className="icon-btn" title="Remove" onClick={() => setC("weights", f.cfg.weights.filter((_, j) => j !== i))}><FiTrash2 size={16} /></button>
                  </div>
                ))}
                <button type="button" className="btn btn-outline btn-xs" onClick={() => setC("weights", [...f.cfg.weights, { target_type: "Sales Target", weight: "" }])}><FiPlus size={12} /> Add weight row</button>
                <div className="hint" style={{ margin: "4px 0 0" }}>If any weighted target has no target for the employee, the incentive is ₹0 and the missing type is named.</div>
              </div>
              <Field label="Amount mode"><select className="control" value={f.cfg.amount_mode} onChange={(e) => setC("amount_mode", e.target.value)}><option value="fixed">Fixed slab amount ₹</option><option value="percent_of_achievement">Slab % × achieved value</option></select></Field>
            </>
          ) : null}
        </div>

        {METHOD_SLAB.includes(f.method) ? (
          <div style={{ marginTop: 10 }}>
            <H4>3 · {f.method === "progressive-slab" ? "Progressive Bands (amount = % of base per band)" : "Achievement Slabs"}</H4>
            {f.slabs.map((s, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.2fr 1fr auto", gap: 8, marginBottom: 6 }}>
                {[["min_pct", "Min %"], ["max_pct", "Max % (blank = ∞)"], ["label", "Slab label"], ["amount", f.method === "progressive-slab" ? "Rate %" : "Award ₹"]].map(([k, ph]) => (
                  <input key={k} className="control" type={k === "label" ? "text" : "number"} min="0" step="0.01" placeholder={ph} value={s[k]} aria-label={`Slab ${i + 1} ${ph}`}
                    onChange={(e) => set("slabs", f.slabs.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} />
                ))}
                <button type="button" className="icon-btn" title="Remove" onClick={() => set("slabs", f.slabs.filter((_, j) => j !== i))}><FiTrash2 size={16} /></button>
              </div>
            ))}
            <button type="button" className="btn btn-outline btn-xs" onClick={() => set("slabs", [...f.slabs, blankSlab()])}><FiPlus size={12} /> Add slab</button>
            <Hint>Slabs are configured per scheme — never hard-coded. The highest matching Min % wins; Max % is inclusive. Achievement outside every band pays ₹0 — check your table.</Hint>
          </div>
        ) : null}
        {f.method === "milestone" ? (
          <div style={{ marginTop: 10 }}>
            <H4>3 · Milestones (configurable ladder)</H4>
            {f.milestones.map((s, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.2fr auto", gap: 8, marginBottom: 6 }}>
                {[["milestone_value", "Milestone value (e.g. 50 packets)", "number"], ["amount", "Cash ₹", "number"], ["label", "Reward label (e.g. Mixer Grinder ×1)", "text"]].map(([k, ph, t]) => (
                  <input key={k} className="control" type={t} min="0" step="0.01" placeholder={ph} value={s[k]} aria-label={`Milestone ${i + 1} ${ph}`}
                    onChange={(e) => set("milestones", f.milestones.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} />
                ))}
                <button type="button" className="icon-btn" title="Remove" onClick={() => set("milestones", f.milestones.filter((_, j) => j !== i))}><FiTrash2 size={16} /></button>
              </div>
            ))}
            <button type="button" className="btn btn-outline btn-xs" onClick={() => set("milestones", [...f.milestones, blankMs()])}><FiPlus size={12} /> Add milestone</button>
            <Hint>Milestone rewards (gifts, tours, points) are recorded in Reward Management when unlocked by the engine. Cancelled / rejected ABS bookings never count.</Hint>
          </div>
        ) : null}

        <H4>4 · Applicable Employees &amp; Mapping</H4>
        <div className="inc-form-grid">
          <div className="inc-field col-12"><label>Applicable target type(s)</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, maxHeight: 130, overflow: "auto", padding: 6, border: "1px solid var(--line-soft)", borderRadius: 10 }}>
              {meta.target_types.map((t) => (
                <label key={t.code} style={{ display: "inline-flex", gap: 5, alignItems: "center", fontSize: 11, opacity: t.source === "NONE" ? 0.55 : 1 }} title={t.source === "NONE" ? t.reason : undefined}>
                  <input type="checkbox" disabled={t.source === "NONE"} checked={f.target_types.includes(t.label)} onChange={() => set("target_types", toggleIn(f.target_types, t.label))} />{t.label}{t.source === "NONE" ? " — No data source available" : ""}
                </label>
              ))}
            </div>
          </div>
          <div className="inc-field col-12"><label>Crop mapping (from the crops master)</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, padding: 6, border: "1px solid var(--line-soft)", borderRadius: 10 }}>
              {crops.length ? crops.map((c) => (
                <label key={c.id} style={{ display: "inline-flex", gap: 5, alignItems: "center", fontSize: 11 }}><input type="checkbox" checked={f.crops.includes(Number(c.id))} onChange={() => set("crops", toggleIn(f.crops, Number(c.id)))} />{c.name}{c.active === false ? " (inactive)" : ""}</label>
              )) : <span className="hint" style={{ margin: 0 }}>No crops in the crops master.</span>}
            </div>
          </div>
          <ProductPicker value={f.products} onChange={(v) => set("products", v)} />
          <div className="hint col-12" style={{ margin: 0 }}>Employee assignment (who gets this scheme) is done after saving, from the <b>Assignment</b> tab or “Assign…” on the scheme card.</div>
        </div>
        <div className="modal-f" style={{ border: "none", padding: "16px 0 4px", display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button type="button" className="btn btn-ghost" onClick={onDone}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={saving || notEditable} onClick={save}><FiCheck size={15} /> {saving ? "Saving…" : editing ? "Save Draft Changes" : "Save as Draft"}</button>
        </div>
      </div>
    </div>
  );
};

// prototype product search (pmSearch / pmResults / pmChips) on the product master
const ProductPicker = ({ value, onChange }) => {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState([]);
  useEffect(() => {
    if (q.trim().length < 2) { setRows([]); return undefined; }
    const t = setTimeout(async () => { try { setRows(await incMgmt.products(q.trim())); } catch (e) { setRows([]); } }, 280);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="inc-field col-12"><label>Item / product mapping (from the product master)</label>
      <input className="control" placeholder="Search product, group…" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
      <div style={{ maxHeight: 150, overflow: "auto", marginTop: 6 }}>
        {q.trim().length >= 2 ? (rows.length ? rows.slice(0, 12).map((p) => (
          <button key={p.id} type="button" onClick={() => { if (!value.some((x) => x.id === p.id)) onChange([...value, { id: p.id, name: p.name, group: p.group }]); setQ(""); }}
            style={{ display: "flex", justifyContent: "space-between", width: "100%", gap: 10, textAlign: "left", background: "var(--chakra-colors-surface-card)", border: "1px solid var(--line-soft)", borderRadius: 8, padding: "6px 10px", marginBottom: 4, fontSize: 11 }}>
            <span>{p.name}</span><span className="hint" style={{ margin: 0 }}>{p.group || ""}{p.crop ? ` · ${p.crop}` : ""}</span>
          </button>
        )) : <p className="hint" style={{ padding: 6 }}>No matching products in the product master</p>) : null}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
        {value.map((p, i) => <span key={p.id} className="inc-chip">{p.name || p.id}<button type="button" title="Remove" onClick={() => onChange(value.filter((_, j) => j !== i))}>×</button></span>)}
      </div>
    </div>
  );
};

export default CreateSchemeTab;
