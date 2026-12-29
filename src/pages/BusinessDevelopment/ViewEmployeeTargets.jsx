import React, { useEffect, useState } from "react";
import { Badge, Box, Breadcrumb, BreadcrumbItem, BreadcrumbLink, Button, Flex, HStack, Input,
  InputGroup, InputLeftElement, Select, Spinner, Table, Tbody, Td, Text, Th, Thead, Tr, VStack, TableContainer, IconButton, useDisclosure, Center,} from "@chakra-ui/react";
import { SearchIcon } from "@chakra-ui/icons";
import { GoHomeFill } from "react-icons/go";
import { Link } from "react-router-dom";
import Sidebar from "../../components/layout/Sidebar";
import Topbar from "../../components/layout/Topbar";
import MobileTopbar from "../../components/layout/MobileTopbar";
import NotificationBtn from "../../components/NotificationBtn/NotificationBtn";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { FiCalendar, FiEdit2, FiTrash2 } from "react-icons/fi";
import EditEmpIndividualTargetModal from "../../components/models/EditEmpIndividualTarget";
import DeleteEmployeeTarget from "../../components/models/DeleteEmpIndividualTarget";
import TargetMonthsModal from "../../components/models/TargetMonthsModal"; // NEW (Target Management)
import { usePermissions } from "../../context/PermissionContext";
import Pagination from "../../Pagination/Pagination"; // NEW (Dec 2026): shared pagination with Items per page

const ViewEmployeeTargets = () => {

  // ================= STATES =================
  const { can } = usePermissions();
  const [empTarget, setEmpTarget] = useState([]);

  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");

  const [page, setPage] = useState(1);

  const [limit, setLimit] = useState(10);

  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0); // NEW (Dec 2026)

  const [selectedId, setSelectedId] = useState(null);



  // ================= EDIT MODAL =================
  const {
    isOpen: isEditModalOpen,
    onOpen: onEditModalOpen,
    onClose: onEditModalClose,
  } = useDisclosure();



  // NEW (Target Management): month-by-month plan of Quarterly / Half-Yearly / Yearly targets
  const monthsModal = useDisclosure();
  const [monthsId, setMonthsId] = useState(null);

  // ================= DELETE MODAL =================
  const {
    isOpen: isDeleteModalOpen,
    onOpen: onDeleteModalOpen,
    onClose: onDeleteModalClose,
  } = useDisclosure();




  // ================= GET TARGETS =================
  const getEmployeeTargets = async () => {

    try {

      setLoading(true);

      const response = await API.get(
        `${API_ENDPOINTS.get_individual_targets}?page=${page}&limit=${limit}&search=${search}`
      );

      setEmpTarget(response?.data?.data || []);

      setTotalPages(response?.data?.totalPages || 1);
      setTotalItems(Number(response?.data?.total) || 0); // NEW (Dec 2026)

    } catch (error) {

      console.log(error, "Error");

    } finally {

      setLoading(false);
    }
  };



  // ================= USE EFFECT =================
  useEffect(() => {

    const delayDebounce = setTimeout(() => {
      getEmployeeTargets();
    }, 500);

    return () => clearTimeout(delayDebounce);

  }, [page, limit, search]);



  // ================= EDIT HANDLER =================
  const handleEdit = (id) => {

    setSelectedId(id);

    onEditModalOpen();
  };



  // ================= DELETE HANDLER =================
  const handleDelete = (id) => {

    setSelectedId(id);

    onDeleteModalOpen();
  };



  // ================= FORMAT VALUE (NEW_DISTRIBUTOR = number, others = amount) =================
  const formatTargetValue = (item, value) => {

    if (item?.target_type === "NEW_DISTRIBUTOR") {
      return value;
    }

    return `₹ ${value}`;
  };



  return (
    <>
      <Box bg="dkbg.hf4f6f9" minH="100vh">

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
          ml={{ base: 4, md: "295px" }}
          mr={{ base: 4, md: 5 }}
          pt="5rem"
          pb={6}
        >

          <NotificationBtn />

          <Box
            bg="surface.card"
            mt={{ base: 2, md: 5 }}
            px={{ base: 3, md: 6 }}
            py={{ base: 3, md: 4 }}
            borderRadius="lg"
            boxShadow="md"
          >

            {/* ================= BREADCRUMB ================= */}

            <HStack justifyContent="space-between">

              <Breadcrumb color="#8B8D97" padding="10px 0px 1rem 0px">
                <BreadcrumbItem>
                  <BreadcrumbLink as={Link} to="/dashboard">
                    <GoHomeFill color="#5570F1" />
                  </BreadcrumbLink>
                </BreadcrumbItem>

                <BreadcrumbItem>

                  <BreadcrumbLink isCurrentPage color="#8B8D97" fontSize="13px">
                    View Target List
                  </BreadcrumbLink>
                </BreadcrumbItem>
              </Breadcrumb>
            </HStack>

            {/* ================= SEARCH ================= */}

            <HStack
              justifyContent="space-between"
              mb={4}
              alignItems="end"
              flexDirection={{ base: "column", md: "row" }}
            >

              <Text fontSize={{ base: "15px", md: "16px" }}
                fontWeight="600" color="var(--chakra-colors-tx-gray-700)" >
                Employee Target List
              </Text>

              <Flex gap={3}
                flexDirection={{ base: "column", md: "row" }}
                w={{ base: "100%", md: "auto" }} >

                <InputGroup maxW={{ base: "100%", md: "320px" }}>

                  <InputLeftElement pointerEvents="none">
                    <SearchIcon color="gray.400" />
                  </InputLeftElement>
                  <Input placeholder="Search role, type, duration..."
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1);}}
                    bg="gray.50"
                    border="1px solid var(--chakra-colors-dkbd-he2e8f0)"
                    _focus={{ borderColor: "#3182CE", boxShadow: "0 0 0 1px #3182CE",}}/>
                </InputGroup>
              </Flex>
            </HStack>



            {/* ================= TABLE ================= */}

            <TableContainer border="1px solid var(--chakra-colors-dkbd-he2e8f0)" borderRadius="lg">
              <Table variant="simple" className="productsTable">
                <Thead bg="gray.50">
                  <Tr>
                    <Th>ID</Th>
                    <Th>Emp Name</Th>
                    <Th>Role</Th>
                    <Th>Target Type</Th>
                    <Th>Duration</Th>
                    <Th>Start Date</Th>
                    <Th>End Date</Th>
                    <Th isNumeric>Target</Th>
                    <Th isNumeric>Achieved</Th>
                    <Th isNumeric>Pending</Th>
                    <Th textAlign="center">Actions</Th>
                  </Tr>
                </Thead>

                <Tbody>

                  {loading ? (
                    <Tr>
                      <Td colSpan={11} py={10}>
                        <Center>
                          <Spinner size="lg" color="blue.500" />
                        </Center>
                      </Td>
                    </Tr>

                  ) : empTarget?.length > 0 ? (
                    empTarget?.map((item) => (

                      <Tr key={item?.id}>
                        <Td fontWeight="600">
                          #{item?.id}
                        </Td>
                        <Td> {item?.user_name || "-"} </Td>
                        <Td> {item?.role || "-"} </Td>
                        <Td> {item?.target_type?.replace(/_/g, " ") || "-"} </Td>
                        <Td> {item?.duration_type || "-"} </Td>
                        <Td> {item?.start_date?.split("T")[0]} </Td>

                        <Td>
                          {item?.end_date?.split("T")[0]}
                        </Td>

                        <Td isNumeric fontWeight="600">
                          {formatTargetValue(item, item?.target_amount)}
                        </Td>

                        <Td isNumeric color="green.500" fontWeight="600">
                          {formatTargetValue(item, item?.achieved_amount)}
                        </Td>

                        <Td isNumeric color="orange.500" fontWeight="600">
                          {formatTargetValue(item, item?.pending_amount)}
                        </Td>


                        {/* ================= ACTION BUTTONS ================= */}

                        <Td>

                          <HStack justifyContent="center">

                            {/* NEW (Target Management): monthly plan of multi-month targets */}
                            {["QUARTERLY", "HALF_YEARLY", "YEARLY"].includes(item?.duration_type) && (<IconButton
                              icon={<FiCalendar />}
                              size="sm"
                              colorScheme="teal"
                              variant="ghost"
                              aria-label="Monthly targets"
                              title="Monthly targets"
                              onClick={() => { setMonthsId(item?.id); monthsModal.onOpen(); }}
                            />)}

                            {can("UPDATE_TARGET") && (<IconButton
                              icon={<FiEdit2 />}
                              size="sm"
                              colorScheme="blue"
                              variant="ghost"
                              onClick={() => handleEdit(item?.id)}
                            />)}

                            {can("DELETE_TARGET") && (<IconButton
                              icon={<FiTrash2 />}
                              size="sm"
                              colorScheme="red"
                              variant="ghost"
                              onClick={() => handleDelete(item?.id)}
                            />)}
                          </HStack>
                        </Td>
                      </Tr>
                    ))

                  ) : (
                    <Tr>
                      <Td colSpan={11} py={10}>
                        <Center>
                          <Text color="gray.500">
                            No Targets Found
                          </Text>
                        </Center>
                      </Td>
                    </Tr>
                  )}
                </Tbody>
              </Table>
            </TableContainer>



            {/* ================= PAGINATION — CHANGED (Dec 2026): shared, Items per page 10 / 20 / 50 / 100 ================= */}
            <Box mt={6}>
              <Pagination
                page={page}
                limit={limit}
                totalItems={totalItems}
                totalPages={totalPages}
                onPageChange={(p) => { if (!loading && p >= 1 && p <= totalPages) setPage(p); }}
                onLimitChange={(n) => { setLimit(n); setPage(1); }}
              />
            </Box>
          </Box>
        </Box>



        {/* ================= EDIT MODAL ================= */}

        <EditEmpIndividualTargetModal
          isEditModalOpen={isEditModalOpen}
          onEditModalClose={onEditModalClose}
          selectedId={selectedId}
          getEmployeeTargets={getEmployeeTargets}
        />



        {/* ================= DELETE MODAL ================= */}

        <DeleteEmployeeTarget
          isDeleteModalOpen={isDeleteModalOpen}
          onDeleteModalClose={onDeleteModalClose}
          selectedId={selectedId}
          getEmployeeTargets={getEmployeeTargets}
        />

        {/* NEW (Target Management): MONTHLY TARGETS MODAL */}
        <TargetMonthsModal
          isOpen={monthsModal.isOpen}
          onClose={monthsModal.onClose}
          targetId={monthsId}
          canEdit={can("UPDATE_TARGET")}
          onSaved={getEmployeeTargets}
        />

      </Box>
    </>
  );
};

export default ViewEmployeeTargets;