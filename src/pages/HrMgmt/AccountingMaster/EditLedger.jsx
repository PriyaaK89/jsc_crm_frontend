import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Box, Flex, SimpleGrid, Text, Input, Select, Textarea, Button, Switch, FormControl, FormLabel, FormErrorMessage, Tabs, TabList, Tab, TabPanels, TabPanel, Badge, Spinner, Center, Divider, HStack, VStack, useToast, IconButton, Heading, Breadcrumb, BreadcrumbItem, BreadcrumbLink, InputGroup, InputLeftElement, InputRightElement, Tooltip, } from "@chakra-ui/react";
import { GoHomeFill } from "react-icons/go";
import API from "../../../services/api";
import { API_ENDPOINTS } from "../../../services/endpoints";
import { GROUP_CONFIG, DEFAULT_GROUP_CONFIG } from "../../HrMgmt/AccountingMaster/LedgerGroupConfig";
import { FiCheckCircle } from "react-icons/fi";
import SubGroupSelect from "../../../components/Accountingmastercomponents/SubGroupSelect";
// NEW (stock-ledger)
import LedgerStatusBadge from "../../../components/Ledger/LedgerStatusBadge";
import LedgerStatusModal from "../../../components/Ledger/LedgerStatusModal";
import LedgerDocumentChecklist from "../../../components/Ledger/LedgerDocumentChecklist";
import DistributorLinkPicker from "../../../components/Ledger/DistributorLinkPicker";

// IMPORTANT: set this to the same "group list" endpoint your project uses
const GROUP_LIST_ENDPOINT = API_ENDPOINTS.get_account_group_list;

const TABS = [
    { id: "basic", label: "Basic Info", icon: "📋" },
    { id: "bank", label: "Bank Details", icon: "🏦" },
    { id: "interest", label: "Interest", icon: "📊" },
    { id: "crm", label: "Party Details", icon: "👤" },
    { id: "documents", label: "Status & Documents", icon: "📂" }, // NEW (stock-ledger)
];

// FIX: fixed slab types, mirroring CreateLedger.jsx — no more free-form add/remove
const SLAB_TYPES = ["debit", "credit", "security"];
// const SLAB_LABELS = { debit: "Debit Interest", credit: "Credit Interest", security: "Security Interest" };
const SLAB_LABELS = {
    debit: "Debit Balances Only",
    credit: "Credit Balances Only",
    security: "Security Amount",
};

// Which fields each interest box shows (Tally-style)
const SLAB_FIELDS = {
    debit:    { showDays: true,  showGrace: true,  showSecurityToggle: true,  showSecurityAmount: false },
    credit:   { showDays: false, showGrace: false, showSecurityToggle: false, showSecurityAmount: false },
    security: { showDays: false, showGrace: false, showSecurityToggle: true,  showSecurityAmount: true  },
};

const makeEmptySlab = (idx) => ({
    slab_no: idx + 1,
    slab_type: SLAB_TYPES[idx],
    calculate_transaction_by_transaction: 0,
    interest_based_on: "",
    amount_added: 0,
    amount_deducted: 0,
    rate: 0,
    rate_per: "",
    rate_on: "",
    applicability: "Always",
    applicability_days: 0,
    grace_period: 0,
    security_enabled: 0,
    security_amount: 0,
});

// Zero out any field that is hidden for a given box, so stale values never get saved
const sanitizeSlab = (s) => {
    const fields = SLAB_FIELDS[s.slab_type] || SLAB_FIELDS.debit;
    const securityOn = fields.showSecurityToggle ? (s.security_enabled ? 1 : 0) : 0;

    return {
        ...s,
        slab_no: Number(s.slab_no) || 1,
        slab_type: s.slab_type,
        rate: Number(s.rate) || 0,
        applicability_days: fields.showDays ? (Number(s.applicability_days) || 0) : 0,
        grace_period: fields.showGrace ? (Number(s.grace_period) || 0) : 0,
        security_enabled: securityOn,
        security_amount: fields.showSecurityAmount && securityOn ? (Number(s.security_amount) || 0) : 0,
    };
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
const val = (v, fallback = "") => (v === null || v === undefined ? fallback : v);
const numVal = (v) => (v === null || v === undefined ? "" : String(v));

// ─── Shared: SectionCard ─────────────────────────────────────────────────────
function SectionCard({ icon, title, children }) {
    return (
        <Box bg="dkbg.hfbfbfb" borderRadius="xl" border="1px solid" borderColor="gray.200" p={5} mb={4} boxShadow="sm">
            <HStack mb={4} spacing={2}>
                <Text fontSize="lg">{icon}</Text>
                <Text fontWeight="600" fontSize="md" color="var(--chakra-colors-tx-gray-800)">{title}</Text>
            </HStack>
            {children}
        </Box>
    );
}

// ─── Shared: Toggle ───────────────────────────────────────────────────────────
function Toggle({ id, checked, onChange, label, desc }) {
    return (
        <FormControl display="flex" alignItems="center" justifyContent="space-between" py={3} px={4} bg="gray.50" borderRadius="lg" border="1px solid" borderColor="gray.200">
            <Box>
                <FormLabel htmlFor={id} mb={0} fontWeight="500" fontSize="sm" color="var(--chakra-colors-tx-gray-700)" cursor="pointer">{label}</FormLabel>
                {desc && <Text fontSize="xs" color="gray.500" mt={0.5}>{desc}</Text>}
            </Box>
            <Switch id={id} isChecked={!!checked} onChange={(e) => onChange(e.target.checked ? 1 : 0)} colorScheme="blue" size="md" />
        </FormControl>
    );
}

// ─── Shared: Field ────────────────────────────────────────────────────────────
function Field({ label, required, error, children }) {
    return (
        <FormControl isInvalid={!!error} isRequired={required}>
            <FormLabel fontSize="sm" fontWeight="500" color="var(--chakra-colors-tx-gray-700)" mb={1}>{label}</FormLabel>
            {children}
            {error && <FormErrorMessage fontSize="xs">{error}</FormErrorMessage>}
        </FormControl>
    );
}

// ─── Tab: Basic Info ──────────────────────────────────────────────────────────
// FIX: added `employees` prop, employee_under is now a Select bound to id
function BasicInfoTab({ ledger, onChange, errors, config, employees, groups, groupName, onGroupChange, onVerifyGst, gstVerifying }) {
    // keeps the saved group visible even if the list is still loading or doesn't contain it
    const hasCurrentGroup = groups.some((g) => g.id === String(ledger.group_id));

    return (
        <>
            <SectionCard>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                    <Field label="Ledger Name" required error={errors.ledger_name}>
                        <Input value={val(ledger.ledger_name)} onChange={(e) => onChange("ledger_name", e.target.value)} placeholder="Enter ledger name" size="sm" borderRadius="lg" />
                    </Field>
                    <Field label="Under (Group)" required error={errors.group_id}>
                        <Select
                            value={String(val(ledger.group_id))}
                            onChange={(e) => onGroupChange(e.target.value)}
                            placeholder="Select Group"
                            size="sm"
                            borderRadius="lg"
                        >
                            {!hasCurrentGroup && ledger.group_id && (
                                <option value={ledger.group_id}>{groupName || `Group #${ledger.group_id}`}</option>
                            )}
                            {groups.map((g) => (
                                <option key={g.id} value={g.id}>{g.name}</option>
                            ))}
                        </Select>
                    </Field>
                    {/* Sub-group (optional) – only the sub-groups of this ledger's group */}
                    <SubGroupSelect
                        groupId={ledger.group_id}
                        value={ledger.sub_group_id}
                        onChange={(v) => onChange("sub_group_id", v)}
                        size="sm"
                    />
                    {/* FIX: was a free-text Input bound to employee_under_name (never sent to backend) */}
                    <Field label="Employee Under">
                        <Select
                            value={val(ledger.employee_under)}
                            onChange={(e) => onChange("employee_under", e.target.value)}
                            placeholder="Select Employee"
                            size="sm"
                            borderRadius="lg"
                        >
                            {employees.map((emp) => (
                                <option key={emp.id} value={emp.id}>{emp.name}</option>
                            ))}
                        </Select>
                    </Field>
                    <Field label="Balance Type">
                        <Select value={val(ledger.balance_type, "Dr")} onChange={(e) => onChange("balance_type", e.target.value)} size="sm" borderRadius="lg">
                            <option value="Dr">Dr (Debit)</option>
                            <option value="Cr">Cr (Credit)</option>
                        </Select>
                    </Field>
                    <Field label="Opening Balance">
                        <Input type="number" value={numVal(ledger.opening_balance)} onChange={(e) => onChange("opening_balance", e.target.value)} placeholder="0.00" size="sm" borderRadius="lg" />
                    </Field>
                    <Field label="Opening Date">
                        <Input type="date" value={val(ledger.opening_date)} onChange={(e) => onChange("opening_date", e.target.value)} size="sm" borderRadius="lg" />
                    </Field>
                </SimpleGrid>
            </SectionCard>

            {config.showTax && (
                <SectionCard icon="🧾" title="Tax Details">
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                        {config.showPan && (
                            <Field label="PAN No.">
                                <Input value={val(ledger.pan_no)} onChange={(e) => onChange("pan_no", e.target.value.toUpperCase())} placeholder="ABCDE1234F" size="sm" borderRadius="lg" />
                            </Field>)}

                        <Field label="GST No.">
                            <InputGroup size="sm">
                                {ledger.gst_status && (
                                    <InputLeftElement width="auto" ml={2}>
                                        <Badge
                                            colorScheme={
                                                ledger.gst_status === "active" ? "green"
                                                    : ledger.gst_status === "suspended" ? "red"
                                                        : ledger.gst_status === "cancelled" ? "orange"
                                                            : "gray"
                                            }
                                            fontSize="0.65em" px={2} py={0.5} borderRadius="full"
                                        >
                                            {ledger.gst_status.toUpperCase()}
                                        </Badge>
                                    </InputLeftElement>
                                )}
                                <Input
                                    value={val(ledger.gst_no)}
                                    onChange={(e) => onChange("gst_no", e.target.value.toUpperCase())}
                                    placeholder="22AAAAA0000A1Z5"
                                    borderRadius="lg"
                                    pl={ledger.gst_status ? "85px" : "12px"}
                                />
                                <InputRightElement>
                                    <Tooltip label="Verify GST">
                                        <IconButton
                                            size="sm"
                                            colorScheme="blue"
                                            icon={<FiCheckCircle />}
                                            isLoading={gstVerifying}
                                            isDisabled={!ledger.gst_no || ledger.gst_no.length !== 15}
                                            onClick={onVerifyGst}
                                            aria-label="Verify GST"
                                        />
                                    </Tooltip>
                                </InputRightElement>
                            </InputGroup>
                        </Field>
                    </SimpleGrid>
                </SectionCard>
            )}

            {(config.showBillByBill || config.showCreditLimit || config.showCreditPeriod || config.showOdLimit || config.showVoucherCheck) && (
                <SectionCard icon="💳" title="Credit Settings">
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mb={4}>
                        {config.showCreditPeriod && (
                            <Field label="Default Credit Period (days)">
                                <Input type="number" value={numVal(ledger.default_credit_period)} onChange={(e) => onChange("default_credit_period", e.target.value)} size="sm" borderRadius="lg" />
                            </Field>)}
                        {config.showCreditLimit && (
                            <Field label="Credit Limit">
                                <Input type="number" value={numVal(ledger.credit_limit)} onChange={(e) => onChange("credit_limit", e.target.value)} size="sm" borderRadius="lg" />
                            </Field>)}
                        {config.showOdLimit && (
                            <Field label="OD Limit">
                                <Input type="number" value={numVal(ledger.od_limit)} onChange={(e) => onChange("od_limit", e.target.value)} size="sm" borderRadius="lg" />
                            </Field>)}
                    </SimpleGrid>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                        {config.showBillByBill && (
                            <Toggle id="maintain_bill_by_bill" checked={ledger.maintain_bill_by_bill} onChange={(v) => onChange("maintain_bill_by_bill", v)} label="Maintain Bill-by-Bill" desc="Track each bill separately" />)}
                        {config.showVoucherCheck && (
                            <Toggle id="check_credit_days" checked={ledger.check_credit_days} onChange={(v) => onChange("check_credit_days", v)} label="Check Credit Days" />
                        )}
                    </SimpleGrid>
                </SectionCard>)}

            {(config.showInventory || config.showPayroll || config.showInterest) && (
                <SectionCard icon="⚙️" title="Features">
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                        {config.showInventory && (
                            <Toggle id="inventory_values_affected" checked={ledger.inventory_values_affected} onChange={(v) => onChange("inventory_values_affected", v)} label="Inventory Values Affected" />)}
                        {config.showPayroll && (
                            <Toggle id="use_for_payroll" checked={ledger.use_for_payroll} onChange={(v) => onChange("use_for_payroll", v)} label="Use for Payroll" />)}
                        {config.showInterest && (
                            <Toggle id="activate_interest_calculation" checked={ledger.activate_interest_calculation} onChange={(v) => onChange("activate_interest_calculation", v)} label="Activate Interest Calculation" desc="Enable interest slabs in the Interest tab" />)}
                    </SimpleGrid>
                </SectionCard>)}
        </>
    );
}

// ─── Tab: Bank Details ────────────────────────────────────────────────────────
function BankTab({ bank, onChange }) {
    return (
        <SectionCard icon="🏦" title="Bank Account Details">
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mb={4}>
                <Field label="Account Holder Name">
                    <Input value={val(bank.account_holder_name)} onChange={(e) => onChange("account_holder_name", e.target.value)} size="sm" borderRadius="lg" />
                </Field>
                <Field label="Account Number">
                    <Input value={val(bank.account_number)} onChange={(e) => onChange("account_number", e.target.value)} size="sm" borderRadius="lg" />
                </Field>
                <Field label="IFSC Code">
                    <Input value={val(bank.ifsc_code)} onChange={(e) => onChange("ifsc_code", e.target.value.toUpperCase())} placeholder="SBIN0000001" size="sm" borderRadius="lg" />
                </Field>
                <Field label="Bank Name">
                    <Input value={val(bank.bank_name)} onChange={(e) => onChange("bank_name", e.target.value)} size="sm" borderRadius="lg" />
                </Field>
                <Field label="Branch Name">
                    <Input value={val(bank.branch_name)} onChange={(e) => onChange("branch_name", e.target.value)} size="sm" borderRadius="lg" />
                </Field>
            </SimpleGrid>
            <Divider my={4} />
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                <Toggle id="cheque_book_enabled" checked={bank.cheque_book_enabled} onChange={(v) => onChange("cheque_book_enabled", v)} label="Cheque Book Enabled" />
                <Toggle id="cheque_printing_enabled" checked={bank.cheque_printing_enabled} onChange={(v) => onChange("cheque_printing_enabled", v)} label="Cheque Printing Enabled" />
            </SimpleGrid>
        </SectionCard>
    );
}

// ─── Tab: Interest ────────────────────────────────────────────────────────────
// FIX: fixed 3 slabs (debit/credit/security), no add/remove; options now match
// CreateLedger.jsx exactly; added amount_added / amount_deducted toggles that
// were previously missing entirely; slab_type shown (read-only) and always sent.
function InterestTab({ slabs, onChange, interestEnabled }) {
    if (!interestEnabled) {
        return (
            <Center bg="surface.card" borderRadius="xl" border="1px solid" borderColor="gray.200" py={16} px={8} boxShadow="sm" flexDirection="column" gap={3}>
                <Text fontSize="4xl">📊</Text>
                <Text fontWeight="600" fontSize="lg" color="var(--chakra-colors-tx-gray-700)">Interest Calculation Disabled</Text>
                <Text fontSize="sm" color="gray.500" textAlign="center" maxW="sm">
                    Enable "Activate Interest Calculation" in the Basic Info tab to configure interest slabs.
                </Text>
            </Center>
        );
    }

    return (
        <>
            {slabs.map((slab, idx) => {
                const fields = SLAB_FIELDS[slab.slab_type] || SLAB_FIELDS.debit;

                return (
                    <Box key={slab.slab_type} border="1px solid" borderColor="blue.100" borderRadius="xl" p={5} mb={4} bg="dkbg.hf7f7f7">
                        <Flex justify="space-between" align="center" mb={4}>
                            <Text fontWeight="600" fontSize="md" color="var(--chakra-colors-tx-blue-700)">
                                {SLAB_LABELS[slab.slab_type]}
                            </Text>
                            <Badge colorScheme="blue" px={2} py={0.5} borderRadius="full" fontSize="xs">
                                slab {idx + 1} · {slab.slab_type}
                            </Badge>
                        </Flex>

                        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} mb={4}>
                            <Field label="Rate (%)">
                                <Input type="number" step="0.01" value={numVal(slab.rate)} onChange={(e) => onChange(idx, "rate", e.target.value)} size="sm" borderRadius="lg" bg="surface.card" />
                            </Field>
                            <Field label="Rate Per">
                                <Select value={val(slab.rate_per)} onChange={(e) => onChange(idx, "rate_per", e.target.value)} size="sm" borderRadius="lg" bg="surface.card">
                                    <option value="">Select Any One</option>
                                    <option value="Calendar Month">Calendar Month</option>
                                    <option value="Calendar Year">Calendar Year</option>
                                </Select>
                            </Field>
                            <Field label="Rate On">
                                <Select value={val(slab.rate_on)} onChange={(e) => onChange(idx, "rate_on", e.target.value)} size="sm" borderRadius="lg" bg="surface.card">
                                    <option value="">Select Any One</option>
                                    <option value="Credit Balances Only">Credit Balances Only</option>
                                    <option value="Debit Balances Only">Debit Balances Only</option>
                                </Select>
                            </Field>
                            <Field label="Interest Based On">
                                <Select value={val(slab.interest_based_on)} onChange={(e) => onChange(idx, "interest_based_on", e.target.value)} size="sm" borderRadius="lg" bg="surface.card">
                                    <option value="">Select Any One</option>
                                    <option value="Bank/Reco date">Bank/Reco date</option>
                                    <option value="Voucher date">Voucher date</option>
                                </Select>
                            </Field>
                            <Field label="Applicability">
                                <Select value={val(slab.applicability, "Always")} onChange={(e) => onChange(idx, "applicability", e.target.value)} size="sm" borderRadius="lg" bg="surface.card">
                                    <option value="Always">Always</option>
                                    <option value="Past Due Date">Past Due Date</option>
                                </Select>
                            </Field>

                            {fields.showDays && (
                                <Field label="By (days)">
                                    <Input type="number" value={numVal(slab.applicability_days)} onChange={(e) => onChange(idx, "applicability_days", e.target.value)} size="sm" borderRadius="lg" bg="surface.card" />
                                </Field>
                            )}

                            {fields.showGrace && (
                                <Field label="Grace Period (days)">
                                    <Input type="number" value={numVal(slab.grace_period)} onChange={(e) => onChange(idx, "grace_period", e.target.value)} size="sm" borderRadius="lg" bg="surface.card" />
                                </Field>
                            )}

                            {fields.showSecurityAmount && (
                                <Field label="Security Amount">
                                    <Input type="number" value={numVal(slab.security_amount)} onChange={(e) => onChange(idx, "security_amount", e.target.value)} size="sm" borderRadius="lg" bg={slab.security_enabled ? "var(--chakra-colors-surface-card)" : "gray.100"} isDisabled={!slab.security_enabled} />
                                </Field>
                            )}
                        </SimpleGrid>

                        <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4}>
                            <Toggle id={`amount_added_${idx}`} checked={slab.amount_added} onChange={(v) => onChange(idx, "amount_added", v)} label="For Amount Added" />
                            <Toggle id={`amount_deducted_${idx}`} checked={slab.amount_deducted} onChange={(v) => onChange(idx, "amount_deducted", v)} label="For Amount Deducted" />
                            <Toggle id={`calc_txn_${idx}`} checked={slab.calculate_transaction_by_transaction} onChange={(v) => onChange(idx, "calculate_transaction_by_transaction", v)} label="Calc. Txn-by-Txn" />

                            {fields.showSecurityToggle && (
                                <Toggle
                                    id={`security_enabled_${idx}`}
                                    checked={slab.security_enabled}
                                    onChange={(v) => {
                                        onChange(idx, "security_enabled", v);
                                        if (!v) onChange(idx, "security_amount", 0);
                                    }}
                                    label="Security Enabled"
                                />
                            )}
                        </SimpleGrid>
                    </Box>
                );
            })}
        </>
    );
}

// ─── NEW (Package T, 22 Dec 2026): State / District / Tehsil / Village, as on Create Ledger ──
const EMPTY_GEO = { state_id: "", district_id: "", tehsil_id: "", village_id: "" };

// loads a geography list; clears it when `enabled` is false and ignores stale responses
const useGeoList = (endpoint, params, enabled) => {
    const [list, setList] = useState([]);
    const paramsKey = JSON.stringify(params);
    useEffect(() => {
        if (!enabled) {
            setList([]);
            return undefined;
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

const geoFromLedger = (d) => ({
    state_id: d.state_id ? String(d.state_id) : "",
    district_id: d.district_id ? String(d.district_id) : "",
    tehsil_id: d.tehsil_id ? String(d.tehsil_id) : "",
    village_id: d.village_id ? String(d.village_id) : "",
});

// ─── Tab: CRM ─────────────────────────────────────────────────────────────────
// CHANGED (Package T): State / District / Tehsil are the geo dropdowns of Create Ledger
// (plus Village); the free-text names follow the chosen ones, as on create.
function CrmTab({ crm, onChange, geo = EMPTY_GEO, geoLists = {}, onGeoChange = () => {}, needsTehsil = false }) {
    const { states = [], districts = [], tehsils = [], villages = [] } = geoLists;
    return (
        <>
            <SectionCard icon="👤" title="Customer & Firm Details">
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                    <Field label="Customer Name">
                        <Input size="sm" borderRadius="lg" value={val(crm.customer_name)} onChange={(e) => onChange("customer_name", e.target.value)} />
                    </Field>
                    <Field label="Customer DOB">
                        <Input type="date" size="sm" borderRadius="lg" value={val(crm.customer_dob)} onChange={(e) => onChange("customer_dob", e.target.value)} />
                    </Field>
                    <Field label="Firm Name">
                        <Input size="sm" borderRadius="lg" value={val(crm.firm_name)} onChange={(e) => onChange("firm_name", e.target.value)} />
                    </Field>
                    <Field label="Firm Type">
                        <Select size="sm" borderRadius="lg" value={val(crm.firm_type)} onChange={(e) => onChange("firm_type", e.target.value)}>
                            <option value="">Select</option>
                            <option value="proprietor">Proprietor</option>
                            <option value="partner">Partner</option>
                        </Select>
                    </Field>
                    <Field label="Firm Email">
                        <Input type="email" size="sm" borderRadius="lg" value={val(crm.firm_email)} onChange={(e) => onChange("firm_email", e.target.value)} />
                    </Field>
                    <Field label="Firm Since">
                        <Input type="date" size="sm" borderRadius="lg" value={val(crm.firm_since)} onChange={(e) => onChange("firm_since", e.target.value)} />
                    </Field>
                    <Field label="Firm PAN">
                        <Input size="sm" borderRadius="lg" value={val(crm.firm_pan)} onChange={(e) => onChange("firm_pan", e.target.value.toUpperCase())} />
                    </Field>
                    <Field label="Firm Aadhar">
                        <Input size="sm" borderRadius="lg" value={val(crm.firm_aadhar)} onChange={(e) => onChange("firm_aadhar", e.target.value)} maxLength={12} />
                    </Field>
                    <Field label="GSTN Type">
                        <Select size="sm" borderRadius="lg" value={val(crm.firm_gstn_type)} onChange={(e) => onChange("firm_gstn_type", e.target.value)}>
                            <option value="">Select</option>
                            <option value="Composition">Composition</option>
                            <option value="Consumer">Consumer</option>
                            <option value="Regular">Regular</option>
                            <option value="Unregistered">Unregistered</option>
                        </Select>
                    </Field>
                    <Field label="Annual Turnover">
                        <Input type="number" size="sm" borderRadius="lg" value={numVal(crm.firm_annual_turnover)} onChange={(e) => onChange("firm_annual_turnover", e.target.value)} />
                    </Field>
                    <Field label="Expected Sale/Year">
                        <Input type="number" size="sm" borderRadius="lg" value={numVal(crm.expected_sale_per_year)} onChange={(e) => onChange("expected_sale_per_year", e.target.value)} />
                    </Field>
                    <Field label="Contact">
                        <Input size="sm" borderRadius="lg" value={val(crm.contact)} onChange={(e) => onChange("contact", e.target.value)} />
                    </Field>
                </SimpleGrid>
                <Divider my={4} />
                <Field label="Other Company Detail">
                    <Textarea size="sm" borderRadius="lg" rows={3} value={val(crm.other_company_detail)} onChange={(e) => onChange("other_company_detail", e.target.value)} />
                </Field>
            </SectionCard>

            <SectionCard icon="📍" title="Address">
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                    <Field label="Address">
                        <Input size="sm" borderRadius="lg" value={val(crm.address)} onChange={(e) => onChange("address", e.target.value)} />
                    </Field>
                    <Field label="State">
                        <Select size="sm" borderRadius="lg" placeholder="Select state" name="state_id" data-testid="geo-state"
                            value={geo.state_id} onChange={(e) => onGeoChange("state_id", e.target.value)}>
                            {states.map((s) => <option key={s.id} value={s.id}>{s.state_name}</option>)}
                        </Select>
                    </Field>
                    <Field label="District">
                        <Select size="sm" borderRadius="lg" placeholder="Select district" name="district_id" data-testid="geo-district"
                            value={geo.district_id} onChange={(e) => onGeoChange("district_id", e.target.value)} isDisabled={!geo.state_id}>
                            {districts.map((d) => <option key={d.id} value={d.id}>{d.district_name}</option>)}
                        </Select>
                    </Field>
                    <Field label="Tehsil">
                        <Select size="sm" borderRadius="lg" placeholder="Select tehsil" name="tehsil_id" data-testid="geo-tehsil"
                            value={geo.tehsil_id} onChange={(e) => onGeoChange("tehsil_id", e.target.value)} isDisabled={!geo.district_id}>
                            {tehsils.map((t) => <option key={t.id} value={t.id}>{t.tehsil_name}</option>)}
                        </Select>
                        {needsTehsil && !geo.tehsil_id && (
                            <Text fontSize="xs" color="var(--chakra-colors-tx-orange-600)" mt={1} data-testid="geo-tehsil-hint">
                                Select the tehsil so this customer is found on area beats and in territories.
                            </Text>
                        )}
                    </Field>
                    <Field label="Village (optional)">
                        <Select size="sm" borderRadius="lg" placeholder="Select village" name="village_id" data-testid="geo-village"
                            value={geo.village_id} onChange={(e) => onGeoChange("village_id", e.target.value)} isDisabled={!geo.tehsil_id}>
                            {villages.map((v) => <option key={v.id} value={v.id}>{v.village_name}</option>)}
                        </Select>
                    </Field>
                    {(crm.state || crm.district || crm.tehsil) && !geo.state_id && (
                        <Text fontSize="xs" color="gray.500" data-testid="geo-old-text">
                            Saved as text: {[crm.state, crm.district, crm.tehsil].filter(Boolean).join(" / ")}
                        </Text>
                    )}
                    <Field label="Pincode">
                        <Input size="sm" borderRadius="lg" value={val(crm.pincode)} onChange={(e) => onChange("pincode", e.target.value)} />
                    </Field>
                    <Field label="Landmark">
                        <Input size="sm" borderRadius="lg" value={val(crm.landmark)} onChange={(e) => onChange("landmark", e.target.value)} />
                    </Field>
                    <Field label="Branch">
                        <Input size="sm" borderRadius="lg" value={val(crm.branch)} onChange={(e) => onChange("branch", e.target.value)} />
                    </Field>
                    <Field label="Transport Name 1">
                        <Input size="sm" borderRadius="lg" value={val(crm.transport_name)} onChange={(e) => onChange("transport_name", e.target.value)} />
                    </Field>
                    {/* NEW (stock-ledger) */}
                    <Field label="Transport Name 2">
                        <Input size="sm" borderRadius="lg" value={val(crm.transport_name_2)} onChange={(e) => onChange("transport_name_2", e.target.value)} />
                    </Field>
                </SimpleGrid>
            </SectionCard>

            <SectionCard icon="🧑‍💼" title="Responsible Person">
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                    <Field label="Name">
                        <Input size="sm" borderRadius="lg" value={val(crm.responsible_person_name)} onChange={(e) => onChange("responsible_person_name", e.target.value)} />
                    </Field>
                    <Field label="Contact">
                        <Input size="sm" borderRadius="lg" value={val(crm.responsible_person_contact)} onChange={(e) => onChange("responsible_person_contact", e.target.value)} />
                    </Field>
                    <Box gridColumn={{ base: "auto", md: "span 2" }}>
                        <Field label="Address">
                            <Input size="sm" borderRadius="lg" value={val(crm.responsible_person_address)} onChange={(e) => onChange("responsible_person_address", e.target.value)} />
                        </Field>
                    </Box>
                </SimpleGrid>
            </SectionCard>

            <SectionCard icon="📜" title="Licence Numbers">
                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                    <Field label="Seed Licence No.">
                        <Input size="sm" borderRadius="lg" value={val(crm.seed_licence_no)} onChange={(e) => onChange("seed_licence_no", e.target.value)} />
                    </Field>
                    <Field label="Fertilizer Licence No.">
                        <Input size="sm" borderRadius="lg" value={val(crm.fert_licence_no)} onChange={(e) => onChange("fert_licence_no", e.target.value)} />
                    </Field>
                    <Field label="Pesticide Licence No.">
                        <Input size="sm" borderRadius="lg" value={val(crm.pest_licence_no)} onChange={(e) => onChange("pest_licence_no", e.target.value)} />
                    </Field>
                </SimpleGrid>
            </SectionCard>

            {/* Note: this is the CRM/Party's own bank info (ledger_other_details table),
                distinct from the "Bank Details" tab (ledger_bank_details table). This is
                intentional — CreateLedger.jsx has the same fields labeled "CRM Bank Name" etc. */}
            <SectionCard icon="🏦" title="Party's Bank Details (for records)">
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mb={4}>
                    <Field label="Bank Name">
                        <Input size="sm" borderRadius="lg" value={val(crm.bank_name)} onChange={(e) => onChange("bank_name", e.target.value)} />
                    </Field>
                    <Field label="Account Number">
                        <Input size="sm" borderRadius="lg" value={val(crm.bank_acc_number)} onChange={(e) => onChange("bank_acc_number", e.target.value)} />
                    </Field>
                    <Field label="IFSC Code">
                        <Input size="sm" borderRadius="lg" value={val(crm.bank_ifsc)} onChange={(e) => onChange("bank_ifsc", e.target.value.toUpperCase())} />
                    </Field>
                    <Field label="Bank Branch">
                        <Input size="sm" borderRadius="lg" value={val(crm.bank_branch)} onChange={(e) => onChange("bank_branch", e.target.value)} />
                    </Field>
                </SimpleGrid>
                <Divider my={4} />
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                    <Field label="Security Cheque No. 1">
                        <Input size="sm" borderRadius="lg" value={val(crm.security_cheque_no1)} onChange={(e) => onChange("security_cheque_no1", e.target.value)} />
                    </Field>
                    <Field label="Security Cheque No. 2">
                        <Input size="sm" borderRadius="lg" value={val(crm.security_cheque_no2)} onChange={(e) => onChange("security_cheque_no2", e.target.value)} />
                    </Field>
                </SimpleGrid>
            </SectionCard>
        </>
    );
}

// ─── Tab: Status & Documents — NEW (stock-ledger) ────────────────────────────
function StatusDocumentsTab({ ledgerId, ledgerName, meta, onStatusChanged, onLinked }) {
    const [statusOpen, setStatusOpen] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    return (
        <>
            <SectionCard icon="🚦" title="Ledger Status">
                <HStack spacing={3} flexWrap="wrap">
                    <LedgerStatusBadge status={meta.ledger_status} />
                    {meta.ledger_status_remarks && meta.ledger_status !== "ACTIVE" && (
                        <Text fontSize="13px" color="var(--chakra-colors-tx-gray-600)">Reason: {meta.ledger_status_remarks}</Text>
                    )}
                    {meta.can_change_status && (
                        <Button size="sm" variant="outline" colorScheme="blue" onClick={() => setStatusOpen(true)}>Change status</Button>
                    )}
                </HStack>
                <Text fontSize="12px" color="gray.500" mt={2}>
                    Deactivated and defaulter ledgers cannot get new Sale Orders. Pending orders, direct sales and advance bookings show a warning.
                </Text>
            </SectionCard>
            <SectionCard icon="🔗" title="Onboarding Form">
                <DistributorLinkPicker ledgerId={ledgerId} linkedDistributorId={meta.distributor_id} canManage={meta.can_manage_documents}
                    onLinked={(did) => { onLinked(did); setRefreshKey((k) => k + 1); }} />
            </SectionCard>
            <SectionCard icon="📂" title="Document Checklist & Profile Completion">
                <LedgerDocumentChecklist ledgerId={ledgerId} canManage={meta.can_manage_documents} refreshKey={refreshKey} />
                <Text fontSize="11px" color="gray.500" mt={2}>
                    Details (contact, address, bank, transport …) come from the other tabs — save the ledger with "Update" to count them.
                </Text>
            </SectionCard>
            <LedgerStatusModal isOpen={statusOpen} onClose={() => setStatusOpen(false)} ledgerId={ledgerId} ledgerName={ledgerName}
                currentStatus={meta.ledger_status} onChanged={onStatusChanged} />
        </>
    );
}

// ─── Main Component ───────────────────────────────────────────────────────────
const EditLedger = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const toast = useToast();

    const [groupName, setGroupName] = useState("");
    const [groups, setGroups] = useState([]);
    const [activeTab, setActiveTab] = useState("basic");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState({});
    const [employees, setEmployees] = useState([]); // FIX: added
    const [gstVerifying, setGstVerifying] = useState(false);
    const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/

    const toIsoDate = (ddmmyyyy) => {
        if (!ddmmyyyy || typeof ddmmyyyy !== "string") return null;
        const parts = ddmmyyyy.split("/");
        if (parts.length !== 3) return null;
        const [dd, mm, yyyy] = parts;
        if (dd.length !== 2 || mm.length !== 2 || yyyy.length !== 4) return null;
        return `${yyyy}-${mm}-${dd}`;
    };

    const [ledger, setLedger] = useState({
        ledger_name: "",
        group_id: "",
        sub_group_id: "",
        employee_under: "", // FIX: was employee_under_name
        opening_balance: 0,
        balance_type: "Dr",
        opening_date: "",
        mailing_name: "",
        location: "",
        country: "",
        state: "",
        pincode: "",
        pan_no: "",
        gst_no: "",
        gst_verified: 0,
        gst_status: "",
        maintain_bill_by_bill: 0,
        default_credit_period: 0,
        check_credit_days: 0,
        credit_limit: 0,
        inventory_values_affected: 0,
        use_for_payroll: 0,
        activate_interest_calculation: 0,
        od_limit: 0,
    });

    const [bank, setBank] = useState({
        account_holder_name: "",
        account_number: "",
        ifsc_code: "",
        bank_name: "",
        branch_name: "",
        cheque_book_enabled: 0,
        cheque_printing_enabled: 0,
    });

    // FIX: fixed 3 slabs instead of a single free-form slab list
    const [interestSlabs, setInterestSlabs] = useState(SLAB_TYPES.map((_, idx) => makeEmptySlab(idx)));

    // NEW (Package T): State / District / Tehsil / Village (geo master ids)
    const [geo, setGeo] = useState(EMPTY_GEO);
    const [geoTouched, setGeoTouched] = useState(false);
    const geoStates = useGeoList(API_ENDPOINTS.GEO_STATES, undefined, true);
    const geoDistricts = useGeoList(API_ENDPOINTS.GEO_DISTRICTS, { state_id: geo.state_id }, !!geo.state_id);
    const geoTehsils = useGeoList(API_ENDPOINTS.GEO_TEHSILS, { district_id: geo.district_id }, !!geo.district_id);
    const geoVillages = useGeoList(API_ENDPOINTS.GEO_VILLAGES, { tehsil_id: geo.tehsil_id, limit: 2000 }, !!geo.tehsil_id);

    const [crm, setCrm] = useState({
        customer_name: "", customer_dob: "",
        firm_name: "", firm_type: "", firm_email: "", firm_since: "",
        firm_pan: "", firm_aadhar: "", firm_gstn_type: "",
        firm_annual_turnover: "", expected_sale_per_year: "", other_company_detail: "",
        address: "", state: "", district: "", tehsil: "",
        pincode: "", landmark: "", branch: "", contact: "",
        responsible_person_name: "", responsible_person_address: "", responsible_person_contact: "",
        seed_licence_no: "", fert_licence_no: "", pest_licence_no: "", transport_name: "", transport_name_2: "",
        bank_name: "", bank_acc_number: "", bank_ifsc: "", bank_branch: "",
        security_cheque_no1: "", security_cheque_no2: "",
    });

    // NEW (stock-ledger): status, onboarding link and permissions from the details API
    const [meta, setMeta] = useState({
        ledger_status: "ACTIVE", ledger_status_remarks: "", distributor_id: null,
        can_change_status: false, can_manage_documents: false,
    });

    const showToast = useCallback(
        (type, message) => {
            toast({ title: message, status: type === "success" ? "success" : "error", duration: 2000, isClosable: true, position: "bottom-center" });
        },
        [toast]
    );

    const activeConfig = GROUP_CONFIG[groupName] || DEFAULT_GROUP_CONFIG;

    const visibleTabs = TABS.filter((tab) => {
        if (tab.id === "bank") return activeConfig.showBankDetails;
        if (tab.id === "interest") return activeConfig.showInterest;
        return true;
    });

    useEffect(() => {
        if (!visibleTabs.find((t) => t.id === activeTab)) {
            setActiveTab("basic");
        }
    }, [groupName]);

    // FIX: fetch employee dropdown list (same source as CreateLedger.jsx)
    useEffect(() => {
        const fetchEmployees = async () => {
            try {
                const res = await API.get(API_ENDPOINTS?.get_user_list);
                setEmployees(res.data.data || []);
            } catch (err) {
                console.error("fetchEmployees:", err);
            }
        };
        fetchEmployees();
    }, []);

    // Group list for the "Under (Group)" dropdown
    useEffect(() => {
        const fetchGroups = async () => {
            if (!GROUP_LIST_ENDPOINT) {
                console.error("fetchGroups: GROUP_LIST_ENDPOINT is undefined. Set it at the top of EditLedger.jsx");
                showToast("error", "Group list endpoint is not configured.");
                return;
            }
            try {
                const res = await API.get(GROUP_LIST_ENDPOINT);
                const list = Array.isArray(res?.data?.data) ? res.data.data : Array.isArray(res?.data) ? res.data : [];
                setGroups(
                    list.map((g) => ({
                        id: String(g.id ?? g.group_id),
                        name: g.group_name ?? g.name,
                    }))
                );
            } catch (err) {
                console.error("fetchGroups:", err);
                showToast("error", "Failed to load groups.");
            }
        };
        fetchGroups();
    }, [showToast]);

    const fetchIfscDetails = async (ifsc) => {
  try {
    const res = await API.get(API_ENDPOINTS.ifsc_lookup(ifsc));
    return res?.data?.data || null;
  } catch (err) {
    showToast("error", err?.response?.data?.message || "Could not fetch bank details for this IFSC");
    return null;
  }
};

    const fetchLedger = useCallback(async () => {
        setLoading(true);
        try {
            const response = await API.get(`${API_ENDPOINTS.get_ledger_by_id}/${id}`);
            const d = response?.data?.data || response?.data || {};

            setGroupName(d.group_name || "");

            setLedger({
                ledger_name: val(d.ledger_name),
                group_id: d.group_id ? String(d.group_id) : "",
                sub_group_id: d.sub_group_id ? String(d.sub_group_id) : "",
                employee_under: val(d.employee_under), // FIX: id, not name
                opening_balance: val(d.opening_balance, 0),
                balance_type: val(d.balance_type, "Dr"),
                opening_date: d.opening_date ? d.opening_date.slice(0, 10) : "",
                mailing_name: val(d.mailing_name),
                location: val(d.location),
                country: val(d.country),
                state: val(d.state),
                pincode: val(d.pincode),
                pan_no: val(d.pan_no),
                gst_no: val(d.gst_no),
                gst_verified: val(d.gst_verified, 0),
                gst_status: val(d.gst_status),
                maintain_bill_by_bill: val(d.maintain_bill_by_bill, 0),
                default_credit_period: val(d.default_credit_period, 0),
                check_credit_days: val(d.check_credit_days, 0),
                credit_limit: val(d.credit_limit, 0),
                inventory_values_affected: val(d.inventory_values_affected, 0),
                use_for_payroll: val(d.use_for_payroll, 0),
                activate_interest_calculation: val(d.activate_interest_calculation, 0),
                od_limit: val(d.od_limit, 0),
            });

            if (d.bank_detail_id || d.account_number) {
                setBank({
                    account_holder_name: val(d.account_holder_name),
                    account_number: val(d.account_number),
                    ifsc_code: val(d.ifsc_code),
                    bank_name: val(d.bank_name),
                    branch_name: val(d.branch_name),
                    cheque_book_enabled: val(d.cheque_book_enabled, 0),
                    cheque_printing_enabled: val(d.cheque_printing_enabled, 0),
                });
            }

            // FIX: map incoming configs onto the 3 fixed slots by slab_type
            // (falling back to slab_no position for older rows saved before
            // slab_type existed), instead of trusting raw array order.
            const configs = Array.isArray(d.interest_configs) ? d.interest_configs : [];
            const bySlabType = {};
            configs.forEach((c) => {
                const type = c.slab_type || SLAB_TYPES[(Number(c.slab_no) || 1) - 1] || null;
                if (type) bySlabType[type] = c;
            });

            setInterestSlabs(
                SLAB_TYPES.map((type, idx) => {
                    const c = bySlabType[type];
                    if (!c) return makeEmptySlab(idx);
                    return {
                        slab_no: idx + 1,
                        slab_type: type,
                        calculate_transaction_by_transaction: val(c.calculate_transaction_by_transaction, 0),
                        interest_based_on: val(c.interest_based_on),
                        amount_added: val(c.amount_added, 0),
                        amount_deducted: val(c.amount_deducted, 0),
                        rate: val(c.rate, 0),
                        rate_per: val(c.rate_per),
                        rate_on: val(c.rate_on),
                        applicability: val(c.applicability, "Always"),
                        applicability_days: val(c.applicability_days, 0),
                        grace_period: val(c.grace_period, 0),
                        security_enabled: val(c.security_enabled, 0),
                        security_amount: val(c.security_amount, 0),
                    };
                })
            );

            // NEW (Package T): the ledger's saved area ids; nothing is sent unless they are changed
            setGeo(geoFromLedger(d));
            setGeoTouched(false);

            setCrm({
                customer_name: val(d.customer_name),
                customer_dob: d.customer_dob ? d.customer_dob.slice(0, 10) : "",
                firm_name: val(d.firm_name),
                firm_type: val(d.firm_type),
                firm_email: val(d.firm_email),
                firm_since: d.firm_since ? d.firm_since.slice(0, 10) : "",
                firm_pan: val(d.firm_pan),
                firm_aadhar: val(d.firm_aadhar),
                firm_gstn_type: val(d.firm_gstn_type),
                firm_annual_turnover: val(d.firm_annual_turnover),
                expected_sale_per_year: val(d.expected_sale_per_year),
                other_company_detail: val(d.other_company_detail),
                address: val(d.address),
                state: val(d.crm_state || d.state),
                district: val(d.district),
                tehsil: val(d.tehsil),
                pincode: val(d.crm_pincode || d.pincode),
                landmark: val(d.landmark),
                branch: val(d.branch),
                contact: val(d.contact),
                responsible_person_name: val(d.responsible_person_name),
                responsible_person_address: val(d.responsible_person_address),
                responsible_person_contact: val(d.responsible_person_contact),
                seed_licence_no: val(d.seed_licence_no),
                fert_licence_no: val(d.fert_licence_no),
                pest_licence_no: val(d.pest_licence_no),
                transport_name: val(d.transport_name),
                transport_name_2: val(d.transport_name_2), // NEW (stock-ledger)
                bank_name: val(d.crm_bank_name || d.bank_name),
                bank_acc_number: val(d.bank_acc_number),
                bank_ifsc: val(d.bank_ifsc),
                bank_branch: val(d.bank_branch),
                security_cheque_no1: val(d.security_cheque_no1),
                security_cheque_no2: val(d.security_cheque_no2),
            });
            // NEW (stock-ledger)
            setMeta({
                ledger_status: d.ledger_status || "ACTIVE",
                ledger_status_remarks: d.ledger_status_remarks || "",
                distributor_id: d.distributor_id || null,
                can_change_status: !!d.can_change_status,
                can_manage_documents: !!d.can_manage_documents,
            });
        } catch (error) {
            console.error("Fetch ledger error:", error);
            showToast("error", "Failed to load ledger details.");
        } finally {
            setLoading(false);
        }
    }, [id, showToast]);

    useEffect(() => { fetchLedger(); }, [fetchLedger]);

    const handleLedgerChange = (key, value) => {
        if (key === "gst_no") {
            setLedger((prev) => ({ ...prev, gst_no: value, gst_verified: 0, gst_status: "" }));
            if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
            return;
        }
        setLedger((prev) => ({ ...prev, [key]: value }));
        if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
    };

    // Changing the group also resets the sub-group and updates which fields/tabs are visible
    const handleGroupChange = (groupId) => {
        const selected = groups.find((g) => g.id === groupId);
        const name = selected?.name || "";
        const config = GROUP_CONFIG[name] || DEFAULT_GROUP_CONFIG;

        setGroupName(name);
        setLedger((prev) => ({
            ...prev,
            group_id: groupId,
            sub_group_id: "",
            activate_interest_calculation: config.showInterest ? prev.activate_interest_calculation : 0,
        }));
        if (errors.group_id) setErrors((e) => ({ ...e, group_id: undefined }));
    };

    const handleBankChange = async (key, value) => {
    setBank((prev) => ({ ...prev, [key]: value }));

    if (key === "ifsc_code" && IFSC_REGEX.test(value)) {
        const info = await fetchIfscDetails(value);
        if (!info) return;
        setBank((prev) =>
            prev.ifsc_code !== value
                ? prev
                : {
                    ...prev,
                    bank_name: info.bank_name || prev.bank_name,
                    branch_name: info.branch_name || prev.branch_name,
                }
        );
    }
};

// NEW (Package T): a level clears the levels below it; the text names follow (as on create)
const handleGeoChange = (name, value) => {
    const nameOf = (list, key) => list.find((x) => String(x.id) === String(value))?.[key] || "";
    setGeoTouched(true);
    setGeo((prev) => {
        if (name === "state_id") return { ...EMPTY_GEO, state_id: value };
        if (name === "district_id") return { ...prev, district_id: value, tehsil_id: "", village_id: "" };
        if (name === "tehsil_id") return { ...prev, tehsil_id: value, village_id: "" };
        return { ...prev, [name]: value };
    });
    setCrm((prev) => {
        const next = { ...prev };
        if (name === "state_id") {
            next.state = nameOf(geoStates, "state_name");
            next.district = "";
            next.tehsil = "";
        } else if (name === "district_id") {
            next.district = nameOf(geoDistricts, "district_name");
            next.tehsil = "";
        } else if (name === "tehsil_id") {
            next.tehsil = nameOf(geoTehsils, "tehsil_name");
        }
        return next;
    });
};

const handleCrmChange = async (key, value) => {
    setCrm((prev) => ({ ...prev, [key]: value }));

    if (key === "bank_ifsc" && IFSC_REGEX.test(value)) {
        const info = await fetchIfscDetails(value);
        if (!info) return;
        setCrm((prev) =>
            prev.bank_ifsc !== value
                ? prev
                : {
                    ...prev,
                    bank_name: info.bank_name || prev.bank_name,
                    bank_branch: info.branch_name || prev.bank_branch,
                }
        );
    }
};
    const handleSlabChange = (idx, key, value) =>
        setInterestSlabs((prev) => {
            const next = [...prev];
            next[idx] = { ...next[idx], [key]: value };
            return next;
        });

   
    const validate = () => {
        const errs = {};
        if (!ledger.ledger_name?.trim()) errs.ledger_name = "Ledger name is required";
        if (!ledger.group_id) errs.group_id = "Group is required";
        setErrors(errs);
        return Object.keys(errs).length === 0;
    };

    const handleGstVerification = async () => {
        if (!ledger.gst_no) {
            showToast("error", "Enter a GST number");
            return;
        }
        try {
            setGstVerifying(true);
            const res = await API.post(API_ENDPOINTS.Gst_verify, { gst_number: ledger.gst_no });
            const data = res?.data;

            if (!data?.success) {
                showToast("error", data?.message || "GST verification failed");
                return;
            }

            const status = (data.status || "unknown").toLowerCase();

            setLedger((prev) => ({
                ...prev,
                gst_verified: data.isVerified ? 1 : 0,
                gst_status: status,
                state: data.address?.state || prev.state,
                pincode: data.address?.pincode || prev.pincode,
                country: "India",
            }));

            // optional: auto-fill Party Details tab too, same as CreateLedger
            setCrm((prev) => ({
                ...prev,
                firm_name: data.business_name || data.legal_name || prev.firm_name,
                customer_name: data.legal_name || prev.customer_name,
                address: [data.address?.building, data.address?.street, data.address?.location]
                    .filter(Boolean)
                    .join(", "),
                district: data.address?.district || prev.district,
                state: data.address?.state || prev.state,
                pincode: data.address?.pincode || prev.pincode,
                firm_since: toIsoDate(data.reg_date) || prev.firm_since,
            }));

            showToast(data.isVerified ? "success" : "error", `GST ${status.toUpperCase()}`);
        } catch (err) {
            console.error("GST verify error:", err);
            setLedger((prev) => ({ ...prev, gst_verified: 0, gst_status: "error" }));
            showToast("error", "GST verification failed");
        } finally {
            setGstVerifying(false);
        }
    };

        const handleUpdate = async () => {
        if (!validate()) {
            setActiveTab("basic");
            showToast("error", "Please fix validation errors before saving.");
            return;
        }

        setSaving(true);
        try {
            // only send slabs that actually have data, same rule as CreateLedger.jsx
            const filledSlabs = interestSlabs.filter((s) =>
                s.rate || s.amount_added || s.amount_deducted || s.rate_per ||
                s.rate_on || s.grace_period || s.security_amount
            );

            const payload = {
                ledger: {
                    ...ledger,
                    group_id: Number(ledger.group_id),
                    employee_under: ledger.employee_under || null,
                    sub_group_id: ledger.sub_group_id ? Number(ledger.sub_group_id) : null,
                    opening_balance: Number(ledger.opening_balance) || 0,
                    default_credit_period: Number(ledger.default_credit_period) || 0,
                    credit_limit: Number(ledger.credit_limit) || 0,
                    od_limit: Number(ledger.od_limit) || 0,
                },
                bank_details: bank,
                interest_configs: ledger.activate_interest_calculation
                    ? filledSlabs.map(sanitizeSlab)
                    : [],
                other_details: {
                    ...crm,
                    firm_annual_turnover: crm.firm_annual_turnover ? Number(crm.firm_annual_turnover) : null,
                    expected_sale_per_year: crm.expected_sale_per_year ? Number(crm.expected_sale_per_year) : null,
                },
            };

            // NEW (Package T): the area is sent only when it was changed (omitted = unchanged on the
            // server). A started but unfinished choice must reach the tehsil for Sundry Debtors.
            if (geoTouched) {
                if (groupName === "Sundry Debtors" && geo.state_id && !geo.tehsil_id) {
                    setActiveTab("crm");
                    showToast("error", "Please select State, District and Tehsil for this customer");
                    setSaving(false);
                    return;
                }
                payload.geo = {
                    state_id: geo.state_id ? Number(geo.state_id) : null,
                    district_id: geo.district_id ? Number(geo.district_id) : null,
                    tehsil_id: geo.tehsil_id ? Number(geo.tehsil_id) : null,
                    village_id: geo.village_id ? Number(geo.village_id) : null,
                };
            }

            await API.put(`${API_ENDPOINTS.update_ledger}/${id}`, payload);
            showToast("success", "Ledger updated successfully!");
            setTimeout(() => {
                navigate("/accounting-master/view-ledger")
            }, 1000)

        } catch (error) {
            console.error("Update ledger error:", error);
            const msg = error?.response?.data?.message || "Failed to update ledger.";
            showToast("error", msg);
        } finally {
            setSaving(false);
        }
    };


    const tabIndex = visibleTabs.findIndex((t) => t.id === activeTab);


    return (
        <Box bg="surface.card" mt={{ base: 2, md: 5 }} px={{ base: 3, md: 6 }} py={{ base: 3, md: 5 }} borderRadius="16px" boxShadow="sm">
            <Flex justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={4} mb={3}>
                <Box>
                    <Breadcrumb color="#8B8D97" mb={1}>
                        <BreadcrumbItem>
                            <BreadcrumbLink as={Link} to="/dashboard"> <GoHomeFill color="#5570F1" /> </BreadcrumbLink>
                        </BreadcrumbItem>
                        <BreadcrumbItem>
                            <BreadcrumbLink as={Link} to="/accounting-master/view-ledger" color="#8B8D97" fontSize="13px"> Ledger List </BreadcrumbLink>
                        </BreadcrumbItem>
                        <BreadcrumbItem>
                            <BreadcrumbLink isCurrentPage color="#8B8D97" fontSize="13px"> Edit Ledger </BreadcrumbLink>
                        </BreadcrumbItem>
                    </Breadcrumb>
                    <Heading size="md" mt="16px" color="var(--chakra-colors-dktx-h1a202c)"> Edit Ledger</Heading>
                </Box>
            </Flex>

            {loading ? (
                <Center py={24} flexDirection="column" gap={3}>
                    <Spinner size="lg" color="blue.500" thickness="3px" />
                    <Text fontSize="sm" color="gray.500">Loading ledger details…</Text>
                </Center>
            ) : (
                <Box  px={{ base: 2, md: 3 }} py={3}>
                    <Tabs index={tabIndex} onChange={(i) => setActiveTab(visibleTabs[i].id)} variant="enclosed" colorScheme="blue" isLazy>
                        <TabList bg="surface.card" borderRadius="xl" border="1px solid" borderColor="gray.200" p={1} mb={5} boxShadow="sm" overflowX="auto" gap={2}>
                            {visibleTabs.map((tab) => (
                                <Tab key={tab.id} borderRadius="lg" fontSize="sm" fontWeight="500" _selected={{ bg: "blue.500", color: "white", fontWeight: "600" }} _hover={{ bg: "gray.100" }} px={4} py={2}>
                                    <HStack spacing={1.5}>
                                        <Text>{tab.icon}</Text>
                                        <Text>{tab.label}</Text>
                                    </HStack>
                                </Tab>
                            ))}
                        </TabList>

                        <TabPanels>
                            {visibleTabs.map((tab) => (
                                <TabPanel key={tab.id} p={0}>
                                    {tab.id === "basic" && (
                                        <BasicInfoTab ledger={ledger} onChange={handleLedgerChange} errors={errors} config={activeConfig} employees={employees}
                                            groups={groups} groupName={groupName} onGroupChange={handleGroupChange}
                                            onVerifyGst={handleGstVerification} gstVerifying={gstVerifying} />
                                    )}
                                    {tab.id === "bank" && (
                                        <BankTab bank={bank} onChange={handleBankChange} />
                                    )}
                                    {tab.id === "interest" && (
                                        <InterestTab slabs={interestSlabs} onChange={handleSlabChange} interestEnabled={!!ledger.activate_interest_calculation} />
                                    )}
                                    {tab.id === "crm" && (
                                        <CrmTab crm={crm} onChange={handleCrmChange}
                                            geo={geo} onGeoChange={handleGeoChange}
                                            geoLists={{ states: geoStates, districts: geoDistricts, tehsils: geoTehsils, villages: geoVillages }}
                                            needsTehsil={groupName === "Sundry Debtors"} />
                                    )}
                                    {tab.id === "documents" && (
                                        <StatusDocumentsTab ledgerId={id} ledgerName={ledger.ledger_name} meta={meta}
                                            onStatusChanged={(r) => setMeta((m) => ({ ...m, ledger_status: r?.ledger_status || m.ledger_status, ledger_status_remarks: r?.remarks ?? "" }))}
                                            onLinked={(did) => setMeta((m) => ({ ...m, distributor_id: did }))} />
                                    )}
                                </TabPanel>
                            ))}
                        </TabPanels>
                    </Tabs>
                </Box>
            )}
            <HStack justifyContent="end">
                <Button bg="#237086" fontWeight="500" fontSize="14px" color="white" _hover={{ bg: "#1B5A6B" }} px={8} borderRadius="12px" onClick={handleUpdate} isLoading={saving} loadingText="Saving…" isDisabled={loading} textAlign="end">
                    Update
                </Button>
            </HStack>
        </Box>
    );
};

export default EditLedger;