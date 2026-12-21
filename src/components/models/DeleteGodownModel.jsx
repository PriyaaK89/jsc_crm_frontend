import React, { useState } from "react";
import { Modal, ModalOverlay, ModalContent, ModalBody, ModalFooter, ModalCloseButton, Button, Text, useToast, Flex} from "@chakra-ui/react";
import ConfirmActionModal from "../common/ConfirmActionModal"; // NEW (Package F)
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
 
const DeleteGodownModel = ({
deleteModelIsOpen, deleteModelOnClose,selectedId, fetchGodownList
}) => {
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  console.log(selectedId, "Selected Id")

  const handleDelete = async () => {
  try {
    await API.delete(
      `${API_ENDPOINTS.delete_godown}/${selectedId}`
    );

    toast({
      title: "Success",
      description: "Godown deleted successfully",
      status: "success",
      duration: 3000,
      isClosable: true,
    });

    fetchGodownList();
    deleteModelOnClose()

  } catch (error) {

    console.log(error);

    toast({
      title: "Error",
      description: "Failed to delete godown",
      status: "error",
      duration: 3000,
      isClosable: true,
    });
  }
};
  // Package F (Dec 2026): same action, new look — ConfirmActionModal (spinner + no double click)
  return (
    <ConfirmActionModal
      isOpen={deleteModelIsOpen}
      onClose={deleteModelOnClose}
      onConfirm={handleDelete}
      isLoading={loading}
      tone="danger"
      title="Delete Godown"
      message={<>Are you sure you want to <b>delete</b> this Godown?</>}
      note="This action cannot be undone."
      confirmLabel="Delete"
    />
  );
};
export default DeleteGodownModel