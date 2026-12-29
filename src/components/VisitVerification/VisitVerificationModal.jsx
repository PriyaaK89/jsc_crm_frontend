// Visit verification: mark a submitted visit Verified / Not Verified, with remarks, and see the
// audit trail (who changed it, when, and what was recalculated on that day's attendance).
//   PATCH /visits/:id/verification          { status, remarks }
//   GET   /visits/:id/verification-history
// The server decides who may do this (Admin / Super Admin / VERIFY_VISIT); a Not Verified visit
// stops counting in attendance (4-visit rule), performance, visit targets and reports.
import React, { useEffect, useState } from "react";
import {
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  Button, Textarea, Text, Badge, Box, VStack, HStack, Spinner, Divider, useToast, RadioGroup, Radio, Stack,
} from "@chakra-ui/react";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";

export const VERIFICATION_LABEL = {
  PENDING: "Pending",
  VERIFIED: "Verified",
  NOT_VERIFIED: "Not Verified",
};
export const VERIFICATION_COLOR = {
  PENDING: "gray",
  VERIFIED: "green",
  NOT_VERIFIED: "red",
};

export const VerificationBadge = ({ status }) => {
  const s = status || "PENDING";
  return (
    <Badge colorScheme={VERIFICATION_COLOR[s] || "gray"} px={2} py={0.5} borderRadius="full" fontSize="11px">
      {VERIFICATION_LABEL[s] || s}
    </Badge>
  );
};

const unitText = (u) => (u ? String(u).replace("_", " ") : "-");

const VisitVerificationModal = ({ isOpen, onClose, visit, canVerify, onUpdated }) => {
  const toast = useToast();
  const [status, setStatus] = useState("VERIFIED");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    if (!isOpen || !visit) return;
    setStatus(visit.verification_status === "VERIFIED" ? "NOT_VERIFIED" : "VERIFIED");
    setRemarks("");
    setHistory([]);
    setLoadingHistory(true);
    API.get(API_ENDPOINTS.visit_verification_history(visit.id))
      .then((res) => setHistory(res?.data?.data?.history || []))
      .catch(() => setHistory([]))
      .finally(() => setLoadingHistory(false));
  }, [isOpen, visit]);

  const save = async () => {
    if (!visit) return;
    setSaving(true);
    try {
      const res = await API.patch(API_ENDPOINTS.visit_verification(visit.id), {
        status,
        remarks: remarks.trim() || null,
      });
      const data = res?.data?.data || {};
      const note = data.attendance && data.attendance.note ? ` ${data.attendance.note}.` : "";
      toast({
        title: res?.data?.message || "Saved",
        description: note.trim() || undefined,
        status: "success",
        duration: 5000,
        isClosable: true,
      });
      onUpdated?.({
        ...visit,
        verification_status: data.verification_status || status,
        verification_remarks: remarks.trim() || null,
      });
      onClose();
    } catch (err) {
      toast({
        title: err?.response?.data?.message || "Could not update the visit",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg" isCentered scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent borderRadius="12px" mx="12px">
        <ModalHeader fontSize="17px">Visit Verification</ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          {visit && (
            <VStack align="stretch" spacing={3}>
              <Box p={3} bg="gray.50" borderRadius="md" fontSize="14px">
                <Text><b>Employee:</b> {visit.emp_name || visit.employee_name || "-"}</Text>
                <Text><b>Customer:</b> {visit.firm_name || visit.customer_name || "-"}</Text>
                <Text><b>Visit:</b> {visit.created_at ? new Date(visit.created_at).toLocaleString("en-IN") : "-"}</Text>
                <HStack mt={1}>
                  <Text><b>Current status:</b></Text>
                  <VerificationBadge status={visit.verification_status} />
                </HStack>
                {visit.verification_remarks && <Text mt={1}><b>Remarks:</b> {visit.verification_remarks}</Text>}
              </Box>

              {canVerify && (
                <>
                  <RadioGroup value={status} onChange={setStatus}>
                    <Stack direction="row" spacing={6}>
                      <Radio value="VERIFIED" colorScheme="green">Verified</Radio>
                      <Radio value="NOT_VERIFIED" colorScheme="red">Not Verified</Radio>
                    </Stack>
                  </RadioGroup>
                  {status === "NOT_VERIFIED" && (
                    <Text fontSize="12px" color="var(--chakra-colors-tx-red-600)">
                      A Not Verified visit is not counted in attendance (4-visit rule), performance, visit targets or
                      visit reports. If the day is already closed, its attendance and daily salary are recalculated
                      (never for a locked salary month).
                    </Text>
                  )}
                  <Textarea
                    placeholder="Remarks (optional)"
                    value={remarks}
                    maxLength={500}
                    onChange={(e) => setRemarks(e.target.value)}
                    size="sm"
                  />
                </>
              )}

              <Divider />
              <Text fontWeight="600" fontSize="14px">History</Text>
              {loadingHistory ? (
                <Spinner size="sm" />
              ) : history.length === 0 ? (
                <Text fontSize="13px" color="gray.500">No changes yet - the visit is Pending (counted).</Text>
              ) : (
                history.map((h) => (
                  <Box key={h.id} p={2} border="1px solid var(--chakra-colors-dkbd-heeeeee)" borderRadius="md" fontSize="13px">
                    <HStack spacing={2} flexWrap="wrap">
                      <VerificationBadge status={h.old_status} />
                      <Text>to</Text>
                      <VerificationBadge status={h.new_status} />
                      <Text color="var(--chakra-colors-tx-gray-600)">
                        by {h.changed_by_name || `#${h.changed_by}`} on {h.changed_at}
                      </Text>
                    </HStack>
                    {h.remarks && <Text mt={1}>{h.remarks}</Text>}
                    {(h.attendance_unit_before || h.recalculation_note) && (
                      <Text mt={1} color="var(--chakra-colors-tx-gray-600)">
                        Attendance: {unitText(h.attendance_unit_before)} to {unitText(h.attendance_unit_after)}
                        {Number(h.salary_regenerated) === 1 ? " - daily salary regenerated" : ""}
                        {h.recalculation_note ? ` (${h.recalculation_note})` : ""}
                      </Text>
                    )}
                  </Box>
                ))
              )}
            </VStack>
          )}
        </ModalBody>
        <ModalFooter>
          <Button variant="ghost" mr={3} onClick={onClose}>Close</Button>
          {canVerify && (
            <Button colorScheme={status === "NOT_VERIFIED" ? "red" : "green"} onClick={save} isLoading={saving}>
              Save
            </Button>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default VisitVerificationModal;
