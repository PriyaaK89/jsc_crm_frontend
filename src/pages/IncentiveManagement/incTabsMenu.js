// pages/IncentiveManagement/incTabsMenu.js — NEW (Incentives sidebar, Dec 2026)
// The Incentive Management sections as sidebar items. Same ids, labels, order and visibility
// rule as INC_TABS in IncentiveManagementPage.jsx (that file uses isIncTabVisible below, so
// the page and the sidebar can never disagree). No components are imported here, so the
// sidebar does not load the incentive screens.
// Visibility only keeps the menu tidy; the server checks every request (/incentives/manage/*).

export const INC_BASE_PATH = "/incentives/manage";

// [id, label, everyone] — prototype order (same as INC_TABS)
export const INC_MENU = [
  ["dashboard", "Dashboard"],
  ["create", "Create Scheme"],
  ["active", "Active & Upcoming Schemes"],
  ["monthly", "Monthly"],
  ["target", "Target-Based"],
  ["crop", "Crop Season"],
  ["item", "Item-Wise"],
  ["abs", "ABS"],
  ["team", "Team", true],
  ["campaign", "Special Campaigns"],
  ["assignment", "Assignment"],
  ["achievement", "Achievement"],
  ["calculation", "Calculation"],
  ["approval", "Approval", true],
  ["adjustment", "Adjustment"],
  ["payout", "Payout"],
  ["rewards", "Reward Management"],
  ["budget", "Budget"],
  ["reports", "Reports"],
  ["disputes", "Disputes", true],
  ["settings", "Settings"],
  ["audit", "Audit History"],
  ["my", "My Incentives", true],
];

export const incTabPath = (id) => `${INC_BASE_PATH}/${id}`;

// the rule of visibleTabs() (decision 30): everyone-tabs for all users; the rest needs
// management access; Create Scheme also needs create or edit
export const isIncTabVisible = (id, everyone, meta) => {
  const me = meta?.me || {};
  if (everyone) return true;
  if (!me.management) return false;
  if (id === "create") return !!(me.can?.create || me.can?.edit);
  return true;
};

export const visibleIncMenu = (meta) => INC_MENU.filter(([id, , everyone]) => isIncTabVisible(id, everyone, meta));
