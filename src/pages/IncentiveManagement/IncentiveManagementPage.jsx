// pages/IncentiveManagement/IncentiveManagementPage.jsx — NEW (Incentive Management, prototype match, Dec 2026)
// One page with the prototype's 23 tabs (views-incentive.js INC_TABS), on the real backend
// (/incentives/manage/*). Route: /incentives/manage?tab=<id>&month=YYYY-MM (deep links as the prototype).
// Tab visibility follows the user's permissions (decision 30): users without any Incentives code
// see My Incentives, Team, Approval and Disputes; the server checks every request again.
// This is the only incentive screen: the earlier incentive pages were removed and their addresses
// (/incentives/my, /incentives/schemes, ...) redirect to the matching tab here.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiSlash } from "react-icons/fi";
import "./incentiveManagement.css";
import { Banner, IncProvider, PanelError, Skeleton, curMonth, incMgmt, mgmtError } from "./shared";
import DashboardTab from "./tabs/DashboardTab";
import CreateSchemeTab from "./tabs/CreateSchemeTab";
import SchemesTab from "./tabs/SchemesTab";
import { MonthlyTab, TargetBasedTab, CropSeasonTab, ItemWiseTab, AbsTab, TeamTab, CampaignTab } from "./tabs/CategoryTabs";
import AssignmentTab from "./tabs/AssignmentTab";
import { AchievementTab, CalculationTab, ApprovalTab } from "./tabs/WorkflowTabs";
import { AdjustmentTab, PayoutTab, RewardsTab, BudgetTab } from "./tabs/FinanceTabs";
import ReportsTab from "./tabs/ReportsTab";
import DisputesTab from "./tabs/DisputesTab";
import { SettingsTab, AuditTab } from "./tabs/AdminTabs";
import MyIncentivesTab from "./tabs/MyIncentivesTab";

// [id, label, component, everyone] — prototype order
export const INC_TABS = [
  ["dashboard", "Dashboard", DashboardTab],
  ["create", "Create Scheme", CreateSchemeTab],
  ["active", "Active & Upcoming Schemes", SchemesTab],
  ["monthly", "Monthly", MonthlyTab],
  ["target", "Target-Based", TargetBasedTab],
  ["crop", "Crop Season", CropSeasonTab],
  ["item", "Item-Wise", ItemWiseTab],
  ["abs", "ABS", AbsTab],
  ["team", "Team", TeamTab, true],
  ["campaign", "Special Campaigns", CampaignTab],
  ["assignment", "Assignment", AssignmentTab],
  ["achievement", "Achievement", AchievementTab],
  ["calculation", "Calculation", CalculationTab],
  ["approval", "Approval", ApprovalTab, true],
  ["adjustment", "Adjustment", AdjustmentTab],
  ["payout", "Payout", PayoutTab],
  ["rewards", "Reward Management", RewardsTab],
  ["budget", "Budget", BudgetTab],
  ["reports", "Reports", ReportsTab],
  ["disputes", "Disputes", DisputesTab, true],
  ["settings", "Settings", SettingsTab],
  ["audit", "Audit History", AuditTab],
  ["my", "My Incentives", MyIncentivesTab, true],
];

export const visibleTabs = (meta) => {
  const me = meta?.me || {};
  return INC_TABS.filter(([id, , , everyone]) => {
    if (everyone) return true;
    if (!me.management) return false;
    if (id === "create") return !!(me.can?.create || me.can?.edit);
    return true;
  });
};

const IncentiveManagementPage = () => {
  const [params, setParams] = useSearchParams();
  const [meta, setMeta] = useState(null);
  const [health, setHealth] = useState(null);
  const [error, setError] = useState(null);
  const [month, setMonthState] = useState(() => (/^\d{4}-\d{2}$/.test(params.get("month") || "") ? params.get("month") : curMonth()));
  const [editId, setEditId] = useState(null); // Create Scheme tab edits this Draft
  const [assignSchemeId, setAssignSchemeId] = useState(null); // Assignment tab's selected scheme

  const loadMeta = useCallback(async () => {
    setError(null);
    try {
      const [m, h] = await Promise.all([incMgmt.meta(), incMgmt.health().catch(() => null)]);
      setMeta(m); setHealth(h);
    } catch (e) { setError(mgmtError(e)); }
  }, []);
  useEffect(() => { loadMeta(); }, [loadMeta]);

  const tabs = useMemo(() => visibleTabs(meta), [meta]);
  const requested = params.get("tab");
  const enabled = !(health && health.enabled === false);
  const canSettings = !!meta?.me?.can?.settings;
  let tab = tabs.some(([id]) => id === requested) ? requested : (tabs[0] || [])[0];
  if (!enabled && canSettings) tab = "settings";

  const setTab = useCallback((id) => {
    const next = new URLSearchParams(params);
    next.set("tab", id);
    next.set("month", month);
    setParams(next, { replace: false });
  }, [params, setParams, month]);
  const setMonth = useCallback((m) => {
    setMonthState(m);
    const next = new URLSearchParams(params);
    next.set("month", m);
    if (tab) next.set("tab", tab);
    setParams(next, { replace: true });
  }, [params, setParams, tab]);

  const value = useMemo(() => ({
    meta, can: meta?.me?.can || {}, me: meta?.me || {}, month, setMonth, setTab, editId, setEditId,
    assignSchemeId, setAssignSchemeId, enabled, reloadMeta: loadMeta,
  }), [meta, month, setMonth, setTab, editId, assignSchemeId, enabled, loadMeta]);

  const Tab = (INC_TABS.find(([id]) => id === tab) || [])[2];

  return (
    <div className="inc-mgmt">
      <IncProvider value={value}>
        <div className="inc-head">
          <div>
            <h2>Incentive Management</h2>
            <p>Employee incentives — schemes, calculation engine, approvals, payouts, rewards, budgets and audit.</p>
          </div>
        </div>
        {error ? <PanelError error={error} onRetry={loadMeta} /> : !meta ? <Skeleton /> : (
          <div className="inc-wrap">
            {!enabled ? (
              <Banner tone="warn" icon={<FiSlash size={15} />}>
                <b>Incentive Management is switched off.</b><br />
                {canSettings ? "Changes are blocked until it is switched on again in Settings. No data has been deleted." : "Records stay visible; changes are blocked. Contact the administrator to switch it on again."}
              </Banner>
            ) : null}
            <div className="inc-tabs" role="tablist" aria-label="Incentive Management sections">
              {tabs.map(([id, label]) => (
                <button key={id} type="button" className={`inc-tab${id === tab ? " on" : ""}`} role="tab" aria-selected={id === tab} id={`incTabBtn-${id}`} onClick={() => setTab(id)}>{label}</button>
              ))}
            </div>
            <div className="inc-panel" role="tabpanel" aria-labelledby={`incTabBtn-${tab}`}>
              {Tab ? <Tab key={tab} /> : <div className="empty"><h4>Unknown section</h4></div>}
            </div>
          </div>
        )}
      </IncProvider>
    </div>
  );
};

export default IncentiveManagementPage;
