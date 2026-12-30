// NEW (Dec 2026 - Package HR): draft status + "Save as Draft" / "Discard Draft" for the Offer Letter,
// Joining Letter and Create User forms.
import React from "react";
import { Badge, Box, Button, Flex, HStack, Icon, Text, useDisclosure } from "@chakra-ui/react";
import { FiSave, FiTrash2, FiCheckCircle, FiDownload, FiUploadCloud, FiAlertTriangle } from "react-icons/fi";
import ConfirmActionModal from "../../../components/common/ConfirmActionModal";
import { formatSavedAt } from "./letterDraft";

const STATUS = {
  draft: { label: "Draft saved", scheme: "orange", icon: FiSave },
  downloaded: { label: "Downloaded - not uploaded yet", scheme: "blue", icon: FiDownload },
  uploaded: { label: "Uploaded to Verify Documents", scheme: "green", icon: FiUploadCloud },
};

const DraftStatusBar = ({
  draft,                 // the saved draft (or null)
  dirty = false,         // the form has changes that are not saved
  notSetUp = false,      // SQL HR1 not run yet
  onSave,                // async
  onDiscard,             // async (optional)
  saving = false,
  saveLabel = "Save as Draft",
  discardMessage = "The saved details will be removed. A letter already uploaded to Verify Documents is not affected.",
}) => {
  const confirm = useDisclosure();
  const st = draft ? STATUS[draft.status] || STATUS.draft : null;
  const savedBy = draft?.updated_by_name || draft?.created_by_name;

  return (
    <Box
      mb={6}
      p={3}
      borderRadius="12px"
      border="1px solid"
      borderColor={dirty ? "orange.200" : "gray.200"}
      bg={dirty ? "orange.50" : "gray.50"}
    >
      <Flex justify="space-between" align={{ base: "flex-start", md: "center" }} gap={3} direction={{ base: "column", md: "row" }}>
        <Box>
          {notSetUp ? (
            <HStack spacing={2}>
              <Icon as={FiAlertTriangle} color="orange.500" />
              <Text fontSize="13px" color="orange.700">
                Drafts are not set up on the server yet (SQL HR1). Everything else works as before.
              </Text>
            </HStack>
          ) : st ? (
            <HStack spacing={2} flexWrap="wrap">
              <Badge colorScheme={st.scheme} borderRadius="full" px={2} py={0.5} display="flex" alignItems="center" gap={1}>
                <Icon as={st.icon} /> {st.label}
              </Badge>
              <Text fontSize="12px" color="gray.600">
                Last saved {formatSavedAt(draft.updated_at)}
                {savedBy ? ` by ${savedBy}` : ""}
              </Text>
              {dirty && (
                <Badge colorScheme="orange" variant="outline" borderRadius="full" px={2}>
                  Unsaved changes
                </Badge>
              )}
            </HStack>
          ) : (
            <HStack spacing={2}>
              <Icon as={FiCheckCircle} color="gray.400" />
              <Text fontSize="13px" color="gray.600">
                Not saved yet. Use <b>Save as Draft</b> to keep these details and continue later.
              </Text>
            </HStack>
          )}
        </Box>
        <HStack spacing={2} flexShrink={0}>
          {draft && onDiscard && (
            <Button size="sm" variant="ghost" colorScheme="red" leftIcon={<FiTrash2 />} onClick={confirm.onOpen} isDisabled={saving}>
              Discard Draft
            </Button>
          )}
          <Button
            size="sm"
            colorScheme="orange"
            leftIcon={<FiSave />}
            onClick={onSave}
            isLoading={saving}
            loadingText="Saving..."
            isDisabled={notSetUp}
          >
            {saveLabel}
          </Button>
        </HStack>
      </Flex>

      <ConfirmActionModal
        isOpen={confirm.isOpen}
        onClose={confirm.onClose}
        tone="danger"
        title="Discard this draft?"
        message={discardMessage}
        confirmLabel="Discard"
        onConfirm={async () => {
          await onDiscard?.();
          confirm.onClose();
        }}
      />
    </Box>
  );
};

export default DraftStatusBar;
