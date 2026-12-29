import React, { useEffect, useState } from "react";
import { Box, Button, Select, Text, SimpleGrid, FormControl, FormLabel, Table, Thead, Tbody, Tr, Th, Td, Card, CardHeader, CardBody, Heading, Spinner, Input, Flex, Img, useDisclosure, Breadcrumb, BreadcrumbItem, BreadcrumbLink, HStack, TableContainer, useToast, Modal, ModalOverlay, ModalContent, ModalHeader, ModalCloseButton, ModalBody, Textarea, ModalFooter, Tooltip, } from "@chakra-ui/react";

import { Badge } from "@chakra-ui/react";
import { useMemo } from "react";
import { InputGroup, InputRightElement } from "@chakra-ui/react";
import { CheckCircleIcon, CheckIcon, RepeatIcon, SmallCloseIcon, TimeIcon } from "@chakra-ui/icons";
import { Link } from "react-router-dom";
import { SearchIcon } from "@chakra-ui/icons";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import sort_icon from "../../assets/sort.svg";
import EmployeeImageModal from "./EmployeeImageModal";
import { GoHomeFill } from "react-icons/go";
import CustomDatePicker from "../../components/common/CustomDatepicker";
import useUsersapi from "../../Apis/GetUsersapi";
import { FaRegEye } from "react-icons/fa";
import EmpCard from "./EmpCard";
import Pagination from "../../Pagination/Pagination";
import { EditIcon } from "@chakra-ui/icons";
import { usePermissions } from "../../context/PermissionContext";
import EditAttendanceModal from "./EditAttendanceModal"; // NEW (Admin attendance edit)

const EmpAttendance = () => {
  const { users } = useUsersapi();
  const [attendance, setAttendance] = useState([]);
  const memoizedData = useMemo(() => attendance, [attendance]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [filters, setFilters] = useState({
    userId: "",
    startDate: "",
    endDate: "",
  });

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total_pages: 1,
    total_Items: 0
  });

  const [selectedUserId, setSelectedUserId] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);

  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast = useToast();
  const dayOverModal = useDisclosure();
  const [dayOverTarget, setDayOverTarget] = useState(null);
  const [dayOverRemark, setDayOverRemark] = useState("");
  const [dayOverSaving, setDayOverSaving] = useState(false);

  // NEW (Admin attendance edit): Admin / Super Admin / EDIT_EMP_ATTENDANCE (the server checks again)
  const { can } = usePermissions();
  const canEditAttendance = can("EDIT_EMP_ATTENDANCE");
  const editModal = useDisclosure();
  const [editAttendanceId, setEditAttendanceId] = useState(null);
  const openEditAttendance = (item) => {
    setEditAttendanceId(item.attendance_id);
    editModal.onOpen();
  };

  // Show the button only where it makes sense
  const canMarkFullDay = (item) => {
    if (["leave", "holiday"].includes(item.status)) return false;
    if (["leave", "holiday", "week_off", "WEEK_OFF"].includes(item.attendance_unit)) return false;
    if (item.status === "day_over" && item.attendance_unit === "full") return false;
    return true; // present (no day over yet) or day over with half/absent
  };

  const openDayOverModal = (item) => {
    setDayOverTarget(item);
    setDayOverRemark("");
    dayOverModal.onOpen();
  };

  const handleMarkFullDay = async () => {
    if (!dayOverTarget) return;
    setDayOverSaving(true);
    try {
      const res = await API.post(API_ENDPOINTS.admin_mark_day_over, {
        employee_id: dayOverTarget.employee_id,
        attendance_date: String(dayOverTarget.attendance_date).split("T")[0],
        remark: dayOverRemark.trim() || null,
      });
      toast({ title: res.data?.message || "Marked as Full Day", status: "success", duration: 3000, isClosable: true });
      dayOverModal.onClose();
      fetchAttendance();
    } catch (err) {
      toast({
        title: err?.response?.data?.message || "Something went wrong",
        status: "error", duration: 4000, isClosable: true,
      });
    } finally {
      setDayOverSaving(false);
    }
  };
  const headers = ["S.No", "Employee Id", "Name", "Date", "Login", "Logout", "Hours", "Status", "Attendance Unit", "Odometer Reading", "Day Over Odometer", "Travel Mode", "Total KM", "Visit location / Beat", "Work Type", "Leave Reason", "Vehicle  Type", "Location Off Count", "Action",]
  const widthMap = {

  }


  //  Fetch API
  const fetchAttendance = async () => {
    setLoading(true);

    try {
      const res = await API.get(
        API_ENDPOINTS.get_Emp_Attendance_filter_search,
        {
          params: {
            page: pagination.page,
            employee_id: filters.userId || null,
            search: debouncedSearch.trim() !== "" ? debouncedSearch : null,
            start_date: filters.startDate || null,
            end_date: filters.endDate || null,
            limit: pagination.limit,

          },
        },
      );

      if (res.status === 200) {
        setAttendance(res.data.attendance || []);
        setPagination((prev) => ({
          ...prev,
          total_pages: res.data.pagination.total_pages,
          total_Items: res.data.pagination.total_records,
        }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 500); // 500ms delay

    return () => clearTimeout(timer);
  }, [search]);



  //    after user clear seacrh bar date and employee name  end dta every filter ----------
  const query = useMemo(() => {
    return {
      search: debouncedSearch?.trim() || null,
      userId: filters.userId || null,
      startDate: filters.startDate || null,
      endDate: filters.endDate || null,
    };
  }, [debouncedSearch, filters]);

  // Single effect: refetches on page / limit / search / filter changes
  useEffect(() => {
    fetchAttendance();
  }, [
    pagination.page,
    pagination.limit,
    debouncedSearch,
    filters.userId,
    filters.startDate,
    filters.endDate,
  ]);

  const handleImage = (id, date) => {
    setSelectedUserId(id);
    setSelectedDate(date);
    onOpen();
  };

  // Utils

  const formatDate = (date) => {
    if (!date) return "-";
    return new Date(date).toLocaleDateString("en-IN");
  };

  const formatTime = (date, time) => {
    if (!date || !time) return "-";
    const d = new Date(`${date.split("T")[0]}T${time}Z`);
    return d.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const formatMinutes = (min) => {
    if (!min) return "0h 0m";
    return `${Math.floor(min / 60)}h ${min % 60}m`;
  };

  const formatStatus = (status) => {
    if (!status) return "-";

    switch (status) {
      case "present":
        return "Present";
      case "day_over":
        return "Day Over";
      case "absent":
        return "Absent";
      case "leave":
        return "On Leave";
      default:
        return status;
    }
  };
  const getStatusColor = (status) => {
    switch (status) {
      case "present":
        return "green";
      case "day_over":
        return "orange";
      case "absent":
        return "red";
      case "leave":
        return "purple";
      default:
        return "gray";
    }
  };
  // ---------------------------handle refresh toggle-----------------
  const handleRefresh = () => {
    const resetFilters = {
      userId: "",
      startDate: "",
      endDate: "",
    };
    setSearch("");
    setDebouncedSearch("");
    setFilters(resetFilters);
    setPagination((prev) => ({
      ...prev,
      page: 1,
    }));
    // No manual fetch here: the effect above refetches once the state updates
  };

  return (
    <>
      <EmployeeImageModal
        isOpen={isOpen}
        onClose={onClose}
        selectedUserId={selectedUserId}
        selectedDate={selectedDate}
      />
      <EditAttendanceModal
        isOpen={editModal.isOpen}
        onClose={editModal.onClose}
        attendanceId={editAttendanceId}
        onSaved={fetchAttendance}
      />
      <Modal isOpen={dayOverModal.isOpen} onClose={dayOverModal.onClose} isCentered>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader fontSize="16px">Mark Day Over (Full Day)</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Text fontSize="14px" mb={3}>
              Mark <b>{dayOverTarget?.employee_name}</b> as <b>Full Day</b> for{" "}
              <b>{dayOverTarget ? formatDate(dayOverTarget.attendance_date) : ""}</b>?
              Full basic salary will be paid for this day.
            </Text>
            <Textarea
              placeholder="Remark (optional)"
              value={dayOverRemark}
              onChange={(e) => setDayOverRemark(e.target.value)}
              maxLength={255}
            />
          </ModalBody>
          <ModalFooter gap={2}>
            <Button variant="ghost" onClick={dayOverModal.onClose}>Cancel</Button>
            <Button colorScheme="green" onClick={handleMarkFullDay} isLoading={dayOverSaving}>
              Confirm Full Day
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Box
        bg="surface.card"
        mt={{ base: 2, md: 5 }}
        px={{ base: 3, md: 6 }}
        py={{ base: 3, md: 4 }}
        borderRadius="lg"
        boxShadow="md"
      >
        {/* Header */}
        <Breadcrumb mb={4}>
          <BreadcrumbItem>
            <BreadcrumbLink as={Link} to="/dashboard">
              <GoHomeFill color="blue" />
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbItem>
            <BreadcrumbLink isCurrentPage fontSize="13px">
              Attendance Report
            </BreadcrumbLink>
          </BreadcrumbItem>
        </Breadcrumb>

        <EmpCard />

        <Heading fontSize="18px" fontWeight="600" color="var(--chakra-colors-dktx-h4d4d4d)" mb={4} mt={4}>
          Attendance Report
        </Heading>

        {/*  Filters */}
        <SimpleGrid columns={{ base: 1, md: 5 }} spacing={4} mb={6}>
          <FormControl>
            <FormLabel>Search Employee</FormLabel>

            <InputGroup>
              <Input
                placeholder="Search Employee..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                pr="40px" // space for icon
              />

              <InputRightElement pointerEvents="none">
                <SearchIcon color="gray.400" />
              </InputRightElement>
            </InputGroup>
          </FormControl>

          <FormControl>
            <FormLabel>Employee List</FormLabel>
            <Select
              placeholder="Select Employee"
              value={filters.userId}
              onChange={(e) =>
                setFilters({ ...filters, userId: e.target.value })
              }
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          </FormControl>

          <FormControl>
            <CustomDatePicker
              label="Start Date"
              value={filters.startDate}
              onChange={(d) => setFilters((p) => ({ ...p, startDate: d }))}
            />
          </FormControl>

          <FormControl>
            <CustomDatePicker
              label="End Date"
              value={filters.endDate}
              onChange={(d) => setFilters((p) => ({ ...p, endDate: d }))}
            />
          </FormControl>
          <FormControl mt={5}>
            <Button onClick={handleRefresh} leftIcon={<RepeatIcon />}>
              Reset
            </Button>
          </FormControl>
        </SimpleGrid>

        {/*  Table */}
        <Box
          bg="surface.card"
          borderRadius="md"
          boxShadow="sm"
          border="1px solid var(--chakra-colors-dkbd-he5e5e5)"
          width="100%"
        >
          {loading ? (
            <Flex justify="center" py={10}>
              <Spinner />
            </Flex>
          ) : (
            <Box
              overflowX="auto"
              whiteSpace="nowrap"
              sx={{
                "&::-webkit-scrollbar": { width: "8px", height: "8px" },
                "&::-webkit-scrollbar-thumb": {
                  width: "8px",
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
                minW="2000px"
                className="productsTable">
                <Thead>
                  <Tr>
                    {
                      headers.map((header, index) => (
                        <Th key={index}
                          fontSize="14px"
                          fontWeight="500"
                          color="var(--chakra-colors-dktx-h2c2d33)"
                          textTransform="capitalize"
                          width={widthMap[header]}
                        >
                          <Flex align="center" gap="7px">
                            <Text
                              fontSize="14px"
                            >
                              {header}
                            </Text>

                            <Img src={sort_icon} />
                          </Flex>
                        </Th>
                      ))}
                  </Tr>

                </Thead>

                <Tbody>
                  {attendance.length === 0 ? (
                    <Tr>
                      <Td colSpan={headers.length} textAlign="center" py={6}>
                        <Text fontSize="md" color="gray.500">
                          No Data Found
                        </Text>
                      </Td>
                    </Tr>
                  ) : (
                    memoizedData.map((item, index) => (
                      <Tr key={`${item.employee_id}-${item.attendance_date}`}>
                        <Td>{(pagination.page - 1) * pagination.limit + index + 1}</Td>
                        <Td>CRM-{item.employee_id}</Td>
                        <Td>{item.employee_name}</Td>
                        <Td>{formatDate(item.attendance_date)}</Td>
                        <Td>
                          {formatTime(item.attendance_date, item.check_in_time,)}
                        </Td>
                        <Td>
                          {formatTime(
                            item.attendance_date,
                            item.check_out_time,
                          )}
                        </Td>
                        <Td>{formatMinutes(item.working_minutes)}</Td>
                        <Td>
                          <Badge
                            colorScheme={getStatusColor(item.status)}
                            variant="subtle"
                            px={2}
                            py={1}
                            borderRadius="full" fontSize="11px"
                          >
                            {formatStatus(item.status)}
                          </Badge>
                        </Td>
                        <Td>
                          {item.attendance_unit === "full" && (
                            <Badge
                              colorScheme="green"
                              px={3}
                              py={1}
                              borderRadius="full"
                            >
                              <HStack spacing={1}>
                                <CheckCircleIcon boxSize={3} />
                                <Text fontSize="11px">Full Day</Text>
                              </HStack>
                            </Badge>
                          )}
                          {item.attendance_unit === "absent" && (
                            <Badge
                              colorScheme="red"
                              px={3}
                              py={1}
                              borderRadius="full"
                            >
                              <HStack spacing={1}>
                                <Text fontSize="11px">Absent</Text>
                              </HStack>
                            </Badge>
                          )}

                          {item.attendance_unit === "half" && (
                            <Badge
                              colorScheme="yellow"
                              px={3}
                              py={1}
                              borderRadius="full"
                            >
                              <HStack spacing={1}>
                                <TimeIcon boxSize={3} />
                                <Text fontSize="11px">Half Day</Text>
                              </HStack>
                            </Badge>
                          )}

                          {item.attendance_unit === "leave" && (
                            <Badge
                              colorScheme="red"
                              px={3}
                              py={1}
                              borderRadius="full"
                            >
                              <HStack spacing={1}>
                                <SmallCloseIcon boxSize={3} />
                                <Text fontSize="11px">Leave</Text>
                              </HStack>
                            </Badge>
                          )}

                          {["WEEK_OFF", "week_off"].includes(item.attendance_unit) && (
                            <Badge
                              colorScheme="purple"
                              px={3}
                              py={1}
                              borderRadius="full"
                            >
                              <Text fontSize="11px">Week Off</Text>
                            </Badge>
                          )}

                          {item.attendance_unit === "holiday" && (
                            <Badge
                              colorScheme="blue"
                              px={3}
                              py={1}
                              borderRadius="full"
                            >
                              <Text fontSize="11px">Holiday</Text>
                            </Badge>
                          )}
                        </Td>
                        <Td>{item.odometer_reading || 0}</Td>
                        <Td>{item.day_over_odometer_reading || 0}</Td>
                        <Td>{item?.travel_mode}</Td>
                        <Td>
                          {item?.day_over_odometer_reading != null && item?.odometer_reading != null
                            ? item.day_over_odometer_reading - item.odometer_reading
                            : "-"}
                        </Td>
                        {/* CHANGED — the beat chosen at attendance (planned / assigned) is shown */}
                        <Td>
                          {item.beat_name
                            ? `${item.beat_name}${item.beat_scope === "PLAN" ? " (Planned beat)" : item.beat_scope === "ASSIGNED" ? " (Assigned beat)" : ""
                            }`
                            : item.visit_location || "-"}
                        </Td>
                        <Td>{item.work_type || "-"}</Td>
                        <Td>{item.leave_reason || "-"}</Td>
                        <Td>{item.vehicle_type || "-"}</Td>
                        <Td>
                          {item.location_off_count == null ? "-" : (
                            <Badge colorScheme={Number(item.location_off_count) >= 3 ? "red" : "gray"} borderRadius="full" px={2}>
                              {item.location_off_count}
                            </Badge>
                          )}
                        </Td>


                        <Td>
                          <HStack spacing={2}>
                            <Button size="md" color="var(--chakra-colors-tx-purple-600)" bg="surface.card" border="1px solid blue"
                              onClick={() => handleImage(item.employee_id, item.attendance_date)}>
                              <FaRegEye />
                            </Button>

                            {canEditAttendance && item.attendance_id && (
                              <Tooltip label="Edit attendance">
                                <Button size="sm" colorScheme="blue" variant="outline" leftIcon={<EditIcon />}
                                  onClick={() => openEditAttendance(item)}>
                                  Edit
                                </Button>
                              </Tooltip>
                            )}

                            {canMarkFullDay(item) && (
                              <Tooltip label="Mark Day Over (Full Day)">
                                <Button size="sm" colorScheme="green" leftIcon={<CheckIcon />}
                                  onClick={() => openDayOverModal(item)}>
                                  Day Over
                                </Button>
                              </Tooltip>
                            )}
                          </HStack>
                        </Td>
                      </Tr>
                    ))
                  )}
                </Tbody>
              </Table>
            </Box>
          )}
        </Box>

        <Pagination
          page={pagination.page}
          limit={pagination.limit}
          totalItems={pagination.total_Items}
          totalPages={pagination.total_pages}
          onPageChange={(newPage) => {
            setPagination((prev) => ({ ...prev, page: newPage, }));
          }}
          onLimitChange={(newLimit) => {
            setPagination((prev) => ({ ...prev, limit: newLimit, page: 1, }));
          }}
        />
      </Box>
    </>
  );
};

export default EmpAttendance;