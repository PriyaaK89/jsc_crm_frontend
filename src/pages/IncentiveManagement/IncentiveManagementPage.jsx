// pages/IncentiveManagement/IncentiveManagementPage.jsx — NEW (Incentive Management, prototype match, Dec 2026)
// One page with the prototype's 23 tabs (views-incentive.js INC_TABS), on the real backend
// (/incentives/manage/*). Route: /incentives/manage/<tab>?month=YYYY-MM. The sections are sidebar
// items under "Incentives" (components/layout/Incentives/useIncentiveMenu.js), so this page no
// longer shows its own tab bar. Old links /incentives/manage?tab=<id> still work: they are
// replaced by /incentives/manage/<id>.
// Tab visibility follows the user's permissions (decision 30): users without any Incentives code
// see My Incentives, Team, Approval and Disputes; the server checks every request again.
// This is the only incentive screen: the earlier incentive pages were removed and their addresses
// (/incentives/my, /incentives/schemes, ...) redirect to the matching tab here.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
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
import { incTabPath, isIncTabVisible } from "./incTabsMenu";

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

// same rule as the sidebar (incTabsMenu.isIncTabVisible)
export const visibleTabs = (meta) => INC_TABS.filter(([id, , , everyone]) => isIncTabVisible(id, everyone, meta));

const IncentiveManagementPage = () => {
  const [params, setParams] = useSearchParams();
  const { tab: pathTab } = useParams();
  const navigate = useNavigate();
  const [meta, setMeta] = useState(null);
  const [health, setHealth] = useState(null);
  const [error, setError] = useState(null);
  // the chosen month is kept while moving between sections in the sidebar (links carry no ?month=)
  const [month, setMonthState] = useState(() => {
    if (/^\d{4}-\d{2}$/.test(params.get("month") || "")) return params.get("month");
    try {
      const kept = sessionStorage.getItem("incMgmt.month");
      if (/^\d{4}-\d{2}$/.test(kept || "")) return kept;
    } catch (_) { /* storage unavailable */ }
    return curMonth();
  });
  useEffect(() => {
    try { sessionStorage.setItem("incMgmt.month", month); } catch (_) { /* storage unavailable */ }
  }, [month]);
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
  const requested = pathTab || params.get("tab");
  const enabled = !(health && health.enabled === false);
  const canSettings = !!meta?.me?.can?.settings;
  let tab = tabs.some(([id]) => id === requested) ? requested : (tabs[0] || [])[0];
  if (!enabled && canSettings) tab = "settings";

  const setTab = useCallback((id) => {
    const next = new URLSearchParams(params);
    next.delete("tab");
    next.set("month", month);
    navigate(`${incTabPath(id)}?${next.toString()}`);
  }, [params, navigate, month]);
  const setMonth = useCallback((m) => {
    setMonthState(m);
    const next = new URLSearchParams(params);
    next.set("month", m);
    if (!pathTab && tab) next.set("tab", tab);
    setParams(next, { replace: true });
  }, [params, setParams, tab, pathTab]);

  // /incentives/manage, /incentives/manage?tab=<id> or a section this user cannot open ->
  // /incentives/manage/<section> (replace), so the sidebar item is highlighted
  useEffect(() => {
    if (!meta || !tab || pathTab === tab) return;
    const next = new URLSearchParams(params);
    next.delete("tab");
    const q = next.toString();
    navigate(`${incTabPath(tab)}${q ? `?${q}` : ""}`, { replace: true });
  }, [meta, tab, pathTab, params, navigate]);

  const value = useMemo(() => ({
    meta, can: meta?.me?.can || {}, me: meta?.me || {}, month, setMonth, setTab, editId, setEditId,
    assignSchemeId, setAssignSchemeId, enabled, reloadMeta: loadMeta,
  }), [meta, month, setMonth, setTab, editId, assignSchemeId, enabled, loadMeta]);

  const current = INC_TABS.find(([id]) => id === tab) || [];
  const Tab = current[2];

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
            {/* sections are chosen in the sidebar (Incentives); the section title stays here */}
            <h3 className="inc-section-title" id={`incTabBtn-${tab}`}>{current[1] || ""}</h3>
            <div className="inc-panel" role="region" aria-labelledby={`incTabBtn-${tab}`}>
              {Tab ? <Tab key={tab} /> : <div className="empty"><h4>Unknown section</h4></div>}
            </div>
          </div>
        )}
      </IncProvider>
    </div>
  );
};

export default IncentiveManagementPage;
