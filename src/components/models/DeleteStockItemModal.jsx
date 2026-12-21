import React, { useState } from "react";
import { Modal, ModalOverlay, ModalContent, ModalBody, ModalFooter, ModalCloseButton, Button, Text, useToast, Flex } from "@chakra-ui/react";
import ConfirmActionModal from "../common/ConfirmActionModal"; // NEW (Package F)
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";

const DeleteStockItemModal = ({ isDeleteModalOpen, onClose, selectedId, getStockItemList }) => {
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const deleteStockItem = async () => {
    setLoading(true);
    try {
      const response = await API.delete(`${API_ENDPOINTS.deleteStockItem}/${selectedId}`);

      if (response?.status === 200) {
        toast({
          title: "Success",
          description: response?.data?.message || "Stock item deleted successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        onClose();
        await getStockItemList();
      }
    } catch (error) {
      console.log(error);

      // Pull the real backend message (e.g. the 409 "related transactions" message)
      const Message =
        error?.response?.data?.message || "Failed to delete stock item";

      toast({
        title: "Error",
        description: Message,
        status: "error",
        duration: 4000,
        isClosable: true,
      });
      // Don't close the modal or refresh the list on failure —
      // the item still exists, nothing changed.
    } finally {
      setLoading(false);
    }
  };
  // Package F (Dec 2026): same action, new look — ConfirmActionModal (spinner + no double click)
  return (
    <ConfirmActionModal
      isOpen={isDeleteModalOpen}
      onClose={onClose}
      onConfirm={deleteStockItem}
      isLoading={loading}
      tone="danger"
      title="Delete Item"
      message={<>Are you sure you want to <b>delete</b> this Item?</>}
      note="This action cannot be undone."
      confirmLabel="Delete"
    />
  );
};

export default DeleteStockItemModal;