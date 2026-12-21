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
import ConfirmActionModal from "../../components/common/ConfirmActionModal"; // NEW (Package F)
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { Link, } from "react-router-dom";

const DeleteStockCategoryModel = ({ selectedId, isDeleteOpen, onDeleteClose, fetchStockGroups }) => {

    const [loading, setLoading] = useState(false);
    const toast = useToast();

    const handleDeleteEmployee = async () => {
        try {
            setLoading(true);
            const res = await API.delete(
                `${API_ENDPOINTS.Delete_Stock_category_by_id}/${selectedId}`
            );

            if (res?.status === 200) {
                toast({
                    title: "Stock Category Deleted",
                    description: "Stock Category  has been deleted successfully.",
                    status: "success",
                    duration: 3000,
                    isClosable: true,
                });


                onDeleteClose();
                fetchStockGroups()
            }
        } catch (error) {
            toast({
                title: "Delete Failed",
                description: "Unable to delete Stock Category",
                status: "error",
                duration: 3000,
                isClosable: true,
            });
            console.log("Error in deleting Stock Category!", error);
        } finally {
            setLoading(false);
        }
    };
    // Package F (Dec 2026): same action, new look — ConfirmActionModal (spinner + no double click)
    return (
      <ConfirmActionModal
        isOpen={isDeleteOpen}
        onClose={onDeleteClose}
        onConfirm={handleDeleteEmployee}
        isLoading={loading}
        tone="danger"
        title="Delete Stock Category"
        message={<>Are you sure you want to <b>delete</b> this Stock Category?</>}
        note="This action cannot be undone."
        confirmLabel="Delete"
      />
    );
};


export default DeleteStockCategoryModel
