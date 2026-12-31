import React, { useEffect, useState, useMemo } from "react";
import { Box, Grid, GridItem, Input, Select, Checkbox, Text, Button, Table,
  Thead, Tbody, Tr, Th, Td, Textarea, useToast, Spinner, Center, Flex,
  Badge, HStack, Image, Modal, ModalOverlay, ModalContent,
  ModalHeader, ModalCloseButton, ModalBody, ModalFooter } from "@chakra-ui/react";
import { useParams, useNavigate } from "react-router-dom";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { fetchGodownList, fetchBatches, fetchAvailableStock } from "../../Apis/commanApi"; // NEW (stock-ledger)
import SearchableSelect from "../../components/common/SearchableSelect"; // NEW (31 Dec 2026, Package 9): type-to-search party / stock item lists

// NEW (stock-ledger): one line per item/godown/batch that would go below zero
const negativeLines = (warnings = []) => warnings.map((w) =>
  `${w.item_name || w.stock_item_id} (${w.godown_name || w.godown_id}${w.batch_no ? `, Batch ${w.batch_no}` : ""}): ` +
  `Available ${w.available_qty}, Issuing ${w.required_qty}, Balance ${w.closing_qty}`).join("\n");
const isNegativeConfirm = (err) => err?.response?.status === 409 && err?.response?.data?.error_type === "NEGATIVE_STOCK_CONFIRM";

// NEW (Package G): several products per demo (all of one crop)
const NO_BATCH = "__NO_BATCH__"; // approval: issue without a batch (allowed for every item)
const blankQty = (v) => v === "" || v === null || v === undefined;
let newRowSeq = 0;

// ── Design tokens (same as SalesCreate.jsx) ──
const sectionStyle = { bg: "var(--chakra-colors-surface-card)", border: "1px solid var(--chakra-colors-dkbd-hd0d7de)", borderRadius: "6px", p: 0, mb: 3, boxShadow: "0 1px 3px rgba(0,0,0,0.06)" };
const sectionHeaderStyle = { bg: "#4f9190", color: "white", px: 4, py: 2, borderTopRadius: "md" };
const labelStyle = { fontSize: "12px", color: "var(--chakra-colors-dktx-h494949)", marginBottom: "3px" };
const inputStyle = { size: "sm", borderRadius: "6px", borderColor: "var(--chakra-colors-dkbd-hc8d0d8)", bg: "var(--chakra-colors-surface-card)", fontSize: "12px", height: "40px", _focus: { borderColor: "#3d7a52", boxShadow: "0 0 0 1px #3d7a52" } };
const readonlyInputStyle = { ...inputStyle, bg: "var(--chakra-colors-dkbg-hf0f4f0)", color: "var(--chakra-colors-dktx-h555555)" };
const thStyle = { borderColor: "var(--chakra-colors-dkbd-hc8d8cc)", p: "6px 4px", fontWeight: "700", fontSize: "11px", whiteSpace: "nowrap" };
const tdStyle = { p: "2px 3px", borderColor: "var(--chakra-colors-dkbd-he0e8e2)", verticalAlign: "middle" };

const DEMO_TYPES = ["FARMER_FIELD", "RETAILER_COUNTER", "DISTRIBUTOR_TRIAL", "COMPETITOR_COMPARISON"];
const SOIL_TYPES = ["LOAMY", "SANDY", "CLAY", "BLACK_COTTON"];
const IRRIGATION = ["IRRIGATED", "RAINFED"];
const STATUS_COLOR = {
  PENDING_APPROVAL: "orange", APPROVED: "blue", IN_PROGRESS: "purple",
  COMPLETED: "green", REJECTED: "red",
};
const OUTCOME_LABEL = { POSITIVE: "Good", NEUTRAL: "Average", NEGATIVE: "Negative" };
const OUTCOME_COLOR = { POSITIVE: "green", NEUTRAL: "gray", NEGATIVE: "red" };
const STAGE_TITLE = { 1: "Sowing & Germination", 2: "Crop Growth", 3: "Final Evaluation" };
const PARTY_COLOR = { DISTRIBUTOR: "purple", RETAILER: "blue", FARMER: "green" };
const CUSTOMER_STATUS_COLOR = { IN_PROGRESS: "purple", COMPLETED: "green" };

const makeEmptyDemoItem = () => ({
  _k: `n${++newRowSeq}`, demo_item_id: null, issued: false,
  stock_item_id: "", item_name: "", crop_name: "", crop_id: null, qty: 0, unit: "", rate: 0,
  is_free_sample: 1, amount: 0,
});

// Field & farmer details are now stored per customer (demo_request_customers)
const EMPTY_FIELD_DETAILS = {
  village: "", district: "", land_area: "", land_unit: "",
  soil_type: "", irrigation_type: "", sowing_date: "", expected_result_date: "",
};

// NOTE: adjust this to however your app actually stores/reads the logged-in user
const getCurrentUserId = () => {
  try { return JSON.parse(localStorage.getItem("user"))?.id; } catch { return null; }
};

// ── display helpers ──
const isEmpty = (v) => v === null || v === undefined || v === "";
const pretty = (v) => (isEmpty(v) ? null : String(v).replaceAll("_", " ").toLowerCase());
const fmtDate = (v) => (v ? new Date(v).toLocaleDateString() : null);
const withUnit = (val, unit) => (isEmpty(val) ? null : `${Number(val)} ${unit || ""}`.trim());

// DATE columns can arrive as "YYYY-MM-DD" or as a full ISO timestamp.
// Convert to the local calendar date so <input type="date"> never shows a day early.
const toDateInput = (v) => {
  if (!v) return "";
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "";
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
};

const growthDisplay = (g) => {
  if (g.input_type === "BOOLEAN") return g.field_value === "1" ? "Yes" : "No";
  if (g.input_type === "DATE") return fmtDate(g.field_value);
  return `${g.field_value}${g.unit ? " " + g.unit : ""}`;
};

const resultDetails = (r) => {
  let rows = [];
  if (r.result_no === 1) {
    rows = [
      ["Sowing Date", fmtDate(r.sowing_date)],
      ["Quantity Used", withUnit(r.qty_used, r.qty_used_unit)],
      ["Sowing Method", pretty(r.sowing_method)],
      ["Seed Treatment", r.seed_treatment],
      ["Field Area", withUnit(r.field_area, r.field_area_unit)],
      ["Irrigation", pretty(r.irrigation_type)],
      ["Soil Type", pretty(r.soil_type)],
      ["Germination %", withUnit(r.germination_pct, "%")],
      ["Plant Population", withUnit(r.plant_population, r.plant_population_unit)],
      ["Early Vigor", pretty(r.early_vigor)],
      ["Disease / Pest Level", pretty(r.disease_pest_level)],
      ["Disease / Pest Notes", r.disease_pest_notes],
    ];
  } else if (r.result_no === 2) {
    rows = [
      ["Days After Sowing", r.days_after_sowing],
      ["Crop Stage", r.crop_stage],
      ["Crop Condition", pretty(r.crop_condition)],
    ];
  } else if (r.result_no === 3) {
    rows = [
      ["Harvest Date", fmtDate(r.harvest_date)],
      ["Yield", withUnit(r.yield_value, r.yield_unit)],
      ["Final Crop Condition", pretty(r.final_crop_condition)],
      ["Harvested Area", withUnit(r.harvested_area, r.harvested_area_unit)],
      ["Total Production", withUnit(r.total_production, r.production_unit)],
      ["Satisfaction", isEmpty(r.satisfaction_rating) ? null : `${r.satisfaction_rating} / 5`],
      ["Would Use Again", pretty(r.would_use_again)],
      ["Would Recommend", pretty(r.would_recommend)],
      ["Purchase Intention", pretty(r.purchase_intention)],
      ["Next Season Need", withUnit(r.expected_next_qty, r.expected_next_unit)],
    ];
  }
  return rows.filter(([, v]) => !isEmpty(v));
};

const Detail = ({ label, value }) => (
  <Box>
    <Text fontSize="11px" color="var(--chakra-colors-dktx-h555555)" fontWeight="600">{label}</Text>
    <Text fontSize="12px" textTransform="capitalize">{value}</Text>
  </Box>
);

const ResultCard = ({ r }) => {
  const details = resultDetails(r);
  const photos = (r.photo_urls || []).filter(Boolean);
  return (
    <Box border="1px solid var(--chakra-colors-dkbd-he0e8e2)" borderRadius="6px" p={3} mb={2} bg="surface.card">
      <HStack justify="space-between" mb={2} flexWrap="wrap">
        <Text fontSize="12px" fontWeight="700">
          Result {r.result_no} of 3 · {STAGE_TITLE[r.result_no]} — {fmtDate(r.result_date)}
          {/* NEW (22 Dec 2026): the product and the crop of this result */}
          {r.item_name ? ` · ${r.item_name}` : ""}{r.result_crop_name ? ` (${r.result_crop_name})` : ""}
        </Text>
        <Badge colorScheme={OUTCOME_COLOR[r.outcome] || "gray"}>{OUTCOME_LABEL[r.outcome] || r.outcome}</Badge>
      </HStack>

      {details.length > 0 && (
        <Grid templateColumns={{ base: "1fr 1fr", md: "repeat(4,1fr)" }} gap={3} mb={2}>
          {details.map(([label, value]) => <Detail key={label} label={label} value={value} />)}
        </Grid>
      )}

      {r.growth_values?.length > 0 && (
        <Box mb={2}>
          <Text fontSize="11px" fontWeight="700" color="var(--chakra-colors-dktx-h237086)" mb={1}>
            {r.result_no === 3 ? "Final crop observations" : "Crop growth observations"}
          </Text>
          <Grid templateColumns={{ base: "1fr 1fr", md: "repeat(4,1fr)" }} gap={3}>
            {r.growth_values.map((g, i) => <Detail key={i} label={g.field_name} value={growthDisplay(g)} />)}
          </Grid>
        </Box>
      )}

      {r.remarks && <Text fontSize="12px" color="var(--chakra-colors-dktx-h555555)" mb={1}><b>Remarks:</b> {r.remarks}</Text>}
      {r.customer_feedback && <Text fontSize="12px" color="var(--chakra-colors-dktx-h555555)" mb={1}><b>Customer feedback:</b> {r.customer_feedback}</Text>}

      {photos.length > 0 && (
        <HStack spacing={2} mt={2} flexWrap="wrap">
          {photos.map((u, i) => (
            <Image key={i} src={u} boxSize="80px" objectFit="cover" borderRadius="6px"
              border="1px solid var(--chakra-colors-dkbd-hd0d7de)" cursor="pointer" onClick={() => window.open(u, "_blank")} />
          ))}
        </HStack>
      )}
      <Text fontSize="11px" color="#888" mt={2}>Submitted by {r.submitted_by_name || "—"}</Text>
    </Box>
  );
};

const ViewDemoRequestDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const currentUserId = getCurrentUserId();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [demo, setDemo] = useState(null);
  const [canApprove, setCanApprove] = useState(false);

  const [stockItemList, setStockItemList] = useState([]);
  const [fieldOfficers, setFieldOfficers] = useState([]);

  const [form, setForm] = useState({});
  const [items, setItems] = useState([]);
  // CHANGED (Package G): demo_request_customers.id -> { product row key -> qty string }
  const [itemAlloc, setItemAlloc] = useState({});
  const [fieldDetails, setFieldDetails] = useState({}); // demo_request_customers.id -> field & farmer details
  const [farmImageFile, setFarmImageFile] = useState(null);
  const [consentDocFile, setConsentDocFile] = useState(null);

  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectRemarks, setRejectRemarks] = useState("");

  // NEW (stock-ledger): stock issue at final approval + controlled adjustment afterwards
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [godownList, setGodownList] = useState([]);
  // CHANGED (Package G): one godown / batch / quantity line per product row
  //   demo_item_id -> { godownId, batchNo ("" | NO_BATCH | batch), batches, available, baseQty }
  const [issueItems, setIssueItems] = useState([]); // stock_issue.items of the demo being approved
  const [issueLines, setIssueLines] = useState({});
  const [adjustItem, setAdjustItem] = useState(null); // product row whose issued quantity is adjusted
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [adjustQty, setAdjustQty] = useState("");
  const [adjustReason, setAdjustReason] = useState("");
  const [adjusting, setAdjusting] = useState(false);

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const loadAll = async () => {
    setLoading(true);
    try {
      await Promise.all([loadDemo(), loadStockItems(), loadFieldOfficers()]);
    } finally {
      setLoading(false);
    }
  };

  const loadDemo = async () => {
    const res = await API.get(API_ENDPOINTS.get_demo_request_details(id));
    const data = res?.data?.data;
    setDemo(data);
    setCanApprove(!!res?.data?.can_approve);
    // demo-level fields only (field & farmer details now live on each customer)
    setForm({
      demo_type: data.demo_type || "",
      is_distributor_sponsored: !!data.is_distributor_sponsored,
      followup_reminder_date: toDateInput(data.followup_reminder_date),
      field_officer_id: data.field_officer_id || "",
      narration: data.narration || "",
    });
    const firstItemId = data.items && data.items.length ? data.items[0].id : null;
    const loadedItems = (data.items || []).map((i) => ({
      _k: `i${i.id}`,
      demo_item_id: i.id,
      issued: !!i.stock_issued_at,
      // NEW (22 Dec 2026): a product with results keeps its stock item and cannot be removed
      has_results: (data.results || []).some((r) => Number(r.demo_item_id ?? firstItemId) === Number(i.id)),
      stock_item_id: i.stock_item_id,
      item_name: i.item_name,
      // CHANGED (22 Dec 2026): the crop of this product's results (its stock item's crop, or the crop
      // chosen for it at Result 2 when the stock item has none)
      crop_name: i.result_crop_name || i.crop_name || "",
      crop_id: i.crop_id ?? null, // each product's own crop
      qty: i.qty,
      unit: i.unit,
      rate: i.rate,
      is_free_sample: i.is_free_sample,
      amount: i.amount,
    }));
    setItems(loadedItems);
    // NEW (Package G): each customer's quantity of each product
    setItemAlloc(
      Object.fromEntries((data.customers || []).map((c) => [
        c.id,
        Object.fromEntries(loadedItems.map((it) => {
          const a = (c.item_allocations || []).find((x) => Number(x.demo_item_id) === Number(it.demo_item_id));
          return [it._k, a && a.allocated_qty !== null && a.allocated_qty !== undefined ? a.allocated_qty : ""];
        })),
      ]))
    );
    setFieldDetails(
      Object.fromEntries(
        (data.customers || []).map((c) => [
          c.id,
          {
            village: c.village || "",
            district: c.district || "",
            land_area: c.land_area ?? "",
            land_unit: c.land_unit || "",
            soil_type: c.soil_type || "",
            irrigation_type: c.irrigation_type || "",
            sowing_date: toDateInput(c.sowing_date),
            expected_result_date: toDateInput(c.expected_result_date),
          },
        ])
      )
    );
    return data;
  };

  const loadStockItems = async () => {
    const res = await API.get(API_ENDPOINTS.GET_STOCK_ITEM_DROPDOWN);
    setStockItemList(res?.data?.data || []);
  };

  const loadFieldOfficers = async () => {
    const res = await API.get(API_ENDPOINTS.get_demo_field_officers);
    setFieldOfficers(res?.data?.data || []);
  };

  const customers = demo?.customers || [];
  const isOwner = demo?.created_by === currentUserId;
  const canEdit = useMemo(() => {
    if (!demo) return false;
    if (canApprove) return !["REJECTED", "COMPLETED"].includes(demo.status);
    return isOwner && demo.status === "PENDING_APPROVAL";
  }, [demo, canApprove, isOwner]);

  // ── item helpers ──
  const recalcItem = (item) => {
    const qty = Number(item.qty) || 0;
    const rate = Number(item.rate) || 0;
    const free = item.is_free_sample === true || Number(item.is_free_sample) === 1;
    return { ...item, amount: free ? 0 : +(qty * rate).toFixed(2) };
  };

  const handleItemSelect = (index, stockItemId) => {
    const stock = stockItemList.find((s) => String(s.id) === String(stockItemId));
    setItems((prev) => {
      const updated = [...prev];
      // CHANGED (Package G): the row keeps its key / demo_item_id, so its customer quantities stay
      const keep = { _k: updated[index]._k, demo_item_id: updated[index].demo_item_id, issued: updated[index].issued };
      updated[index] = recalcItem({
        ...(stockItemId ? updated[index] : { ...makeEmptyDemoItem(), ...keep }),
        stock_item_id: stockItemId,
        item_name: stock ? (stock.name || stock.item_name) : "",
        crop_name: stock ? (stock.crop_name || "") : "",
        crop_id: stock ? (stock.crop_id ?? null) : null,
        unit: stock?.unit_name || stock?.base_unit_name || stock?.unit || updated[index].unit,
      });
      return updated;
    });
  };

  // NEW (Package G): add / remove product rows
  // CHANGED (21 Dec 2026): every row offers ALL stock items, whatever their crop (or no crop); only an
  // item already chosen in another row is left out. Each product keeps its own crop (Crop column);
  // the demo's crop is the first product's crop.
  const stockIssued = !!demo?.stock_issue?.issued;
  const itemOptionsFor = (index) => {
    const usedElsewhere = new Set(items.filter((it, i) => i !== index && it.stock_item_id).map((it) => String(it.stock_item_id)));
    return stockItemList.filter((s) => String(s.id) === String(items[index]?.stock_item_id) || !usedElsewhere.has(String(s.id)));
  };
  // shown in a row's list when every stock item is already added in the other rows
  const noItemsText = (index) => (stockItemList.length && !itemOptionsFor(index).length ? "All stock items are already added to this demo" : null);
  const addItemRow = () => setItems((prev) => [...prev, makeEmptyDemoItem()]);
  const removeItemRow = (index) => {
    const it = items[index];
    if (!it || it.issued || items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
    setItemAlloc((prev) => Object.fromEntries(Object.entries(prev).map(([cid, m]) => {
      const { [it._k]: _drop, ...rest } = m || {};
      return [cid, rest];
    })));
  };

  const handleItemChange = (index, field, value) => {
    setItems((prev) => {
      const updated = [...prev];
      updated[index] = recalcItem({ ...updated[index], [field]: value });
      return updated;
    });
  };

  const itemsTotal = useMemo(
    () => +(items.reduce((sum, i) => sum + (Number(i.amount) || 0), 0)).toFixed(2),
    [items]
  );

  // ── allocation helpers ──
  // CHANGED (Package G): every product has its own customer quantities and its own limit
  const allocOf = (customerId, it) => itemAlloc[customerId]?.[it._k] ?? "";
  const setAllocOf = (customerId, it, value) =>
    setItemAlloc((p) => ({ ...p, [customerId]: { ...(p[customerId] || {}), [it._k]: value } }));
  const allocatedFor = (it) => +(customers.reduce((s, c) => s + (Number(allocOf(c.id, it)) || 0), 0)).toFixed(2);
  const customerTotal = (c) => +(items.reduce((s, it) => s + (Number(allocOf(c.id, it)) || 0), 0)).toFixed(2);
  const overItems = items.filter((it) => allocatedFor(it) > (Number(it.qty) || 0) + 0.0001);
  const overAllocated = overItems.length > 0;

  // ── per-customer field detail helpers ──
  const setFD = (customerId, key, value) =>
    setFieldDetails((p) => ({
      ...p,
      [customerId]: { ...(p[customerId] || EMPTY_FIELD_DETAILS), [key]: value },
    }));

  const copyDetailsFromFirst = (customerId) => {
    const first = customers[0];
    if (!first || first.id === customerId) return;
    setFieldDetails((p) => ({
      ...p,
      [customerId]: { ...(p[first.id] || EMPTY_FIELD_DETAILS) },
    }));
  };

  // ── results grouped per customer ──
  const resultsByCustomer = useMemo(() => {
    const map = new Map();
    (demo?.results || []).forEach((r) => {
      const k = r.demo_request_customer_id;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(r);
    });
    return map;
  }, [demo]);

  const removedGroups = useMemo(() => {
    const activeIds = new Set(customers.map((c) => c.id));
    return [...resultsByCustomer.entries()].filter(([cid]) => !activeIds.has(cid));
  }, [resultsByCustomer, customers]);

  const doneCount = customers.filter((c) => c.result_status === "COMPLETED").length;

  // ── build multipart payload for the existing updateDemo endpoint ──
  const buildFormData = () => {
    const fd = new FormData();
    Object.entries(form).forEach(([key, value]) => {
      if (key === "is_distributor_sponsored") { fd.append(key, value ? "1" : "0"); return; }
      fd.append(key, value ?? "");
    });

    // CHANGED (Package G): every product row (demo_item_id keeps the row and its quantities)
    const validItems = items.filter((i) => i.stock_item_id && Number(i.qty) > 0);
    if (validItems.length) {
      fd.append("products", JSON.stringify(validItems.map((it) => ({
        ...(it.demo_item_id ? { demo_item_id: it.demo_item_id } : {}),
        stock_item_id: it.stock_item_id,
        item_name: it.item_name,
        qty: Number(it.qty),
        unit: it.unit,
        rate: Number(it.rate) || 0,
        is_free_sample: it.is_free_sample === true || Number(it.is_free_sample) === 1 ? 1 : 0,
      }))));
    }

    // per-customer quantity of each product + field & farmer details
    if (customers.length) {
      const allocationPayload = customers.map((c) => ({
        id: c.id,
        items: validItems.map((it) => {
          const q = allocOf(c.id, it);
          return {
            ...(it.demo_item_id ? { demo_item_id: it.demo_item_id } : { stock_item_id: Number(it.stock_item_id) }),
            allocated_qty: blankQty(q) ? null : Number(q),
          };
        }),
        field_details: fieldDetails[c.id] || EMPTY_FIELD_DETAILS,
      }));
      fd.append("allocations", JSON.stringify(allocationPayload));
    }

    if (farmImageFile) fd.append("farm_image", farmImageFile);
    if (consentDocFile) fd.append("consent_doc", consentDocFile);
    return fd;
  };

  // CHANGED (stock-ledger): confirmNegative = true after the user accepts the negative-stock
  // warning (an approved demo whose allocation grows issues the extra quantity)
  const saveChanges = async (confirmNegative) => {
    // NEW (Package G): every saved row needs a product and a quantity (an empty row is not saved)
    const incomplete = items.find((it) => (it.demo_item_id || it.stock_item_id) && !(it.stock_item_id && Number(it.qty) > 0));
    if (incomplete) {
      toast({ title: "Select the product and enter its quantity in every product row", status: "warning", duration: 3500, isClosable: true });
      return false;
    }
    if (!items.some((it) => it.stock_item_id && Number(it.qty) > 0)) {
      toast({ title: "Add at least one product", status: "warning", duration: 3000, isClosable: true });
      return false;
    }
    if (overAllocated) {
      const it = overItems[0];
      toast({
        title: `Allocated quantity of ${it.item_name || "a product"} is more than its demo quantity`,
        description: `Allocated ${allocatedFor(it)} / ${Number(it.qty) || 0} ${it.unit || ""}`,
        status: "warning", duration: 3500, isClosable: true,
      });
      return false;
    }
    setSaving(true);
    try {
      // demo details + product + per-customer quantities and field details
      const fd = buildFormData();
      if (confirmNegative === true) fd.append("confirm_negative_stock", "1");
      const res = await API.put(API_ENDPOINTS.update_demo_request(id), fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      toast({ title: "Demo request updated", status: "success", duration: 2500, isClosable: true });
      // NEW (stock-ledger): the issued stock followed the allocation change
      const adj = res?.data?.stock_adjustment;
      if (adj && (adj.items || []).length) {
        // CHANGED (Package G): one line per product whose issued stock moved
        toast({
          title: "Issued stock adjusted",
          description: adj.items.map((x) => `${x.item_name ? `${x.item_name}: ` : ""}${x.before} → ${x.after} ${x.unit || ""} (${x.difference > 0 ? "+" : ""}${x.difference})`).join(" | "),
          status: "info", duration: 5000, isClosable: true,
        });
      } else if (adj && adj.difference) {
        toast({
          title: "Issued stock adjusted",
          description: `${adj.before} → ${adj.after} ${adj.unit || ""} (${adj.difference > 0 ? "+" : ""}${adj.difference})`,
          status: "info", duration: 4000, isClosable: true,
        });
      }
      const fresh = await loadDemo();
      return fresh || true;
    } catch (err) {
      if (isNegativeConfirm(err)) {
        setSaving(false);
        if (window.confirm(`This change will make stock negative:\n\n${negativeLines(err.response.data.stock_warnings)}\n\nSave anyway?`)) {
          return saveChanges(true);
        }
        return false;
      }
      toast({
        title: "Update failed",
        description: err?.response?.data?.message || "Something went wrong",
        status: "error", duration: 3000, isClosable: true,
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const refreshBellCount = () => window.dispatchEvent(new Event("demo-count-refresh"));

  // Save edits first, then approve — per the required flow.
  // CHANGED (stock-ledger): approving deducts the demo stock, so the approver first picks the
  // godown (and batch), and for older demos not in the base unit enters the base-unit quantity.
  const handleApprove = async () => {
    setApproving(true);
    try {
      const saved = await saveChanges();
      if (!saved) return;
      const fresh = saved === true ? demo : saved;
      if (!godownList.length) setGodownList((await fetchGodownList()) || []);
      // CHANGED (Package G): one line per product row
      const list = fresh?.stock_issue?.items || [];
      setIssueItems(list);
      setIssueLines(Object.fromEntries(list.map((it) => [it.demo_item_id, {
        godownId: "", batchNo: "", batches: [], available: null,
        baseQty: it.quantity_in_base_unit ? String(it.allocated_total ?? "") : "",
      }])));
      setApproveModalOpen(true);
    } finally {
      setApproving(false);
    }
  };

  const setLine = (demoItemId, patch) =>
    setIssueLines((p) => ({ ...p, [demoItemId]: { ...(p[demoItemId] || {}), ...patch } }));

  const onIssueGodownChange = async (it, godownId) => {
    setLine(it.demo_item_id, { godownId, batchNo: "", batches: [], available: null });
    if (!godownId) return;
    if (it.maintain_in_batches) {
      setLine(it.demo_item_id, { batches: (await fetchBatches(it.stock_item_id, godownId, { includeNegative: true })) || [] });
    } else {
      setLine(it.demo_item_id, { available: Number(await fetchAvailableStock({ itemId: it.stock_item_id, godownId })) || 0 });
    }
  };

  // NO_BATCH = issue without a batch: the stock shown is the godown's total of the item
  const onIssueBatchChange = async (it, batchNo) => {
    const line = issueLines[it.demo_item_id] || {};
    setLine(it.demo_item_id, { batchNo, available: null });
    if (batchNo === NO_BATCH) {
      setLine(it.demo_item_id, { available: Number(await fetchAvailableStock({ itemId: it.stock_item_id, godownId: line.godownId })) || 0 });
      return;
    }
    const b = (line.batches || []).find((x) => x.batch_no === batchNo);
    setLine(it.demo_item_id, { available: b ? Number(b.qty || 0) : null });
  };

  const confirmApprove = async (confirmNegative) => {
    for (const it of issueItems) {
      const line = issueLines[it.demo_item_id] || {};
      if (!line.godownId) {
        toast({ title: `Select the godown for ${it.item_name}`, status: "warning", duration: 3000, isClosable: true });
        return;
      }
      if (it.maintain_in_batches && !line.batchNo) {
        toast({ title: `Select the batch (or "No Batch") for ${it.item_name}`, status: "warning", duration: 3000, isClosable: true });
        return;
      }
      if (!it.quantity_in_base_unit && !(Number(line.baseQty) > 0)) {
        toast({ title: `${it.item_name}: enter the quantity in ${it.base_unit || "the base unit"}`, status: "warning", duration: 3000, isClosable: true });
        return;
      }
    }
    setApproving(true);
    try {
      const body = {
        items: issueItems.map((it) => {
          const line = issueLines[it.demo_item_id] || {};
          const noBatch = line.batchNo === NO_BATCH || !line.batchNo;
          return {
            demo_item_id: it.demo_item_id,
            godown_id: Number(line.godownId),
            batch_no: noBatch ? null : line.batchNo,
            ...(line.batchNo === NO_BATCH ? { no_batch: 1 } : {}),
            ...(it.quantity_in_base_unit ? {} : { base_qty: Number(line.baseQty) }),
          };
        }),
        ...(confirmNegative === true ? { confirm_negative_stock: 1 } : {}),
      };
      await API.post(API_ENDPOINTS.approve_demo_request(id), body);
      toast({ title: "Demo request approved", description: "Demo stock issued", status: "success", duration: 3000, isClosable: true });
      setApproveModalOpen(false);
      refreshBellCount();
      navigate(-1);
    } catch (err) {
      if (isNegativeConfirm(err)) {
        setApproving(false);
        if (window.confirm(`Approving this demo will make stock negative:\n\n${negativeLines(err.response.data.stock_warnings)}\n\nApprove anyway?`)) {
          await confirmApprove(true);
        }
        return;
      }
      toast({
        title: "Approval failed",
        description: err?.response?.data?.message || "Something went wrong",
        status: "error", duration: 3000, isClosable: true,
      });
    } finally {
      setApproving(false);
    }
  };

  // NEW (stock-ledger): older demos (quantity not in the base unit) — change the issued quantity
  // CHANGED (Package G): per product row
  const openAdjust = (it) => {
    setAdjustItem(it);
    setAdjustQty(String(it?.issued_qty ?? ""));
    setAdjustReason("");
    setAdjustModalOpen(true);
  };

  const confirmAdjust = async (confirmNegative) => {
    if (!(Number(adjustQty) >= 0) || adjustQty === "") {
      toast({ title: "Enter the revised issued quantity", status: "warning", duration: 3000, isClosable: true });
      return;
    }
    if (adjustReason.trim().length < 3) {
      toast({ title: "Enter the reason for the change", status: "warning", duration: 3000, isClosable: true });
      return;
    }
    setAdjusting(true);
    try {
      const res = await API.post(API_ENDPOINTS.demo_stock_adjustment(id), {
        ...(adjustItem?.demo_item_id ? { demo_item_id: adjustItem.demo_item_id } : {}),
        issued_qty: Number(adjustQty),
        reason: adjustReason.trim(),
        ...(confirmNegative === true ? { confirm_negative_stock: 1 } : {}),
      });
      const a = res?.data?.stock_adjustment;
      toast({
        title: res?.data?.message || "Issued stock adjusted",
        description: a ? `${a.before} → ${a.after} ${a.unit || ""}` : undefined,
        status: "success", duration: 3000, isClosable: true,
      });
      setAdjustModalOpen(false);
      await loadDemo();
    } catch (err) {
      if (isNegativeConfirm(err)) {
        setAdjusting(false);
        if (window.confirm(`This change will make stock negative:\n\n${negativeLines(err.response.data.stock_warnings)}\n\nSave anyway?`)) {
          await confirmAdjust(true);
        }
        return;
      }
      toast({ title: err?.response?.data?.message || "Adjustment failed", status: "error", duration: 4000, isClosable: true });
    } finally {
      setAdjusting(false);
    }
  };

  const openRejectModal = () => { setRejectRemarks(""); setRejectModalOpen(true); };

  const confirmReject = async () => {
    if (!rejectRemarks.trim()) {
      toast({ title: "Rejection reason is required", status: "warning", duration: 2500, isClosable: true });
      return;
    }
    setRejecting(true);
    try {
      const saved = await saveChanges();
      if (!saved) return;
      await API.post(API_ENDPOINTS.reject_demo_request(id), { remarks: rejectRemarks });
      toast({ title: "Demo request rejected", status: "info", duration: 3000, isClosable: true });
      setRejectModalOpen(false);
      refreshBellCount();
      navigate(-1);
    } catch (err) {
      toast({
        title: "Rejection failed",
        description: err?.response?.data?.message || "Something went wrong",
        status: "error", duration: 3000, isClosable: true,
      });
    } finally {
      setRejecting(false);
    }
  };

  if (loading || !demo) return <Center h="60vh"><Spinner size="xl" color="var(--chakra-colors-dktx-h4f9190)" /></Center>;

  return (
    <Box>
      {/* Header */}
      <Box {...sectionStyle}>
        <Box {...sectionHeaderStyle}>
          <HStack justifyContent="space-between">
            <Text fontWeight="500" fontSize="sm">{demo.demo_no}</Text>
            <Badge colorScheme={STATUS_COLOR[demo.status] || "gray"} fontSize="11px" px={3} py={1} borderRadius="full">
              {demo.status}
            </Badge>
          </HStack>
        </Box>
        <Grid templateColumns={{ base: "1fr", md: "repeat(4,1fr)" }} gap={4} p={4}>
          <Box><Text fontSize="11px" color="var(--chakra-colors-dktx-h555555)" fontWeight="600">Created By</Text><Text fontSize="12px">{demo.created_by_name}</Text></Box>
          <Box><Text fontSize="11px" color="var(--chakra-colors-dktx-h555555)" fontWeight="600">Created At</Text><Text fontSize="12px">{new Date(demo.created_at).toLocaleString()}</Text></Box>
          <Box><Text fontSize="11px" color="var(--chakra-colors-dktx-h555555)" fontWeight="600">Approved By</Text><Text fontSize="12px">{demo.approved_by_name || "—"}</Text></Box>
          <Box><Text fontSize="11px" color="var(--chakra-colors-dktx-h555555)" fontWeight="600">Customers Completed</Text><Text fontSize="12px">{doneCount} / {customers.length}</Text></Box>
        </Grid>
        {demo.status === "REJECTED" && demo.rejection_reason && (
          <Box px={4} pb={3}>
            <Text fontSize="12px" color="var(--chakra-colors-tx-red-600)"><b>Rejection reason:</b> {demo.rejection_reason}</Text>
          </Box>
        )}
      </Box>

      {/* NEW (stock-ledger): demo stock issued at final approval, with every change */}
      {/* CHANGED (Package G): one line per product (godown, batch or "No batch", quantity) */}
      {demo.stock_issue?.issued && (
        <Box {...sectionStyle}>
          <Box {...sectionHeaderStyle}>
            <HStack justifyContent="space-between">
              <Text fontWeight="500" fontSize="sm">Demo Stock</Text>
              <Text fontSize="11px">Issued in total: {demo.stock_issue.issued_qty} {demo.stock_issue.base_unit}</Text>
            </HStack>
          </Box>
          <Box px={4} pt={3} overflowX="auto">
            <Table size="sm" data-testid="issued-stock-table">
              <Thead><Tr><Th>Product</Th><Th isNumeric>Issued</Th><Th>Godown</Th><Th>Batch</Th><Th isNumeric>Requested</Th><Th /></Tr></Thead>
              <Tbody>
                {(demo.stock_issue.items || []).map((it) => (
                  <Tr key={it.demo_item_id}>
                    <Td fontSize="12px">{it.item_name}</Td>
                    <Td fontSize="12px" isNumeric>{it.issued ? `${it.issued_qty} ${it.base_unit || ""}` : "—"}</Td>
                    <Td fontSize="12px">{it.godown_name || it.godown_id || "—"}</Td>
                    <Td fontSize="12px">{it.issued ? (it.batch_no || <Text as="span" color="gray.500">No batch</Text>) : "—"}</Td>
                    <Td fontSize="12px" isNumeric>{it.requested_qty} {it.requested_unit}</Td>
                    <Td>
                      {canApprove && it.issued && !it.quantity_in_base_unit && (
                        <Button size="xs" colorScheme="teal" variant="outline" onClick={() => openAdjust(it)}>Adjust issued quantity</Button>
                      )}
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
          {!demo.stock_issue.quantity_in_base_unit && (
            <Text px={4} pt={2} fontSize="11px" color="var(--chakra-colors-tx-orange-700)">
              A product of this demo was requested in a unit other than the item's unit.
              Allocation changes of that product do not move stock automatically — use "Adjust issued quantity".
            </Text>
          )}
          {(demo.stock_issue.movements || []).length > 0 && (
            <Box px={4} py={4} overflowX="auto">
              <Table size="sm">
                <Thead><Tr><Th>#</Th><Th>Product</Th><Th>Movement</Th><Th isNumeric>Qty</Th><Th isNumeric>Before</Th><Th isNumeric>After</Th><Th>Godown / Batch</Th><Th>Reason</Th><Th>By</Th><Th>Date</Th></Tr></Thead>
                <Tbody>
                  {demo.stock_issue.movements.map((m) => (
                    <Tr key={m.seq}>
                      <Td fontSize="12px">{m.seq}</Td>
                      <Td fontSize="12px">{m.item_name || "—"}</Td>
                      <Td fontSize="12px">{m.movement}</Td>
                      <Td fontSize="12px" isNumeric>{m.qty}</Td>
                      <Td fontSize="12px" isNumeric>{m.issued_total_before}</Td>
                      <Td fontSize="12px" isNumeric>{m.issued_total_after}</Td>
                      <Td fontSize="12px">{m.godown_name || m.godown_id || "—"} / {m.batch_no || "No batch"}</Td>
                      <Td fontSize="12px">{m.reason || "—"}</Td>
                      <Td fontSize="12px">{m.created_by_name || "—"}</Td>
                      <Td fontSize="12px">{m.created_at ? new Date(m.created_at).toLocaleString() : ""}</Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </Box>
          )}
        </Box>
      )}

      {/* Demo Details (demo-level only) */}
      <Box {...sectionStyle}>
        <Box {...sectionHeaderStyle}><Text fontWeight="500" fontSize="sm">Demo Details</Text></Box>
        <Grid templateColumns={{ base: "1fr", md: "repeat(3,1fr)" }} gap={4} p={4}>
          <GridItem>
            <Text {...labelStyle}>Demo Type</Text>
            <Select {...(canEdit ? inputStyle : readonlyInputStyle)} isDisabled={!canEdit}
              value={form.demo_type} onChange={(e) => setForm((p) => ({ ...p, demo_type: e.target.value }))}>
              {DEMO_TYPES.map((t) => <option key={t} value={t}>{t.replaceAll("_", " ")}</option>)}
            </Select>
          </GridItem>
          <GridItem>
            {/* CHANGED (22 Dec 2026): no separate Demo Crop — each product uses its own crop for its results */}
            <Text {...labelStyle}>{(demo.items || []).length > 1 ? "Crops (per product)" : "Crop"}</Text>
            <Input {...readonlyInputStyle} readOnly data-testid="demo-crops"
              value={[...new Set((demo.items || []).map((i) => i.result_crop_name).filter(Boolean))].join(", ") || demo.crop_name || "—"} />
          </GridItem>
          <GridItem>
            <Text {...labelStyle}>Field Officer</Text>
            <Select {...(canEdit ? inputStyle : readonlyInputStyle)} isDisabled={!canEdit}
              value={form.field_officer_id} onChange={(e) => setForm((p) => ({ ...p, field_officer_id: e.target.value }))}>
              <option value="">-- Select --</option>
              {fieldOfficers.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </Select>
          </GridItem>
          <GridItem>
            <Flex align="center" gap={2} mt={6}>
              <Checkbox isChecked={form.is_distributor_sponsored} isDisabled={!canEdit} colorScheme="teal"
                onChange={(e) => setForm((p) => ({ ...p, is_distributor_sponsored: e.target.checked }))} />
              <Text fontSize="12px" color="var(--chakra-colors-dktx-h494949)">Distributor Sponsored</Text>
            </Flex>
          </GridItem>
          <GridItem>
            <Text {...labelStyle}>Follow-up Reminder</Text>
            <Input {...(canEdit ? inputStyle : readonlyInputStyle)} isReadOnly={!canEdit} type="date"
              value={form.followup_reminder_date} onChange={(e) => setForm((p) => ({ ...p, followup_reminder_date: e.target.value }))} />
          </GridItem>
          <GridItem colSpan={{ base: 1, md: 3 }}>
            <Text {...labelStyle}>Narration</Text>
            <Textarea rows={2} fontSize="12px" isReadOnly={!canEdit} borderColor="dkbd.hc8d0d8" bg={canEdit ? "var(--chakra-colors-surface-card)" : "var(--chakra-colors-dkbg-hf0f4f0)"}
              value={form.narration} onChange={(e) => setForm((p) => ({ ...p, narration: e.target.value }))} />
          </GridItem>
        </Grid>
      </Box>

      {/* Demo Product */}
      {/* CHANGED (Package G): several products (any crop, each shows its own), each with its own quantity */}
      <Box {...sectionStyle}>
        <Box {...sectionHeaderStyle}>
          <HStack justifyContent="space-between">
            <Text fontWeight="500" fontSize="sm">Demo Products</Text>
            <Text fontSize="11px">{items.length} product(s)</Text>
          </HStack>
        </Box>
        <Box overflowX="auto">
          <Table size="sm" variant="simple" data-testid="demo-products-table">
            <Thead bg="gray.50">
              <Tr>
                <Th {...thStyle} w="30px">#</Th>
                <Th {...thStyle} minW="190px">Stock Item</Th>
                <Th {...thStyle} minW="120px">Crop</Th>
                <Th {...thStyle} minW="80px">Qty</Th>
                <Th {...thStyle} minW="70px">Unit</Th>
                <Th {...thStyle} minW="90px">Rate</Th>
                <Th {...thStyle} minW="90px">Free Sample</Th>
                <Th {...thStyle} minW="100px">Amount</Th>
                <Th {...thStyle} minW="120px" textAlign="right">Allocated / Remaining</Th>
                {canEdit && <Th {...thStyle} w="40px" />}
              </Tr>
            </Thead>
            <Tbody>
              {items.map((item, index) => {
                const allocated = allocatedFor(item);
                const over = allocated > (Number(item.qty) || 0) + 0.0001;
                const lockProduct = !canEdit || item.issued || stockIssued || item.has_results;
                return (
                  <Tr key={item._k} bg={index % 2 === 0 ? "var(--chakra-colors-surface-card)" : "var(--chakra-colors-dkbg-hf7faf8)"} data-testid={`product-row-${index}`}>
                    <Td {...tdStyle}><Text fontSize="11px" color="#888" textAlign="center">{index + 1}</Text></Td>
                    <Td {...tdStyle}>
                      {!lockProduct ? (
                        <SearchableSelect {...inputStyle} value={item.stock_item_id} onChange={(e) => handleItemSelect(index, e.target.value)} data-testid={`product-select-${index}`}>
                          <option value="">-- Select Item --</option>
                          {itemOptionsFor(index).map((s) => <option key={s.id} value={s.id}>{s.name || s.item_name}</option>)}
                          {noItemsText(index) && <option value="" disabled>{noItemsText(index)}</option>}
                        </SearchableSelect>
                      ) : <Text fontSize="12px">{item.item_name}</Text>}
                    </Td>
                    <Td {...tdStyle}><Input {...readonlyInputStyle} readOnly value={item.crop_name || "—"} /></Td>
                    <Td {...tdStyle}>
                      <Input {...(canEdit ? inputStyle : readonlyInputStyle)} isReadOnly={!canEdit} type="number" min={0}
                        value={item.qty} onChange={(e) => handleItemChange(index, "qty", e.target.value)} textAlign="right" data-testid={`product-qty-${index}`} />
                    </Td>
                    <Td {...tdStyle}><Input {...readonlyInputStyle} value={item.unit} readOnly textAlign="center" /></Td>
                    <Td {...tdStyle}>
                      <Input {...(canEdit ? inputStyle : readonlyInputStyle)} isReadOnly={!canEdit} type="number" min={0}
                        value={item.rate} onChange={(e) => handleItemChange(index, "rate", e.target.value)} textAlign="right" />
                    </Td>
                    <Td {...tdStyle} textAlign="center">
                      <Checkbox isChecked={!!item.is_free_sample} isDisabled={!canEdit} colorScheme="teal"
                        onChange={(e) => handleItemChange(index, "is_free_sample", e.target.checked ? 1 : 0)} />
                    </Td>
                    <Td {...tdStyle}><Input {...readonlyInputStyle} value={Number(item.amount).toFixed(2)} readOnly textAlign="right" /></Td>
                    <Td {...tdStyle}>
                      <Text fontSize="12px" textAlign="right" color={over ? "var(--chakra-colors-tx-red-600)" : "var(--chakra-colors-dktx-h494949)"} fontWeight={over ? "700" : "400"} data-testid={`product-alloc-${index}`}>
                        {allocated} / {+((Number(item.qty) || 0) - allocated).toFixed(2)}
                      </Text>
                    </Td>
                    {canEdit && (
                      <Td {...tdStyle} textAlign="center">
                        {!item.issued && !stockIssued && !item.has_results && items.length > 1 && (
                          <Button size="xs" variant="ghost" colorScheme="red" onClick={() => removeItemRow(index)}
                            aria-label={`Remove product ${index + 1}`} data-testid={`product-remove-${index}`}>✕</Button>
                        )}
                      </Td>
                    )}
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </Box>
        <Flex justify="space-between" align="center" px={4} py={2} borderTop="1px solid var(--chakra-colors-dkbd-he0e8e2)">
          {canEdit && !stockIssued ? (
            <Button size="sm" variant="outline" colorScheme="teal" onClick={addItemRow} data-testid="add-product">+ Add Product</Button>
          ) : (
            <Text fontSize="11px" color="#888">{stockIssued ? "Stock is issued: products can no longer be added or removed." : ""}</Text>
          )}
          <Text fontSize="12px" fontWeight="700" color="var(--chakra-colors-dktx-h494949)">Total: ₹{itemsTotal.toFixed(2)}</Text>
        </Flex>
      </Box>

      {/* Customers & Allocation */}
      {/* CHANGED (Package G): one quantity per customer per product */}
      <Box {...sectionStyle}>
        <Box {...sectionHeaderStyle}>
          <HStack justifyContent="space-between">
            <Text fontWeight="500" fontSize="sm">Customers &amp; Allocation</Text>
            <Text fontSize="11px">{customers.length} customer(s)</Text>
          </HStack>
        </Box>
        {customers.length === 0 ? (
          <Text p={4} fontSize="12px" color="#888">No customers are mapped to this demo.</Text>
        ) : (
          <>
            <Box overflowX="auto">
              <Table size="sm" variant="simple" data-testid="allocation-table">
                <Thead bg="gray.50">
                  <Tr>
                    <Th {...thStyle} w="30px">#</Th>
                    <Th {...thStyle} minW="180px">Customer</Th>
                    <Th {...thStyle} minW="100px">Type</Th>
                    <Th {...thStyle} minW="150px">Under</Th>
                    {items.map((it, i) => (
                      <Th key={it._k} {...thStyle} minW="120px" textAlign="right">
                        {it.item_name || `Product ${i + 1}`} ({it.unit || "—"})
                      </Th>
                    ))}
                    {items.length > 1 && <Th {...thStyle} minW="80px" textAlign="right">Total</Th>}
                    <Th {...thStyle} minW="80px">Results</Th>
                    <Th {...thStyle} minW="110px">Status</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {customers.map((c, index) => (
                    <Tr key={c.id} bg={index % 2 === 0 ? "var(--chakra-colors-surface-card)" : "var(--chakra-colors-dkbg-hf7faf8)"}>
                      <Td {...tdStyle}><Text fontSize="11px" color="#888" textAlign="center">{index + 1}</Text></Td>
                      <Td {...tdStyle}>
                        <Text fontSize="12px" fontWeight="600">{c.party_name}</Text>
                        {c.party_firm_name && <Text fontSize="11px" color="#888">{c.party_firm_name}</Text>}
                      </Td>
                      <Td {...tdStyle}><Badge colorScheme={PARTY_COLOR[c.party_type] || "gray"}>{c.party_type}</Badge></Td>
                      <Td {...tdStyle}><Text fontSize="12px">{c.parent_name || "—"}</Text></Td>
                      {items.map((it, i) => (
                        <Td key={it._k} {...tdStyle}>
                          {canEdit ? (
                            <Input {...inputStyle} type="number" min={0} step="any" textAlign="right"
                              value={allocOf(c.id, it)} data-testid={`alloc-${index}-${i}`}
                              onChange={(e) => setAllocOf(c.id, it, e.target.value)} />
                          ) : (
                            <Text fontSize="12px" textAlign="right">{blankQty(allocOf(c.id, it)) ? "—" : allocOf(c.id, it)}</Text>
                          )}
                        </Td>
                      ))}
                      {items.length > 1 && <Td {...tdStyle}><Text fontSize="12px" textAlign="right" fontWeight="600">{customerTotal(c)}</Text></Td>}
                      {/* CHANGED (22 Dec 2026): progress per product when the customer has several */}
                      <Td {...tdStyle} data-testid={`results-${index}`}>
                        {(c.product_progress || []).filter((p) => p.applicable).length > 1
                          ? (c.product_progress || []).filter((p) => p.applicable).map((p) => (
                            <Text key={p.demo_item_id} fontSize="11px" whiteSpace="nowrap">{p.item_name}: {p.results_count} / {demo.max_results}</Text>
                          ))
                          : <Text fontSize="12px">{c.results_count || 0} / {demo.max_results}</Text>}
                      </Td>
                      <Td {...tdStyle}>
                        <Badge colorScheme={CUSTOMER_STATUS_COLOR[c.result_status] || "gray"}>
                          {(c.result_status || "PENDING").replaceAll("_", " ")}
                        </Badge>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </Box>
            <Box px={4} py={2} borderTop="1px solid var(--chakra-colors-dkbd-he0e8e2)" data-testid="allocation-footer">
              {items.map((it, i) => {
                const allocated = allocatedFor(it);
                const over = allocated > (Number(it.qty) || 0) + 0.0001;
                return (
                  <Flex key={it._k} justify="flex-end" gap={4}>
                    {items.length > 1 && <Text fontSize="12px" color="var(--chakra-colors-dktx-h494949)">{it.item_name || `Product ${i + 1}`}:</Text>}
                    <Text fontSize="12px" fontWeight="700" color={over ? "var(--chakra-colors-tx-red-600)" : "var(--chakra-colors-dktx-h494949)"}>
                      Allocated: {allocated} / {Number(it.qty) || 0} {it.unit}
                    </Text>
                    <Text fontSize="12px" fontWeight="700" color="var(--chakra-colors-dktx-h494949)">
                      Remaining: {+((Number(it.qty) || 0) - allocated).toFixed(2)}
                    </Text>
                  </Flex>
                );
              })}
            </Box>
          </>
        )}
      </Box>

      {/* Field & Farmer Details — one block per customer */}
      <Box {...sectionStyle}>
        <Box {...sectionHeaderStyle}>
          <HStack justifyContent="space-between">
            <Text fontWeight="500" fontSize="sm">Field &amp; Farmer Details (Customer-wise)</Text>
            <Text fontSize="11px">{customers.length} customer(s)</Text>
          </HStack>
        </Box>
        <Box p={4}>
          {customers.length === 0 ? (
            <Text fontSize="12px" color="#888">No customers are mapped to this demo.</Text>
          ) : (
            customers.map((c, index) => {
              const fd = fieldDetails[c.id] || EMPTY_FIELD_DETAILS;
              const fieldStyle = canEdit ? inputStyle : readonlyInputStyle;
              return (
                <Box key={c.id} border="1px solid var(--chakra-colors-dkbd-he0e8e2)" borderRadius="6px" p={3} mb={3} bg="dkbg.hfbfdfb">
                  <HStack justify="space-between" mb={3} flexWrap="wrap">
                    <HStack flexWrap="wrap">
                      <Text fontSize="13px" fontWeight="700" color="var(--chakra-colors-dktx-h237086)">{c.party_name}</Text>
                      <Badge colorScheme={PARTY_COLOR[c.party_type] || "gray"}>{c.party_type}</Badge>
                      {c.parent_name && <Text fontSize="11px" color="#888">under {c.parent_name}</Text>}
                    </HStack>
                    {canEdit && index > 0 && (
                      <Button size="xs" variant="outline" colorScheme="teal" onClick={() => copyDetailsFromFirst(c.id)}>
                        Copy from first customer
                      </Button>
                    )}
                  </HStack>

                  <Grid templateColumns={{ base: "1fr", md: "repeat(4,1fr)" }} gap={4}>
                    <GridItem>
                      <Text {...labelStyle}>Village / Area</Text>
                      <Input {...fieldStyle} isReadOnly={!canEdit}
                        value={fd.village} onChange={(e) => setFD(c.id, "village", e.target.value)} />
                    </GridItem>
                    <GridItem>
                      <Text {...labelStyle}>District</Text>
                      <Input {...fieldStyle} isReadOnly={!canEdit}
                        value={fd.district} onChange={(e) => setFD(c.id, "district", e.target.value)} />
                    </GridItem>
                    <GridItem>
                      <Text {...labelStyle}>Land Area</Text>
                      <HStack>
                        <Input {...fieldStyle} isReadOnly={!canEdit} type="number" min={0} step="any"
                          value={fd.land_area} onChange={(e) => setFD(c.id, "land_area", e.target.value)} />
                        <Input {...fieldStyle} isReadOnly={!canEdit} maxW="90px" placeholder="unit"
                          value={fd.land_unit} onChange={(e) => setFD(c.id, "land_unit", e.target.value)} />
                      </HStack>
                    </GridItem>
                    <GridItem>
                      <Text {...labelStyle}>Soil Type</Text>
                      <Select {...fieldStyle} isDisabled={!canEdit}
                        value={fd.soil_type} onChange={(e) => setFD(c.id, "soil_type", e.target.value)}>
                        <option value="">-- Select --</option>
                        {SOIL_TYPES.map((s) => <option key={s} value={s}>{s.replaceAll("_", " ")}</option>)}
                      </Select>
                    </GridItem>
                    <GridItem>
                      <Text {...labelStyle}>Irrigation</Text>
                      <Select {...fieldStyle} isDisabled={!canEdit}
                        value={fd.irrigation_type} onChange={(e) => setFD(c.id, "irrigation_type", e.target.value)}>
                        <option value="">-- Select --</option>
                        {IRRIGATION.map((s) => <option key={s} value={s}>{s}</option>)}
                      </Select>
                    </GridItem>
                    <GridItem>
                      <Text {...labelStyle}>Sowing Date</Text>
                      <Input {...fieldStyle} isReadOnly={!canEdit} type="date"
                        value={fd.sowing_date} onChange={(e) => setFD(c.id, "sowing_date", e.target.value)} />
                    </GridItem>
                    <GridItem>
                      <Text {...labelStyle}>Expected Result Date</Text>
                      <Input {...fieldStyle} isReadOnly={!canEdit} type="date"
                        value={fd.expected_result_date} onChange={(e) => setFD(c.id, "expected_result_date", e.target.value)} />
                    </GridItem>
                  </Grid>
                </Box>
              );
            })
          )}
        </Box>
      </Box>

      {/* Proofs */}
      <Box {...sectionStyle} p={4}>
        <Box {...sectionHeaderStyle} mx={-4} mt={-4} mb={4}><Text fontWeight="500" fontSize="sm">Proof Documents</Text></Box>
        <Grid templateColumns={{ base: "1fr", md: "repeat(2,1fr)" }} gap={4}>
          {["FARM_IMAGE", "CONSENT_DOC"].map((type) => {
            const existing = (demo.proofs || []).find((p) => p.proof_type === type);
            const setFile = type === "FARM_IMAGE" ? setFarmImageFile : setConsentDocFile;
            const fieldName = type === "FARM_IMAGE" ? "farm_image" : "consent_doc";
            const chosenFile = type === "FARM_IMAGE" ? farmImageFile : consentDocFile;
            return (
              <Box key={type}>
                <Text {...labelStyle}>{type === "FARM_IMAGE" ? "Farm Image" : "Consent Document"}</Text>
                {existing?.file_url && !chosenFile && (
                  <Image src={existing.file_url} alt={type} maxH="140px" borderRadius="6px" border="1px solid var(--chakra-colors-dkbd-hd0d7de)" mb={2} />
                )}
                {canEdit && (
                  <Input {...inputStyle} type="file" accept="image/*,application/pdf" name={fieldName}
                    onChange={(e) => setFile(e.target.files[0])} />
                )}
              </Box>
            );
          })}
        </Grid>
      </Box>

      {/* Employee results, grouped by customer */}
      {(customers.length > 0 || (demo.results || []).length > 0) && (
        <Box {...sectionStyle}>
          <Box {...sectionHeaderStyle}>
            <HStack justifyContent="space-between">
              <Text fontWeight="500" fontSize="sm">Employee Results</Text>
              <HStack>
                <Text fontSize="11px">{(demo.results || []).length} result(s) uploaded</Text>
                {/* NEW (22 Dec 2026): view and enter results product by product */}
                <Button size="xs" variant="outline" colorScheme="whiteAlpha" color="white" data-testid="open-results"
                  onClick={() => navigate(`/product-demo/demo-results/${demo.id}`)}>
                  {["APPROVED", "IN_PROGRESS"].includes(demo.status) ? "View / enter results" : "View results"}
                </Button>
              </HStack>
            </HStack>
          </Box>
          <Box p={4}>
            {customers.map((c) => {
              const list = resultsByCustomer.get(c.id) || [];
              // CHANGED (22 Dec 2026): grouped per product (each with its own progress and crop)
              const firstId = (demo.items || [])[0]?.id;
              const prods = (c.product_progress || []).filter((p) => p.applicable || list.some((r) => Number(r.demo_item_id ?? firstId) === Number(p.demo_item_id)));
              const several = prods.length > 1;
              return (
                <Box key={c.id} mb={4} data-testid={`results-customer-${c.id}`}>
                  <HStack mb={2} flexWrap="wrap">
                    <Text fontSize="13px" fontWeight="700" color="var(--chakra-colors-dktx-h237086)">{c.party_name}</Text>
                    <Badge colorScheme={PARTY_COLOR[c.party_type] || "gray"}>{c.party_type}</Badge>
                    {!several && <Text fontSize="11px" color="#888">{c.results_count || 0} / {demo.max_results} results</Text>}
                  </HStack>
                  {list.length === 0 && !several
                    ? <Text fontSize="12px" color="#888">No results uploaded yet.</Text>
                    : several
                      ? prods.map((p) => {
                        const mine = list.filter((r) => Number(r.demo_item_id ?? firstId) === Number(p.demo_item_id));
                        return (
                          <Box key={p.demo_item_id} pl={3} mb={3} borderLeft="3px solid var(--chakra-colors-dkbd-hcfe3e0)" data-testid={`results-product-${c.id}-${p.demo_item_id}`}>
                            <Text fontSize="12px" fontWeight="700" mb={1}>
                              {p.item_name}{p.crop_name ? ` · ${p.crop_name}` : " · no crop yet"} — {p.results_count} / {demo.max_results} results
                            </Text>
                            {mine.length === 0
                              ? <Text fontSize="12px" color="#888">No results uploaded yet.</Text>
                              : mine.map((r) => <ResultCard key={r.id} r={r} />)}
                          </Box>
                        );
                      })
                      : list.map((r) => <ResultCard key={r.id} r={r} />)}
                </Box>
              );
            })}
            {removedGroups.map(([cid, list]) => (
              <Box key={cid} mb={4}>
                <HStack mb={2}>
                  <Text fontSize="13px" fontWeight="700" color="var(--chakra-colors-dktx-ha05a00)">{list[0]?.customer_name || `Customer #${cid}`}</Text>
                  <Badge colorScheme="orange">Removed from demo</Badge>
                </HStack>
                {list.map((r) => <ResultCard key={r.id} r={r} />)}
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* Activity Log */}
      <Box {...sectionStyle}>
        <Box {...sectionHeaderStyle}><Text fontWeight="500" fontSize="sm">Activity Log</Text></Box>
        <Box p={4}>
          {(demo.activity || []).map((a) => (
            <Text key={a.id} fontSize="12px" color="var(--chakra-colors-dktx-h555555)" mb={1}>
              <b>{a.action}</b> by {a.acted_by_name} — {new Date(a.created_at).toLocaleString()}
              {a.remarks ? ` (${a.remarks})` : ""}
            </Text>
          ))}
        </Box>
      </Box>

      {/* Footer actions */}
      {canEdit && (
        <Flex justify="flex-end" gap={3} mt={2} mb={4}>
          <Button variant="outline" colorScheme="teal" px={8} borderRadius="12px" isLoading={saving} onClick={() => saveChanges()} fontSize="14px">
            Save Changes
          </Button>
          {canApprove && demo.status === "PENDING_APPROVAL" && (
            <>
              <Button colorScheme="red" variant="outline" px={8} borderRadius="12px" onClick={openRejectModal} fontSize="14px">
                Reject
              </Button>
              <Button bg="#237086" color="white" _hover={{ bg: "#1B5A6B" }} px={10} borderRadius="12px"
                isLoading={approving} loadingText="Approving..." onClick={handleApprove} fontSize="14px" fontWeight="500">
                Approve
              </Button>
            </>
          )}
        </Flex>
      )}

      {/* NEW (stock-ledger): approve = issue the demo stock */}
      {/* CHANGED (Package G): godown and batch (or "No Batch") for every product */}
      <Modal isOpen={approveModalOpen} onClose={() => setApproveModalOpen(false)} isCentered size="2xl" scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent borderRadius="12px">
          <ModalHeader bg="#237086" color="white" borderTopRadius="12px" fontSize="md">Approve &amp; issue demo stock</ModalHeader>
          <ModalCloseButton color="white" />
          <ModalBody py={4}>
            <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)" mb={3}>
              Approving deducts each product's allocated quantity from the godown (and batch) you choose for it.
              "No Batch" issues the stock from the godown without a batch.
            </Text>
            {issueItems.map((it, i) => {
              const line = issueLines[it.demo_item_id] || {};
              const qtyToIssue = it.quantity_in_base_unit ? Number(it.allocated_total || 0) : Number(line.baseQty || 0);
              return (
                <Box key={it.demo_item_id} border="1px solid var(--chakra-colors-dkbd-he0e8e2)" borderRadius="8px" p={3} mb={3} data-testid={`issue-line-${i}`}>
                  <HStack justify="space-between" mb={2} flexWrap="wrap">
                    <Text fontSize="13px" fontWeight="700" color="var(--chakra-colors-dktx-h237086)">{it.item_name}</Text>
                    <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)">
                      Requested {it.requested_qty} {it.requested_unit} · allocated {it.allocated_total} {it.requested_unit}
                    </Text>
                  </HStack>
                  <Grid templateColumns={{ base: "1fr", md: it.maintain_in_batches ? "1fr 1fr" : "1fr" }} gap={3}>
                    <Box>
                      <Text {...labelStyle}>Godown <Text as="span" color="red.500">*</Text></Text>
                      <Select size="sm" value={line.godownId || ""} onChange={(e) => onIssueGodownChange(it, e.target.value)} data-testid={`issue-godown-${i}`}>
                        <option value="">-- Select godown --</option>
                        {godownList.map((g) => <option key={g.id} value={g.id}>{g.godown_name}</option>)}
                      </Select>
                    </Box>
                    {it.maintain_in_batches && (
                      <Box>
                        <Text {...labelStyle}>Batch <Text as="span" color="red.500">*</Text></Text>
                        <Select size="sm" value={line.batchNo || ""} onChange={(e) => onIssueBatchChange(it, e.target.value)}
                          isDisabled={!line.godownId} data-testid={`issue-batch-${i}`}>
                          <option value="">-- Select batch --</option>
                          <option value={NO_BATCH}>No Batch</option>
                          {(line.batches || []).map((b) => <option key={b.batch_no} value={b.batch_no}>{b.batch_no} ({b.qty})</option>)}
                        </Select>
                      </Box>
                    )}
                  </Grid>
                  {line.available !== null && line.available !== undefined && (
                    <Text fontSize="12px" mt={2} color={line.available < qtyToIssue ? "var(--chakra-colors-tx-red-600)" : "var(--chakra-colors-tx-green-700)"} data-testid={`issue-available-${i}`}>
                      {line.batchNo === NO_BATCH ? "Godown stock (all batches)" : "Current stock here"}: {line.available} {it.base_unit}
                    </Text>
                  )}
                  {it.quantity_in_base_unit ? (
                    <Text fontSize="13px" mt={2}>Quantity to issue: <b>{it.allocated_total} {it.base_unit}</b> (allocated total)</Text>
                  ) : (
                    <Box mt={2}>
                      <Text {...labelStyle}>Quantity in {it.base_unit || "base unit"} <Text as="span" color="red.500">*</Text></Text>
                      <Input size="sm" type="number" min="0" value={line.baseQty || ""} onChange={(e) => setLine(it.demo_item_id, { baseQty: e.target.value })} />
                      <Text fontSize="11px" color="var(--chakra-colors-tx-orange-700)" mt={1}>
                        This older demo was requested as {it.requested_qty} {it.requested_unit}. Enter the same quantity in {it.base_unit}.
                      </Text>
                    </Box>
                  )}
                </Box>
              );
            })}
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={() => setApproveModalOpen(false)}>Cancel</Button>
            <Button bg="#237086" color="white" _hover={{ bg: "#1B5A6B" }} isLoading={approving} onClick={() => confirmApprove()} data-testid="confirm-approve">Approve</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* NEW (stock-ledger): change the issued quantity of an older demo */}
      <Modal isOpen={adjustModalOpen} onClose={() => setAdjustModalOpen(false)} isCentered>
        <ModalOverlay />
        <ModalContent borderRadius="12px">
          <ModalHeader fontSize="md">Adjust issued demo stock{adjustItem?.item_name ? ` — ${adjustItem.item_name}` : ""}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Text fontSize="12px" mb={3}>Currently issued: {adjustItem?.issued_qty} {adjustItem?.base_unit}. Only the difference is posted to stock.</Text>
            <Text {...labelStyle}>Revised issued quantity ({adjustItem?.base_unit})</Text>
            <Input size="sm" type="number" min="0" mb={3} value={adjustQty} onChange={(e) => setAdjustQty(e.target.value)} />
            <Text {...labelStyle}>Reason <Text as="span" color="red.500">*</Text></Text>
            <Textarea rows={2} fontSize="12px" value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} />
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={() => setAdjustModalOpen(false)}>Cancel</Button>
            <Button colorScheme="teal" isLoading={adjusting} onClick={() => confirmAdjust()}>Save adjustment</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Reject modal */}
      <Modal isOpen={rejectModalOpen} onClose={() => setRejectModalOpen(false)} isCentered>
        <ModalOverlay />
        <ModalContent borderRadius="12px">
          <ModalHeader bgGradient="linear(to-r, red.500, red.400)" color="white" borderTopRadius="12px" fontSize="md">
            Reject Demo Request
          </ModalHeader>
          <ModalCloseButton color="white" />
          <ModalBody py={4}>
            <Text {...labelStyle}>Rejection Reason <Text as="span" color="red.500">*</Text></Text>
            <Textarea rows={3} fontSize="12px" value={rejectRemarks} onChange={(e) => setRejectRemarks(e.target.value)}
              placeholder="Explain why this demo request is being rejected..." />
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={() => setRejectModalOpen(false)}>Cancel</Button>
            <Button colorScheme="red" isLoading={rejecting} onClick={confirmReject}>Confirm Reject</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default ViewDemoRequestDetail;