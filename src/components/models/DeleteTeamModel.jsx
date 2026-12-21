import React, { useState } from "react";
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Button,
  Text,
  useToast,
  Flex
} from "@chakra-ui/react";
import ConfirmActionModal from "../common/ConfirmActionModal"; // NEW (Package F)
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
 
const DeleteTeamModel = ({
deleteModelIsOpen, deleteModelOnClose, getTeams, selectedId
}) => {
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  console.log(selectedId, "Selected Id")

   const handleDelete = async () => {
      try {
        const response = await API.delete(
          `${API_ENDPOINTS.delete_team}/${selectedId}`
        );
  
        if (response?.status === 200) {
  
          toast({
            title: "Success",
            description: "Team deleted successfully",
            status: "success",
            duration: 3000,
            isClosable: true,
          });
          deleteModelOnClose();
          getTeams();

        }
  
      } catch (error) {
  
        toast({
          title: "Error",
          description:
            error?.response?.data?.message ||
            "Delete failed",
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
      title="Delete Team"
      message={<>Are you sure you want to <b>delete</b> this Team?</>}
      note="This action cannot be undone."
      confirmLabel="Delete"
    />
  );
};
export default DeleteTeamModel