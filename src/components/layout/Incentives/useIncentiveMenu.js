// components/layout/Incentives/useIncentiveMenu.js — NEW (Incentives sidebar, Dec 2026)
// Sidebar / mobile menu children for "Incentives": one item per Incentive Management section
// the user may open (same rule as the page, from GET /incentives/manage/meta).
// The answer is kept for 5 minutes and shared by Sidebar and MobileTopbar, so moving between
// pages does not call the server again; it is reloaded when permissions change.
// If the meta call fails (module switched off, network), the menu shows the single
// "Incentive Management" item as before, and the page itself explains the problem.
import { useEffect, useState } from "react";
import {
  MdDashboard, MdAddCircleOutline, MdEventAvailable, MdEventNote, MdTrackChanges, MdGrass,
  MdInventory2, MdFactCheck, MdGroups, MdCampaign, MdAssignmentInd, MdEmojiEvents, MdCalculate,
  MdTune, MdPayments, MdCardGiftcard, MdAccountBalanceWallet, MdAssessment, MdGavel, MdSettings,
  MdHistory, MdPerson, MdAttachMoney,
} from "react-icons/md";
import { incMgmt } from "../../../services/incentiveManagementApi";
import { PERMISSIONS_CHANGED_EVENT } from "../../../services/api";
import { INC_BASE_PATH, incTabPath, visibleIncMenu } from "../../../pages/IncentiveManagement/incTabsMenu";

const ICONS = {
  dashboard: MdDashboard,
  create: MdAddCircleOutline,
  active: MdEventAvailable,
  monthly: MdEventNote,
  target: MdTrackChanges,
  crop: MdGrass,
  item: MdInventory2,
  abs: MdFactCheck,
  team: MdGroups,
  campaign: MdCampaign,
  assignment: MdAssignmentInd,
  achievement: MdEmojiEvents,
  calculation: MdCalculate,
  approval: MdFactCheck,
  adjustment: MdTune,
  payout: MdPayments,
  rewards: MdCardGiftcard,
  budget: MdAccountBalanceWallet,
  reports: MdAssessment,
  disputes: MdGavel,
  settings: MdSettings,
  audit: MdHistory,
  my: MdPerson,
};

export const INC_FALLBACK_MENU = [{ label: "Incentive Management", path: INC_BASE_PATH, icon: MdAttachMoney }];

const TTL_MS = 5 * 60 * 1000;
const cache = { at: 0, items: null, promise: null, token: null };

// the cached menu belongs to the signed-in user: another login reloads it
const currentToken = () => {
  try { return JSON.parse(localStorage.getItem("auth") || "null")?.token || null; } catch (_) { return null; }
};
const listeners = new Set();

const toItems = (meta) => visibleIncMenu(meta).map(([id, label]) => ({
  label,
  path: incTabPath(id),
  icon: ICONS[id] || MdAttachMoney,
}));

const load = (force = false) => {
  const token = currentToken();
  if (token !== cache.token) { cache.items = null; cache.at = 0; cache.token = token; cache.promise = null; }
  if (!token) return Promise.resolve(INC_FALLBACK_MENU);
  if (!force && cache.items && Date.now() - cache.at < TTL_MS) return Promise.resolve(cache.items);
  if (cache.promise) return cache.promise;
  cache.promise = incMgmt.meta()
    .then((meta) => toItems(meta))
    .catch(() => INC_FALLBACK_MENU)
    .then((items) => {
      cache.promise = null;
      if (currentToken() !== token) return items; // signed out / another user meanwhile
      cache.items = items;
      cache.at = Date.now();
      cache.promise = null;
      listeners.forEach((fn) => fn(items));
      return items;
    });
  return cache.promise;
};

if (typeof window !== "undefined") {
  window.addEventListener(PERMISSIONS_CHANGED_EVENT, () => { cache.at = 0; load(true); });
}

const useIncentiveMenu = () => {
  const [items, setItems] = useState(() => (cache.items && cache.token === currentToken() ? cache.items : INC_FALLBACK_MENU));
  useEffect(() => {
    let alive = true;
    const onChange = (next) => { if (alive) setItems(next); };
    listeners.add(onChange);
    load().then(onChange);
    return () => { alive = false; listeners.delete(onChange); };
  }, []);
  return items;
};

export default useIncentiveMenu;
