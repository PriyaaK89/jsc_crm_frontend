import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box, FormControl, FormLabel, Select, Button, Flex, HStack, Breadcrumb, BreadcrumbItem, Heading,
  BreadcrumbLink, SimpleGrid, Text, useToast, Badge, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  Spinner, Center, Checkbox, Tag, TagLabel, TagCloseButton, Wrap, WrapItem, AlertDialog,
  AlertDialogBody, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogOverlay,
} from "@chakra-ui/react";
import { AsyncButton } from "../../../components/common/AsyncButton"; // NEW (Package F): spinner + no double click
import { GoHomeFill } from "react-icons/go";
import { Link } from "react-router-dom";
import useUsersapi from '../../../Apis/GetUsersapi';
import API from '../../../services/api';
import { API_ENDPOINTS } from '../../../services/endpoints';
import { usePermissions } from '../../../context/PermissionContext';
import SearchableSelect from "../../../components/common/SearchableSelect"; // NEW (31 Dec 2026, Package 9): type-to-search party / stock item lists

// Ledger employee assignment — several employees per ledger.
//   Primary employee    = ledgers.employee_under (sales, targets and reports are credited to him)
//   Additional employees = can see and work on the ledger (visits, orders, payments, bookings)
// Who can change it: Admin / Super Admin, UPDATE_LEDGER or MANAGE_LEDGER_EMPLOYEES
// (the server checks the same codes on every request).
const EDIT_CODES = ["UPDATE_LEDGER", "MANAGE_LEDGER_EMPLOYEES"];

const fmtDate = (v) => {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

function EditLedgerAssignment() {

  const toast = useToast();
  const { users } = useUsersapi();
  const { can } = usePermissions();
  const canEdit = can(EDIT_CODES);

  const [ledger, setLedger] = useState([]);
  const [selectedLedgerId, setSelectedLedgerId] = useState("");
  const [assignment, setAssignment] = useState(null);
  const [loadingAssignment, setLoadingAssignment] = useState(false);

  const [pickEmployee, setPickEmployee] = useState("");
  const [toAdd, setToAdd] = useState([]); // [{id, name}]
  const [makeFirstPrimary, setMakeFirstPrimary] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyUserId, setBusyUserId] = useState(null);
  const [confirm, setConfirm] = useState(null); // { userId, name, isPrimary }
  const cancelRef = React.useRef();

  const notify = (title, status = "success") =>
    toast({ title, status, duration: 3000, isClosable: true });

  const errorText = (error) => error?.response?.data?.message || "Something went wrong";

  // =========================
  // LOAD DATA
  // =========================
  const getLedgerDropdown = async () => {
    try {
      const response = await API.get(API_ENDPOINTS.GET_LEDGER_DROPDOWN);
      if (response?.status === 200) {
        setLedger(response?.data?.data || []);
      }
    } catch (error) {
      console.log(error, "Error");
    }
  };

  const loadAssignment = useCallback(async (ledgerId) => {
    if (!ledgerId) {
      setAssignment(null);
      return;
    }
    setLoadingAssignment(true);
    try {
      const response = await API.get(API_ENDPOINTS.LEDGER_EMPLOYEES(ledgerId));
      setAssignment(response?.data?.data || null);
    } catch (error) {
      setAssignment(null);
      notify(errorText(error), "error");
    } finally {
      setLoadingAssignment(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    getLedgerDropdown();
  }, []);

  // =========================
  // HANDLE LEDGER CHANGE
  // =========================
  const handleLedgerChange = (e) => {
    const ledgerId = Number(e.target.value) || "";
    setSelectedLedgerId(ledgerId);
    setToAdd([]);
    setPickEmployee("");
    setMakeFirstPrimary(false);
    loadAssignment(ledgerId);
  };

  const assignedIds = useMemo(
    () => new Set((assignment?.employees || []).map((e) => Number(e.user_id))),
    [assignment]
  );

  // employees that can still be added (not assigned, not already in the "to add" list)
  const availableUsers = useMemo(
    () => (users || []).filter((u) => !assignedIds.has(Number(u.id)) && !toAdd.some((x) => x.id === Number(u.id))),
    [users, assignedIds, toAdd]
  );

  const hasPrimary = Boolean(assignment?.primary_employee_id);

  // =========================
  // ADD EMPLOYEES
  // =========================
  const handlePick = () => {
    const id = Number(pickEmployee);
    if (!id) {
      notify("Please select employee", "warning");
      return;
    }
    const emp = (users || []).find((u) => Number(u.id) === id);
    if (!emp) return;
    setToAdd((list) => [...list, { id, name: emp.name }]);
    setPickEmployee("");
  };

  const handleAssignLedger = async () => {
    if (!selectedLedgerId) {
      notify("Please select ledger", "warning");
      return;
    }
    const ids = [...toAdd.map((x) => x.id)];
    if (!ids.length && pickEmployee) ids.push(Number(pickEmployee));
    if (!ids.length) {
      notify("Please select employee", "warning");
      return;
    }
    setSaving(true);
    try {
      const response = await API.post(API_ENDPOINTS.LEDGER_EMPLOYEES(selectedLedgerId), { user_ids: ids });
      let data = response?.data?.data || null;

      // optional: make the chosen employee the primary one when the ledger already had a primary
      if (makeFirstPrimary && hasPrimary) {
        const r2 = await API.put(API_ENDPOINTS.LEDGER_EMPLOYEE_PRIMARY(selectedLedgerId), { user_id: ids[0], keep_previous: true });
        data = r2?.data?.data || data;
      }

      setAssignment(data);
      setToAdd([]);
      setPickEmployee("");
      setMakeFirstPrimary(false);
      notify(response?.data?.message || "Ledger assigned successfully");
      getLedgerDropdown();
    } catch (error) {
      notify(errorText(error), error?.response?.status === 409 ? "warning" : "error");
      loadAssignment(selectedLedgerId);
    } finally {
      setSaving(false);
    }
  };

  // =========================
  // MAKE PRIMARY / REMOVE
  // =========================
  const handleMakePrimary = async (emp) => {
    setBusyUserId(emp.user_id);
    try {
      const response = await API.put(API_ENDPOINTS.LEDGER_EMPLOYEE_PRIMARY(selectedLedgerId), { user_id: emp.user_id, keep_previous: true });
      setAssignment(response?.data?.data || null);
      notify(`${emp.name} is now the primary employee`);
      getLedgerDropdown();
    } catch (error) {
      notify(errorText(error), "error");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleRemove = async () => {
    if (!confirm) return;
    const { userId } = confirm;
    setConfirm(null);
    setBusyUserId(userId);
    try {
      const response = await API.delete(API_ENDPOINTS.LEDGER_EMPLOYEE(selectedLedgerId, userId));
      setAssignment(response?.data?.data || null);
      notify(response?.data?.message || "Employee removed", confirm.isPrimary ? "warning" : "success");
      getLedgerDropdown();
    } catch (error) {
      notify(errorText(error), "error");
    } finally {
      setBusyUserId(null);
    }
  };

  const employees = assignment?.employees || [];

  return (
    <>
      <Box bg="surface.card" mt={{ base: 2, md: 5 }} px={{ base: 3, md: 6 }} py={{ base: 3, md: 4 }} borderRadius="lg" boxShadow="md" >

        <HStack justifyContent='space-between'>
          <Breadcrumb color="#8B8D97" padding='10px 0px 1rem 0px'>
            <BreadcrumbItem>
              <BreadcrumbLink as={Link} to='/dashboard'>
                <GoHomeFill color="#5570F1" />
              </BreadcrumbLink>
            </BreadcrumbItem>

            <BreadcrumbItem>
              <BreadcrumbLink color='#8B8D97' fontSize='13px' >
                Assign Ledger
              </BreadcrumbLink>
            </BreadcrumbItem>
          </Breadcrumb>
        </HStack>

        <Heading size="md" textAlign="left" mb={2} color="var(--chakra-colors-dktx-h3d3d3d)" >
          Assign Ledger
        </Heading>
        <Text fontSize="13px" color="gray.500" mb={4}>
          A ledger can have several employees. The primary employee is credited with the ledger's sales and targets;
          every assigned employee can see and work on the ledger.
        </Text>

        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5} >
          <FormControl mt={3}>
            <FormLabel> Ledger Name </FormLabel>
            <SearchableSelect
              fontSize="13px"
              placeholder='Select Ledger name'
              value={selectedLedgerId}
              onChange={handleLedgerChange}>
              {ledger?.map((p) => (
                <option key={p?.id} value={p?.id}>
                  {p?.ledger_name}
                  {p?.emp_name ? ` — ${p.emp_name}` : ""}
                  {p?.additional_employee_count ? ` +${p.additional_employee_count}` : ""}
                </option>
              ))}
            </SearchableSelect>
          </FormControl>

          {/* Employee Dropdown */}
          {canEdit && (
            <FormControl mt={3} isDisabled={!selectedLedgerId}>
              <FormLabel>Add employee</FormLabel>
              <HStack>
                <Select
                  fontSize="13px"
                  placeholder='Select employee'
                  value={pickEmployee}
                  onChange={(e) => setPickEmployee(e.target.value)}
                >
                  {availableUsers.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </Select>
                <Button fontSize="13px" variant="outline" onClick={handlePick} isDisabled={!selectedLedgerId || !pickEmployee}>
                  + Add to list
                </Button>
              </HStack>
            </FormControl>
          )}
        </SimpleGrid>

        {/* employees waiting to be saved */}
        {canEdit && toAdd.length > 0 && (
          <Box mt={4}>
            <Text fontSize="12px" color="gray.500" mb={2}>EMPLOYEES TO ASSIGN</Text>
            <Wrap>
              {toAdd.map((x) => (
                <WrapItem key={x.id}>
                  <Tag size="md" borderRadius="full" variant="subtle" colorScheme="teal">
                    <TagLabel>{x.name}</TagLabel>
                    <TagCloseButton onClick={() => setToAdd((l) => l.filter((y) => y.id !== x.id))} />
                  </Tag>
                </WrapItem>
              ))}
            </Wrap>
            {hasPrimary && (
              <Checkbox mt={3} fontSize="13px" isChecked={makeFirstPrimary} onChange={(e) => setMakeFirstPrimary(e.target.checked)}>
                Make {toAdd[0]?.name} the primary employee (the current primary stays as an additional employee)
              </Checkbox>
            )}
            {!hasPrimary && (
              <Text mt={2} fontSize="12px" color="var(--chakra-colors-tx-orange-600)">
                This ledger has no primary employee — {toAdd[0]?.name} will become the primary employee.
              </Text>
            )}
          </Box>
        )}

        {/* Current employees */}
        {selectedLedgerId && (
          <Box
            mt={6}
            p={4}
            borderRadius="14px"
            bg="linear-gradient(135deg, var(--chakra-colors-dkbg-hf5f9ff) 0%, var(--chakra-colors-dkbg-heef4ff) 100%)"
            border="1px solid var(--chakra-colors-dkbd-hd6e4ff)"
            boxShadow="sm"
          >
            <Flex align="center" justify="space-between" flexWrap="wrap" gap={3} mb={3}>
              <Text fontSize="12px" color="gray.500" fontWeight="500">
                ASSIGNED EMPLOYEES
              </Text>
              <Box
                px={4}
                py={1}
                borderRadius="full"
                bg={employees.length ? "green.100" : "orange.100"}
                color={employees.length ? "var(--chakra-colors-tx-green-700)" : "var(--chakra-colors-tx-orange-700)"}
                fontSize="12px"
                fontWeight="600"
              >
                {employees.length ? `${employees.length} assigned` : "Pending"}
              </Box>
            </Flex>

            {loadingAssignment ? (
              <Center py={6}><Spinner /></Center>
            ) : employees.length === 0 ? (
              <Text fontSize="16px" fontWeight="700" color="var(--chakra-colors-dktx-h237086)" fontFamily="Poppins">
                Not Assigned
              </Text>
            ) : (
              <TableContainer bg="surface.card" borderRadius="10px" border="1px solid var(--chakra-colors-dkbd-he2e8f0)">
                <Table size="sm">
                  <Thead>
                    <Tr>
                      <Th>Employee</Th>
                      <Th>Role</Th>
                      <Th display={{ base: "none", md: "table-cell" }}>Assigned by</Th>
                      <Th display={{ base: "none", md: "table-cell" }}>Assigned on</Th>
                      {canEdit && <Th textAlign="right">Actions</Th>}
                    </Tr>
                  </Thead>
                  <Tbody>
                    {employees.map((emp) => (
                      <Tr key={emp.user_id}>
                        <Td fontSize="13px" fontWeight="600" color="var(--chakra-colors-dktx-h237086)">
                          {emp.name}
                          {!emp.is_active_user && (
                            <Badge ml={2} colorScheme="red" fontSize="10px">Inactive user</Badge>
                          )}
                        </Td>
                        <Td>
                          {emp.is_primary
                            ? <Badge colorScheme="green">Primary</Badge>
                            : <Badge colorScheme="blue">Additional</Badge>}
                        </Td>
                        <Td fontSize="12px" display={{ base: "none", md: "table-cell" }}>{emp.assigned_by_name || "—"}</Td>
                        <Td fontSize="12px" display={{ base: "none", md: "table-cell" }}>{emp.is_primary ? "—" : fmtDate(emp.assigned_at)}</Td>
                        {canEdit && (
                          <Td textAlign="right">
                            <HStack justify="flex-end" spacing={2}>
                              {!emp.is_primary && (
                                <Button
                                  size="xs"
                                  variant="outline"
                                  colorScheme="teal"
                                  isLoading={busyUserId === emp.user_id}
                                  isDisabled={!emp.is_active_user || busyUserId !== null}
                                  onClick={() => handleMakePrimary(emp)}
                                >
                                  Make primary
                                </Button>
                              )}
                              <Button
                                size="xs"
                                variant="outline"
                                colorScheme="red"
                                isLoading={busyUserId === emp.user_id}
                                isDisabled={busyUserId !== null}
                                onClick={() => setConfirm({ userId: emp.user_id, name: emp.name, isPrimary: emp.is_primary })}
                              >
                                Remove
                              </Button>
                            </HStack>
                          </Td>
                        )}
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableContainer>
            )}
          </Box>
        )}

        {/* Buttons */}
        {canEdit && (
          <Box textAlign="center" mt={10}>
            <Flex justify="end" gap={6} flexDirection={{ base: "column", md: "row" }}>
              <Button
                bg="#237086" fontWeight="500"
                fontSize="14px" color="white"
                px={8} borderRadius="12px"
                isLoading={saving}
                loadingText="Assigning"
                isDisabled={!selectedLedgerId || (!toAdd.length && !pickEmployee)}
                onClick={handleAssignLedger}
                _hover={{
                  transform: "translateY(-2px)",
                  boxShadow: "md", bg: "#1B5A6B"
                }}
                transition="all 0.2s ease"
              >
                Assign Ledger
              </Button>
            </Flex>
          </Box>
        )}
      </Box>

      {/* confirm remove */}
      <AlertDialog isOpen={Boolean(confirm)} leastDestructiveRef={cancelRef} onClose={() => setConfirm(null)} isCentered>
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader fontSize="md" fontWeight="bold">Remove employee</AlertDialogHeader>
            <AlertDialogBody fontSize="14px">
              Remove <b>{confirm?.name}</b> from <b>{assignment?.ledger_name}</b>?
              {confirm?.isPrimary && (
                <Text mt={2} color="var(--chakra-colors-tx-orange-600)" fontSize="13px">
                  This is the primary employee. The ledger will have no primary employee until you choose a new one,
                  so its sales and targets will not be credited to anybody.
                </Text>
              )}
            </AlertDialogBody>
            <AlertDialogFooter>
              <Button ref={cancelRef} size="sm" onClick={() => setConfirm(null)}>Cancel</Button>
              <AsyncButton size="sm" colorScheme="red" ml={3} onClick={handleRemove}>Remove</AsyncButton>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </>
  );
}

export default EditLedgerAssignment;
