// components/Ledger/LedgerDocumentChecklist.jsx  — NEW (stock-ledger, Dec 2026)
//
// Document checklist + profile completion for a ledger.
//
//  * Edit mode  (ledgerId given): loads GET /ledgers/:id/profile, shows the completion %, every
//    document / detail with where it came from (onboarding form, manual tick, ledger field),
//    the onboarding cheque photos with their classification, and saves with
//    PUT /ledgers/:id/document-checklist.
//  * Create mode (no ledgerId): loads GET /ledger-profile-requirements and lets the user tick
//    the documents received; the parent sends `value` as `document_checklist` in the
//    create-ledger payload.
//
// Documents found on the linked onboarding form are AVAILABLE automatically and cannot be
// un-ticked here. Mandatory documents cannot be marked "Not applicable". Ticking needs the
// MANAGE_LEDGER_DOCUMENTS permission (the backend checks it again).
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Box, Text, Badge, Progress, Select, Input, Button, HStack, VStack, Flex, Link, Spinner, Checkbox,
  Table, Thead, Tbody, Tr, Th, Td, Tooltip, useToast,
} from "@chakra-ui/react";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";

const STATUS_COLOR = { AVAILABLE: "green", PENDING: "red", NOT_APPLICABLE: "gray" };
const STATUS_LABEL = { AVAILABLE: "Available", PENDING: "Pending", NOT_APPLICABLE: "Not applicable" };
const SOURCE_LABEL = { ONBOARDING: "Onboarding form", MANUAL: "Marked manually", LEDGER: "Ledger details" };
const REQ_LABEL = { MANDATORY: "Mandatory", CONDITIONAL: "If applicable", OPTIONAL: "Optional" };
const CHEQUE_OPTIONS = [
  { value: "", label: "Not classified" },
  { value: "CANCELLED", label: "Cancelled cheque" },
  { value: "SECURITY", label: "Security cheque" },
  { value: "OTHER", label: "Other" },
];

const completionColor = (p) => (p >= 100 ? "green" : p >= 60 ? "yellow" : "red");

// ─────────────────────────────── create mode ───────────────────────────────
const CreateModeChecklist = ({ value = [], onChange }) => {
  const [reqs, setReqs] = useState([]);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    API.get(API_ENDPOINTS.ledger_profile_requirements)
      .then((r) => { setReqs(r?.data?.data || []); setCanManage(!!r?.data?.can_manage_documents); })
      .catch(() => setReqs([]))
      .finally(() => setLoading(false));
  }, []);

  const byCode = useMemo(() => Object.fromEntries((value || []).map((v) => [v.doc_code, v])), [value]);
  const set = (code, status) => {
    const rest = (value || []).filter((v) => v.doc_code !== code);
    onChange && onChange(status ? [...rest, { doc_code: code, status }] : rest);
  };

  if (loading) return <Spinner size="sm" />;
  const docs = reqs.filter((r) => r.kind === "DOCUMENT");
  if (!docs.length) return <Text fontSize="sm" color="gray.500">No document list is configured.</Text>;

  return (
    <Box>
      <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)" mb={2}>
        Tick the documents you have received. Documents on the linked onboarding form are picked up
        automatically after saving, and the details (contact, bank, transport …) are read from this form.
        {!canManage && " You do not have permission to mark documents; ask an authorised user."}
      </Text>
      <Table size="sm" variant="simple">
        <Thead><Tr><Th>Document</Th><Th>Needed</Th><Th>For</Th><Th>Status</Th></Tr></Thead>
        <Tbody>
          {docs.map((r) => (
            <Tr key={r.code}>
              <Td fontSize="13px">{r.label}</Td>
              <Td><Badge fontSize="9px" colorScheme={r.requirement === "MANDATORY" ? "red" : r.requirement === "OPTIONAL" ? "gray" : "purple"}>{REQ_LABEL[r.requirement] || r.requirement}</Badge></Td>
              <Td fontSize="11px" color="var(--chakra-colors-tx-gray-600)">{r.firm_types ? r.firm_types.join(", ") : "All firm types"}{r.rule === "GST_REGISTERED" ? " (GST registered)" : ""}</Td>
              <Td>
                <Select size="xs" maxW="170px" isDisabled={!canManage} value={byCode[r.code]?.status || ""} onChange={(e) => set(r.code, e.target.value)}>
                  <option value="">Pending</option>
                  <option value="AVAILABLE">Available</option>
                  {r.requirement !== "MANDATORY" && <option value="NOT_APPLICABLE">Not applicable</option>}
                </Select>
              </Td>
            </Tr>
          ))}
        </Tbody>
      </Table>
    </Box>
  );
};

// ─────────────────────────────── edit mode ───────────────────────────────
const EditModeChecklist = ({ ledgerId, canManage, onSaved, refreshKey }) => {
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [edits, setEdits] = useState({});          // doc_code -> { status, remarks }
  const [cheques, setCheques] = useState({});      // slot -> cheque_type
  const [chequeChanged, setChequeChanged] = useState(false);
  const [chequeRemarks, setChequeRemarks] = useState("");

  const load = useCallback(async () => {
    if (!ledgerId) return;
    setLoading(true);
    try {
      const r = await API.get(API_ENDPOINTS.ledger_profile(ledgerId));
      const p = r?.data?.data || null;
      setProfile(p);
      setEdits({});
      setCheques(Object.fromEntries((p?.cheque_photos || []).map((c) => [c.slot, c.cheque_type || ""])));
      setChequeChanged(!!p?.cheque_details_changed);
      setChequeRemarks(p?.cheque_details_changed_remarks || "");
    } catch (e) {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [ledgerId]);

  useEffect(() => { load(); }, [load, refreshKey]);

  if (loading) return <Spinner size="sm" />;
  if (!profile) return <Text fontSize="sm" color="red.500">Could not load the document checklist.</Text>;

  const statusOf = (item) => edits[item.code]?.status ?? (item.source === "MANUAL" ? item.status : "");
  const setItem = (code, patch) => setEdits((prev) => ({ ...prev, [code]: { ...(prev[code] || {}), ...patch } }));

  const save = async () => {
    const document_checklist = Object.entries(edits).map(([doc_code, e]) => ({
      doc_code,
      status: e.status || "PENDING",
      remarks: e.remarks ?? undefined,
    }));
    const body = {
      cheque_details_changed: chequeChanged ? 1 : 0,
      cheque_details_changed_remarks: chequeChanged ? chequeRemarks : "",
    };
    if (canManage && document_checklist.length) body.document_checklist = document_checklist;
    if (canManage && profile.cheque_photos.length) {
      body.cheque_classification = profile.cheque_photos.map((c) => ({ slot: c.slot, cheque_type: cheques[c.slot] || null }));
    }
    try {
      setSaving(true);
      const r = await API.put(API_ENDPOINTS.ledger_document_checklist(ledgerId), body);
      toast({ title: r?.data?.message || "Checklist saved", status: "success", duration: 2500, isClosable: true });
      const p = r?.data?.data;
      if (p) { setProfile(p); setEdits({}); }
      onSaved && onSaved(p);
    } catch (err) {
      toast({ title: err?.response?.data?.message || "Failed to save the checklist", status: "error", duration: 4000, isClosable: true });
    } finally {
      setSaving(false);
    }
  };

  const docs = profile.items.filter((i) => i.kind === "DOCUMENT");
  const details = profile.items.filter((i) => i.kind === "DETAIL");

  return (
    <Box>
      <Flex align="center" gap={3} mb={2} flexWrap="wrap">
        <Text fontWeight="600" fontSize="sm">Profile completion</Text>
        <Box flex="1" minW="160px">
          <Progress value={profile.completion_percent} colorScheme={completionColor(profile.completion_percent)} size="sm" borderRadius="md" />
        </Box>
        <Text fontWeight="700" fontSize="sm">{profile.completion_percent}%</Text>
        <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)">({profile.available_count} of {profile.counted_total} · {profile.pending_count} pending)</Text>
      </Flex>
      <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)" mb={3}>
        Firm type: {profile.firm_type_label || "not set"} · GST: {profile.gst_registered ? "registered" : "not registered"} ·
        Onboarding form: {profile.onboarding ? `#${profile.onboarding.distributor_id} ${profile.onboarding.firm_name || ""}` : "not linked"}
      </Text>

      <Text fontWeight="600" fontSize="sm" mb={1}>Documents</Text>
      <Box overflowX="auto">
        <Table size="sm">
          <Thead><Tr><Th>Document</Th><Th>Needed</Th><Th>Status</Th><Th>Source / files</Th><Th>Mark</Th><Th>Remarks</Th></Tr></Thead>
          <Tbody>
            {docs.map((i) => {
              const fromOnboarding = i.source === "ONBOARDING";
              // not applicable because of the firm type / GST (not a manual choice): nothing to mark
              const notApplicableByRule = i.status === "NOT_APPLICABLE" && i.source !== "MANUAL";
              const editable = canManage && !fromOnboarding && !notApplicableByRule;
              return (
                <Tr key={i.code} bg={i.status === "PENDING" && i.counted ? "red.50" : undefined}>
                  <Td fontSize="13px">{i.label}</Td>
                  <Td><Badge fontSize="9px" colorScheme={i.requirement === "MANDATORY" ? "red" : i.requirement === "OPTIONAL" ? "gray" : "purple"}>{REQ_LABEL[i.requirement] || i.requirement}</Badge></Td>
                  <Td>
                    <Tooltip label={i.reason || ""} isDisabled={!i.reason} hasArrow>
                      <Badge colorScheme={STATUS_COLOR[i.status]} fontSize="9px">{STATUS_LABEL[i.status]}</Badge>
                    </Tooltip>
                  </Td>
                  <Td fontSize="12px">
                    {i.source && <Text color="var(--chakra-colors-tx-gray-600)">{SOURCE_LABEL[i.source]}</Text>}
                    {(i.files || []).map((f, k) => f.url
                      ? <Link key={k} href={f.url} isExternal color="var(--chakra-colors-tx-teal-600)" display="block">{f.label}</Link>
                      : <Text key={k} color="gray.500">{f.label}</Text>)}
                  </Td>
                  <Td>
                    {fromOnboarding ? <Text fontSize="11px" color="gray.500">Automatic</Text> : (
                      <Select size="xs" maxW="150px" isDisabled={!editable}
                        value={statusOf(i)} onChange={(e) => setItem(i.code, { status: e.target.value })}>
                        <option value="">Pending</option>
                        <option value="AVAILABLE">Available</option>
                        {i.requirement !== "MANDATORY" && <option value="NOT_APPLICABLE">Not applicable</option>}
                      </Select>
                    )}
                  </Td>
                  <Td>
                    {editable ? (
                      <Input size="xs" maxW="180px" maxLength={255} value={edits[i.code]?.remarks ?? i.remarks ?? ""}
                        onChange={(e) => setItem(i.code, { remarks: e.target.value, status: statusOf(i) || "PENDING" })} />
                    ) : <Text fontSize="11px">{i.remarks || ""}</Text>}
                  </Td>
                </Tr>
              );
            })}
          </Tbody>
        </Table>
      </Box>

      <Text fontWeight="600" fontSize="sm" mt={4} mb={1}>Details</Text>
      <Flex flexWrap="wrap" gap={2}>
        {details.map((i) => (
          <Tooltip key={i.code} label={i.value || i.reason || "Fill this in the ledger form"} hasArrow>
            <Badge colorScheme={STATUS_COLOR[i.status]} variant={i.requirement === "OPTIONAL" ? "outline" : "subtle"} fontSize="10px" px={2} py={1}>
              {i.label}{i.requirement === "OPTIONAL" ? " (optional)" : ""}: {STATUS_LABEL[i.status]}
            </Badge>
          </Tooltip>
        ))}
      </Flex>

      <Text fontWeight="600" fontSize="sm" mt={4} mb={1}>Cheque photos from the onboarding form</Text>
      {profile.cheque_photos.length === 0 ? (
        <Text fontSize="12px" color="gray.500">No cheque photos on the linked onboarding form.</Text>
      ) : (
        <VStack align="stretch" spacing={2}>
          <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)">
            The onboarding form does not say whether these are cancelled or security cheques. Classify each photo;
            only a photo classified as "Cancelled cheque" completes the Cancelled Cheque document.
          </Text>
          {profile.cheque_photos.map((c) => (
            <HStack key={c.slot} spacing={3}>
              {c.url ? <Link href={c.url} isExternal color="var(--chakra-colors-tx-teal-600)" fontSize="13px" minW="120px">{c.label}</Link> : <Text fontSize="13px" minW="120px">{c.label}</Text>}
              <Select size="xs" maxW="200px" isDisabled={!canManage} value={cheques[c.slot] || ""}
                onChange={(e) => setCheques((p) => ({ ...p, [c.slot]: e.target.value }))}>
                {CHEQUE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            </HStack>
          ))}
        </VStack>
      )}

      <Box mt={4}>
        <Checkbox size="sm" isChecked={chequeChanged} onChange={(e) => setChequeChanged(e.target.checked)}>
          Cheque details changed after onboarding
        </Checkbox>
        {chequeChanged && (
          <Input mt={2} size="sm" maxLength={255} placeholder="What changed? (e.g. new security cheque numbers)"
            value={chequeRemarks} onChange={(e) => setChequeRemarks(e.target.value)} />
        )}
      </Box>

      <Flex justify="flex-end" mt={4}>
        <Button size="sm" colorScheme="teal" onClick={save} isLoading={saving}>Save checklist</Button>
      </Flex>
    </Box>
  );
};

const LedgerDocumentChecklist = ({ ledgerId, canManage = false, value, onChange, onSaved, refreshKey }) =>
  ledgerId
    ? <EditModeChecklist ledgerId={ledgerId} canManage={canManage} onSaved={onSaved} refreshKey={refreshKey} />
    : <CreateModeChecklist value={value} onChange={onChange} />;

export default LedgerDocumentChecklist;
