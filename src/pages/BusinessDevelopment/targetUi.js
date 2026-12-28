// pages/BusinessDevelopment/targetUi.js — NEW (Target Management, Dec 2026)
// Shared labels / formatters for the target screens.

export const TYPE_META = {
  SALE: { label: "Sale", long: "Sales Target", color: "green" },
  COLLECTION: { label: "Collection", long: "Collection Target", color: "purple" },
  NEW_DISTRIBUTOR: { label: "New Distributor", long: "New Distributor", color: "orange" }
};

export const STATUS_META = {
  ACHIEVED: { label: "Achieved", color: "green" },
  ON_TRACK: { label: "On track", color: "teal" },
  BEHIND: { label: "Behind", color: "orange" },
  MISSED: { label: "Missed", color: "red" },
  NOT_STARTED: { label: "Not started", color: "gray" }
};

export const formatINR = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(n) || 0);

export const formatCompactINR = (n) => {
  const v = Number(n) || 0;
  if (Math.abs(v) >= 10000000) return `₹${(v / 10000000).toFixed(2)}Cr`;
  if (Math.abs(v) >= 100000) return `₹${(v / 100000).toFixed(1)}L`;
  return formatINR(v);
};

// NEW_DISTRIBUTOR is a plain count, the others are rupees
export const formatValue = (type, n, compact = false) => {
  if (type === "NEW_DISTRIBUTOR") return String(Math.round(Number(n) || 0));
  return compact ? formatCompactINR(n) : formatINR(n);
};

export const formatDate = (d) => {
  if (!d) return "";
  const [y, m, day] = String(d).slice(0, 10).split("-");
  return `${day}-${m}-${y}`;
};

export const labelDuration = (d) => String(d || "").replace("_", " ");

export const progressColor = (pct) => {
  if (pct >= 100) return "green";
  if (pct >= 60) return "teal";
  if (pct >= 30) return "orange";
  return "red";
};

export const isMultiMonth = (d) => ["QUARTERLY", "HALF_YEARLY", "YEARLY"].includes(d);

// Figures shown for one target, whatever its duration.
//  assigned  = the planned total (multi-month) or the month's own target
//  thisMonth = { target, carried, achieved, pending } for the running month (if any)
export const targetFigures = (t) => {
  const multi = isMultiMonth(t.duration_type) && t.plan;
  const assigned = multi ? t.plan.planned_total : Number(t.target_amount) || 0;
  const achieved = Number(t.achieved_amount) || 0;
  const pending = multi ? t.plan.total_pending : Math.max(assigned - achieved, 0);
  const pct = assigned > 0 ? Math.round((achieved / assigned) * 1000) / 10 : 0;
  const cm = t.current_month;
  const thisMonth = multi
    ? (cm ? { label: cm.label, target: cm.effective_target, planned: cm.planned_amount, carried: cm.carried_in, achieved: cm.achieved_amount, pending: cm.pending_amount } : null)
    : (t.effective_target !== undefined
      ? { label: null, target: t.effective_target, planned: Number(t.target_amount) || 0, carried: t.carried_forward || 0, achieved, pending: t.effective_pending }
      : null);
  return { multi: Boolean(multi), assigned, achieved, pending, pct, thisMonth, carried: Number(t.carried_forward) || 0 };
};
