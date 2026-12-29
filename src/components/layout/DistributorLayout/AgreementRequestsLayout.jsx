import React from 'react'

import { Box } from '@chakra-ui/react';

import Sidebar from '../Sidebar';
import Topbar from '../Topbar';
import MobileTopbar from '../MobileTopbar';
import NotificationBtn from '../../NotificationBtn/NotificationBtn';
import AgreementRequests from '../../../pages/Distributors/AgreementRequests';

// NEW — same frame as the other pages (sidebar, top bar, bell)
const AgreementRequestsLayout = () => {
  return (
    <Box bg="dkbg.hf2f1f1" minH="100vh">
      <Box display={{ base: "none", md: "block" }}>
        <Sidebar />
      </Box>
      <Box display={{ base: "none", md: "block" }}>
        <Topbar />
      </Box>
      <Box display={{ base: "block", md: "none" }}>
        <MobileTopbar />
      </Box>
      <Box ml={{ base: 5, md: "295px" }} mr={{ base: 5, md: 5 }} pt="5rem" pb={6}>
        <NotificationBtn />
        <AgreementRequests />
      </Box>
    </Box>
  );
};

export default AgreementRequestsLayout;
