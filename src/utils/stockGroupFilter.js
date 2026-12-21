// NEW (Package G) — "Select Stock Group" filter for the item rows of the transaction pages
// (Purchase, Sales, Credit Note, Debit Note).
//
//   * Each item row has its own Stock Group choice; the "Name of Item" list of that row shows
//     only the items of the chosen group AND of all its sub-groups (stock_groups.parent_id).
//   * "All groups" (the default) shows every item, exactly like before.
//   * The choice lives only in this hook's state, indexed by row. It is NOT part of the row
//     objects, so it is never saved, never put in a draft and never sent to the server.
//   * A row whose item is already chosen shows that item's group until the user picks a group
//     on that row. An item is never removed from its own row's list, so choosing a group never
//     changes a row's item. When a row's item is replaced from elsewhere (a draft or another
//     voucher loaded into the rows), the row shows the new item's group again.
//   * Groups come from GET /get-stockGroup (the same list, with the same marketing-hidden
//     groups removed, that the Stock Group masters use). Items need stock_group_id, which the
//     item dropdown (GET /get-stock-items/dropdown) returns from Package G on.
import { useCallback, useEffect, useMemo, useState } from "react";
import API from "../services/api";
import { API_ENDPOINTS } from "../services/endpoints";

const key = (v) => (v === null || v === undefined || v === "" ? "" : String(v));

// group id -> Set of that group's id and every sub-group id below it
export const buildDescendants = (groups = []) => {
  const children = new Map();
  const ids = new Set();
  for (const g of groups) {
    if (g === null || g === undefined || g.id === null || g.id === undefined) continue; // "Primary" (id null) is the root, not a group
    const id = key(g.id);
    ids.add(id);
    const parent = key(g.parent_id);
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(id);
  }
  const out = new Map();
  for (const id of ids) {
    const seen = new Set([id]);
    const stack = [id];
    while (stack.length) {
      const cur = stack.pop();
      for (const c of children.get(cur) || []) {
        if (!seen.has(c)) { seen.add(c); stack.push(c); }
      }
    }
    out.set(id, seen);
  }
  return out;
};

// [{ id, label, depth }] parents first, sub-groups indented under them, names A-Z per level
export const groupOptions = (groups = []) => {
  const real = groups.filter((g) => g && g.id !== null && g.id !== undefined);
  const ids = new Set(real.map((g) => key(g.id)));
  const byParent = new Map();
  for (const g of real) {
    // a group whose parent is not in the list (hidden or "Primary") is shown at the top level
    const parent = ids.has(key(g.parent_id)) ? key(g.parent_id) : "";
    if (!byParent.has(parent)) byParent.set(parent, []);
    byParent.get(parent).push(g);
  }
  for (const list of byParent.values()) list.sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  const out = [];
  const seen = new Set();
  const walk = (parent, depth) => {
    for (const g of byParent.get(parent) || []) {
      const id = key(g.id);
      if (seen.has(id)) continue; // guards against a parent loop in the data
      seen.add(id);
      out.push({ id, label: `${"\u2014 ".repeat(depth)}${g.name}`, depth });
      walk(id, depth + 1);
    }
  };
  walk("", 0);
  return out;
};

// items of the group (and its sub-groups); the row's own item always stays in its list
export const filterItemsByGroup = (items = [], groupId, descendants, keepItemId) => {
  const gid = key(groupId);
  if (!gid) return items;
  const allowed = descendants.get(gid) || new Set([gid]);
  const keep = key(keepItemId);
  return items.filter((it) => allowed.has(key(it.stock_group_id)) || (keep && key(it.id) === keep));
};

// group to show for a row.
//   choice: undefined (never picked on this row) or { groupId, itemId } — the group the user
//   picked and the row's item at that moment.
//   - never picked            -> the item's group ("" when the row has no item)
//   - picked with this item   -> the picked group (the user is looking for another item)
//   - picked, item fits group -> the picked group
//   - item replaced since     -> the new item's group
export const effectiveGroup = (choice, item, descendants) => {
  const itemGroup = item ? key(item.stock_group_id) : "";
  if (!choice) return itemGroup;
  const c = key(choice.groupId);
  if (!item) return c;
  if (key(choice.itemId) === key(item.id)) return c;
  if (!c || (descendants.get(c) || new Set([c])).has(itemGroup)) return c;
  return itemGroup;
};

/**
 * const sg = useStockGroupFilter(stockItemList);
 *   sg.options                        -> [{ id, label }] for the Stock Group select
 *   sg.groupOf(index, stockItemId)    -> value of row `index`'s Stock Group select
 *   sg.setGroup(index, groupId, stockItemId) -> the user picked a group on row `index` ("" = all)
 *   sg.itemsFor(index, stockItemId)   -> items for row `index`'s "Name of Item" select
 *   sg.removeRow(index)               -> call when row `index` is removed (rows below move up)
 */
export const useStockGroupFilter = (stockItemList = []) => {
  const [groups, setGroups] = useState([]);
  const [choices, setChoices] = useState([]); // per row index: undefined | { groupId, itemId }

  useEffect(() => {
    let alive = true;
    API.get(API_ENDPOINTS.stock_group_list)
      .then((res) => { if (alive) setGroups(res?.data?.data || []); })
      .catch(() => { if (alive) setGroups([]); }); // no groups -> the filter shows "All groups" only
    return () => { alive = false; };
  }, []);

  const descendants = useMemo(() => buildDescendants(groups), [groups]);
  const options = useMemo(() => groupOptions(groups), [groups]);
  const itemById = useMemo(() => new Map((stockItemList || []).map((s) => [key(s.id), s])), [stockItemList]);

  const groupOf = useCallback(
    (index, stockItemId) => effectiveGroup(choices[index], stockItemId ? itemById.get(key(stockItemId)) : null, descendants),
    [choices, itemById, descendants],
  );
  const setGroup = useCallback((index, groupId, stockItemId) => {
    setChoices((prev) => { const next = [...prev]; next[index] = { groupId: key(groupId), itemId: key(stockItemId) }; return next; });
  }, []);
  const itemsFor = useCallback(
    (index, stockItemId) => filterItemsByGroup(stockItemList || [], groupOf(index, stockItemId), descendants, stockItemId),
    [stockItemList, groupOf, descendants],
  );
  const removeRow = useCallback((index) => {
    setChoices((prev) => prev.filter((_, i) => i !== index));
  }, []);

  return { options, groupOf, setGroup, itemsFor, removeRow };
};
