// components/Drafts/DraftBanner.jsx — NEW (transaction drafts, Dec 2026)
// Shown above a transaction form while a draft is open: draft number, last save, saved files.
import React from "react";
import { Box, Flex, Text, Link, Checkbox, HStack, Spinner } from "@chakra-ui/react";
import DraftStatusBadge from "./DraftStatusBadge";

const FIELD_LABELS = { bill_t_image: "Bill / transport image", dispatch_doc_image: "Dispatch document", attachment: "Attachment" };
const when = (v) => (v ? new Date(String(v).replace(" ", "T")).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "");

const DraftBanner = ({ draft }) => {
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

export default DraftBanner;
