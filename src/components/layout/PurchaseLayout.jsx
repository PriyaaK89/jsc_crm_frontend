import React from 'react'
import{ Flex, Box } from "@chakra-ui/react";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import MobileTopbar from "./MobileTopbar";
import Purchase from "../../pages/Order Vochar/Purchase";
import NotificationBtn from '../NotificationBtn/NotificationBtn';

const PurchaseLayout = () => {
  return (
        <Box bg="dkbg.hf2f1f1" minH="100%" >
             <Box display={{ base: "none", md: "block" }}>
               <Sidebar />
       
             </Box>
             <Box display={{ base: "none", md: "block" }}>
               <Topbar />
             </Box>
             <Box display={{ base: "block", md: "none" }}>
               <MobileTopbar />
             </Box>
             <Box
               ml={{ base: 5, md: "295px" }}
               mr={{base:5, md:5}}
               pt="5rem"
               pb={6}
             >
              <NotificationBtn/>
               <Purchase />
             </Box>
           </Box>   
          
  )
}

export default PurchaseLayout;