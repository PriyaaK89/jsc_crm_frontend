import React, { useState } from "react";
import { Modal, ModalOverlay, ModalContent, ModalBody, ModalFooter, ModalCloseButton, Button, Text, useToast, Flex} from "@chakra-ui/react";
import ConfirmActionModal from "../common/ConfirmActionModal"; // NEW (Package F)
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { Link, } from "react-router-dom";

const DeleteUnitOfMeasureModal = ({ selectedId, deleteModelIsOpen, deleteModelOnClose, getUnitList }) => {

    const [loading, setLoading] = useState(false);
    const toast = useToast();
    console.log('selectedID', selectedId);

    const handleDeleteUnit  = async()=>{
        try{
              const response = await API?.delete(`${API_ENDPOINTS?.delete_unitOfMeasure}/${selectedId}`);

              if(response?.status === 200){
                toast({
                    description: 'Unit is deleted successfully...',
                    duration: 1000,
                    status: 'success',
                    isClosable: true
                })
               
                deleteModelOnClose();
                setTimeout(()=>{
                     getUnitList();
                }, 1000)
              }
        }catch(error){
            console.log(error, "Error in fetching API response!")
        }
    }
    // Package F (Dec 2026): same action, new look — ConfirmActionModal (spinner + no double click)
    return (
      <ConfirmActionModal
        isOpen={deleteModelIsOpen}
        onClose={deleteModelOnClose}
        onConfirm={handleDeleteUnit}
        isLoading={loading}
        tone="danger"
        title="Delete Unit"
        message={<>Are you sure you want to <b>delete</b> this Unit?</>}
        note="This action cannot be undone."
        confirmLabel="Delete"
      />
    );
};


export default DeleteUnitOfMeasureModal
