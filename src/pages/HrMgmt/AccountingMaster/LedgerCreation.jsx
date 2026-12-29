import React, { useEffect, useMemo, useState } from "react";
import {
  Box, Button, Divider, Flex, FormControl, FormLabel, FormHelperText, Grid, GridItem, Heading, Input, Select,
  VStack, Switch, useToast, Breadcrumb, HStack, BreadcrumbItem, BreadcrumbLink, useDisclosure,
  InputGroup, InputLeftElement, Badge, InputRightElement, Tooltip, IconButton, Text, Icon,
} from "@chakra-ui/react";
import { GROUP_CONFIG } from "../AccountingMaster/LedgerGroupConfig";
import SubGroupSelect from "../../../components/Accountingmastercomponents/SubGroupSelect";
import API from "../../../services/api";
import { API_ENDPOINTS } from "../../../services/endpoints";
import { Link } from "react-router-dom";
import { GoHomeFill } from "react-icons/go";
import WhatsappMessageModal from "../../../components/models/whatsappnotification/WhatsappMessageModal";
import LedgerDocumentChecklist from "../../../components/Ledger/LedgerDocumentChecklist"; // NEW (stock-ledger)
import {
  FiCheckCircle, FiBookOpen, FiLayers, FiUsers, FiPercent, FiCreditCard, FiSettings,
  FiFileText, FiDollarSign, FiBriefcase, FiShield, FiZap, FiPackage,
} from "react-icons/fi";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

const toBool = (value) => (value === "Yes" ? 1 : 0);
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

const BRAND = "#237086";
const BRAND_DARK = "#1B5A6B";

// ---------------------------------------------------------------------------
// UI helpers (presentation only)
// ---------------------------------------------------------------------------
const gridCols2 = { base: "1fr", md: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" };
const gridCols3 = { base: "1fr", md: "repeat(3, 1fr)" };

const inputStyles = {
  size: "sm",
  fontSize: "13px",
  borderRadius: "md",
  bg: "gray.50",
  borderColor: "gray.200",
  _hover: { borderColor: "var(--chakra-colors-bd-gray-300)", bg: "var(--chakra-colors-surface-card)" },
  _focus: { bg: "var(--chakra-colors-surface-card)", borderColor: BRAND, boxShadow: `0 0 0 1px ${BRAND}` },
  _focusVisible: { bg: "var(--chakra-colors-surface-card)", borderColor: BRAND, boxShadow: `0 0 0 1px ${BRAND}` },
};

const labelStyles = {
  fontSize: "12px",
  fontWeight: "600",
  color: "var(--chakra-colors-tx-gray-600)",
  mb: 1,
};

const isoToDate = (iso) => {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

// Date -> "2026-12-10"
const dateToIso = (date) => {
  if (!date) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const Field = ({ label, helper, children, ...rest }) => (
  <FormControl {...rest}>
    <FormLabel {...labelStyles}>{label}</FormLabel>
    {children}
    {helper && <FormHelperText fontSize="xs" color="gray.500">{helper}</FormHelperText>}
  </FormControl>
);

const SectionCard = ({ icon, title, subtitle, accent = BRAND, rightSlot, children }) => (
  <Box
    bg="surface.card"
    borderWidth="1px"
    borderColor="gray.100"
    borderRadius="xl"
    boxShadow="0 1px 2px rgba(16,24,40,0.06)"
    overflow="hidden"
  >
    <Flex
      align="center"
      justify="space-between"
      gap={3}
      px={{ base: 3, md: 5 }}
      py={2.5}
      borderBottomWidth="1px"
      borderColor="gray.100"
      bgGradient="linear(to-r, gray.50, white)"
    >
      <HStack spacing={3} align="center">
        <Flex
          w="30px"
          h="30px"
          align="center"
          justify="center"
          borderRadius="lg"
          bg={`${accent}1A`}
          color={accent}
          flexShrink={0}
        >
          <Icon as={icon} boxSize={4} />
        </Flex>
        <Box>
          <Heading fontSize="14px" color="var(--chakra-colors-tx-gray-800)">{title}</Heading>
          {subtitle && <Text fontSize="11px" color="gray.500">{subtitle}</Text>}
        </Box>
      </HStack>
      {rightSlot}
    </Flex>
    <Box p={{ base: 3, md: 5 }}>{children}</Box>
  </Box>
);

const SubHeading = ({ children }) => (
  <Flex align="center" gap={3} mt={1} mb={3}>
    <Text
      fontSize="11px"
      fontWeight="700"
      letterSpacing="0.08em"
      textTransform="uppercase"
      color={BRAND}
      whiteSpace="nowrap"
    >
      {children}
    </Text>
    <Box flex="1" h="1px" bg="gray.100" />
  </Flex>
);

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
    transport_name: "", transport_name_2: "", // CHANGED (stock-ledger): Transport Name 1 + 2
    bank_name: "", bank_acc_number: "", bank_ifsc: "", bank_branch: "",
    security_cheque_no1: "", security_cheque_no2: "",
  },
  document_checklist: [], // NEW (stock-ledger): documents ticked while creating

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
  if (t.includes("private limited")) return "private_limited"; // "Private Limited Company"
  if (t.includes("partner")) return "partner";                 // "Partnership", "Limited Liability Partnership"
  if (t.includes("limited")) return "limited";                 // "Public Limited Company", "Limited"
  return "";
};

// PAN is embedded in a GSTIN (characters 3–12). Returns "" if it isn't a valid PAN.
const panFromGstin = (gstin) => {
  const g = String(gstin || "").trim().toUpperCase();
  if (g.length < 12) return "";
  const pan = g.substring(2, 12);
  return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan) ? pan : "";
};

const SLAB_LABELS = {
  debit: "Debit Balances Only",
  credit: "Credit Balances Only",
  security: "Security Amount",
};

const SLAB_FIELDS = {
  debit: {
    showDays: true,
    showGrace: true,
    showSecurityToggle: false,
    showSecurityAmount: false,
    showCalculateFrom: true,
  },
  credit: {
    showDays: false,
    showGrace: false,
    showSecurityToggle: false,
    showSecurityAmount: false,
    showCalculateFrom: true,
  },
  security: {
    showDays: false,
    showGrace: false,
    showSecurityToggle: false, // Changed from true to false
    showSecurityAmount: true,
    showCalculateFrom: true,
  },
};


// UI only: accent colour per slab box
const SLAB_COLORS = {
  debit: { color: "#DC2626", scheme: "red" },
  credit: { color: "var(--chakra-colors-dktx-h16a34a)", scheme: "green" },
  security: { color: "#2563EB", scheme: "blue" },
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

  const [ifscLoading, setIfscLoading] = useState(false);

  const fetchIfscDetails = async (ifsc) => {
    try {
      setIfscLoading(true);
      const res = await API.get(API_ENDPOINTS.ifsc_lookup(ifsc));
      return res?.data?.data || null;
    } catch (err) {
      toast({
        description: err?.response?.data?.message || "Could not fetch bank details for this IFSC",
        status: "warning",
        duration: 2500,
      });
      return null;
    } finally {
      setIfscLoading(false);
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
  const handleBankChange = async (e) => {
    const { name } = e.target;
    let { value } = e.target;
    if (name === "ifsc_code") value = value.toUpperCase().trim();

    setFormData((prev) => ({
      ...prev,
      bank_details: { ...prev.bank_details, [name]: value },
    }));

    if (name === "ifsc_code" && IFSC_REGEX.test(value)) {
      const info = await fetchIfscDetails(value);
      if (!info) return;
      // ignore the response if the user has since changed the IFSC
      setFormData((prev) =>
        prev.bank_details.ifsc_code !== value
          ? prev
          : {
            ...prev,
            bank_details: {
              ...prev.bank_details,
              bank_name: info.bank_name || prev.bank_details.bank_name,
              branch_name: info.branch_name || prev.bank_details.branch_name,
            },
          }
      );
    }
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

  const handleCrmChange = async (e) => {
    const { name } = e.target;
    let { value } = e.target;
    if (name === "bank_ifsc") value = value.toUpperCase().trim();

    setFormData((prev) => ({
      ...prev,
      crm_details: { ...prev.crm_details, [name]: value },
    }));

    if (name === "bank_ifsc" && IFSC_REGEX.test(value)) {
      const info = await fetchIfscDetails(value);
      if (!info) return;
      setFormData((prev) =>
        prev.crm_details.bank_ifsc !== value
          ? prev
          : {
            ...prev,
            crm_details: {
              ...prev.crm_details,
              bank_name: info.bank_name || prev.crm_details.bank_name,
              bank_branch: info.branch_name || prev.crm_details.bank_branch,
            },
          }
      );
    }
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
          .map(({ cfg, originalIndex }) => {
            const slabType = SLAB_TYPES[originalIndex] || null;
            const fields = SLAB_FIELDS[slabType] || SLAB_FIELDS.debit;

            // anything hidden for this box is always sent as 0
            // const securityOn = fields.showSecurityToggle ? toBool(cfg.security) : 0;
            const securityOn = fields.showSecurityToggle
  ? toBool(cfg.security)
  : (slabType === "security" ? 1 : 0);

            return {
              slab_no: originalIndex + 1,
              slab_type: slabType,
              calculate_transaction_by_transaction: toBool(f.txn_by_txn_interest),
              interest_based_on: f.interest_based_on || null,
              amount_added: toBool(cfg.for_amount_added),
              amount_deducted: toBool(cfg.for_amount_deduct),
              rate: Number(cfg.rate) || 0,
              rate_per: cfg.rate_per || null,
              rate_on: cfg.rate_on || null,
              applicability: cfg.applicability || null,
              applicability_days: fields.showDays ? (Number(cfg.by_days) || 0) : 0,
              grace_period: fields.showGrace ? (Number(cfg.grace_period) || 0) : 0,
              security_enabled: securityOn,
              security_amount: fields.showSecurityAmount && securityOn ? (Number(cfg.security_amount) || 0) : 0,
            };
          })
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

        transport_name: crm.transport_name || null,       // Transport Name 1
        transport_name_2: crm.transport_name_2 || null,   // NEW (stock-ledger)

        bank_name: crm.bank_name || null,
        bank_acc_number: crm.bank_acc_number || null,
        bank_ifsc: crm.bank_ifsc || null,
        bank_branch: crm.bank_branch || null,
        security_cheque_no1: crm.security_cheque_no1 || null,
        security_cheque_no2: crm.security_cheque_no2 || null,
      },
      // NEW (stock-ledger): sent only when something was ticked (needs MANAGE_LEDGER_DOCUMENTS)
      ...(formData.document_checklist && formData.document_checklist.length
        ? { document_checklist: formData.document_checklist }
        : {}),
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
      // NEW (stock-ledger): the document ticks need the MANAGE_LEDGER_DOCUMENTS permission
      if (res?.data?.profile_extras?.skipped?.includes("document_checklist")) {
        toast({ title: "Ledger saved, but the document checklist was not saved (no permission)", status: "warning", duration: 5000, isClosable: true });
      }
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

  const gstBadgeScheme =
    gstStatus === "active" ? "green"
      : gstStatus === "suspended" ? "red"
        : gstStatus === "cancelled" ? "orange"
          : "gray";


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

      <Box mt={{ base: 2, md: 4 }} px={{ base: 2, md: 3 }} pb={2} maxW="1280px" mx="auto">

        {/* ================= PAGE HEADER ================= */}
        <Box
          bg="surface.card"
          borderRadius="xl"
          borderWidth="1px"
          borderColor="gray.100"
          boxShadow="0 1px 2px rgba(16,24,40,0.06)"
          px={{ base: 3, md: 5 }}
          py={{ base: 3, md: 4 }}
          mb={3}
          position="relative"
          overflow="hidden"
        >
          <Box position="absolute" top={0} left={0} right={0} h="4px" bgGradient={`linear(to-r, ${BRAND}, #4FB3BF)`} />
          <Breadcrumb color="#8B8D97" mb={2} fontSize="12px">
            <BreadcrumbItem>
              <BreadcrumbLink as={Link} to="/dashboard">
                <GoHomeFill color="#5570F1" />
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbItem>
              <BreadcrumbLink isCurrentPage color="#8B8D97" fontSize="13px">
                Create Ledger
              </BreadcrumbLink>
            </BreadcrumbItem>
          </Breadcrumb>

          <HStack spacing={3} align="center">
            <Flex
              w="36px"
              h="36px"
              align="center"
              justify="center"
              borderRadius="lg"
              bgGradient={`linear(to-br, ${BRAND}, #4FB3BF)`}
              color="white"
              flexShrink={0}
            >
              <Icon as={FiBookOpen} boxSize={5} />
            </Flex>
            <Box>
              <Heading fontSize="18px" color="var(--chakra-colors-tx-gray-800)">Create Ledger</Heading>
              <Text fontSize="12px" color="gray.500">
                Add a new account ledger. Verify the GSTIN first to auto-fill most of the details.
              </Text>
            </Box>
          </HStack>
        </Box>

        <VStack spacing={3} align="stretch">

          {/* ================= GSTIN QUICK START ================= */}
          <Box
            borderRadius="xl"
            borderWidth="1px"
            borderColor="teal.100"
            bgGradient="linear(to-br, var(--chakra-colors-dkbg-he6f7f3), var(--chakra-colors-surface-card))"
            px={{ base: 3, md: 5 }}
            py={3}
          >
            <Flex align="center" gap={2} mb={2}>
              <Icon as={FiZap} boxSize={4} color={BRAND} />
              <Text fontSize="13px" fontWeight="700" color="var(--chakra-colors-tx-gray-800)">Quick start with GSTIN</Text>
              <Text fontSize="11px" color="gray.500" display={{ base: "none", md: "block" }}>
                — optional, verify a 15-character GSTIN to auto-fill name, PAN, address and area
              </Text>
            </Flex>

            <Field label="GSTIN/UN" maxW={{ base: "full", md: "420px" }}>
              <InputGroup>
                {gstStatus && (
                  <InputLeftElement width="auto" ml={2} h="full">
                    <Badge
                      colorScheme={gstBadgeScheme}
                      fontSize="0.7em" px={2} py={0.5} borderRadius="full"
                    >
                      {gstStatus.toUpperCase()}
                    </Badge>
                  </InputLeftElement>
                )}
                <Input
                  {...inputStyles}
                  bg="surface.card"
                  maxLength={40}
                  name="gst_no"
                  value={formData.gst_no}
                  onChange={handleChange}
                  placeholder="Enter GSTIN to auto-fill details"
                  letterSpacing="0.04em"
                  pl={gstStatus ? "90px" : "12px"}
                />
                <InputRightElement top="-4.5px">
                  <Tooltip label="Verify GST" hasArrow>
                    <IconButton
                      size="xs"
                      borderRadius="md"
                      bg={BRAND}
                      color="white"
                      _hover={{ bg: BRAND_DARK }}
                      icon={<FiCheckCircle />}
                      isLoading={gstVerifying}
                      isDisabled={!formData.gst_no || formData.gst_no.length !== 15}
                      onClick={handleGstVerification}
                      aria-label="Verify GST"
                    />
                  </Tooltip>
                </InputRightElement>
              </InputGroup>
            </Field>
          </Box>

          {/* ================= BASIC DETAILS ================= */}
          <SectionCard
            icon={FiLayers}
            title="Basic Details"
            subtitle="Ledger name, account group and the employee responsible"
          >
            <Grid templateColumns={gridCols2} gap={3}>

              <GridItem>
                <Field label="Ledger Name" isRequired>
                  <Input
                    {...inputStyles}
                    maxLength={100}
                    name="ledger_name"
                    value={formData.ledger_name}
                    onChange={handleChange}
                    placeholder="Enter ledger name"
                  />
                </Field>
              </GridItem>

              {/* Group Under – stores id for API + name for GROUP_CONFIG */}
              <GridItem>
                <Field label="Under (Group)" isRequired>
                  <Select
                    {...inputStyles}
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
                </Field>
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
                <Field label="Employee Under">
                  <Select
                    {...inputStyles}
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
                </Field>
              </GridItem>

            </Grid>
          </SectionCard>


          {currentConfig.showBillByBill && (
            <SectionCard
              icon={FiFileText}
              title="Bill-by-Bill Settings"
              subtitle="Credit period, credit limit and voucher-entry checks"
              accent="#7C3AED"
            >
              <Grid templateColumns={gridCols2} gap={3}>

                <Field label="Maintain balances bill-by-bill">
                  <Select
                    {...inputStyles}
                    name="maintain_bill_by_bill"
                    value={formData.maintain_bill_by_bill}
                    onChange={handleChange} >
                    {yesNoOptions}
                  </Select>
                </Field>

                <Field label="Default credit period (in days)">
                  <Input
                    {...inputStyles}
                    type="number"
                    name="default_credit_period"
                    value={formData.default_credit_period}
                    onChange={handleChange} />
                </Field>

                {/* check_credit_days (was credit_day_during_voucher) */}
                <Field label="Check for credit days during voucher entry">
                  <Select
                    {...inputStyles}
                    name="check_credit_days"
                    value={formData.check_credit_days}
                    onChange={handleChange}
                  >
                    {yesNoOptions}
                  </Select>
                </Field>

                {/* credit_limit (was specify_credit_limit) */}
                <Field label="Specify credit limit">
                  <Input
                    {...inputStyles}
                    type="number"
                    name="credit_limit"
                    value={formData.credit_limit}
                    onChange={handleChange}
                  />
                </Field>

              </Grid>
            </SectionCard>
          )}

          {/* ============================================================ */}
          {/* 3. INVENTORY                                                  */}
          {/* ============================================================ */}
          {currentConfig.showInventory && (
            <SectionCard
              icon={FiPackage}
              title="Inventory"
              subtitle="Control how this ledger affects stock values"
              accent="#EA580C"
            >
              <Grid templateColumns={gridCols2} gap={3}>
                {/* inventory_values_affected (was inventory_values_are_affected) */}
                <Field label="Inventory values are affected">
                  <Select
                    {...inputStyles}
                    name="inventory_values_affected"
                    value={formData.inventory_values_affected}
                    onChange={handleChange}
                  >
                    {yesNoOptions}
                  </Select>
                </Field>
              </Grid>
            </SectionCard>
          )}

          {/* ============================================================ */}
          {/* 4. PAYROLL                                                    */}
          {/* ============================================================ */}
          {currentConfig.showPayroll && (
            <SectionCard
              icon={FiUsers}
              title="Payroll"
              subtitle="Enable this ledger for payroll processing"
              accent="#0891B2"
            >
              <Flex
                align="center"
                justify="space-between"
                borderWidth="1px"
                borderColor="gray.100"
                borderRadius="lg"
                bg="gray.50"
                px={3}
                py={2}
              >
                <Box>
                  <Text fontSize="13px" fontWeight="600" color="var(--chakra-colors-tx-gray-700)">Use for payroll</Text>
                  <Text fontSize="11px" color="gray.500">Turn on to include this ledger in payroll</Text>
                </Box>
                <Switch
                  size="md"
                  colorScheme="teal"
                  isChecked={formData.use_for_payroll === "Yes"}
                  onChange={handlePayrollSwitch}
                />
              </Flex>
            </SectionCard>
          )}

          {/* ============================================================ */}
          {/* 5. INTEREST                                                   */}
          {/* ============================================================ */}
          {currentConfig.showInterest && (
            <SectionCard
              icon={FiPercent}
              title="Interest Calculation"
              subtitle="Activate and configure interest slabs for this ledger"
              accent="#DB2777"
              rightSlot={
                formData.activate_interest_calculation === "Yes" ? (
                  <Badge colorScheme="green" borderRadius="full" px={3} py={1}>Active</Badge>
                ) : null
              }
            >
              <Grid templateColumns={gridCols2} gap={3}>

                <Field label="Activate interest calculation">
                  <Select
                    {...inputStyles}
                    name="activate_interest_calculation"
                    value={formData.activate_interest_calculation}
                    onChange={handleChange}
                  >
                    {yesNoOptions}
                  </Select>
                </Field>

                {/* OD limit – only for Bank OCC / Bank OD accounts */}
                {currentConfig.showOdLimit && (
                  <Field label="Set OD limit">
                    <Input
                      {...inputStyles}
                      type="number"
                      name="od_limit"
                      value={formData.od_limit}
                      onChange={handleChange}
                    />
                  </Field>
                )}

              </Grid>

              {/* Interest parameters – only visible when activated */}
              {formData.activate_interest_calculation === "Yes" && (
                <Box mt={6}>
                  <Divider mb={5} />
                  <SubHeading>Interest Parameters</SubHeading>

                  {/* txn_by_txn_interest → calculate_transaction_by_transaction */}
                  <Grid templateColumns={gridCols2} gap={3}>

                    <Field label="Calculate Txn By Txn">
                      <Select
                        {...inputStyles}
                        name="txn_by_txn_interest"
                        value={formData.txn_by_txn_interest}
                        onChange={handleChange}
                      >
                        <option value="Yes">Yes</option>
                        <option value="No">No</option>
                      </Select>
                    </Field>

                    <Field label="Calculate interest based on">
                      <Select
                        {...inputStyles}
                        name="interest_based_on"
                        value={formData.interest_based_on}
                        onChange={handleChange}
                      >
                        <option value="">Select Any One</option>
                        <option value="Bank/Reco date">Bank/Reco date</option>
                        <option value="Voucher date">Voucher date</option>
                      </Select>
                    </Field>

                  </Grid>

                  <SubHeading>Interest Slabs</SubHeading>

                  {/* 3 Interest Slabs: Debit Balances Only / Credit Balances Only / Security Amount */}
                  <VStack spacing={3} align="stretch">
                    {formData.interest_configs.map((cfg, index) => {
                      const slabType = SLAB_TYPES[index];
                      const fields = SLAB_FIELDS[slabType] || SLAB_FIELDS.debit;
                      const slabColor = SLAB_COLORS[slabType] || SLAB_COLORS.debit;

                      return (
                        <Box
                          key={index}
                          borderWidth="1px"
                          borderColor="gray.200"
                          borderLeftWidth="4px"
                          borderLeftColor={slabColor.color}
                          borderRadius="lg"
                          bg="surface.card"
                          overflow="hidden"
                        >
                          <Flex
                            align="center"
                            justify="space-between"
                            px={4}
                            py={2}
                            bg="gray.50"
                            borderBottomWidth="1px"
                            borderColor="gray.100"
                          >
                            <Heading size="xs" color="var(--chakra-colors-tx-gray-700)">
                              {SLAB_LABELS[slabType]}
                            </Heading>
                            <Badge colorScheme={slabColor.scheme} borderRadius="full" px={2.5}>
                              Slab {index + 1}
                            </Badge>
                          </Flex>

                          <Grid templateColumns={gridCols2} gap={3} p={{ base: 3, md: 4 }}>

                            {/* for_amount_added → amount_added (0/1) */}
                            <Field label="For amount added">
                              <Select
                                {...inputStyles}
                                value={cfg.for_amount_added}
                                onChange={(e) => handleInterestConfigChange(index, "for_amount_added", e.target.value)} >
                                <option value="">Select Any One</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                              </Select>
                            </Field>

                            {/* for_amount_deduct → amount_deducted (0/1) */}
                            <Field label="For amount deducted">
                              <Select
                                {...inputStyles}
                                value={cfg.for_amount_deduct}
                                onChange={(e) => handleInterestConfigChange(index, "for_amount_deduct", e.target.value)} >
                                <option value="">Select Any One</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                              </Select>
                            </Field>

                            <Field label="Rate %">
                              <Input
                                {...inputStyles}
                                type="number"
                                step="0.01"
                                value={cfg.rate}
                                onChange={(e) =>
                                  handleInterestConfigChange(index, "rate", e.target.value)
                                }
                              />
                            </Field>

                            {/* rate_per */}
                            <Field label="Rate % per">
                              <Select
                                {...inputStyles}
                                value={cfg.rate_per}
                                onChange={(e) =>
                                  handleInterestConfigChange(index, "rate_per", e.target.value)
                                }
                              >
                                <option value="">Select Any One</option>
                                <option value="Calendar Month">Calendar Month</option>
                                <option value="Calendar Year">Calendar Year</option>
                              </Select>
                            </Field>

                            {/* rate_on */}
                            <Field label="On">
                              <Select
                                {...inputStyles}
                                value={cfg.rate_on}
                                onChange={(e) =>
                                  handleInterestConfigChange(index, "rate_on", e.target.value)
                                }
                              >
                                <option value="">Select Any One</option>
                                <option value="Credit Balances Only">Credit Balances Only</option>
                                <option value="Debit Balances Only">Debit Balances Only</option>
                              </Select>
                            </Field>

                            {/* applicability */}
                            <Field label="Applicability">
                              <Select
                                {...inputStyles}
                                value={cfg.applicability}
                                onChange={(e) =>
                                  handleInterestConfigChange(index, "applicability", e.target.value)
                                }
                              >
                                <option value="Always">Always</option>
                                <option value="Past Due Date">Past Due Date</option>
                              </Select>
                            </Field>

                            {/* by_days → applicability_days (Debit box only) */}
                            {fields.showDays && (
                              <Field label="By (days)">
                                <Input
                                  {...inputStyles}
                                  type="number"
                                  value={cfg.by_days}
                                  onChange={(e) =>
                                    handleInterestConfigChange(index, "by_days", e.target.value)
                                  }
                                />
                              </Field>
                            )}

                            {/* grace period (Debit box only) */}
                            {fields.showGrace && (
                              <Field label="Grace period (days)">
                                <Input
                                  {...inputStyles}
                                  type="number"
                                  value={cfg.grace_period}
                                  onChange={(e) =>
                                    handleInterestConfigChange(index, "grace_period", e.target.value)
                                  }
                                />
                              </Field>
                            )}

                            {fields.showCalculateFrom && (
                              <Field label="Calculate from">
                                <Select
                                  {...inputStyles}
                                  value={cfg.calculate_from}
                                  onChange={(e) =>
                                    handleInterestConfigChange(
                                      index,
                                      "calculate_from",
                                      e.target.value
                                    )
                                  }
                                >
                                  <option value="Date of Applicability">
                                    Date of Applicability
                                  </option>

                                  <option value="Due Date of invoice/Ref">
                                    Due Date of invoice/Ref
                                  </option>

                                  <option value="Eff. Date of Transaction">
                                    Eff. Date of Transaction
                                  </option>
                                </Select>
                              </Field>
                            )}

                            {/* security → security_enabled (Debit + Security boxes) */}
                            {fields.showSecurityToggle && (
                              <Field label="Security">
                                <Select
                                  {...inputStyles}
                                  value={cfg.security}
                                  onChange={(e) => {
                                    const value = e.target.value;

                                    setFormData((prev) => {
                                      const updated = [...prev.interest_configs];

                                      updated[index] = {
                                        ...updated[index],
                                        security: value,
                                        security_amount: value === "Yes"
                                          ? updated[index].security_amount
                                          : "",
                                      };

                                      return {
                                        ...prev,
                                        interest_configs: updated,
                                      };
                                    });
                                  }}
                                >
                                  <option value="No">No</option>
                                  <option value="Yes">Yes</option>
                                </Select>
                              </Field>
                            )}

                            {/* security amount (Security Amount box only) */}
                           {/* Security amount (Security Amount box only) */}
{fields.showSecurityAmount && (
  <Field label="Security amount">
    <Input
      {...inputStyles}
      type="number"
      value={cfg.security_amount}
      onChange={(e) =>
        handleInterestConfigChange(
          index,
          "security_amount",
          e.target.value
        )
      }
    />
  </Field>
)}

                          </Grid>
                        </Box>
                      );
                    })}
                  </VStack>
                </Box>
              )}
            </SectionCard>
          )}

          {/* ============================================================ */}
          {/* 6. BANK ACCOUNT DETAILS                                       */}
          {/* ============================================================ */}
          {currentConfig.showBankDetails && (
            <SectionCard
              icon={FiCreditCard}
              title="Bank Account Details"
              subtitle="Enter the IFSC to auto-fill bank and branch name"
              accent="#2563EB"
            >
              <Grid templateColumns={gridCols2} gap={3}>

                {/* account_holder_name (was acc_holder_name) */}
                <Field label="A/C holder's name">
                  <Input
                    {...inputStyles}
                    maxLength={100}
                    name="account_holder_name"
                    value={formData.bank_details.account_holder_name}
                    onChange={handleBankChange}
                  />
                </Field>

                {/* account_number (was acc_number) */}
                <Field label="A/C no">
                  <Input
                    {...inputStyles}
                    maxLength={100}
                    name="account_number"
                    value={formData.bank_details.account_number}
                    onChange={handleBankChange}
                  />
                </Field>
                <Field label="IFSC code">
                  <Input
                    {...inputStyles}
                    maxLength={100}
                    name="ifsc_code"
                    value={formData.bank_details.ifsc_code}
                    onChange={handleBankChange}
                  />
                </Field>
                <Field label="Bank name">
                  <Input
                    {...inputStyles}
                    maxLength={100}
                    name="bank_name"
                    value={formData.bank_details.bank_name}
                    onChange={handleBankChange}
                  />
                </Field>

                {/* branch_name (was branch) */}
                <Field label="Branch">
                  <Input
                    {...inputStyles}
                    maxLength={100}
                    name="branch_name"
                    value={formData.bank_details.branch_name}
                    onChange={handleBankChange}
                  />
                </Field>

              </Grid>
            </SectionCard>
          )}

          {/* ============================================================ */}
          {/* 7. BANK CONFIGURATION (cheque book / printing)               */}
          {/* ============================================================ */}
          {currentConfig.showBankConfig && (
            <SectionCard
              icon={FiSettings}
              title="Bank Configuration"
              subtitle="Cheque book and cheque printing options"
              accent="#475569"
            >
              <Grid templateColumns={gridCols2} gap={3}>

                {/* cheque_book_enabled (was cheque_book, now 0/1 via toBool) */}
                <Field label="Set cheque books">
                  <Select
                    {...inputStyles}
                    name="cheque_book_enabled"
                    value={formData.bank_details.cheque_book_enabled}
                    onChange={handleBankChange}>
                    <option value="">Select Any One</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </Select>
                </Field>

                {/* cheque_printing_enabled (was cheque_printing, now 0/1 via toBool) */}
                <Field label="Cheque printing">
                  <Select
                    {...inputStyles}
                    name="cheque_printing_enabled"
                    value={formData.bank_details.cheque_printing_enabled}
                    onChange={handleBankChange}>
                    <option value="">Select Any One</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </Select>
                </Field>

              </Grid>
            </SectionCard>
          )}



          {/* ============================================================ */}
          {/* 8. TAX REGISTRATION DETAILS (PAN only – GSTIN moved to top)   */}
          {/* ============================================================ */}
          {currentConfig.showTax && currentConfig.showPan && (
            <SectionCard
              icon={FiShield}
              title="Tax Registration Details"
              subtitle="PAN / income-tax registration"
              accent="#16A34A"
            >
              <Grid templateColumns={gridCols2} gap={3}>

                {/* pan_no (was pan_it_number) */}
                <Field label="PAN/IT No.">
                  <Input {...inputStyles} maxLength={40} name="pan_no"
                    value={formData.pan_no} onChange={handleChange} />
                </Field>

              </Grid>
            </SectionCard>
          )}


          <SectionCard
            icon={FiDollarSign}
            title="Opening Balance"
            subtitle="Balance as on the opening date"
            accent="#CA8A04"
          >
            <Grid templateColumns={gridCols3} gap={3}>

              {/* <Field label="Date">
                <Input {...inputStyles} type="date" name="opening_date"
                  value={formData.opening_date} onChange={handleChange} />
              </Field> */}

              <Field label="Date">
  <DatePicker
    selected={isoToDate(formData.opening_date)}
    onChange={(date) =>
      setFormData((prev) => ({ ...prev, opening_date: dateToIso(date) }))
    }
    dateFormat="dd/MM/yyyy"
    placeholderText="dd/mm/yyyy"
    customInput={<Input {...inputStyles} />}
    showMonthDropdown
    showYearDropdown
    dropdownMode="select"
    wrapperClassName="date-full-width"
    popperProps={{ strategy: "fixed" }}
  />
</Field>

              <Field label="Current balance">
                <Input {...inputStyles} type="number" name="opening_balance"
                  value={formData.opening_balance} onChange={handleChange} />
              </Field>

              {/* balance_type (was cr_dr – renamed to match backend) */}
              <Field label="CR / DR">
                <Select {...inputStyles} name="balance_type" value={formData.balance_type} onChange={handleChange} >
                  <option value="Cr">Cr</option>
                  <option value="Dr">Dr</option>
                </Select>
              </Field>

            </Grid>
          </SectionCard>

          <SectionCard
            icon={FiBriefcase}
            title="Party Details"
            subtitle="Customer, firm, address, licences and bank information"
            accent="#0F766E"
          >

            <SubHeading>Customer &amp; Firm</SubHeading>
            <Grid templateColumns={gridCols2} gap={3}>

              <Field label="Customer Name">
                <Input {...inputStyles} name="customer_name" value={formData.crm_details.customer_name} onChange={handleCrmChange} />
              </Field>

              <Field label="Customer DOB">
                <Input {...inputStyles} type="date" name="customer_dob" value={formData.crm_details.customer_dob} onChange={handleCrmChange} />
              </Field>

              <Field label="Firm Name">
                <Input {...inputStyles} name="firm_name" value={formData.crm_details.firm_name} onChange={handleCrmChange} />
              </Field>

              <Field label="Firm Type">
                <Select {...inputStyles} placeholder="Select Firm Type" name="firm_type"
                  value={formData.crm_details.firm_type || ""} onChange={handleCrmChange}>
                  <option value="proprietor">Proprietor</option>
                  <option value="partner">Partner</option>
                  <option value="private_limited">Private Limited</option>
                  <option value="limited">Limited</option>
                </Select>
              </Field>

              <Field label="Firm Email">
                <Input {...inputStyles} type="email" name="firm_email" value={formData.crm_details.firm_email} onChange={handleCrmChange} />
              </Field>

              <Field label="Firm Since">
                <Input {...inputStyles} type="date" name="firm_since" value={formData.crm_details.firm_since} onChange={handleCrmChange} />
              </Field>

              <Field label="Firm PAN">
                <Input {...inputStyles} name="firm_pan" value={formData.crm_details.firm_pan} onChange={handleCrmChange} />
              </Field>

              <Field label="Firm Aadhar">
                <Input {...inputStyles} name="firm_aadhar" value={formData.crm_details.firm_aadhar} onChange={handleCrmChange} />
              </Field>

              <Field label="GSTN Type">
                <Select {...inputStyles} placeholder="Select GSTN Type" name="firm_gstn_type"
                  value={formData.crm_details.firm_gstn_type || ""} onChange={handleCrmChange} >
                  <option value="Composition">Composition</option>
                  <option value="Consumer">Consumer</option>
                  <option value="Regular">Regular</option>
                  <option value="Unregistered">Unregistered</option>
                </Select>
              </Field>

              <Field label="Annual Turnover">
                <Input {...inputStyles} type="number" name="firm_annual_turnover" value={formData.crm_details.firm_annual_turnover} onChange={handleCrmChange} />
              </Field>

              <Field label="Expected Sale Per Year">
                <Input {...inputStyles} type="number" name="expected_sale_per_year" value={formData.crm_details.expected_sale_per_year} onChange={handleCrmChange} />
              </Field>

              <Field label="Other Company Detail">
                <Input {...inputStyles} name="other_company_detail" value={formData.crm_details.other_company_detail} onChange={handleCrmChange} />
              </Field>

            </Grid>

            <Box mt={6}>
              <SubHeading>Address &amp; Area</SubHeading>
              <Grid templateColumns={gridCols2} gap={3}>

                <Field label="Address">
                  <Input {...inputStyles} name="address" value={formData.crm_details.address} onChange={handleCrmChange} />
                </Field>

                <Field label="State">
                  <Select
                    {...inputStyles}
                    name="state_id"
                    placeholder="Select state"
                    value={geo.state_id}
                    onChange={handleGeoChange}
                  >
                    {geoStates.map((s) => (
                      <option key={s.id} value={s.id}>{s.state_name}</option>
                    ))}
                  </Select>
                </Field>

                <Field label="District">
                  <Select
                    {...inputStyles}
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
                </Field>

                <Field label="Tehsil">
                  <Select
                    {...inputStyles}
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
                </Field>

                <Field label="Village (optional)">
                  <Select
                    {...inputStyles}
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
                </Field>

                <Field label="Pincode">
                  <Input {...inputStyles} name="pincode" value={formData.crm_details.pincode} onChange={handleCrmChange} />
                </Field>

                <Field label="Landmark">
                  <Input {...inputStyles} name="landmark" value={formData.crm_details.landmark} onChange={handleCrmChange} />
                </Field>

                <Field label="Contact">
                  <Input {...inputStyles} name="contact" value={formData.crm_details.contact} onChange={handleCrmChange} />
                </Field>

              </Grid>
            </Box>

            <Box mt={6}>
              <SubHeading>Responsible Person, Licences &amp; Transport</SubHeading>
              <Grid templateColumns={gridCols2} gap={3}>

                <Field label="Responsible Person Name">
                  <Input {...inputStyles} name="responsible_person_name" value={formData.crm_details.responsible_person_name} onChange={handleCrmChange} />
                </Field>

                <Field label="Responsible Person Contact">
                  <Input {...inputStyles} name="responsible_person_contact" value={formData.crm_details.responsible_person_contact} onChange={handleCrmChange} />
                </Field>

                <Field label="Responsible Person Address">
                  <Input {...inputStyles} name="responsible_person_address" value={formData.crm_details.responsible_person_address} onChange={handleCrmChange} />
                </Field>

                <Field label="Seed Licence No">
                  <Input {...inputStyles} name="seed_licence_no" value={formData.crm_details.seed_licence_no} onChange={handleCrmChange} />
                </Field>

                <Field label="Fertilizer Licence No">
                  <Input {...inputStyles} name="fert_licence_no" value={formData.crm_details.fert_licence_no} onChange={handleCrmChange} />
                </Field>

                <Field label="Pesticide Licence No">
                  <Input {...inputStyles} name="pest_licence_no" value={formData.crm_details.pest_licence_no} onChange={handleCrmChange} />
                </Field>

                <Field label="Transport Name 1">
                  <Input {...inputStyles} name="transport_name" value={formData.crm_details.transport_name} onChange={handleCrmChange} />
                </Field>

                {/* NEW (stock-ledger) */}
                <Field label="Transport Name 2">
                  <Input {...inputStyles} name="transport_name_2" value={formData.crm_details.transport_name_2} onChange={handleCrmChange} />
                </Field>

              </Grid>
            </Box>

            <Box mt={6}>
              <SubHeading>Bank &amp; Security Cheques</SubHeading>
              <Grid templateColumns={gridCols2} gap={3}>

                <Field label="IFSC">
                  <Input {...inputStyles} name="bank_ifsc" value={formData.crm_details.bank_ifsc} onChange={handleCrmChange} />
                </Field>

                <Field label="Bank Name">
                  <Input {...inputStyles} name="bank_name" value={formData.crm_details.bank_name} onChange={handleCrmChange} />
                </Field>

                <Field label="Bank Branch">
                  <Input {...inputStyles} name="bank_branch" value={formData.crm_details.bank_branch} onChange={handleCrmChange} />
                </Field>

                <Field label="Account Number">
                  <Input {...inputStyles} name="bank_acc_number" value={formData.crm_details.bank_acc_number} onChange={handleCrmChange} />
                </Field>

                <Field label="Security Cheque No 1">
                  <Input {...inputStyles} name="security_cheque_no1" value={formData.crm_details.security_cheque_no1} onChange={handleCrmChange} />
                </Field>

                <Field label="Security Cheque No 2">
                  <Input {...inputStyles} name="security_cheque_no2" value={formData.crm_details.security_cheque_no2} onChange={handleCrmChange} />
                </Field>

              </Grid>
            </Box>
          </SectionCard>

          {/* NEW (stock-ledger): documents received — counted in Profile Completion */}
          <SectionCard
            icon={FiFileText}
            title="Document Checklist"
            subtitle="Documents received from the party. The onboarding form can be linked after saving (Edit Ledger)."
            accent="#7C3AED"
          >
            <LedgerDocumentChecklist
              value={formData.document_checklist}
              onChange={(list) => setFormData((prev) => ({ ...prev, document_checklist: list }))}
            />
          </SectionCard>

        </VStack>

        {/* ================= STICKY ACTION BAR ================= */}
        <Flex
          position="sticky"
          bottom={0}
          zIndex={10}
          mt={4}
          px={{ base: 3, md: 5 }}
          py={2}
          align="center"
          justify="space-between"
          bg="whiteAlpha.900"
          backdropFilter="blur(8px)"
          borderWidth="1px"
          borderColor="gray.100"
          borderRadius="xl"
          boxShadow="0 -2px 10px rgba(16,24,40,0.06)"
        >
          <Text fontSize="xs" color="gray.500" display={{ base: "none", md: "block" }}>
            Fields marked with <Text as="span" color="red.500">*</Text> are required.
          </Text>
          <Button
            bg={BRAND}
            fontWeight="600"
            fontSize="13px"
            color="white"
            _hover={{ bg: BRAND_DARK }}
            px={8}
            h="36px"
            borderRadius="lg"
            w={{ base: "full", md: "auto" }}
            onClick={handleSubmit}
            isLoading={loading}
            loadingText="Creating..."
          >
            Create Ledger
          </Button>
        </Flex>

      </Box>
    </>
  );
};

export default CreateLedger;