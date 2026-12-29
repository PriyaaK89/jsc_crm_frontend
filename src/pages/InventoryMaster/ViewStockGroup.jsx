import React, { useEffect, useState } from "react";
import {
  Box,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  Flex,
  HStack,
  Input,
  InputGroup,
  InputLeftElement,
  Table,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr, Img,
  IconButton,
  Tooltip, useDisclosure
} from "@chakra-ui/react";
import { GoHomeFill } from "react-icons/go";
import sort_icon from "../../assets/sort.svg";
import { Link, useNavigate } from "react-router-dom";
import { FiSearch, FiEdit2, FiTrash2 } from "react-icons/fi";
// import { FaEye } from "react-icons/fa";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import Pagination from "../../Pagination/Pagination";
import DeleteStockGroupModel from "./DeleteStockGroupModel";
import { usePermissions } from "../../context/PermissionContext";

const ViewStockGroup = () => {
  const { can } = usePermissions();
  const [stockGroups, setStockGroups] = useState([]);
  const [loading, setLoading] = useState(false);

  const {
    isOpen: isDeleteOpen,
    onOpen: onDeleteOpen,
    onClose: onDeleteClose,
  } = useDisclosure();

  const [selectedId, setSelectedId] = useState('');

  // const [page, setPage] = useState(1);
  // const [limit, setLimit] = useState(10);
  // const [totalItems, setTotalItems] = useState(0);
  // const [totalPages, setTotalPages] = useState(1);

  // const [search, setSearch] = useState("");

  const navigate = useNavigate();


  const headers = [
    "S No",
    "Name",
    "Parent",
    "Hide From Marketing",
    "Actions",
  ];

  //  featch stock group
  const fetchStockGroups = async () => {
    try {
      setLoading(true);

      const res = await API.get(API_ENDPOINTS.stock_group_list, {
        // params: { page, limit, search },
      });

      if (res.status === 200) {
        const data = res?.data?.data || [];

        // skip the "Primary" placeholder (id: null) if the API sends it
        setStockGroups(data.filter((group) => group.id !== null));
        // setSelectedId(data?.id);
        // setTotalItems(res?.data?.pagination?.total || 0);
        // setTotalPages(
        //   Math.ceil(
        //     (res?.data?.pagination?.total || 0) /
        //       (res?.data?.pagination?.limit || 10)
        //   )
        // );
      }
    } catch (err) {
      console.error("Error fetching stock groups:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStockGroups();
  }, []);


  // parent id -> parent name
  const groupNames = Object.fromEntries(
    stockGroups.map((group) => [group.id, group.name])
  );

  // hnadle model open 
  const handleDelete = (id) => {
    setSelectedId(id);
    console.log(id)
    onDeleteOpen();
  };


  return (

    <Box bg="surface.card" px={6} py={4} borderRadius="lg" boxShadow="md">
      <DeleteStockGroupModel
        isDeleteOpen={isDeleteOpen}
        onDeleteClose={onDeleteClose}
        selectedId={selectedId}   
        fetchStockGroups={fetchStockGroups}

      />

      {/* Breadcrumb */}
       <HStack justifyContent="space-between">
                      <Breadcrumb color="#8B8D97" padding="10px 0px 1rem 0px">
                        <BreadcrumbItem>
                          <BreadcrumbLink as={Link} to="/dashboard">
                            <GoHomeFill color="#5570F1" />
                          </BreadcrumbLink>
                        </BreadcrumbItem>
                        <BreadcrumbItem>
                          <BreadcrumbLink as={Link} color="#8B8D97" fontSize="13px" isCurrentPage>
                             Stock Group List
                          </BreadcrumbLink>
                        </BreadcrumbItem>
                      </Breadcrumb>
                    </HStack>

      {/* Top Section */}
      <Flex justifyContent="space-between" mt={4} mb={4} alignItems="baseline">
        <Text fontSize="16px" fontWeight="500" color="var(--chakra-colors-dktx-h45464e)">
          Stock Group Management
        </Text>

        {/* Search */}


      </Flex>

      {/* TABLE */}
      <Box
        overflowX="auto"
        whiteSpace="nowrap"
        sx={{
          "&::-webkit-scrollbar": { width: "8px", height: "8px" },
          "&::-webkit-scrollbar-thumb": {
            backgroundColor: "#7A7A7A",
            borderRadius: "4px",
          },
          "&::-webkit-scrollbar-track": {
            background: "var(--chakra-colors-dkbg-he8e8e8)",
            borderRadius: "4px",
          },
        }}
      >
        <Table
          variant="striped"
          colorScheme="gray"
          size="sm"
          minW="600px"
          borderRadius="md"
            className="productsTable"
                tableLayout="fixed"
        >
          <Thead bg="dkbg.hf9fafb">
            <Tr>
              {headers.map((head, i) => (
                <Th
                  key={i}
                  fontSize="15px"
                  fontWeight="600"
                  color="var(--chakra-colors-dktx-h2c2d33)"
                  textTransform="capitalize" height="50px"
                >
                  <Flex align="center" gap="7px">
                    <Text  fontSize="14px"
                            color="var(--chakra-colors-dktx-h2c2d33)"
                            fontWeight="400"
                            textTransform="capitalize"
                            fontFamily="InterRegular"
                            overflow="hidden"> {head}</Text>
                    <Img src={sort_icon} alt="sort" />
                  </Flex>

                </Th>
              ))}
            </Tr>
          </Thead>

          <Tbody>
            {loading ? (
              <Tr>
                <Td colSpan={headers.length} textAlign="center">
                  Loading...
                </Td>
              </Tr>
            ) : stockGroups.length === 0 ? (
              <Tr>
                <Td colSpan={headers.length} textAlign="center">
                  No Data Found
                </Td>
              </Tr>
            ) : (
              stockGroups.map((item, index) => (
                <Tr key={item.id}>
                  <Td>{index + 1}</Td>

                  <Td>{item?.name || "-"}</Td>

                  <Td>
                    {item?.parent_id == null
                      ? "Primary"
                      : groupNames[item.parent_id] || "-"}
                  </Td>

                  <Td>{Number(item?.hide_from_marketing) === 1 ? "Yes" : "No"}</Td>

                  <Td>
                    <Flex gap="8px">
                      {/* <Tooltip label="view Stock" hasArrow>
                        <IconButton
                          icon={<FaEye />}
                          size="md"
                          variant="ghost"
                          color="var(--chakra-colors-tx-blue-600)"
                          _hover={{ bg: "blue.50" }}
                          aria-label="view Stock"
                          onClick={() =>
                            navigate(`/stock-group/view/${item.id}`)
                          }
                        />
                      </Tooltip> */}

                      {can("UPDATE_STOCK_GROUP") && (<Tooltip label="Edit Stock Group" hasArrow>
                        <IconButton
                          icon={<FiEdit2 />}
                          size="md"
                          variant="ghost"
                          color="var(--chakra-colors-tx-blue-600)"
                          _hover={{ bg: "blue.50" }}
                          aria-label="Edit Stock Group"
                          onClick={() =>
                            navigate(`/inventory/view-stock-group/edit/${item.id}`)
                          }
                        />
                      </Tooltip>)}

                      {can("DELETE_STOCK_GROUP") && (<Tooltip label="Delete Stock Group" hasArrow>
                        <IconButton
                          icon={<FiTrash2 />}
                          size="md"
                          variant="ghost"
                          color="var(--chakra-colors-tx-red-600)"
                          _hover={{ bg: "red.50" }}
                          aria-label="Delete Stock Group"
                          onClick={() => handleDelete(item?.id)}
                        />
                      </Tooltip>)}
                    </Flex>
                  </Td>
                </Tr>
              ))
            )}
          </Tbody>
        </Table>
      </Box>

      {/* Pagination */}
      {/* <Pagination
        page={page}
        setPage={setPage}
        limit={limit}
        setLimit={setLimit}
        totalItems={totalItems}
        totalPages={totalPages}
      /> */}
    </Box>
  );
};



export default ViewStockGroup;