import React, { useState, useEffect } from "react";
import {
  Box, Button, Select, Text, Checkbox, SimpleGrid, FormControl, FormLabel, VStack, Heading, Table, Thead, Tbody, Tr, Th, Td, Flex, Spinner, Input, Breadcrumb, BreadcrumbItem, BreadcrumbLink, HStack, Img, useToast, TableContainer
} from "@chakra-ui/react";
import { AsyncButton } from "../../components/common/AsyncButton"; // NEW (Package F): spinner + no double click
import { FiUpload } from "react-icons/fi";
import { GoHomeFill } from "react-icons/go";
import sort_icon from "../../assets/sort.svg";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import useUsersapi from "../../Apis/GetUsersapi";
import { usePermissions } from "../../context/PermissionContext"; // NEW (Dec 2026)
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { Link } from "react-router-dom";
import Pagination from '../../Pagination/Pagination'

const EmpSalaryReport = () => {
  // NEW (Dec 2026): Admin / Super Admin can include deactivated employees (final settlement)
  const { isAdmin } = usePermissions();
  const [includeInactive, setIncludeInactive] = useState(false);
  const { users } = useUsersapi({ includeInactive: isAdmin && includeInactive });
  const [dailySalry, setdailySalry] = useState([]);
  const [hasDatafind, setDatafind] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [filters, setFilters] = useState({
    userId: "",
    startDate: "",
    endDate: "",
  });

  const toast = useToast()
  const toastIdRef = React.useRef()

  const validateForm = () => {
    const newErrors = {};

    // tost function 
    function showToast() {
      if (!toast.isActive(toastIdRef.current)) {
        toastIdRef.current = toast({
          title: "Validation Error",
          description: "Please select User, Start Date, or End Date",
          status: "warning",
          duration: 2000,
          isClosable: true,
        });
      }
    }

    // Check if all filters are empty
    if (!filters.userId && !filters.startDate && !filters.endDate) {
      newErrors.userId = "Please select at least one filter";
      showToast()
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  //  Handle Search
  const handleViewDailySalary = async (skipValidation = false) => {
    if (!skipValidation && !validateForm()) return;

    setLoading(true);
    setDatafind(true);

    try {
      const res = await API.get(
        `${API_ENDPOINTS.get_daily_salary_report}/${filters.userId}`,
        {
          params: {
            startDate: filters.startDate,
            endDate: filters.endDate,
            page,
            limit,
          },
        }
      );

      if (res.status === 200) {
        setdailySalry(res.data.data || []);
        const responseData = res.data;
        setdailySalry(responseData.data || []);
        setTotalItems(responseData.total || 0);
        setPage(responseData.currentPage || 1);
        setTotalPages(responseData.totalPages || 1);

      }
    } catch (error) {
      console.error("Error fetching salary report:", error);
      setdailySalry([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hasDatafind) {
      handleViewDailySalary();
    }
  }, [page, limit]);

  const handleSearchClick = () => {
    setPage(1); //  reset page
    handleViewDailySalary();
  };

  const labelStyles = {
    fontSize: "14px",
    color: "var(--chakra-colors-dktx-h494949)",
    fontWeight: "500",
  };

  // -------------------------------perday salary-------------------------------
  const totalPerDaySalary = dailySalry.reduce((total, emp) => {
    return total + Number(emp.per_day_salary || 0);
  }, 0).toFixed(2);
  // -------------------------------basic  salary-------------------------------
  const totalBasicSalary = dailySalry.reduce((total, emp) => {
    return total + Number(emp.basic_salary || 0);
  }, 0).toFixed(2);
  // ------------------------------------------travelling allowance-----------
  const totalTravellingAllowance = dailySalry.reduce((total, emp) => {
    return total + Number(emp.travelling_allowance || 0);
  }, 0).toFixed(2);
// ------------------------------------------daily allowance with doc-----------
const totalDailyAllowanceWithDoc = dailySalry.reduce((total, emp) => {
  return total + Number(emp.daily_allowance_with_doc || 0);
}, 0).toFixed(2);
// ------------------------------------------daily allowance without doc-----------
const totalDailyAllowanceWithoutDoc = dailySalry.reduce((total, emp) => {
  return total + Number(emp.daily_allowance_without_doc || 0);
}, 0).toFixed(2);
  // ------------------------------------------gross salary-----------
  const totalGrossSalary = dailySalry.reduce((total, emp) => {
    return total + Number(emp.gross_salary || 0);
  }, 0).toFixed(2);
  // ------------------------------------------net salary-----------
  const totalNetSalary = dailySalry.reduce((total, emp) => {
    return total + Number(emp.net_salary || 0);
  }, 0).toFixed(2);

  // time 
  const formatDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };
  //  downolad cvc file 

  const downloadExcel = async () => {
    if (!dailySalry.length) {
      toast({
        title: "No Data",
        status: "warning",
      });
      return;
    }

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Salary Report");

    //  TITLE
    worksheet.mergeCells("A1:L1");
    worksheet.getCell("A1").value = "Employee Salary Report";
    worksheet.getCell("A1").font = { size: 16, bold: true };
    worksheet.getCell("A1").alignment = { horizontal: "center" };

    //  Filters info
    worksheet.mergeCells("A2:L2");
    worksheet.getCell("A2").value = `Date: ${filters.startDate || "-"} to ${filters.endDate || "-"}`;
    worksheet.getCell("A2").alignment = { horizontal: "center" };

    //  Headers
    const headers = [
      "S No",
      "Salary Date",
      "Attendance",
      "Working Hours",
      "Per Day Salary",
      "Basic Salary",
      "Travelling Allowance",
       "DA (With Doc)",
  "DA (Without Doc)",
      "Gross Salary",
      "Net Salary",
      "Created At",
    ];

    const headerRow = worksheet.addRow(headers);

    headerRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.alignment = { horizontal: "center" };
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    });

    //  Data rows
    dailySalry.forEach((emp, index) => {
      worksheet.addRow([
        index + 1,
        formatDate(emp.salary_date),
        emp.attendance_type,
        emp.working_hours,
        Number(emp.per_day_salary),
        Number(emp.basic_salary),
        Number(emp.travelling_allowance),
         Number(emp.daily_allowance_with_doc),
    Number(emp.daily_allowance_without_doc),
        Number(emp.gross_salary),
        Number(emp.net_salary),
        formatDate(emp.created_at),
      ]);
    });

    //  TOTAL ROW
    const totalRow = worksheet.addRow([
      "",
      "",
      "",
      "TOTAL",
      Number(totalPerDaySalary),
      Number(totalBasicSalary),
      Number(totalTravellingAllowance),
     Number(totalDailyAllowanceWithDoc),
  Number(totalDailyAllowanceWithoutDoc),
      Number(totalGrossSalary),
      Number(totalNetSalary),
      "",
    ]);

    totalRow.eachCell((cell) => {
      cell.font = { bold: true };
    });

    //  Currency format
    ["E", "F", "G", "H", "I", "J", "K"].forEach((col) => {
  worksheet.getColumn(col).numFmt = "₹#,##0.00";
});

    //  Column Width
    worksheet.columns.forEach((col) => {
      col.width = 18;
    });

    // Freeze header
    worksheet.views = [{ state: "frozen", ySplit: 3 }];

    //  Download
    const buffer = await workbook.xlsx.writeBuffer();
    saveAs(new Blob([buffer]), "Employee_Salary_Report.xlsx");
  };

  return (
    <Box bg="surface.card" mt={{ base: 2, md: 5 }} px={{ base: 3, md: 6 }} py={{ base: 3, md: 4 }} borderRadius="lg" boxShadow="md">
      <HStack justifyContent="space-between" flexWrap="wrap">
        <Breadcrumb color="#8B8D97" padding="10px 0px 1rem 0px">
          <BreadcrumbItem>
            <BreadcrumbLink as={Link} to="/dashboard">
              <GoHomeFill color="#5570F1" />
            </BreadcrumbLink>
          </BreadcrumbItem>

          <BreadcrumbItem isCurrentPage>
            <BreadcrumbLink fontSize="13px">
              Daily Salary Report
            </BreadcrumbLink>
          </BreadcrumbItem>
        </Breadcrumb>
      </HStack>

      <Heading fontSize="xl" fontWeight="bold" mb={6}>
        Daily Salary Report
      </Heading>


      <VStack spacing={6} align="stretch" className="empsalryreportsection" w="100%" maxW="100%" >
        {/* Filters */}
        <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4} alignItems="flex-end">
          <FormControl isInvalid={!!errors.userId}  >
            <FormLabel {...labelStyles}>User Name</FormLabel>
            <Select
              placeholder="Select User"
              value={filters.userId}
              onChange={(e) => setFilters({ ...filters, userId: e.target.value })} >
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}{Number(user.is_active) === 0 ? " (Deactivated)" : ""}
                </option>
              ))}
            </Select>
            {isAdmin && (
              <Checkbox size="sm" mt={2} isChecked={includeInactive}
                onChange={(e) => setIncludeInactive(e.target.checked)}>
                <Text fontSize="12px">Include deactivated employees</Text>
              </Checkbox>
            )}
          </FormControl>

          <FormControl isInvalid={!!errors.startDate}>
            <FormLabel {...labelStyles}>Start Date</FormLabel>
            <Input type="date" value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })} />
          </FormControl>

          <FormControl isInvalid={!!errors.endDate}>
            <FormLabel {...labelStyles}>End Date</FormLabel>
            <Input type="date" value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })} />
          </FormControl>

          <Button
            colorScheme="blue"
            isLoading={loading}
            onClick={handleSearchClick}
            w="full" fontWeight="500" fontSize="14px"
            p={{ base: "2px", md: "1px" }} >
            View Report
          </Button>
        </SimpleGrid>

        {/* Table Section */}
        {hasDatafind && (
          <>
            {loading ? (
              <Flex justify="center" py={10}>
                <Spinner size="lg" color="blue.500" />
              </Flex>
            ) : (
              <Box>

                <Box textAlign="end" mr={5}>
                  <AsyncButton rightIcon={<FiUpload />} colorScheme="green"  onClick={downloadExcel}>
                    Export
                  </AsyncButton>
                </Box>

                <Box borderWidth="1px" borderColor="bd.gray.300" borderRadius="lg"
                  mt={5} maxW="100%" overflowX="auto">

                  <TableContainer overflowX="auto" whiteSpace="nowrap" sx={{
                    "&::-webkit-scrollbar": { width: "8px", height: '8px' },
                    "&::-webkit-scrollbar-thumb": { width: "8px", backgroundColor: "#7A7A7A", borderRadius: "4px", },
                    "&::-webkit-scrollbar-track": { background: "var(--chakra-colors-dkbg-he8e8e8)", borderRadius: "4px", },
                  }}>

                    <Table
                      size="sm"
                      minW="1000px"
                      variant="simple"
                      whiteSpace="nowrap"
                      overflowX="auto" className="productsTable" >

                      <Thead bg="gray.50" >
                        <Tr >
                          {[
                            "Emp Id",
                            "Salary Date",
                            "Attendance Type",
                            "Working Hours",
                            "Per Day Salary",
                            "Basic Salary",
                            "Travelling Allowance",
                            "DA (With Doc)",
                            "DA (Without Doc)",
                            "Gross Salary",
                            "Net Salary",
                            "Created At"
                          ].map((header, index) => (
                            <Th key={index} p={5} color='var(--chakra-colors-dktx-h2c2d33)'  >
                              <Flex align="center" gap="4px">
                                <Text fontSize={{ base: "12px", md: "13px" }} fontWeight='500'>{header}</Text>
                                <Img src={sort_icon} alt="sort" />
                              </Flex>
                            </Th>
                          ))}
                        </Tr>
                      </Thead>
                      <Tbody>
                        {dailySalry.length > 0 ? (
                          <>
                            {dailySalry.map((emp, index) => (
                              <Tr key={emp.id}>
                                <Td>{index + 1}</Td>
                                <Td>{formatDate(emp.salary_date)}</Td>
                                <Td>{emp.attendance_type}</Td>
                                <Td>{emp.working_hours}</Td>
                                <Td>{emp.per_day_salary}</Td>
                                <Td>{emp.basic_salary}</Td>
                                <Td>{emp.travelling_allowance}</Td>
                                <Td>{emp.daily_allowance_with_doc}</Td>
                                <Td>{emp.daily_allowance_without_doc}</Td>
                                <Td>{emp.gross_salary}</Td>
                                <Td>{emp.net_salary}</Td>
                                <Td>{formatDate(emp.created_at)}</Td>
                              </Tr>
                            ))}

                            {/*  TOTAL ROW */}
                            <Tr bg="gray.100">
                              <Text fontWeight="bold" m={2}>Total</Text>
                              <Td></Td><Td></Td><Td></Td>
                              <Td fontWeight="bold"> ₹ {totalPerDaySalary}</Td>
                              <Td fontWeight="bold"> ₹ {totalBasicSalary} </Td>
                              <Td fontWeight="bold"> ₹ {totalTravellingAllowance}</Td>
                              <Td fontWeight="bold">₹ {totalDailyAllowanceWithDoc}</Td>
  <Td fontWeight="bold">₹ {totalDailyAllowanceWithoutDoc}</Td>
                              <Td fontWeight="bold">₹ {totalGrossSalary}</Td>
                              <Td fontWeight="bold"> ₹ {totalNetSalary}</Td>
                              <Td colSpan={5}></Td>
                            </Tr>
                          </>
                        ) : (
                          <Tr>
                            <Td colSpan={11} textAlign="center" py={10}> No data found for the selected criteria. </Td>
                          </Tr>
                        )}
                      </Tbody>
                    </Table>
                  </TableContainer>
                </Box>
              </Box>
            )}

            <Pagination
              page={page}
              limit={limit}
              totalItems={totalItems}
              totalPages={totalPages}
              onPageChange={(newPage) => {
                setPage(newPage);
              }}
              onLimitChange={(newLimit) => {
                setPage(1);
                setLimit(newLimit);
              }}
            />
          </>
        )}


      </VStack>
    </Box>
  );
};

export default EmpSalaryReport;