import { Box, Flex } from "@chakra-ui/react";
import React from "react";
import Sidebar from "../Sidebar";
import MobileTopbar from "../MobileTopbar";
import Topbar from "../Topbar";
import MapView from "../../../pages/EmpLocation/Map";
import TrackEmployee from '../../../pages/EmpLocation/TrackEmployee';
import NotificationBtn from "../../NotificationBtn/NotificationBtn";

const TrackEmpLayout = () => {
    return (
       <Box bg="dkbg.hf2f1f1" minH="100vh" >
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
           <TrackEmployee />
         </Box>
       </Box>
    )
}

export default TrackEmpLayout