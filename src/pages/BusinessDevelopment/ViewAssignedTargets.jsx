import React, { useEffect, useState } from "react";

import {
    Badge,
    Box,
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    Button,
    Flex,
    HStack,
    Input,
    InputGroup,
    InputLeftElement,
    Select,
    Spinner,
    Table,
    Tbody,
    Td,
    Text,
    Th,
    Thead,
    Tr,
    VStack,
    Avatar,
    TableContainer,
    IconButton,
    useDisclosure,
} from "@chakra-ui/react";

import { SearchIcon } from "@chakra-ui/icons";
import { GoHomeFill } from "react-icons/go";
import { Link } from "react-router-dom";

import Sidebar from "../../components/layout/Sidebar";
import Topbar from "../../components/layout/Topbar";
import MobileTopbar from "../../components/layout/MobileTopbar";
import NotificationBtn from "../../components/NotificationBtn/NotificationBtn";

import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { FiEdit2, FiTrash2 } from "react-icons/fi";
import EditAssignTargetForm from "../../components/models/EditAssignTargetModal";
import DeleteAssignTarget from "../../components/models/DeleteAssignTarget";
import { usePermissions } from "../../context/PermissionContext";
import Pagination from "../../Pagination/Pagination"; // NEW (Dec 2026): shared pagination with Items per page

const ViewAssignedTargets = () => {

  const { can } = usePermissions();
    const [targetList, setTargetList] = useState([]);
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [totalPages, setTotalPages] = useState(1);
    const [totalItems, setTotalItems] = useState(0); // NEW (Dec 2026)
    const [search, setSearch] = useState("");
    const {isOpen: isEditModalOpen, onOpen: onEditModalOpen, onClose: onEditModalClose} = useDisclosure();
    const {isOpen: isDeleteModalOpen, onOpen: onDeleteModalOpen, onClose: onDeleteModalClose} = useDisclosure();
    const [selectedId, setSelectedId] = useState();

    const getTargetList = async () => {
        try {
            setLoading(true);
            const response = await API.get(
                API_ENDPOINTS.get_assigned_targets,
                { params: { page, limit, search, }, });

            if (response?.status === 200) {
                setTargetList(response?.data?.data || []);
                setTotalPages(response?.data?.totalPages || 1);
                setTotalItems(Number(response?.data?.total) || 0); // NEW (Dec 2026)
            }

        } catch (error) {
            console.log(error);
        } finally {
            setLoading(false);
        }
    };

    // SEARCH + PAGINATION + LIMIT

    useEffect(() => {
        const delayDebounce = setTimeout(() => {
            getTargetList();
        }, 500);
        return () => clearTimeout(delayDebounce);
    }, [page, search, limit]);

    const handleEditModal = (id)=>{
       setSelectedId(id);
       onEditModalOpen();
    }

    const handleDeleteModal = (id)=>{
        setSelectedId(id);
        onDeleteModalOpen()
    }

    // ROLE BADGE COLOR

    const getRoleColor = (role) => {

        switch (role) {

            case "ZSM":
                return "purple";

            case "RSM":
                return "blue";

            case "ASM":
                return "green";

            case "TSM":
                return "orange";

            case "SM":
                return "pink";

            default:
                return "gray";
        }
    };

    return (
        <>
            <Box bg="dkbg.hf4f6f9" minH="100vh">

                {/* SIDEBAR */}

                <Box display={{ base: "none", md: "block" }}>
                    <Sidebar />
                </Box>

                {/* TOPBAR */}

                <Box display={{ base: "none", md: "block" }}>
                    <Topbar />
                </Box>

                <Box display={{ base: "block", md: "none" }}>
                    <MobileTopbar />
                </Box>

                {/* MAIN CONTENT */}

                <Box
                    ml={{ base: 4, md: "295px" }}
                    mr={{ base: 4, md: 5 }}
                    pt="5rem"
                    pb={6}
                >

                    <NotificationBtn />

                    <Box bg="surface.card" mt={{ base: 2, md: 5 }} px={{ base: 3, md: 6 }} py={{ base: 3, md: 4 }} borderRadius="lg" boxShadow="md">

                        <HStack justifyContent="space-between">
                            <Breadcrumb
                                color="#8B8D97"
                                padding="10px 0px 1rem 0px"
                            >
                                <BreadcrumbItem>
                                    <BreadcrumbLink
                                        as={Link}
                                        to="/dashboard"
                                    >
                                        <GoHomeFill color="#5570F1" />
                                    </BreadcrumbLink>
                                </BreadcrumbItem>

                                <BreadcrumbItem>
                                    <BreadcrumbLink
                                        isCurrentPage
                                        color="#8B8D97"
                                        fontSize="13px"
                                    >
                                        View Assigned Target List
                                    </BreadcrumbLink>
                                </BreadcrumbItem>
                            </Breadcrumb>
                        </HStack>

                        {/* SEARCH + LIMIT */}
                        <HStack justifyContent="space-between" mb={4} alignItems="end">
                            <Text
                                fontSize={{ base: "15px", md: "16px" }}
                                fontWeight="600"
                                color="var(--chakra-colors-tx-gray-700)"
                            >
                                Assigned Targets List
                            </Text>
                            <Flex
                                gap={3}
                                flexDirection={{ base: "column", md: "row" }}
                                w={{ base: "100%", md: "auto" }}
                            >

                                <InputGroup maxW={{ base: "100%", md: "320px" }}>

                                    <InputLeftElement pointerEvents="none">
                                        <SearchIcon color="gray.400" />
                                    </InputLeftElement>

                                    <Input
                                        placeholder="Search user, email, role..."
                                        value={search}
                                        onChange={(e) => {
                                            setSearch(e.target.value);
                                            setPage(1);
                                        }}
                                        bg="gray.50"
                                        border="1px solid var(--chakra-colors-dkbd-he2e8f0)"
                                        _focus={{
                                            borderColor: "#3182CE",
                                            boxShadow: "0 0 0 1px #3182CE",
                                        }}
                                    />

                                </InputGroup>



                            </Flex>

                        </HStack>

                        {/* TABLE */}

                        <TableContainer
                            border="1px solid var(--chakra-colors-dkbd-hedf2f7)"
                            borderRadius="16px"
                            overflowX="auto"
                        >

                            <Table variant="simple" className="productsTable">

                                <Thead bg="dkbg.hf8fafc">

                                    <Tr>

                                        <Th py={4}>S. No.</Th>
                                        <Th py={4}>User</Th>
                                        <Th py={4}>Role</Th>
                                        <Th py={4}>Team</Th>
                                        <Th py={4}>Sub Team</Th>
                                        <Th py={4}>Total Target</Th>
                                        <Th py={4}>Pending Target</Th>
                                        <Th py={4}>Assigned By</Th>
                                        <Th py={4}>Action</Th>

                                    </Tr>

                                </Thead>

                                <Tbody>

                                    {loading ? (

                                        <Tr>
                                            <Td colSpan={8}>
                                                <Flex justify="center" py={10}>
                                                    <Spinner size="lg" thickness="3px" color="blue.500" />
                                                </Flex>

                                            </Td>
                                        </Tr>

                                    ) : targetList?.length > 0 ? (
                                        targetList?.map((item, index) => (
                                            <Tr
                                                key={item?.id}
                                                _hover={{ bg: "gray.50", transition: "0.2s", }} >
                                                <Td fontWeight="500" fontSize="14px"> {(page - 1) * limit + index + 1} </Td>

                                                {/* USER */}

                                                <Td>
                                                    <HStack spacing={3}>
                                                        <Box>
                                                            <Text fontWeight="500" color="var(--chakra-colors-tx-gray-700)" >
                                                                {item?.name || "-"}
                                                            </Text>

                                                            <Text fontSize="12px" color="gray.500" >
                                                                {item?.email || "-"}
                                                            </Text>

                                                        </Box>

                                                    </HStack>

                                                </Td>

                                                {/* ROLE */}

                                                <Td>

                                                    <Badge
                                                        colorScheme={getRoleColor(item?.role)}
                                                        px={3}
                                                        py={1}
                                                        borderRadius="full"
                                                        fontSize="11px"
                                                        textTransform="capitalize"
                                                    >
                                                        {item?.role}
                                                    </Badge>

                                                </Td>

                                                {/* TEAM */}

                                                <Td>
                                                    <Text fontWeight="500" fontSize="15px">
                                                        {item?.team_name || "-"}
                                                    </Text>
                                                </Td>

                                                {/* SUB TEAM */}

                                                <Td>
                                                    <Text color="var(--chakra-colors-tx-gray-600)">
                                                        {item?.sub_team_name || "-"}
                                                    </Text>
                                                </Td>

                                                {/* TOTAL TARGET */}

                                                <Td>

                                                    <Text
                                                        fontWeight="600"
                                                        color="var(--chakra-colors-dktx-h3059b1)" fontSize="14px" >
                                                        ₹ {item?.total_target || 0}
                                                    </Text>

                                                </Td>

                                                {/* PENDING TARGET */}

                                                <Td>

                                                    <Badge
                                                        colorScheme={
                                                            Number(item?.pending_target) < 0
                                                                ? "red"
                                                                : "green"
                                                        }
                                                        px={3}
                                                        py={1}
                                                        borderRadius="full"
                                                        fontSize="12px"
                                                    >
                                                        ₹ {item?.pending_target || 0}
                                                    </Badge>

                                                </Td>

                                                {/* PARENT TYPE */}

                                                <Td>

                                                    <Badge
                                                        bg="gray.100"
                                                        color="var(--chakra-colors-tx-gray-700)"
                                                        px={3}
                                                        py={1}
                                                        borderRadius="full"
                                                    >
                                                        {item?.parent_type || "-"}
                                                    </Badge>

                                                </Td>

                                                <Td textAlign="center">
                                                    <HStack spacing={2} justify="flex-start">
                                                        {can("UPDATE_TARGET") && (<IconButton icon={<FiEdit2 />}
                                                            size="sm" colorScheme="blue" variant="outline"
                                                            aria-label="Edit Godown"
                                                            onClick={() => handleEditModal(item?.id)}
                                                        />)}

                                                        {can("DELETE_TARGET") && (<IconButton icon={<FiTrash2 />} size="sm" colorScheme="red" variant="outline" aria-label="Delete Godown"
                                                            onClick={() => handleDeleteModal(item?.id)}
                                                        />)}

                                                    </HStack>
                                                </Td>

                                            </Tr>

                                        ))

                                    ) : (

                                        <Tr>

                                            <Td colSpan={8}>

                                                <VStack py={14} spacing={3}>

                                                    <Text
                                                        fontSize="18px"
                                                        fontWeight="600"
                                                        color="gray.500"
                                                    >
                                                        No Assigned Targets Found
                                                    </Text>

                                                    <Text
                                                        fontSize="14px"
                                                        color="gray.400"
                                                    >
                                                        Try searching with another keyword
                                                    </Text>

                                                </VStack>

                                            </Td>

                                        </Tr>

                                    )}

                                </Tbody>

                            </Table>

                        </TableContainer>

                        {/* PAGINATION — CHANGED (Dec 2026): shared pagination (Items per page 10 / 20 / 50 / 100) */}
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

                <EditAssignTargetForm isEditModalOpen={isEditModalOpen} onEditModalClose={onEditModalClose} selectedId={selectedId} getTargetList={getTargetList}/>
                <DeleteAssignTarget isDeleteModalOpen={isDeleteModalOpen} onDeleteModalClose={onDeleteModalClose} selectedId={selectedId} getTargetList={getTargetList}/>
         
            </Box>
        </>
    );
};

export default ViewAssignedTargets;