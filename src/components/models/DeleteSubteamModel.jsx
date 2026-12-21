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
 
const DeleteSubteamModel = ({
deleteModelIsOpen, deleteModelOnClose, getSubteamsList, selectedId
}) => {
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  console.log(selectedId, "Selected Id")

  const handleDeleteSubTeam = async (id) => {
    try {
      const response =
        await API.delete(
          `${API_ENDPOINTS.delete_subTeam}/${selectedId}`
        );

      toast({
        title: "Success",
        description:
          response.data.message,
        status: "success",
        duration: 3000,
        isClosable: true
      });

      getSubteamsList();
       deleteModelOnClose();

    } catch (error) {

      toast({
        title: "Error",

        description:
          error?.response?.data
            ?.message ||
          "Something went wrong",

        status: "error",

        duration: 3000,

        isClosable: true
      });
    }
  };
  // Package F (Dec 2026): same action, new look — ConfirmActionModal (spinner + no double click)
  return (
    <ConfirmActionModal
      isOpen={deleteModelIsOpen}
      onClose={deleteModelOnClose}
      onConfirm={handleDeleteSubTeam}
      isLoading={loading}
      tone="danger"
      title="Delete Subteam"
      message={<>Are you sure you want to <b>delete</b> this Subteam?</>}
      note="This action cannot be undone."
      confirmLabel="Delete"
    />
  );
};
export default DeleteSubteamModel