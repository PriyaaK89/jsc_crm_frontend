import React, { useState } from "react";
import { Modal, ModalOverlay, ModalContent, ModalBody, ModalFooter, ModalCloseButton, Button, Text, useToast, Flex} from "@chakra-ui/react";
import ConfirmActionModal from "../common/ConfirmActionModal"; // NEW (Package F)
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { Link, } from "react-router-dom";

const DeleteLedgerModal = ({ isDeleteModalOpen, onDeleteModalClose, selectedId, getLedgerList}) => {

    const [loading, setLoading] = useState(false);
    const toast = useToast();
    console.log('selectedID', selectedId);

    const handleDeleteTarget  = async()=>{
        try{
              const response = await API?.delete(`${API_ENDPOINTS?.delete_ledger}/${selectedId}`);

              if(response?.status === 200){
                toast({
                    description: 'Ledger is deleted successfully...',
                    duration: 1000,
                    status: 'success',
                    isClosable: true
                })
               
                onDeleteModalClose();
                setTimeout(()=>{
                     getLedgerList();
                }, 1000)
              }
        }catch(error){
            console.log(error, "Error in fetching API response!")
        }
    }
    // Package F (Dec 2026): same action, new look — ConfirmActionModal (spinner + no double click)
    return (
      <ConfirmActionModal
        isOpen={isDeleteModalOpen}
        onClose={onDeleteModalClose}
        onConfirm={handleDeleteTarget}
        isLoading={loading}
        tone="danger"
        title="Delete Ledger"
        message={<>Are you sure you want to <b>delete</b> this Ledger?</>}
        note="This action cannot be undone."
        confirmLabel="Delete"
      />
    );
};


export default DeleteLedgerModal
