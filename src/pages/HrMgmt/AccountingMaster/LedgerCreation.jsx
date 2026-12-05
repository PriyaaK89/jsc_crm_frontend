import React, { useEffect, useMemo, useState } from "react";
import { Box, Button, Card, CardBody, Divider, Flex, FormControl, FormLabel, Grid, GridItem, Heading, Input, Select, VStack, Switch, useToast, Breadcrumb, HStack, BreadcrumbItem, BreadcrumbLink, useDisclosure, InputGroup, InputLeftElement, Badge, InputRightElement, Tooltip, IconButton, } from "@chakra-ui/react";
import { GROUP_CONFIG } from "../AccountingMaster/LedgerGroupConfig";
import SubGroupSelect from "../../../components/Accountingmastercomponents/SubGroupSelect";
import API from "../../../services/api";
import { API_ENDPOINTS } from "../../../services/endpoints";
import { Link } from "react-router-dom";
import { GoHomeFill } from "react-icons/go";
import WhatsappMessageModal from "../../../components/models/whatsappnotification/WhatsappMessageModal";
import { FiCheckCircle } from "react-icons/fi";

const toBool = (value) => (value === "Yes" ? 1 : 0);

const defaultInterestConfig = {
  for_amount_added: "",      // "Yes"|"No"  → sent as amount_added: 0|1
  for_amount_deduct: "",     // "Yes"|"No"  → sent as amount_deducted: 0|1
  rate: "",
  rate_per: "",              // "Calendar Month" | "Calendar Year"
  rate_on: "",               // "Credit Balances Only" | "Debit Balances Only"
  applicability: "Always",   // "Always" | "Past Due Date"
  by_days: "",               // → sent as applicability_days
  grace_period: "",
  calculate_from: "Date of Applicability",
  security: "No",            // "Yes"|"No"  → sent as security_enabled: 0|1
  security_amount: "",
};


const initialFormData = {
  // Basic
  ledger_name: "",
  group_id: "",        // integer id – set by handleGroupChange
  group_under: "",     // display name – used for GROUP_CONFIG lookup only
  sub_group_id: "",    // optional sub-group of that group (account_sub_groups.id)

  employee_under: "",

  // Opening balance
  opening_date: "",
  opening_balance: "",
  balance_type: "Dr",  // "Cr"|"Dr"  (renamed from cr_dr to match backend)

  // Bill-by-bill
  maintain_bill_by_bill: "",   // Yes/No → 0/1
  default_credit_period: "",
  check_credit_days: "",       // Yes/No → 0/1  (was credit_day_during_voucher)
  credit_limit: "",            // (was specify_credit_limit)

  // Inventory
  inventory_values_affected: "",  // Yes/No → 0/1  (was inventory_values_are_affected)

  // Payroll
  use_for_payroll: "",            // Yes/No → 0/1

  // Interest top-level
  activate_interest_calculation: "",  // Yes/No → 0/1

  // Interest parameters (shared for all slabs)
  txn_by_txn_interest: "Yes",         // Yes/No → 0/1
  interest_based_on: "",

  // OD limit
  od_limit: "",

  // Tax  (gst_no is top-level in backend, NOT inside bank object)
  pan_no: "",   // (was pan_it_number)
  gst_no: "",   // (was ledgerBankAccount.gst_number – wrong location)

  // Mailing
  mailing_name: "",
  location: "",
  country: "",
  state: "",
  pincode: "",

  // Bank account → sent as bank_details object to backend
  bank_details: {
    account_holder_name: "",   // (was acc_holder_name)
    account_number: "",        // (was acc_number)
    ifsc_code: "",             // (was ifsc)
    bank_name: "",
    branch_name: "",           // (was branch)
    cheque_book_enabled: "",   // Yes/No → 0/1  (was cheque_book)
    cheque_printing_enabled: "", // Yes/No → 0/1  (was cheque_printing)
  },


  interest_configs: [
    { ...defaultInterestConfig, slab_no: 1, },
    { ...defaultInterestConfig, slab_no: 2, },
    { ...defaultInterestConfig, slab_no: 3, },
  ],

  crm_details: {
    customer_name: "", customer_dob: "",
    firm_name: "", firm_type: "", firm_email: "", firm_since: "", firm_pan: "",
    firm_aadhar: "", firm_gstn_type: "", firm_annual_turnover: "",
    expected_sale_per_year: "", other_company_detail: "",

    address: "", state: "", district: "", tehsil: "", pincode: "", landmark: "",
    branch: "", contact: "",
    responsible_person_name: "", responsible_person_address: "", responsible_person_contact: "",
    seed_licence_no: "", fert_licence_no: "", pest_licence_no: "",
    transport_name: "",
    bank_name: "", bank_acc_number: "", bank_ifsc: "", bank_branch: "",
    security_cheque_no1: "", security_cheque_no2: "",
  },

};

const EMPTY_GEO = { state_id: "", district_id: "", tehsil_id: "", village_id: "" };

// loads a geography list; clears it when `enabled` is false and ignores stale responses
const useGeoList = (endpoint, params, enabled) => {
  const [list, setList] = useState([]);
  const paramsKey = JSON.stringify(params);

  useEffect(() => {
    if (!enabled) {
      setList([]);
      return;
    }
    let ignore = false;

    API.get(endpoint, { params })
      .then((res) => {
        if (!ignore) setList(res?.data?.data || []);
      })
      .catch((err) => {
        console.error("useGeoList:", err);
        if (!ignore) setList([]);
      });

    return () => {
      ignore = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, paramsKey, enabled]);

  return list;
};

const normalizeName = (v) => String(v || "").trim().toLowerCase();

// GST "business_type" → Party Details "firm_type" option value
const mapFirmType = (businessType) => {
  const t = normalizeName(businessType);
  if (t.includes("proprietor")) return "proprietor";
  if (t.includes("partner")) return "partner";
  return "";
};

// PAN is embedded in a GSTIN (characters 3–12). Returns "" if it isn't a valid PAN.
const panFromGstin = (gstin) => {
  const g = String(gstin || "").trim().toUpperCase();
  if (g.length < 12) return "";
  const pan = g.substring(2, 12);
  return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan) ? pan : "";
};

const CreateLedger = () => {
  const toast = useToast();
  const [groups, setGroups] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [locationNames, setLocationNames] = useState([]);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState(initialFormData);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(1000);
  const [mailingAreas, setMailingAreas] = useState([]);
  const SLAB_TYPES = ["debit", "credit", "security"];

  const [createdLedgerId, setCreatedLedgerId] = useState(null);
  const [sendingWhatsapp, setSendingWhatsapp] = useState(false);
  const { isOpen: isWhatsappModalOpen, onOpen: onWhatsappModalOpen, onClose: onWhatsappModalClose, } = useDisclosure();
  const [gstStatus, setGstStatus] = useState("");
  const [gstVerifying, setGstVerifying] = useState(false);
  const [gstVerified, setGstVerified] = useState(false);

  // ---------- Geography (area mapping for collection targets) ----------
  const [geo, setGeo] = useState(EMPTY_GEO);

  const geoStates = useGeoList(API_ENDPOINTS.GEO_STATES, undefined, true);
  const geoDistricts = useGeoList(
    API_ENDPOINTS.GEO_DISTRICTS, { state_id: geo.state_id }, !!geo.state_id
  );
  const geoTehsils = useGeoList(
    API_ENDPOINTS.GEO_TEHSILS, { district_id: geo.district_id }, !!geo.district_id
  );
  const geoVillages = useGeoList(
    API_ENDPOINTS.GEO_VILLAGES, { tehsil_id: geo.tehsil_id, limit: 2000 }, !!geo.tehsil_id
  );

  // Selecting a level resets the levels below it, and keeps the old text columns
  // (crm_details.state / district / tehsil) in sync with the chosen names.
  const handleGeoChange = (e) => {
    const { name, value } = e.target;
    const nameOf = (list, nameKey) =>
      list.find((x) => String(x.id) === String(value))?.[nameKey] || "";

    setGeo((prev) => {
      if (name === "state_id") return { ...EMPTY_GEO, state_id: value };
      if (name === "district_id") return { ...prev, district_id: value, tehsil_id: "", village_id: "" };
      if (name === "tehsil_id") return { ...prev, tehsil_id: value, village_id: "" };
      return { ...prev, [name]: value };
    });

    setFormData((prev) => {
      const crm = { ...prev.crm_details };
      if (name === "state_id") {
        crm.state = nameOf(geoStates, "state_name");
        crm.district = "";
        crm.tehsil = "";
      } else if (name === "district_id") {
        crm.district = nameOf(geoDistricts, "district_name");
        crm.tehsil = "";
      } else if (name === "tehsil_id") {
        crm.tehsil = nameOf(geoTehsils, "tehsil_name");
      }
      return { ...prev, crm_details: crm };
    });
  };

  // After GST verification: pre-select state/district if the GST text matches a geo record
  const applyGstGeo = async (stateName, districtName) => {
    const state = geoStates.find((s) => normalizeName(s.state_name) === normalizeName(stateName));
    if (!state) return; // outside the configured states -> admin can pick manually

    let districtId = "";
    try {
      const res = await API.get(API_ENDPOINTS.GEO_DISTRICTS, { params: { state_id: state.id } });
      const match = (res?.data?.data || []).find(
        (d) => normalizeName(d.district_name) === normalizeName(districtName)
      );
      districtId = match ? String(match.id) : "";
    } catch (err) {
      console.error("applyGstGeo:", err);
    }

    setGeo({ state_id: String(state.id), district_id: districtId, tehsil_id: "", village_id: "" });
  };


  const toIsoDate = (ddmmyyyy) => {
    if (!ddmmyyyy || typeof ddmmyyyy !== "string") return null;
    const parts = ddmmyyyy.split("/");
    if (parts.length !== 3) return null;
    const [dd, mm, yyyy] = parts;
    if (dd.length !== 2 || mm.length !== 2 || yyyy.length !== 4) return null;
    return `${yyyy}-${mm}-${dd}`;
  };

  useEffect(() => {
    fetchGroups();
    fetchEmployees();
    fetchLocations();
  }, []);

  const fetchGroups = async () => {
    try {
      const res = await API.get(`${API_ENDPOINTS?.get_account_group_list}?page=${page}&limit=${limit}`);
      setGroups(res.data.data || []);
    } catch (err) {
      console.error("fetchGroups:", err);
    }
  };

  const fetchEmployees = async () => {
    try {
      const res = await API.get(API_ENDPOINTS?.get_user_list);
      setEmployees(res.data.data || []);
    } catch (err) {
      console.error("fetchEmployees:", err);
    }
  };

  const fetchLocations = async () => {
    try {
      const res = await API.get(API_ENDPOINTS.get_location_list);
      setLocationNames(res.data.data || []);
    } catch (err) {
      console.error("fetchLocations:", err);
    }
  };

  const handleGstVerification = async () => {
    if (!formData.gst_no) {
      toast({ description: "Enter a GST number", status: "error", duration: 2000 });
      return;
    }
    try {
      setGstVerifying(true);
      const res = await API.post(API_ENDPOINTS.Gst_verify, { gst_number: formData.gst_no });
      const data = res?.data;

      if (!data?.success) {
        toast({ description: data?.message || "GST verification failed", status: "error", duration: 2000 });
        return;
      }

      const status = (data.status || "unknown").toLowerCase();
      setGstStatus(status);            // used for the badge
      setGstVerified(!!data.isVerified); // true/false, used in payload

      const businessName = data.business_name || data.legal_name || "";
      const panNo = panFromGstin(data.gst_number || formData.gst_no);
      const addressLine = [data.address?.building, data.address?.street, data.address?.location]
        .filter(Boolean)
        .join(", ");

      // ---- auto-fill ledger basics + mailing (top-level) + Party Details (crm_details) ----
      setFormData((prev) => ({
        ...prev,

        // Ledger basics
        ledger_name: businessName || prev.ledger_name,

        // Mailing
        mailing_name: businessName || prev.mailing_name,
        state: data.address?.state || prev.state,
        pincode: data.address?.pincode || prev.pincode,
        country: "India",

        // Tax (PAN is part of the GSTIN)
        pan_no: panNo || prev.pan_no,

        // Party Details
        crm_details: {
          ...prev.crm_details,
          firm_name: businessName || prev.crm_details.firm_name,
          customer_name: data.legal_name || prev.crm_details.customer_name,
          firm_type: mapFirmType(data.business_type) || prev.crm_details.firm_type,
          firm_pan: panNo || prev.crm_details.firm_pan,
          address: addressLine || prev.crm_details.address,
          district: data.address?.district || prev.crm_details.district,
          state: data.address?.state || prev.crm_details.state,
          pincode: data.address?.pincode || prev.crm_details.pincode,
          firm_since: toIsoDate(data.reg_date) || prev.crm_details.firm_since,
        },
      }));

      await applyGstGeo(data.address?.state, data.address?.district);
      toast({
        title: "GST Verification",
        description: `GST ${status.toUpperCase()}${data.isVerified ? "" : " (not active)"}`,
        status: data.isVerified ? "success" : "warning",
        duration: 2500,
      });
    } catch (err) {
      console.error("GST verify error:", err);
      setGstStatus("error");
      setGstVerified(false);
      toast({ description: "GST verification failed", status: "error", duration: 2000 });
    } finally {
      setGstVerifying(false);
    }
  };

  const handleMailingPincodeChange = async (e) => {
    const value = e.target.value;

    setFormData((prev) => ({ ...prev, pincode: value }));

    if (value.length === 6) {
      try {
        // Auto-fill state & country
        const res = await API.get(`/getstatecity/${value}`);
        const { state } = res.data.data;
        setFormData((prev) => ({
          ...prev,
          state: state || prev.state,
          country: "India",
          location: "",   // reset location when pincode changes
        }));

        // Fetch areas for location dropdown
        const areaRes = await API.get(`/areas?pincode=${value}`);
        const areas = areaRes.data.data || [];
        setMailingAreas(areas);

      } catch (err) {
        console.error("Mailing pincode lookup failed", err);
        setMailingAreas([]);
      }
    } else {
      // Clear areas if pincode is incomplete
      setMailingAreas([]);
    }
  };

  const currentConfig = useMemo(
    () => GROUP_CONFIG[formData.group_under] || {},
    [formData.group_under]
  );


  // Generic flat-field handler
  const handleChange = (e) => {
    const { name } = e.target;
    let { value } = e.target;
    if (name === "gst_no") {
      value = String(value || "").toUpperCase().trim();
      // GSTIN changed -> previous verification no longer applies
      setGstStatus("");
      setGstVerified(false);
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Group dropdown – stores BOTH the integer id (for API) and display name (for GROUP_CONFIG)
  const handleGroupChange = (e) => {
    const selectedName = e.target.value;
    const selectedGroup = groups.find((g) => g.group_name === selectedName);
    setFormData((prev) => ({
      ...prev,
      group_under: selectedName,
      group_id: selectedGroup ? selectedGroup.id : "",
      sub_group_id: "", // a sub-group always belongs to one group
    }));
  };

  // Bank details nested object handler
  const handleBankChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      bank_details: { ...prev.bank_details, [name]: value },
    }));
  };

  // Interest slab handler
  const handleInterestConfigChange = (index, field, value) => {
    const updated = [...formData.interest_configs];
    updated[index] = { ...updated[index], [field]: value };
    setFormData((prev) => ({ ...prev, interest_configs: updated }));
  };

  // Payroll switch
  const handlePayrollSwitch = (e) => {
    setFormData((prev) => ({
      ...prev,
      use_for_payroll: e.target.checked ? "Yes" : "No",
    }));
  };

  const handleCrmChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      crm_details: {
        ...prev.crm_details,
        [name]: value,
      },
    }));
  };

  const buildPayload = () => {
    const f = formData;
    const crm = f.crm_details;
    const hasBankSection =
      currentConfig.showBankDetails || currentConfig.showBankConfig;

    // Only the first slab is sent (backend stores 1 interest_config per ledger)


    return {
      // Basic
      ledger_name: f.ledger_name.trim(),
      group_id: Number(f.group_id),
      sub_group_id: f.sub_group_id ? Number(f.sub_group_id) : null,
      employee_under: f.employee_under || null,

      // Opening balance
      opening_balance: f.opening_balance ? Number(f.opening_balance) : 0,
      balance_type: f.balance_type || "Dr",
      opening_date: f.opening_date || null,

      // Mailing
      mailing_name: f.mailing_name || null,
      location: f.location || null,
      country: f.country || null,
      state: f.state || null,
      pincode: f.pincode || null,

      // Area mapping (used for area-wise collection targets)
      geo: {
        state_id: geo.state_id ? Number(geo.state_id) : null,
        district_id: geo.district_id ? Number(geo.district_id) : null,
        tehsil_id: geo.tehsil_id ? Number(geo.tehsil_id) : null,
        village_id: geo.village_id ? Number(geo.village_id) : null,
      },

      // Tax
      pan_no: currentConfig.showPan ? (f.pan_no || null) : null,

      // GSTIN is always shown at the top of the form (optional) – always sent, not group-dependent
      gst_no: f.gst_no || null,
      gst_verified: f.gst_no && gstVerified ? 1 : 0,
      gst_status: f.gst_no ? (gstStatus || null) : null,

      // Bill-by-bill (only when section visible, else send neutral defaults)
      maintain_bill_by_bill: currentConfig.showBillByBill ? toBool(f.maintain_bill_by_bill) : 0,
      default_credit_period: currentConfig.showBillByBill ? Number(f.default_credit_period) || 0 : 0,
      check_credit_days: currentConfig.showBillByBill ? toBool(f.check_credit_days) : 0,
      credit_limit: currentConfig.showBillByBill ? Number(f.credit_limit) || 0 : 0,

      // Features
      inventory_values_affected: currentConfig.showInventory ? toBool(f.inventory_values_affected) : 0,
      use_for_payroll: currentConfig.showPayroll ? toBool(f.use_for_payroll) : 0,

      // Interest
      activate_interest_calculation: currentConfig.showInterest ? toBool(f.activate_interest_calculation) : 0,

      // OD limit
      od_limit: currentConfig.showOdLimit ? Number(f.od_limit) || 0 : 0,

      // Bank details object (undefined = not sent, backend skips insert)
      bank_details: hasBankSection
        ? {
          account_holder_name: f.bank_details.account_holder_name || null,
          account_number: f.bank_details.account_number || null,
          ifsc_code: f.bank_details.ifsc_code || null,
          bank_name: f.bank_details.bank_name || null,
          branch_name: f.bank_details.branch_name || null,
          cheque_book_enabled: currentConfig.showBankConfig
            ? toBool(f.bank_details.cheque_book_enabled) : 0,
          cheque_printing_enabled: currentConfig.showBankConfig
            ? toBool(f.bank_details.cheque_printing_enabled) : 0,
        }
        : undefined,

      // Interest config object (only sent when activated)
      interest_configs: currentConfig.showInterest && f.activate_interest_calculation === "Yes"
        ? f.interest_configs
          .map((cfg, originalIndex) => ({ cfg, originalIndex })) // capture true position BEFORE filtering
          .filter(({ cfg }) => {
            return (
              cfg.rate ||
              cfg.for_amount_added ||
              cfg.for_amount_deduct ||
              cfg.rate_per ||
              cfg.rate_on ||
              cfg.grace_period ||
              cfg.security_amount
            );
          })
          .map(({ cfg, originalIndex }) => ({   //  FIX: destructure the wrapper here
            slab_no: originalIndex + 1,
            slab_type: SLAB_TYPES[originalIndex] || null,
            calculate_transaction_by_transaction: toBool(f.txn_by_txn_interest),
            interest_based_on: f.interest_based_on || null,
            amount_added: toBool(cfg.for_amount_added),
            amount_deducted: toBool(cfg.for_amount_deduct),
            rate: Number(cfg.rate) || 0,
            rate_per: cfg.rate_per || null,
            rate_on: cfg.rate_on || null,
            applicability: cfg.applicability || null,
            applicability_days: Number(cfg.by_days) || 0,
            grace_period: Number(cfg.grace_period) || 0,
            security_enabled: toBool(cfg.security),
            security_amount: Number(cfg.security_amount) || 0,
          }))
        : [],

      crm_details: {
        customer_name: crm.customer_name || null,
        customer_dob: crm.customer_dob || null,

        firm_name: crm.firm_name || null,
        firm_type: crm.firm_type || null,
        firm_email: crm.firm_email || null,
        firm_since: crm.firm_since || null,
        firm_pan: crm.firm_pan || null,
        firm_aadhar: crm.firm_aadhar || null,
        firm_gstn_type: crm.firm_gstn_type || null,
        firm_annual_turnover: crm.firm_annual_turnover ? Number(crm.firm_annual_turnover) : null,
        expected_sale_per_year: crm.expected_sale_per_year ? Number(crm.expected_sale_per_year) : null,
        other_company_detail: crm.other_company_detail || null,

        address: crm.address || null,
        state: crm.state || null,
        district: crm.district || null,
        tehsil: crm.tehsil || null,
        pincode: crm.pincode || null,
        landmark: crm.landmark || null,

        branch: crm.branch || null,
        contact: crm.contact || null,
        responsible_person_name: crm.responsible_person_name || null,
        responsible_person_address: crm.responsible_person_address || null,
        responsible_person_contact: crm.responsible_person_contact || null,

        seed_licence_no: crm.seed_licence_no || null,
        fert_licence_no: crm.fert_licence_no || null,
        pest_licence_no: crm.pest_licence_no || null,

        transport_name: crm.transport_name || null,

        bank_name: crm.bank_name || null,
        bank_acc_number: crm.bank_acc_number || null,
        bank_ifsc: crm.bank_ifsc || null,
        bank_branch: crm.bank_branch || null,
        security_cheque_no1: crm.security_cheque_no1 || null,
        security_cheque_no2: crm.security_cheque_no2 || null,
      },
    };


  };

  // -------------------------------------------------------------------------
  // Submit
  // -------------------------------------------------------------------------
  const handleSubmit = async () => {
    if (!formData.ledger_name.trim()) {
      toast({
        title: "Ledger name is required",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }
    if (!formData.group_id) {
      toast({
        title: "Please select a group",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    // GSTIN is optional, but if entered it must be 15 characters
    if (formData.gst_no && formData.gst_no.length !== 15) {
      toast({
        title: "GSTIN must be 15 characters",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (formData.group_under === "Sundry Debtors" && !geo.tehsil_id) {
      toast({ title: "Please select State, District and Tehsil for this customer", status: "warning", duration: 3000, isClosable: true });
      return;
    }

    try {
      setLoading(true);
      const payload = buildPayload();
      // await API.post(API_ENDPOINTS.create_ledger, payload);
      const res = await API.post(API_ENDPOINTS.create_ledger, payload);

      toast({
        title: "Ledger created successfully",
        status: "success",
        duration: 3000,
        isClosable: true,

      });
      setCreatedLedgerId(res.data.ledger_id);
      onWhatsappModalOpen();          // <-- open confirmation modal now
      // Reset form to initial state after successful submission

      setFormData(initialFormData);
      setGeo(EMPTY_GEO);
      setGstStatus("");
      setGstVerified(false);

    } catch (error) {
      console.error("Create ledger error:", error);
      toast({
        title: error.response?.data?.message || "Something went wrong",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSendWhatsapp = async () => {
    if (!createdLedgerId) return;
    try {
      setSendingWhatsapp(true);
      await API.post(API_ENDPOINTS.send_ledger_whatsapp(createdLedgerId)); // see note below
      toast({ title: "WhatsApp message sent", status: "success", duration: 3000, isClosable: true });
    } catch (error) {
      console.error("Send WhatsApp error:", error);
      toast({
        title: error.response?.data?.message || "Failed to send WhatsApp message",
        status: "error", duration: 3000, isClosable: true,
      });
    } finally {
      setSendingWhatsapp(false);
      onWhatsappModalClose();
      setCreatedLedgerId(null);
    }
  };


  const yesNoOptions = (
    <>
      <option value="">Please select</option>
      <option value="Yes">Yes</option>
      <option value="No">No</option>
    </>
  );


  return (
    <>
      <WhatsappMessageModal
        isWhatsappModalOpen={isWhatsappModalOpen}
        onWhatsappModalClose={() => {
          onWhatsappModalClose();
          setCreatedLedgerId(null);
        }}
        onConfirm={handleSendWhatsapp}
        isSending={sendingWhatsapp}
      />
      <Box bg="white" mt={{ base: 2, md: 5 }} px={{ base: 3, md: 6 }} py={{ base: 3, md: 4 }} borderRadius="lg" boxShadow="md">
        <HStack justifyContent="space-between">
          <Breadcrumb color="#8B8D97" padding="10px 0px 1rem 0px" >
            <BreadcrumbItem>
              <BreadcrumbLink as={Link} to="/dashboard" >
                <GoHomeFill color="#5570F1" />
              </BreadcrumbLink>
            </BreadcrumbItem>

            <BreadcrumbItem>
              <BreadcrumbLink isCurrentPage color="#8B8D97" fontSize="13px" >
                Create Ledger
              </BreadcrumbLink>
            </BreadcrumbItem>
          </Breadcrumb>
        </HStack>
        <Heading size="md" mb={6}>
          Create Ledger
        </Heading>

        <VStack spacing={6} align="stretch">
          <Grid templateColumns="repeat(2, 1fr)" gap={4}>

            {/* GSTIN – always visible at the top, optional. Verify to auto-fill the form. */}
            <GridItem>
              <FormControl>
                <FormLabel>GSTIN/UN</FormLabel>
                <InputGroup>
                  {gstStatus && (
                    <InputLeftElement width="auto" ml={2}>
                      <Badge
                        colorScheme={
                          gstStatus === "active" ? "green"
                            : gstStatus === "suspended" ? "red"
                              : gstStatus === "cancelled" ? "orange"
                                : "gray"
                        }
                        fontSize="0.7em" px={2} py={0.5} borderRadius="full"
                      >
                        {gstStatus.toUpperCase()}
                      </Badge>
                    </InputLeftElement>
                  )}
                  <Input
                    maxLength={40}
                    name="gst_no"
                    value={formData.gst_no}
                    onChange={handleChange}
                    placeholder="Enter GSTIN to auto-fill details"
                    pl={gstStatus ? "90px" : "12px"}
                  />
                  <InputRightElement>
                    <Tooltip label="Verify GST">
                      <IconButton
                        size="sm"
                        colorScheme="blue"
                        icon={<FiCheckCircle />}
                        isLoading={gstVerifying}
                        isDisabled={!formData.gst_no || formData.gst_no.length !== 15}
                        onClick={handleGstVerification}
                        aria-label="Verify GST"
                      />
                    </Tooltip>
                  </InputRightElement>
                </InputGroup>
              </FormControl>
            </GridItem>

            <GridItem>
              <FormControl isRequired>
                <FormLabel>Ledger Name</FormLabel>
                <Input
                  maxLength={100}
                  name="ledger_name"
                  value={formData.ledger_name}
                  onChange={handleChange}
                  placeholder="Enter ledger name"
                />
              </FormControl>
            </GridItem>

            {/* Group Under – stores id for API + name for GROUP_CONFIG */}
            <GridItem>
              <FormControl isRequired>
                <FormLabel>Under (Group)</FormLabel>
                <Select
                  name="group_under"
                  value={formData.group_under}
                  onChange={handleGroupChange}
                  placeholder="Select Group Name"
                >
                  {groups.map((group) => (
                    <option key={group.id} value={group.group_name}>
                      {group.group_name}
                    </option>
                  ))}
                </Select>
              </FormControl>
            </GridItem>

            {/* Sub-group (optional) – only the sub-groups of the selected group */}
            <GridItem>
              <SubGroupSelect
                groupId={formData.group_id}
                groupName={formData.group_under}
                value={formData.sub_group_id}
                onChange={(v) => setFormData((prev) => ({ ...prev, sub_group_id: v }))}
              />
            </GridItem>

            <GridItem>
              <FormControl>
                <FormLabel>Employee Under</FormLabel>
                <Select
                  name="employee_under"
                  value={formData.employee_under}
                  onChange={handleChange}
                  placeholder="Select Employee Name"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </Select>
              </FormControl>
            </GridItem>

          </Grid>


          {currentConfig.showBillByBill && (
            <Box className="ledger_box">
              <Heading size="sm" className="ledger_heading">Bill-by-Bill Settings</Heading>
              <Grid templateColumns="repeat(2, 1fr)" gap={4} p={6}>

                <FormControl>
                  <FormLabel>Maintain balances bill-by-bill</FormLabel>
                  <Select
                    name="maintain_bill_by_bill"
                    value={formData.maintain_bill_by_bill}
                    onChange={handleChange} >
                    {yesNoOptions}
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>Default credit period (in days)</FormLabel>
                  <Input
                    type="number"
                    name="default_credit_period"
                    value={formData.default_credit_period}
                    onChange={handleChange} />
                </FormControl>

                {/* check_credit_days (was credit_day_during_voucher) */}
                <FormControl>
                  <FormLabel>Check for credit days during voucher entry</FormLabel>
                  <Select
                    name="check_credit_days"
                    value={formData.check_credit_days}
                    onChange={handleChange}
                  >
                    {yesNoOptions}
                  </Select>
                </FormControl>

                {/* credit_limit (was specify_credit_limit) */}
                <FormControl>
                  <FormLabel>Specify credit limit</FormLabel>
                  <Input
                    type="number"
                    name="credit_limit"
                    value={formData.credit_limit}
                    onChange={handleChange}
                  />
                </FormControl>

              </Grid>
            </Box>
          )}

          {/* ============================================================ */}
          {/* 3. INVENTORY                                                  */}
          {/* ============================================================ */}
          {currentConfig.showInventory && (
            <Box>
              <Divider mb={4} />
              <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                {/* inventory_values_affected (was inventory_values_are_affected) */}
                <FormControl>
                  <FormLabel>Inventory values are affected</FormLabel>
                  <Select
                    name="inventory_values_affected"
                    value={formData.inventory_values_affected}
                    onChange={handleChange}
                  >
                    {yesNoOptions}
                  </Select>
                </FormControl>
              </Grid>
            </Box>
          )}

          {/* ============================================================ */}
          {/* 4. PAYROLL                                                    */}
          {/* ============================================================ */}
          {currentConfig.showPayroll && (
            <Box>
              <Divider mb={4} />
              <FormControl display="flex" alignItems="center" gap={3}>
                <FormLabel mb="0">Use for payroll</FormLabel>
                <Switch
                  isChecked={formData.use_for_payroll === "Yes"}
                  onChange={handlePayrollSwitch}
                />
              </FormControl>
            </Box>
          )}

          {/* ============================================================ */}
          {/* 5. INTEREST                                                   */}
          {/* ============================================================ */}
          {currentConfig.showInterest && (
            <Box >
              {/* <Divider mb={4} /> */}


              <Grid templateColumns="repeat(2, 1fr)" gap={4} >

                <FormControl>
                  <FormLabel>Activate interest calculation</FormLabel>
                  <Select
                    name="activate_interest_calculation"
                    value={formData.activate_interest_calculation}
                    onChange={handleChange}
                  >
                    {yesNoOptions}
                  </Select>
                </FormControl>

                {/* OD limit – only for Bank OCC / Bank OD accounts */}
                {currentConfig.showOdLimit && (
                  <FormControl>
                    <FormLabel>Set OD limit</FormLabel>
                    <Input
                      type="number"
                      name="od_limit"
                      value={formData.od_limit}
                      onChange={handleChange}
                    />
                  </FormControl>
                )}

              </Grid>

              {/* Interest parameters – only visible when activated */}
              {formData.activate_interest_calculation === "Yes" && (
                <Box borderWidth="1px" borderRadius="lg" mt={4} className="ledger_box">
                  <Heading size="sm" mb={5} className="ledger_heading">Interest Parameters</Heading>

                  {/* txn_by_txn_interest → calculate_transaction_by_transaction */}
                  <Grid templateColumns="repeat(2, 1fr)" gap={4} p={6}>

                    <FormControl>
                      <FormLabel>Calculate Txn By Txn</FormLabel>
                      <Select
                        name="txn_by_txn_interest"
                        value={formData.txn_by_txn_interest}
                        onChange={handleChange}
                      >
                        <option value="Yes">Yes</option>
                        <option value="No">No</option>
                      </Select>
                    </FormControl>

                    <FormControl>
                      <FormLabel>Calculate interest based on</FormLabel>
                      <Select
                        name="interest_based_on"
                        value={formData.interest_based_on}
                        onChange={handleChange}
                      >
                        <option value="">Select Any One</option>
                        <option value="Bank/Reco date">Bank/Reco date</option>
                        <option value="Voucher date">Voucher date</option>
                      </Select>
                    </FormControl>

                  </Grid>

                  <Divider mb={6} />

                  {/* 3 Interest Slabs (mirrors JSP iterator) */}
                  {formData.interest_configs.map((cfg, index) => (
                    <Box
                      key={index}
                      borderWidth="1px"
                      borderRadius="md"
                      m={5}
                      mb={5} className="ledger_box"
                    >
                      <Heading size="xs" mb={4} className="ledger_heading">
                        Include transaction date for interest calculation {index + 1}
                      </Heading>

                      <Grid templateColumns="repeat(2, 1fr)" gap={4} p={6}>

                        {/* for_amount_added → amount_added (0/1) */}
                        <FormControl>
                          <FormLabel>For amount added</FormLabel>
                          <Select
                            value={cfg.for_amount_added}
                            onChange={(e) => handleInterestConfigChange(index, "for_amount_added", e.target.value)} >
                            <option value="">Select Any One</option>
                            <option value="Yes">Yes</option>
                            <option value="No">No</option>
                          </Select>
                        </FormControl>

                        {/* for_amount_deduct → amount_deducted (0/1) */}
                        <FormControl>
                          <FormLabel>For amount deducted</FormLabel>
                          <Select value={cfg.for_amount_deduct}
                            onChange={(e) => handleInterestConfigChange(index, "for_amount_deduct", e.target.value)} >
                            <option value="">Select Any One</option>
                            <option value="Yes">Yes</option>
                            <option value="No">No</option>
                          </Select>
                        </FormControl>

                        <FormControl>
                          <FormLabel>Rate %</FormLabel>
                          <Input
                            type="number"
                            step="0.01"
                            value={cfg.rate}
                            onChange={(e) =>
                              handleInterestConfigChange(index, "rate", e.target.value)
                            }
                          />
                        </FormControl>

                        {/* rate_per */}
                        <FormControl>
                          <FormLabel>Rate % per</FormLabel>
                          <Select
                            value={cfg.rate_per}
                            onChange={(e) =>
                              handleInterestConfigChange(index, "rate_per", e.target.value)
                            }
                          >
                            <option value="">Select Any One</option>
                            <option value="Calendar Month">Calendar Month</option>
                            <option value="Calendar Year">Calendar Year</option>
                          </Select>
                        </FormControl>

                        {/* rate_on */}
                        <FormControl>
                          <FormLabel>On</FormLabel>
                          <Select
                            value={cfg.rate_on}
                            onChange={(e) =>
                              handleInterestConfigChange(index, "rate_on", e.target.value)
                            }
                          >
                            <option value="">Select Any One</option>
                            <option value="Credit Balances Only">Credit Balances Only</option>
                            <option value="Debit Balances Only">Debit Balances Only</option>
                          </Select>
                        </FormControl>

                        {/* applicability */}
                        <FormControl>
                          <FormLabel>Applicability</FormLabel>
                          <Select
                            value={cfg.applicability}
                            onChange={(e) =>
                              handleInterestConfigChange(index, "applicability", e.target.value)
                            }
                          >
                            <option value="Always">Always</option>
                            <option value="Past Due Date">Past Due Date</option>
                          </Select>
                        </FormControl>

                        {/* by_days → applicability_days */}
                        <FormControl>
                          <FormLabel>By (days)</FormLabel>
                          <Input
                            type="number"
                            value={cfg.by_days}
                            onChange={(e) =>
                              handleInterestConfigChange(index, "by_days", e.target.value)
                            }
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel>Grace period (days)</FormLabel>
                          <Input
                            type="number"
                            value={cfg.grace_period}
                            onChange={(e) =>
                              handleInterestConfigChange(index, "grace_period", e.target.value)
                            }
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel>Calculate from</FormLabel>
                          <Select
                            value={cfg.calculate_from}
                            onChange={(e) =>
                              handleInterestConfigChange(index, "calculate_from", e.target.value)
                            }
                          >
                            <option value="Date of Applicability">Date of Applicability</option>
                            <option value="Due Date of invoice/Ref">Due Date of invoice/Ref</option>
                            <option value="Eff. Date of Transaction">Eff. Date of Transaction</option>
                          </Select>
                        </FormControl>

                        {/* security → security_enabled (0/1) */}
                        <FormControl>
                          <FormLabel>Security</FormLabel>
                          <Select
                            value={cfg.security}
                            onChange={(e) => handleInterestConfigChange(index, "security", e.target.value)} >
                            <option value="No">No</option>
                            <option value="Yes">Yes</option>
                          </Select>
                        </FormControl>

                        <FormControl>
                          <FormLabel>Security amount</FormLabel>
                          <Input
                            type="number"
                            value={cfg.security_amount}
                            onChange={(e) => handleInterestConfigChange(index, "security_amount", e.target.value)} />
                        </FormControl>

                      </Grid>
                    </Box>
                  ))}
                </Box>
              )}
            </Box>
          )}

          {/* ============================================================ */}
          {/* 6. BANK ACCOUNT DETAILS                                       */}
          {/* ============================================================ */}
          {currentConfig.showBankDetails && (
            <Box className="ledger_box">

              <Heading size="sm" className="ledger_heading">Bank Account Details</Heading>
              <Grid templateColumns="repeat(2, 1fr)" gap={4} p={6}>

                {/* account_holder_name (was acc_holder_name) */}
                <FormControl>
                  <FormLabel>A/C holder's name</FormLabel>
                  <Input
                    maxLength={100}
                    name="account_holder_name"
                    value={formData.bank_details.account_holder_name}
                    onChange={handleBankChange}
                  />
                </FormControl>

                {/* account_number (was acc_number) */}
                <FormControl>
                  <FormLabel>A/C no</FormLabel>
                  <Input
                    maxLength={100}
                    name="account_number"
                    value={formData.bank_details.account_number}
                    onChange={handleBankChange}
                  />
                </FormControl>

                {/* ifsc_code (was ifsc) */}
                <FormControl>
                  <FormLabel>IFSC code</FormLabel>
                  <Input
                    maxLength={100}
                    name="ifsc_code"
                    value={formData.bank_details.ifsc_code}
                    onChange={handleBankChange}
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Bank name</FormLabel>
                  <Input
                    maxLength={100}
                    name="bank_name"
                    value={formData.bank_details.bank_name}
                    onChange={handleBankChange}
                  />
                </FormControl>

                {/* branch_name (was branch) */}
                <FormControl>
                  <FormLabel>Branch</FormLabel>
                  <Input
                    maxLength={100}
                    name="branch_name"
                    value={formData.bank_details.branch_name}
                    onChange={handleBankChange}
                  />
                </FormControl>

              </Grid>
            </Box>
          )}

          {/* ============================================================ */}
          {/* 7. BANK CONFIGURATION (cheque book / printing)               */}
          {/* ============================================================ */}
          {currentConfig.showBankConfig && (
            <Box className="ledger_box">

              <Heading size="sm" className="ledger_heading">Bank Configuration</Heading>
              <Grid templateColumns="repeat(2, 1fr)" gap={4} p={6}>

                {/* cheque_book_enabled (was cheque_book, now 0/1 via toBool) */}
                <FormControl>
                  <FormLabel>Set cheque books</FormLabel>
                  <Select
                    name="cheque_book_enabled"
                    value={formData.bank_details.cheque_book_enabled}
                    onChange={handleBankChange}>
                    <option value="">Select Any One</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </Select>
                </FormControl>

                {/* cheque_printing_enabled (was cheque_printing, now 0/1 via toBool) */}
                <FormControl>
                  <FormLabel>Cheque printing</FormLabel>
                  <Select
                    name="cheque_printing_enabled"
                    value={formData.bank_details.cheque_printing_enabled}
                    onChange={handleBankChange}>
                    <option value="">Select Any One</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </Select>
                </FormControl>

              </Grid>
            </Box>
          )}



          {/* ============================================================ */}
          {/* 8. TAX REGISTRATION DETAILS (PAN only – GSTIN moved to top)   */}
          {/* ============================================================ */}
          {currentConfig.showTax && currentConfig.showPan && (
            <Box className="ledger_box">

              <Heading size="sm" className="ledger_heading">Tax Registration Details</Heading>
              <Grid templateColumns="repeat(2, 1fr)" gap={4} p={6}>

                {/* pan_no (was pan_it_number) */}
                <FormControl>
                  <FormLabel>PAN/IT No.</FormLabel>
                  <Input maxLength={40} name="pan_no"
                    value={formData.pan_no} onChange={handleChange} />
                </FormControl>

              </Grid>
            </Box>
          )}


          <Box className="ledger_box">

            <Heading size="sm" className="ledger_heading">Opening Balance</Heading>
            <Grid templateColumns="repeat(3, 1fr)" gap={4} p={6}>

              <FormControl>
                <FormLabel>Date</FormLabel>
                <Input type="date" name="opening_date"
                  value={formData.opening_date} onChange={handleChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Current balance</FormLabel>
                <Input type="number" name="opening_balance"
                  value={formData.opening_balance} onChange={handleChange} />
              </FormControl>

              {/* balance_type (was cr_dr – renamed to match backend) */}
              <FormControl>
                <FormLabel>CR / DR</FormLabel>
                <Select name="balance_type" value={formData.balance_type} onChange={handleChange} >
                  <option value="Cr">Cr</option>
                  <option value="Dr">Dr</option>
                </Select>
              </FormControl>

            </Grid>
          </Box>

          <Box className="ledger_box">
            <Heading size="sm" className="ledger_heading"> Party Details </Heading>

            <Grid templateColumns="repeat(2, 1fr)" gap={4} p={6}>

              <FormControl>
                <FormLabel>Customer Name</FormLabel>
                <Input name="customer_name" value={formData.crm_details.customer_name} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Customer DOB</FormLabel>
                <Input type="date" name="customer_dob" value={formData.crm_details.customer_dob} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Firm Name</FormLabel>
                <Input name="firm_name" value={formData.crm_details.firm_name} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Firm Type</FormLabel>
                <Select placeholder="Select Firm Type" name="firm_type"
                  value={formData.crm_details.firm_type || ""} onChange={handleCrmChange}>
                  <option value="proprietor">Proprietor</option>
                  <option value="partner">Partner</option>
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel>Firm Email</FormLabel>
                <Input type="email" name="firm_email" value={formData.crm_details.firm_email} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Firm Since</FormLabel>
                <Input type="date" name="firm_since" value={formData.crm_details.firm_since} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Firm PAN</FormLabel>
                <Input name="firm_pan" value={formData.crm_details.firm_pan} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Firm Aadhar</FormLabel>
                <Input name="firm_aadhar" value={formData.crm_details.firm_aadhar} onChange={handleCrmChange} />
              </FormControl>

              <FormControl >
                <FormLabel>GSTN Type</FormLabel>

                <Select placeholder="Select GSTN Type" name="firm_gstn_type"
                  value={formData.crm_details.firm_gstn_type || ""} onChange={handleCrmChange} >
                  <option value="Composition">Composition</option>
                  <option value="Consumer">Consumer</option>
                  <option value="Regular">Regular</option>
                  <option value="Unregistered">Unregistered</option>
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel>Annual Turnover</FormLabel>
                <Input type="number" name="firm_annual_turnover" value={formData.crm_details.firm_annual_turnover} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Expected Sale Per Year</FormLabel>
                <Input type="number" name="expected_sale_per_year" value={formData.crm_details.expected_sale_per_year} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Other Company Detail</FormLabel>
                <Input name="other_company_detail" value={formData.crm_details.other_company_detail} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Address</FormLabel>
                <Input name="address" value={formData.crm_details.address} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>State</FormLabel>
                <Select
                  name="state_id"
                  placeholder="Select state"
                  value={geo.state_id}
                  onChange={handleGeoChange}
                >
                  {geoStates.map((s) => (
                    <option key={s.id} value={s.id}>{s.state_name}</option>
                  ))}
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel>District</FormLabel>
                <Select
                  name="district_id"
                  placeholder="Select district"
                  value={geo.district_id}
                  onChange={handleGeoChange}
                  isDisabled={!geo.state_id}
                >
                  {geoDistricts.map((d) => (
                    <option key={d.id} value={d.id}>{d.district_name}</option>
                  ))}
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel>Tehsil</FormLabel>
                <Select
                  name="tehsil_id"
                  placeholder="Select tehsil"
                  value={geo.tehsil_id}
                  onChange={handleGeoChange}
                  isDisabled={!geo.district_id}
                >
                  {geoTehsils.map((t) => (
                    <option key={t.id} value={t.id}>{t.tehsil_name}</option>
                  ))}
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel>Village (optional)</FormLabel>
                <Select
                  name="village_id"
                  placeholder="Select village"
                  value={geo.village_id}
                  onChange={handleGeoChange}
                  isDisabled={!geo.tehsil_id}
                >
                  {geoVillages.map((v) => (
                    <option key={v.id} value={v.id}>{v.village_name}</option>
                  ))}
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel>Pincode</FormLabel>
                <Input name="pincode" value={formData.crm_details.pincode} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Landmark</FormLabel>
                <Input name="landmark" value={formData.crm_details.landmark} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Contact</FormLabel>
                <Input name="contact" value={formData.crm_details.contact} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Responsible Person Name</FormLabel>
                <Input name="responsible_person_name" value={formData.crm_details.responsible_person_name} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Responsible Person Contact</FormLabel>
                <Input name="responsible_person_contact" value={formData.crm_details.responsible_person_contact} onChange={handleCrmChange} />
              </FormControl>
              <FormControl>
                <FormLabel>Responsible Person Address</FormLabel>
                <Input name="responsible_person_address" value={formData.crm_details.responsible_person_address} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Seed Licence No</FormLabel>
                <Input name="seed_licence_no" value={formData.crm_details.seed_licence_no} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Fertilizer Licence No</FormLabel>
                <Input name="fert_licence_no" value={formData.crm_details.fert_licence_no} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Pesticide Licence No</FormLabel>
                <Input name="pest_licence_no" value={formData.crm_details.pest_licence_no} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Transport Name</FormLabel>
                <Input name="transport_name" value={formData.crm_details.transport_name} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>CRM Bank Name</FormLabel>
                <Input name="bank_name" value={formData.crm_details.bank_name} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>CRM Account Number</FormLabel>
                <Input name="bank_acc_number" value={formData.crm_details.bank_acc_number} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>CRM IFSC</FormLabel>
                <Input name="bank_ifsc" value={formData.crm_details.bank_ifsc} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>CRM Bank Branch</FormLabel>
                <Input name="bank_branch" value={formData.crm_details.bank_branch} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Security Cheque No 1</FormLabel>
                <Input name="security_cheque_no1" value={formData.crm_details.security_cheque_no1} onChange={handleCrmChange} />
              </FormControl>

              <FormControl>
                <FormLabel>Security Cheque No 2</FormLabel>
                <Input name="security_cheque_no2" value={formData.crm_details.security_cheque_no2} onChange={handleCrmChange} />
              </FormControl>
            </Grid>
          </Box>

          <Flex justify="end">
            <Button bg="#237086" fontWeight="500" fontSize="14px" color="white"
              _hover={{ bg: "#1B5A6B", }} px={8} borderRadius="12px"
              onClick={handleSubmit} isLoading={loading} loadingText="Creating..." >
              Create Ledger
            </Button>
          </Flex>

        </VStack>

      </Box>
    </>
  );
};

export default CreateLedger;