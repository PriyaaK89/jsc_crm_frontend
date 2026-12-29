// components/layout/Incentives/IncLayout.jsx — NEW (Incentive Management, Release 1, Dec 2026)
// Same frame as the other module pages (Advance Booking / Additional Discount). crumbs: [{ label, to? }]
import React from "react";
import { Box, HStack, Breadcrumb, BreadcrumbItem, BreadcrumbLink } from "@chakra-ui/react";
import { Link } from "react-router-dom";
import { GoHomeFill } from "react-icons/go";
import Sidebar from "../Sidebar";
import Topbar from "../Topbar";
import MobileTopbar from "../MobileTopbar";
import NotificationBtn from "../../NotificationBtn/NotificationBtn";

const IncLayout = ({ crumbs = [], children }) => (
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
      <Box bg="surface.card" mt={{ base: 2, md: 5 }} px={{ base: 3, md: 6 }} py={{ base: 3, md: 4 }} borderRadius="lg" boxShadow="md">
        <HStack justifyContent="space-between">
          <Breadcrumb color="#8B8D97" padding="10px 0px 1rem 0px">
            <BreadcrumbItem>
              <BreadcrumbLink as={Link} to="/dashboard">
                <GoHomeFill color="#5570F1" />
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbItem>
              <BreadcrumbLink as={Link} to="/incentives/manage" fontSize="13px">
                Incentives
              </BreadcrumbLink>
            </BreadcrumbItem>
            {crumbs.map((c, i) => (
              <BreadcrumbItem key={`${c.label}-${i}`} isCurrentPage={i === crumbs.length - 1}>
                {c.to ? (
                  <BreadcrumbLink as={Link} to={c.to} fontSize="13px">{c.label}</BreadcrumbLink>
                ) : (
                  <BreadcrumbLink fontSize="13px">{c.label}</BreadcrumbLink>
                )}
              </BreadcrumbItem>
            ))}
          </Breadcrumb>
        </HStack>
        {children}
      </Box>
    </Box>
  </Box>
);

export default IncLayout;
