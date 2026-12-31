// components/Drafts/DraftActions.jsx — NEW (transaction drafts, Dec 2026)
// "Save as Draft" and "Drafts (n)" buttons, placed next to a form's existing Save button.
// Shown only to users with a Transaction Drafts permission (Admin / Super Admin: always).
//   Drafts (n)     any draft permission
//   Save as Draft  new draft: CREATE_TRANSACTION_DRAFTS; open draft: the server's can_edit
import React, { useCallback, useEffect, useState } from "react";
import { Button, HStack, Tooltip, useDisclosure } from "@chakra-ui/react";
import { listDrafts } from "../../services/transactionDraftApi";
import useDraftPermissions from "../../hook/useDraftPermissions";
import DraftsDrawer from "./DraftsDrawer";

const DraftActions = ({ draft, onSaveDraft, isDisabled = false, size = "md" }) => {
  const drawer = useDisclosure();
  const [count, setCount] = useState(null);
  const perms = useDraftPermissions();

  const refreshCount = useCallback(async () => {
    if (!perms.canRead) return;
    try {
      const res = await listDrafts({ transaction_type: draft.transactionType, status: "DRAFT", limit: 1 });
      setCount(res?.data?.pagination?.total ?? 0);
    } catch (e) {
      setCount(null);
    }
  }, [draft.transactionType, perms.canRead]);

  // refresh after a draft is opened, saved or posted
  useEffect(() => {
    refreshCount();
  }, [refreshCount, draft.draftId, draft.draft?.version]);

  if (draft.isEditing) return null; // NEW (31 Dec 2026): no drafts while a cancelled voucher is edited
  if (perms.loading || (!perms.canRead && !perms.canCreate)) return null;

  // an open draft is saved as an edit; a new form creates a draft
  const allowed = draft.isDraftOpen ? !!draft.draft?.can_edit : perms.canCreate;
  const showSave = draft.isDraftOpen || perms.canCreate;
  const reason = draft.isDraftOpen && !allowed ? "You do not have permission to edit this draft" : "";

  return (
    <HStack spacing={2}>
      {perms.canRead && (
        <Button size={size} variant="ghost" colorScheme="teal" fontSize="13px" onClick={drawer.onOpen}>
          Drafts{count !== null ? ` (${count})` : ""}
        </Button>
      )}
      {showSave && (
        <Tooltip label={reason} isDisabled={!reason} hasArrow>
          <span>
            <Button
              size={size}
              variant="outline"
              colorScheme="teal"
              fontSize="14px"
              borderRadius="12px"
              onClick={onSaveDraft}
              isLoading={draft.saving}
              loadingText="Saving draft…"
              isDisabled={isDisabled || draft.loading || !allowed}
            >
              Save as Draft
            </Button>
          </span>
        </Tooltip>
      )}
      {perms.canRead && (<DraftsDrawer
        isOpen={drawer.isOpen}
        onClose={drawer.onClose}
        transactionType={draft.transactionType}
        currentDraftId={draft.draftId}
        onCountChange={setCount}
      />)}
    </HStack>
  );
};

export default DraftActions;
