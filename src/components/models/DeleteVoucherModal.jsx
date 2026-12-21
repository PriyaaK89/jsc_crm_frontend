import React, { useState } from "react";
import { Modal, ModalOverlay, ModalContent, ModalBody, ModalFooter, ModalCloseButton, Button, Text, useToast, Flex} from "@chakra-ui/react";
import ConfirmActionModal from "../common/ConfirmActionModal"; // NEW (Package F)
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { Link, } from "react-router-dom";

const DeleteVoucherModal = ({ selectedId, deleteModelIsOpen, deleteModelOnClose, getVoucherList }) => {

    const [loading, setLoading] = useState(false);
    const toast = useToast();
    console.log('selectedID', selectedId);

    const handleDeleteVoucher  = async()=>{
        try{
              const response = await API?.delete(`${API_ENDPOINTS?.DELETE_VOUCHER}/${selectedId}`);

              if(response?.status === 200){
                toast({
                    description: 'Voucher is deleted successfully...',
                    duration: 1000,
                    status: 'success',
                    isClosable: true
                })
               
                deleteModelOnClose();
                setTimeout(()=>{
                     getVoucherList();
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
        onConfirm={handleDeleteVoucher}
        isLoading={loading}
        tone="danger"
        title="Delete Voucher"
        message={<>Are you sure you want to <b>delete</b> this voucher?</>}
        note="This action cannot be undone."
        confirmLabel="Delete"
      />
    );
};


export default DeleteVoucherModal
