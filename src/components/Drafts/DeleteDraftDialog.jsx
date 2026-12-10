// components/Drafts/DeleteDraftDialog.jsx — NEW (transaction drafts, Dec 2026)
// Confirm deleting a draft. The draft is kept as "Deleted" for audit; posted vouchers are not affected.
import React, { useState } from "react";
import {
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  Button, Input, Text, useToast,
} from "@chakra-ui/react";
import { discardDraft } from "../../services/transactionDraftApi";

const DeleteDraftDialog = ({ draft, onClose, onDeleted }) => {
  const toast = useToast();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!draft || busy) return;
    setBusy(true);
    try {
      const res = await discardDraft(draft.id, reason.trim());
      toast({ title: res?.data?.message || `Draft #${draft.id} deleted`, status: "success", duration: 2500, isClosable: true });
      setReason("");
      onDeleted && onDeleted(draft);
      onClose();
    } catch (err) {
      toast({ title: err?.response?.data?.message || "Could not delete the draft", status: "error", duration: 4000, isClosable: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen={!!draft} onClose={onClose} isCentered size="md">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader fontSize="md">Delete draft #{draft?.id}?</ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          <Text fontSize="13px" mb={3}>
            The draft is removed from the list. It is kept as "Deleted" for audit and can be seen with the
            Deleted filter. No voucher, stock or ledger entry is affected.
          </Text>
          <Input size="sm" placeholder="Reason (optional)" maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} />
        </ModalBody>
        <ModalFooter>
          <Button size="sm" variant="ghost" mr={2} onClick={onClose}>Cancel</Button>
          <Button size="sm" colorScheme="red" onClick={confirm} isLoading={busy}>Delete draft</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default DeleteDraftDialog;
