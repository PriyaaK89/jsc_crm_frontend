import React, { useState } from "react";
import { Modal, ModalOverlay, ModalContent, ModalBody, ModalFooter, ModalCloseButton, Button, Text, useToast, Flex} from "@chakra-ui/react";
import ConfirmActionModal from "../common/ConfirmActionModal"; // NEW (Package F)
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { Link, } from "react-router-dom";

const DeleteEmployeeTarget = ({ isDeleteModalOpen, onDeleteModalClose, selectedId, getEmployeeTargets}) => {

    const [loading, setLoading] = useState(false);
    const toast = useToast();
    console.log('selectedID', selectedId);

    const handleDeleteEmpTarget  = async()=>{
        try{
              const response = await API?.delete(`${API_ENDPOINTS?.delete_individual_target}/${selectedId}`);

              if(response?.status === 200){
                toast({
                    description: 'Employee Target is deleted successfully...',
                    duration: 1000,
                    status: 'success',
                    isClosable: true
                })
               
                onDeleteModalClose();
                setTimeout(()=>{
                    getEmployeeTargets()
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
        onConfirm={handleDeleteEmpTarget}
        isLoading={loading}
        tone="danger"
        title="Delete Individual Target"
        message={<>Are you sure you want to <b>delete</b> this Employee Target?</>}
        note="This action cannot be undone."
        confirmLabel="Delete"
      />
    );
};


export default DeleteEmployeeTarget
