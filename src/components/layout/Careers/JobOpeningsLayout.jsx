// NEW (careers) — page frame (sidebar, top bar, bell) like the other HR pages
import React from 'react'

import { Box } from '@chakra-ui/react';

import Sidebar from '../Sidebar';
import Topbar from '../Topbar';
import MobileTopbar from '../MobileTopbar';
import NotificationBtn from '../../NotificationBtn/NotificationBtn';
import JobOpenings from '../../../pages/Careers/JobOpenings';

const JobOpeningsLayout = () => {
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
        <JobOpenings />
      </Box>
    </Box>
  );
};

export default JobOpeningsLayout;
