// components/Drafts/DraftBanner.jsx — NEW (transaction drafts, Dec 2026)
// Shown above a transaction form while a draft is open: draft number, last save, saved files.
import React from "react";
import { Box, Flex, Text, Link, Checkbox, HStack, Spinner, Input, Badge } from "@chakra-ui/react";
import DraftStatusBadge from "./DraftStatusBadge";

const FIELD_LABELS = { bill_t_image: "Bill / transport image", dispatch_doc_image: "Dispatch document", attachment: "Attachment" };
const when = (v) => (v ? new Date(String(v).replace(" ", "T")).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "");

const DraftBanner = ({ draft }) => {
  // NEW (31 Dec 2026): full edit of a cancelled voucher
  if (draft.isEditing) return <EditBanner draft={draft} />;
  if (draft.loading) {
    return (
      <Flex align="center" gap={2} mb={3} px={3} py={2} bg="orange.50" border="1px solid" borderColor="orange.200" borderRadius="md">
        <Spinner size="sm" /><Text fontSize="13px">Opening draft…</Text>
      </Flex>
    );
  }
  if (!draft.isDraftOpen) return null;
  const d = draft.draft;
  return (
    <Box mb={3} px={3} py={2} bg="orange.50" border="1px solid" borderColor="orange.200" borderRadius="md">
      <Flex justify="space-between" align="center" flexWrap="wrap" gap={2}>
        <HStack spacing={2}>
          <DraftStatusBadge status={d.status} />
          <Text fontSize="13px" fontWeight="600">Draft #{d.id}</Text>
          <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)">
            last saved {when(d.updated_at)} by {d.updated_by_name || d.created_by_name || "—"}. Save/Post creates the voucher.
          </Text>
        </HStack>
        <Link fontSize="12px" color="var(--chakra-colors-tx-teal-700)" onClick={draft.closeDraft}>Close draft</Link>
      </Flex>
      {draft.readOnly && (
        <Text fontSize="12px" color="var(--chakra-colors-tx-red-700)" mt={1}>
          View only{d.created_by_name ? ` — this draft belongs to ${d.created_by_name}` : ""}. You cannot save or post it; close the draft to enter a new transaction.
        </Text>
      )}
      {draft.savedAttachments.length > 0 && (
        <Box mt={2}>
          <Text fontSize="12px" color="var(--chakra-colors-tx-gray-700)" mb={1}>Files saved with this draft (used when posting unless you choose a new file or untick):</Text>
          {draft.savedAttachments.map((a) => (
            <HStack key={a.id} spacing={2}>
              <Checkbox size="sm" isChecked={!!draft.keptFields[a.field_name]} onChange={(e) => draft.setKeepAttachment(a.field_name, e.target.checked)}>
                <Text fontSize="12px">{FIELD_LABELS[a.field_name] || a.field_name}:</Text>
              </Checkbox>
              {a.url ? (
                <Link href={a.url} isExternal fontSize="12px" color="var(--chakra-colors-tx-teal-700)">{a.original_name || "file"}</Link>
              ) : (
                <Text fontSize="12px">{a.original_name || "file"}</Text>
              )}
            </HStack>
          ))}
        </Box>
      )}
    </Box>
  );
};

// NEW (31 Dec 2026): shown instead of the draft banner while a cancelled voucher is being edited
const EditBanner = ({ draft }) => {
  if (draft.editLoading || !draft.editInfo) {
    return (
      <Flex align="center" gap={2} mb={3} px={3} py={2} bg="purple.50" border="1px solid" borderColor="purple.200" borderRadius="md">
        <Spinner size="sm" /><Text fontSize="13px">Opening the cancelled voucher for editing…</Text>
      </Flex>
    );
  }
  const v = draft.editInfo;
  const short = String(draft.editReason || "").trim().length < 3;
  return (
    <Box mb={3} px={3} py={2} bg="purple.50" border="1px solid" borderColor="purple.200" borderRadius="md">
      <Flex justify="space-between" align="center" flexWrap="wrap" gap={2}>
        <HStack spacing={2} flexWrap="wrap">
          <Badge colorScheme={v.is_active_edit ? "green" : "red"} fontSize="10px">{v.is_active_edit ? "ACTIVE" : "CANCELLED"}</Badge>{/* CHANGED (31 Dec 2026) */}
          <Text fontSize="13px" fontWeight="600">Editing {v.voucher_label} {v.voucher_no || `#${v.voucher_id}`}</Text>
          <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)">
            {v.is_active_edit
              ? "Change anything (items, quantities, rates, ledgers, extra ledgers, amounts, bills). Save keeps the same number and posts the new figures at once; stock and bills are checked first, and if a check fails nothing changes."
              : "Change anything (items, quantities, rates, ledgers, extra ledgers, amounts, bills). Save keeps the same number and the voucher stays cancelled until you reactivate it; reactivating posts the new figures."}
          </Text>
        </HStack>
        <Link fontSize="12px" color="var(--chakra-colors-tx-teal-700)" onClick={draft.cancelEdit}>Close without saving</Link>
      </Flex>
      <Flex mt={2} align="center" gap={2} flexWrap="wrap">
        <Text fontSize="12px" fontWeight="600" whiteSpace="nowrap">Reason for the change *</Text>
        <Input
          size="sm" maxW="460px" bg="surface.card" fontSize="13px"
          value={draft.editReason}
          onChange={(e) => draft.setEditReason(e.target.value)}
          placeholder="e.g. wrong quantity and rate entered"
          maxLength={500}
          isInvalid={short && String(draft.editReason || "").length > 0}
        />
        {short && <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)">at least 3 characters, needed to save</Text>}
      </Flex>
    </Box>
  );
};

export default DraftBanner;
