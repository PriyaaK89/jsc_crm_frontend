// components/Ledger/DistributorLinkPicker.jsx  — NEW (stock-ledger, Dec 2026)
//
// Link a ledger to its onboarding (distributor) form.
//   GET /ledgers/:id/distributor-matches  -> forms matching by GST, PAN or mobile
//   PUT /ledgers/:id/distributor-link     -> { distributor_id | null, remarks }
// A GST match is a strong suggestion; PAN / mobile matches are only suggestions. Nothing is
// linked until an authorised user picks a form (MANAGE_LEDGER_DOCUMENTS). A form already linked
// to another ledger cannot be picked. Changing or removing an existing link needs a reason.
import React, { useCallback, useEffect, useState } from "react";
import {
  Box, Text, Badge, Button, Input, Radio, RadioGroup, Table, Thead, Tbody, Tr, Th, Td, Spinner, Flex, useToast,
} from "@chakra-ui/react";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";

const MATCH_COLOR = { GST: "green", PAN: "blue", MOBILE: "purple" };

const DistributorLinkPicker = ({ ledgerId, linkedDistributorId, canManage = false, onLinked }) => {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [choice, setChoice] = useState(linkedDistributorId ? String(linkedDistributorId) : "");
  const [manualId, setManualId] = useState("");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!ledgerId) return;
    setLoading(true);
    try {
      const r = await API.get(API_ENDPOINTS.ledger_distributor_matches(ledgerId));
      setRows(r?.data?.data || []);
    } catch (e) {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [ledgerId]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setChoice(linkedDistributorId ? String(linkedDistributorId) : ""); }, [linkedDistributorId]);

  const current = linkedDistributorId ? String(linkedDistributorId) : "";
  const target = choice === "MANUAL" ? manualId.trim() : choice;
  const changingExisting = !!current && target !== current;
  const unchanged = target === current;

  const save = async () => {
    if (choice === "MANUAL" && !/^\d+$/.test(manualId.trim())) {
      toast({ title: "Enter the onboarding form number", status: "warning", duration: 3000, isClosable: true });
      return;
    }
    if (changingExisting && remarks.trim().length < 3) {
      toast({ title: "Please enter the reason for changing the link", status: "warning", duration: 3000, isClosable: true });
      return;
    }
    try {
      setSaving(true);
      const r = await API.put(API_ENDPOINTS.ledger_distributor_link(ledgerId), {
        distributor_id: target ? Number(target) : null,
        remarks: remarks.trim(),
      });
      toast({ title: r?.data?.message || "Onboarding form linked", status: "success", duration: 2500, isClosable: true });
      setRemarks("");
      onLinked && onLinked(target ? Number(target) : null, r?.data?.data);
      load();
    } catch (err) {
      toast({ title: err?.response?.data?.message || "Failed to link the onboarding form", status: "error", duration: 4000, isClosable: true });
    } finally {
      setSaving(false);
    }
  };

  if (!ledgerId) {
    return <Text fontSize="12px" color="gray.500">Save the ledger first; the onboarding form can then be linked from Edit Ledger.</Text>;
  }
  if (loading) return <Spinner size="sm" />;

  return (
    <Box>
      <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)" mb={2}>
        {current ? `Linked to onboarding form #${current}.` : "No onboarding form is linked."} Matches are suggestions —
        pick the right form and save.
      </Text>
      <RadioGroup value={choice} onChange={setChoice} isDisabled={!canManage}>
        <Box overflowX="auto">
          <Table size="sm">
            <Thead><Tr><Th></Th><Th>Form #</Th><Th>Firm</Th><Th>Owner</Th><Th>GST</Th><Th>District</Th><Th>Matched by</Th><Th>Linked ledger</Th></Tr></Thead>
            <Tbody>
              {rows.length === 0 && (
                <Tr><Td colSpan={8}><Text fontSize="12px" color="gray.500">No onboarding form matches this ledger's GST, PAN or mobile.</Text></Td></Tr>
              )}
              {rows.map((d) => (
                <Tr key={d.distributor_id} opacity={d.selectable ? 1 : 0.55}>
                  <Td><Radio value={String(d.distributor_id)} isDisabled={!d.selectable} /></Td>
                  <Td fontSize="13px">{d.distributor_id}</Td>
                  <Td fontSize="13px">{d.firm_name}</Td>
                  <Td fontSize="13px">{d.customer_name}</Td>
                  <Td fontSize="12px">{d.gst_number || "—"}</Td>
                  <Td fontSize="12px">{d.district || "—"}</Td>
                  <Td>{(d.matched_by || []).map((m) => <Badge key={m} mr={1} fontSize="9px" colorScheme={MATCH_COLOR[m] || "gray"}>{m}</Badge>)}</Td>
                  <Td fontSize="12px">{d.linked_ledger_name || "—"}</Td>
                </Tr>
              ))}
              <Tr>
                <Td><Radio value="MANUAL" /></Td>
                <Td colSpan={7}>
                  <Flex align="center" gap={2}>
                    <Text fontSize="12px">Another form #</Text>
                    <Input size="xs" maxW="110px" value={manualId} onChange={(e) => { setManualId(e.target.value); setChoice("MANUAL"); }} isDisabled={!canManage} />
                  </Flex>
                </Td>
              </Tr>
              {current && (
                <Tr>
                  <Td><Radio value="" /></Td>
                  <Td colSpan={7}><Text fontSize="12px">Remove the link</Text></Td>
                </Tr>
              )}
            </Tbody>
          </Table>
        </Box>
      </RadioGroup>
      {canManage && (
        <Flex mt={3} gap={2} align="center" flexWrap="wrap">
          {changingExisting && (
            <Input size="sm" flex="1" minW="220px" maxLength={255} placeholder="Reason for changing the link (required)"
              value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          )}
          <Button size="sm" colorScheme="teal" onClick={save} isLoading={saving} isDisabled={unchanged}>Save link</Button>
        </Flex>
      )}
      {!canManage && <Text fontSize="11px" color="gray.500" mt={2}>Only an authorised user can link onboarding forms.</Text>}
    </Box>
  );
};

export default DistributorLinkPicker;
