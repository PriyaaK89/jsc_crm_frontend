// NEW (22 Dec 2026, product-wise demo results)
// Enter Result 1 / 2 / 3 of ONE product for ONE customer from the CRM — the same fields and
// rules as the APK result flow. Everything is checked again by the backend (order, crop, fields,
// photo count, access).
import React, { useEffect, useMemo, useState } from "react";
import {
  Box, Grid, Text, Input, Select, Textarea, Button, Flex, Badge, Spinner, Center, useToast,
} from "@chakra-ui/react";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";

const MAX_PHOTOS = 3;
const OUTCOMES = [["POSITIVE", "Good"], ["NEUTRAL", "Average"], ["NEGATIVE", "Negative"]];
const SOWING_METHODS = ["DRILLING", "BROADCASTING", "TRANSPLANTING", "DIBBLING", "OTHER"];
const IRRIGATION = ["IRRIGATED", "RAINFED"];
const SOILS = ["LOAMY", "SANDY", "CLAY", "BLACK_COTTON"];
const VIGOR = ["POOR", "AVERAGE", "GOOD", "EXCELLENT"];
const DISEASE = ["NONE", "MILD", "MODERATE", "SEVERE"];
const YES_NO_MAYBE = ["YES", "NO", "MAYBE"];
const GROWTH_STAGES = ["Germination", "Vegetative", "Flowering", "Fruiting / Grain filling", "Maturity"];
const STAGE_TITLE = { 1: "Sowing & Germination", 2: "Crop Growth", 3: "Final Evaluation" };

const pretty = (v) => String(v).replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
const blank = (v) => v === undefined || v === null || String(v).trim() === "";

const labelStyle = { fontSize: "11px", color: "var(--chakra-colors-dktx-h555555)", fontWeight: "600", mb: 1 };
const inputStyle = { size: "sm", fontSize: "12px", borderColor: "var(--chakra-colors-dkbd-hc8d0d8)", bg: "var(--chakra-colors-surface-card)" };

const Field = ({ label, required, children }) => (
  <Box>
    <Text {...labelStyle}>{label}{required ? <Text as="span" color="red.500"> *</Text> : null}</Text>
    {children}
  </Box>
);

const EnumSelect = ({ value, onChange, values, labels, testId }) => (
  <Select {...inputStyle} value={value || ""} onChange={(e) => onChange(e.target.value)} data-testid={testId}>
    <option value="">-- Select --</option>
    {values.map((v) => <option key={v} value={v}>{labels ? labels[v] || pretty(v) : pretty(v)}</option>)}
  </Select>
);

const GrowthInput = ({ f, value, onChange }) => {
  const label = `${f.field_name}${f.unit ? ` (${f.unit})` : ""}`;
  let control;
  if (f.input_type === "DROPDOWN") {
    control = (
      <Select {...inputStyle} value={value || ""} onChange={(e) => onChange(e.target.value)} data-testid={`growth-${f.mapping_id}`}>
        <option value="">-- Select --</option>
        {(f.options || []).map((o) => <option key={o.option_value} value={o.option_value}>{o.option_label}</option>)}
      </Select>
    );
  } else if (f.input_type === "BOOLEAN") {
    control = (
      <Select {...inputStyle} value={value === undefined ? "" : value} onChange={(e) => onChange(e.target.value)} data-testid={`growth-${f.mapping_id}`}>
        <option value="">-- Select --</option>
        <option value="1">Yes</option>
        <option value="0">No</option>
      </Select>
    );
  } else {
    control = (
      <Input {...inputStyle} type={f.input_type === "NUMBER" ? "number" : f.input_type === "DATE" ? "date" : "text"}
        step="any" value={value ?? ""} onChange={(e) => onChange(e.target.value)} data-testid={`growth-${f.mapping_id}`} />
    );
  }
  return (
    <Field label={label} required={f.is_required}>
      {control}
      {f.help_text ? <Text fontSize="10px" color="#888" mt={1}>{f.help_text}</Text> : null}
    </Field>
  );
};

const ResultEntryForm = ({ demoId, customerId, demoItemId, resultNo, onSaved }) => {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [ctx, setCtx] = useState(null);
  const [form, setForm] = useState(null); // Result 2 / 3 form: { crop_required, crop, fields }
  const [crops, setCrops] = useState([]);
  const [cropChoice, setCropChoice] = useState("");
  const [settingCrop, setSettingCrop] = useState(false);
  const [v, setV] = useState({});
  const [growth, setGrowth] = useState({});
  const [photos, setPhotos] = useState([]);
  const [saving, setSaving] = useState(false);

  const set = (k) => (val) => setV((p) => ({ ...p, [k]: val }));

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const c = await API.get(API_ENDPOINTS.demo_result_context(demoId, customerId, demoItemId));
      const data = c?.data?.data || {};
      setCtx(data);
      const d = data.defaults || {};
      setV((p) => ({
        ...p,
        ...(resultNo === 1 ? {
          sowing_date: p.sowing_date || data.sowing_date || "",
          qty_used: p.qty_used ?? (data.allocated_qty ?? ""),
          qty_used_unit: p.qty_used_unit ?? (data.product?.unit || ""),
          field_area: p.field_area ?? (d.land_area ?? ""),
          field_area_unit: p.field_area_unit ?? (d.land_unit || "Acre"),
          soil_type: p.soil_type ?? (SOILS.includes(d.soil_type) ? d.soil_type : ""),
          irrigation_type: p.irrigation_type ?? (IRRIGATION.includes(d.irrigation_type) ? d.irrigation_type : ""),
          plant_population_unit: p.plant_population_unit ?? "plants/acre",
        } : {}),
        ...(resultNo === 3 ? {
          harvested_area_unit: p.harvested_area_unit ?? (d.land_unit || "Acre"),
          production_unit: p.production_unit ?? "Qtl",
          yield_unit: p.yield_unit ?? "Qtl/Acre",
        } : {}),
      }));
      if (resultNo === 2 || resultNo === 3) {
        const url = resultNo === 2
          ? API_ENDPOINTS.demo_growth_form(demoId, customerId, demoItemId)
          : API_ENDPOINTS.demo_final_form(demoId, customerId, demoItemId);
        const f = await API.get(url);
        const fd = f?.data?.data || {};
        setForm(fd);
        if (fd.crop_required) {
          const cl = await API.get(API_ENDPOINTS.get_crops_list);
          setCrops((cl?.data?.data || []).filter((x) => x.is_active === undefined || x.is_active === null || Number(x.is_active) === 1 || x.is_active === true));
        }
      } else {
        setForm(null);
      }
    } catch (e) {
      setError(e?.response?.data?.message || "Could not load the result form");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setV({});
    setGrowth({});
    setPhotos([]);
    setCropChoice("");
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoId, customerId, demoItemId, resultNo]);

  const fields = useMemo(() => (form && !form.crop_required ? form.fields || [] : []), [form]);

  const setProductCrop = async () => {
    if (!cropChoice) { toast({ title: "Select the crop", status: "warning", duration: 2500 }); return; }
    setSettingCrop(true);
    try {
      await API.patch(API_ENDPOINTS.demo_set_product_crop(demoId), { crop_id: Number(cropChoice), demo_item_id: demoItemId });
      await load();
    } catch (e) {
      toast({ title: e?.response?.data?.message || "Could not set the crop", status: "error", duration: 3500, isClosable: true });
    } finally {
      setSettingCrop(false);
    }
  };

  const addPhotos = (fileList) => {
    const files = Array.from(fileList || []).filter((f) => (f.type || "").startsWith("image/"));
    setPhotos((p) => [...p, ...files].slice(0, MAX_PHOTOS));
  };

  const submit = async () => {
    if (!v.outcome) { toast({ title: "Select an outcome", status: "warning", duration: 2500 }); return; }
    if (resultNo === 1 && blank(v.sowing_date)) { toast({ title: "Select the sowing date", status: "warning", duration: 2500 }); return; }
    if (resultNo === 1 && !blank(v.germination_pct) && (Number(v.germination_pct) < 0 || Number(v.germination_pct) > 100)) {
      toast({ title: "Germination % must be between 0 and 100", status: "warning", duration: 2500 }); return;
    }
    const missing = fields.find((f) => f.is_required && blank(growth[f.mapping_id]));
    if (missing) { toast({ title: `Missing required field: ${missing.field_name}`, status: "warning", duration: 2500 }); return; }

    const fd = new FormData();
    fd.append("demo_item_id", String(demoItemId));
    Object.entries(v).forEach(([k, val]) => { if (!blank(val)) fd.append(k, String(val).trim()); });
    if (resultNo === 2 || resultNo === 3) {
      const gv = fields.filter((f) => !blank(growth[f.mapping_id])).map((f) => ({ mapping_id: f.mapping_id, value: growth[f.mapping_id] }));
      fd.append("growth_values", JSON.stringify(gv));
    }
    photos.forEach((p) => fd.append("result_photos", p));

    setSaving(true);
    try {
      const res = await API.post(API_ENDPOINTS.demo_add_result(demoId, customerId, resultNo), fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast({ title: res?.data?.message || `Result ${resultNo} saved`, status: "success", duration: 2500 });
      if (onSaved) onSaved(res?.data?.data || null);
    } catch (e) {
      toast({ title: e?.response?.data?.message || "Could not save the result", status: "error", duration: 4000, isClosable: true });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Center py={8}><Spinner color="var(--chakra-colors-dktx-h4f9190)" /></Center>;
  if (error) {
    return (
      <Center py={8} flexDirection="column">
        <Text fontSize="12px" color="var(--chakra-colors-tx-red-600)" mb={2} data-testid="result-form-error">{error}</Text>
        <Button size="sm" variant="outline" onClick={load}>Retry</Button>
      </Center>
    );
  }

  const productName = ctx?.product?.item_name || "this product";

  // Result 2 / 3 of a product whose stock item has no crop: choose it first (this product only)
  if (form && form.crop_required) {
    return (
      <Box p={3} border="1px dashed var(--chakra-colors-dkbd-hc8d0d8)" borderRadius="6px" data-testid="product-crop-gate">
        <Text fontSize="12px" fontWeight="700" mb={2}>{productName} has no crop yet. Select its crop *</Text>
        <Flex gap={2} wrap="wrap">
          <Select {...inputStyle} maxW="260px" value={cropChoice} onChange={(e) => setCropChoice(e.target.value)} data-testid="product-crop-select">
            <option value="">-- Select crop --</option>
            {crops.map((c) => <option key={c.id} value={String(c.id)}>{c.crop_name}</option>)}
          </Select>
          <Button size="sm" colorScheme="teal" isLoading={settingCrop} onClick={setProductCrop} data-testid="product-crop-save">Set crop &amp; continue</Button>
        </Flex>
        <Text fontSize="10px" color="#888" mt={2}>This crop is used only for {productName}&apos;s results. Other products keep their own crops.</Text>
      </Box>
    );
  }

  return (
    <Box data-testid={`result-form-${resultNo}`}>
      <Flex gap={2} align="center" mb={3} wrap="wrap">
        <Text fontSize="13px" fontWeight="700" color="var(--chakra-colors-dktx-h237086)">Enter Result {resultNo} of 3 · {STAGE_TITLE[resultNo]}</Text>
        <Badge colorScheme="teal">{productName}</Badge>
        {form?.crop?.crop_name && <Badge colorScheme="green" data-testid="result-form-crop">Crop: {form.crop.crop_name}</Badge>}
      </Flex>

      <Grid templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }} gap={3}>
        {resultNo === 1 && (
          <>
            <Field label="Sowing Date" required><Input {...inputStyle} type="date" value={v.sowing_date || ""} onChange={(e) => set("sowing_date")(e.target.value)} data-testid="sowing-date" /></Field>
            <Field label="Visit Date"><Input {...inputStyle} type="date" value={v.result_date || ""} onChange={(e) => set("result_date")(e.target.value)} /></Field>
            <Field label={`Quantity Used (${productName})`}><Input {...inputStyle} type="number" step="any" value={v.qty_used ?? ""} onChange={(e) => set("qty_used")(e.target.value)} data-testid="qty-used" /></Field>
            <Field label="Unit"><Input {...inputStyle} value={v.qty_used_unit ?? ""} onChange={(e) => set("qty_used_unit")(e.target.value)} /></Field>
            <Field label="Sowing Method"><EnumSelect value={v.sowing_method} onChange={set("sowing_method")} values={SOWING_METHODS} /></Field>
            <Field label="Seed Treatment"><Input {...inputStyle} value={v.seed_treatment || ""} onChange={(e) => set("seed_treatment")(e.target.value)} /></Field>
            <Field label="Field / Plot Area"><Input {...inputStyle} type="number" step="any" value={v.field_area ?? ""} onChange={(e) => set("field_area")(e.target.value)} /></Field>
            <Field label="Area Unit"><Input {...inputStyle} value={v.field_area_unit ?? ""} onChange={(e) => set("field_area_unit")(e.target.value)} /></Field>
            <Field label="Irrigation Type"><EnumSelect value={v.irrigation_type} onChange={set("irrigation_type")} values={IRRIGATION} /></Field>
            <Field label="Soil Type"><EnumSelect value={v.soil_type} onChange={set("soil_type")} values={SOILS} /></Field>
            <Field label="Germination %"><Input {...inputStyle} type="number" step="any" min={0} max={100} value={v.germination_pct ?? ""} onChange={(e) => set("germination_pct")(e.target.value)} /></Field>
            <Field label="Plant Population / Stand"><Input {...inputStyle} type="number" step="any" value={v.plant_population ?? ""} onChange={(e) => set("plant_population")(e.target.value)} /></Field>
            <Field label="Population Unit"><Input {...inputStyle} value={v.plant_population_unit ?? ""} onChange={(e) => set("plant_population_unit")(e.target.value)} /></Field>
            <Field label="Early Crop Condition / Vigor"><EnumSelect value={v.early_vigor} onChange={set("early_vigor")} values={VIGOR} /></Field>
            <Field label="Disease / Pest Observation"><EnumSelect value={v.disease_pest_level} onChange={set("disease_pest_level")} values={DISEASE} /></Field>
            <Field label="Disease / Pest Notes"><Input {...inputStyle} value={v.disease_pest_notes || ""} onChange={(e) => set("disease_pest_notes")(e.target.value)} /></Field>
          </>
        )}
        {resultNo === 2 && (
          <>
            <Field label="Observation Date"><Input {...inputStyle} type="date" value={v.result_date || ""} onChange={(e) => set("result_date")(e.target.value)} /></Field>
            <Field label="Current Crop Growth / Stage">
              <Select {...inputStyle} value={v.crop_stage || ""} onChange={(e) => set("crop_stage")(e.target.value)}>
                <option value="">-- Select --</option>
                {GROWTH_STAGES.map((g) => <option key={g} value={g}>{g}</option>)}
              </Select>
            </Field>
            <Field label="Crop Condition / Vigor"><EnumSelect value={v.crop_condition} onChange={set("crop_condition")} values={VIGOR} /></Field>
          </>
        )}
        {resultNo === 3 && (
          <>
            <Field label="Final Observation Date"><Input {...inputStyle} type="date" value={v.result_date || ""} onChange={(e) => set("result_date")(e.target.value)} /></Field>
            <Field label="Harvest Date"><Input {...inputStyle} type="date" value={v.harvest_date || ""} onChange={(e) => set("harvest_date")(e.target.value)} /></Field>
            <Field label="Final Crop Condition"><EnumSelect value={v.final_crop_condition} onChange={set("final_crop_condition")} values={VIGOR} /></Field>
            <Field label="Harvested Area"><Input {...inputStyle} type="number" step="any" value={v.harvested_area ?? ""} onChange={(e) => set("harvested_area")(e.target.value)} /></Field>
            <Field label="Unit"><Input {...inputStyle} value={v.harvested_area_unit ?? ""} onChange={(e) => set("harvested_area_unit")(e.target.value)} /></Field>
            <Field label="Total Production"><Input {...inputStyle} type="number" step="any" value={v.total_production ?? ""} onChange={(e) => set("total_production")(e.target.value)} /></Field>
            <Field label="Production Unit"><Input {...inputStyle} value={v.production_unit ?? ""} onChange={(e) => set("production_unit")(e.target.value)} /></Field>
            <Field label="Yield"><Input {...inputStyle} type="number" step="any" value={v.yield_value ?? ""} onChange={(e) => set("yield_value")(e.target.value)} /></Field>
            <Field label="Yield Unit"><Input {...inputStyle} value={v.yield_unit ?? ""} onChange={(e) => set("yield_unit")(e.target.value)} /></Field>
            <Field label="Satisfaction (1–5)"><EnumSelect value={v.satisfaction_rating} onChange={set("satisfaction_rating")} values={["1", "2", "3", "4", "5"]} labels={{ 1: "1", 2: "2", 3: "3", 4: "4", 5: "5" }} /></Field>
            <Field label="Would Use Again?"><EnumSelect value={v.would_use_again} onChange={set("would_use_again")} values={YES_NO_MAYBE} /></Field>
            <Field label="Would Recommend?"><EnumSelect value={v.would_recommend} onChange={set("would_recommend")} values={YES_NO_MAYBE} /></Field>
            <Field label="Purchase Intention"><EnumSelect value={v.purchase_intention} onChange={set("purchase_intention")} values={YES_NO_MAYBE} /></Field>
            <Field label="Expected Next-Season Requirement"><Input {...inputStyle} type="number" step="any" value={v.expected_next_qty ?? ""} onChange={(e) => set("expected_next_qty")(e.target.value)} /></Field>
            <Field label="Unit"><Input {...inputStyle} value={v.expected_next_unit ?? ""} onChange={(e) => set("expected_next_unit")(e.target.value)} /></Field>
          </>
        )}
      </Grid>

      {(resultNo === 2 || resultNo === 3) && (
        <Box mt={4}>
          <Text fontSize="12px" fontWeight="700" color="var(--chakra-colors-dktx-h237086)" mb={2}>
            {resultNo === 3 ? "Final crop observations" : "Crop growth observations"}{form?.crop?.crop_name ? ` (${form.crop.crop_name})` : ""}
          </Text>
          {fields.length === 0 ? (
            <Text fontSize="12px" color="#888">No fields are configured for this crop at this stage.</Text>
          ) : (
            <Grid templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }} gap={3}>
              {fields.map((f) => (
                <GrowthInput key={f.mapping_id} f={f} value={growth[f.mapping_id]}
                  onChange={(val) => setGrowth((p) => ({ ...p, [f.mapping_id]: val }))} />
              ))}
            </Grid>
          )}
        </Box>
      )}

      {resultNo === 3 && (
        <Box mt={3}>
          <Text {...labelStyle}>Customer Feedback</Text>
          <Textarea rows={2} fontSize="12px" borderColor="dkbd.hc8d0d8" value={v.customer_feedback || ""} onChange={(e) => set("customer_feedback")(e.target.value)} />
        </Box>
      )}

      <Grid templateColumns={{ base: "1fr", md: "1fr 2fr" }} gap={3} mt={4}>
        <Field label="Outcome" required>
          <Select {...inputStyle} value={v.outcome || ""} onChange={(e) => set("outcome")(e.target.value)} data-testid="outcome">
            <option value="">-- Select --</option>
            {OUTCOMES.map(([val, lab]) => <option key={val} value={val}>{lab}</option>)}
          </Select>
        </Field>
        <Field label="Remarks">
          <Textarea rows={2} fontSize="12px" borderColor="dkbd.hc8d0d8" value={v.remarks || ""} onChange={(e) => set("remarks")(e.target.value)} />
        </Field>
      </Grid>

      <Box mt={3}>
        <Text {...labelStyle}>Photos ({photos.length}/{MAX_PHOTOS})</Text>
        <Flex gap={2} wrap="wrap" align="center">
          {photos.map((p, i) => (
            <Badge key={`${p.name}-${i}`} colorScheme="gray" cursor="pointer" title="Remove"
              onClick={() => setPhotos((list) => list.filter((_, j) => j !== i))}>{p.name} ✕</Badge>
          ))}
          {photos.length < MAX_PHOTOS && (
            <Input type="file" accept="image/*" multiple size="sm" maxW="260px" fontSize="11px" border="none" p={0}
              onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} data-testid="result-photos" />
          )}
        </Flex>
      </Box>

      <Flex justify="flex-end" mt={4}>
        <Button size="sm" bg="#237086" color="white" _hover={{ bg: "#1B5A6B" }} isLoading={saving} onClick={submit} data-testid="save-result">
          Save Result {resultNo}
        </Button>
      </Flex>
    </Box>
  );
};

export default ResultEntryForm;
