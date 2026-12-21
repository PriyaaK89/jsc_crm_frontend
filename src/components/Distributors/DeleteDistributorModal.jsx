import { Modal, ModalBody, ModalCloseButton, ModalContent, ModalFooter, 
    ModalOverlay, useToast, Flex, Button,Text } from '@chakra-ui/react'
import ConfirmActionModal from "../common/ConfirmActionModal"; // NEW (Package F)
import React, { useState } from 'react';
import API from '../../services/api';

import { API_ENDPOINTS } from '../../services/endpoints';

const DeleteDistributorModal = ({
     selectedId,
     isOpen,
     onClose,
     fetchDistributors
}) => {
    const [loading, setLoading] = useState(false);
    const toast = useToast();

  const handleDeleteDistributor =  async() => {
     try{
        setLoading(true);
      
        const res = await  API.delete(`${API_ENDPOINTS?.delete_distributor}/${selectedId}`);
        if(res?.status === 200){
         toast({
          title: "Delete Distributor",
          description: "distributor has been deleted successfully.",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
         onClose();
         fetchDistributors();
        }
       
     }
      catch (error) {
        console.log(error, "error")
         toast({
        title: "Delete Failed",
        description: "Unable to delete distibutor.",
        status: "error",
        duration: 3000,
        isClosable: true,
      }); 
      console.log("Error in delete distributor !", error)   
        } 
        finally{
            setLoading(false);
        }
  }
  // Package F (Dec 2026): same action, new look — ConfirmActionModal (spinner + no double click)
  return (
    <ConfirmActionModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleDeleteDistributor}
      isLoading={loading}
      tone="danger"
      title="Delete Distributor"
      message={<>Are you sure you want to <b>delete</b> this distributor?</>}
      note="This action cannot be undone."
      confirmLabel="Delete"
    />
  )
}

export default DeleteDistributorModal