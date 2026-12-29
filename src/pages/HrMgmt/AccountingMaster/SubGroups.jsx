// Ledger sub-groups (Tally-like, one level): Account Group > Sub-Group, e.g.
// Sundry Debtors > Local Dealers / Distributors / Retailers.
// Create: CREATE_ACCOUNT_GROUP, edit / activate: UPDATE_ACCOUNT_GROUP, delete: DELETE_ACCOUNT_GROUP
// (the server checks every action; buttons follow the same permissions).
import React, { useEffect, useMemo, useState } from "react";
import {
  Badge, Box, Breadcrumb, BreadcrumbItem, BreadcrumbLink, Button, Flex, FormControl, FormLabel, Heading,
  IconButton, Input, Modal, ModalBody, ModalCloseButton, ModalContent, ModalFooter, ModalHeader, ModalOverlay,
  Select, SimpleGrid, Spinner, Switch, Table, TableContainer, Tbody, Td, Text, Th, Thead, Tooltip, Tr,
  useDisclosure, useToast,
} from "@chakra-ui/react";
import { GoHomeFill } from "react-icons/go";
import { FiEdit2, FiTrash2 } from "react-icons/fi";
import { Link } from "react-router-dom";
import API from "../../../services/api";
import { API_ENDPOINTS } from "../../../services/endpoints";
import { usePermissions } from "../../../context/PermissionContext";

const EMPTY = { account_group_id: "", sub_group_name: "", description: "" };

const SubGroups = () => {
  const toast = useToast();
  const { can } = usePermissions();
  const canCreate = can(["CREATE_ACCOUNT_GROUP"]);
  const canUpdate = can(["UPDATE_ACCOUNT_GROUP"]);
  const canDelete = can(["DELETE_ACCOUNT_GROUP"]);

  const [groups, setGroups] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filterGroup, setFilterGroup] = useState("");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const editModal = useDisclosure();
  const deleteModal = useDisclosure();

  // sub-groups can sit under any account group except the root ("Primary")
  const parentGroups = useMemo(
    () => groups.filter((g) => Number(g.is_primary) !== 1 && g.parent_group_id !== null && g.parent_group_id !== undefined),
    [groups],
  );

  const notify = (title, status = "success") => toast({ title, status, duration: 3500, isClosable: true });
  const errMsg = (e, fallback) => e?.response?.data?.message || fallback;

  const load = async () => {
    setLoading(true);
    try {
      const res = await API.get(API_ENDPOINTS.account_sub_groups, {
        params: { account_group_id: filterGroup || undefined, search: search.trim() || undefined, limit: 500 },
      });
      setItems(res?.data?.data || []);
    } catch (e) {
      setItems([]);
      notify(errMsg(e, "Could not load sub-groups"), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    API.get(`${API_ENDPOINTS.get_account_group_list}?page=1&limit=200`)
      .then((res) => setGroups(res?.data?.data || []))
      .catch(() => setGroups([]));
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterGroup, search]);

  const create = async () => {
    if (!form.account_group_id) return notify("Select the account group", "warning");
    if (form.sub_group_name.trim().length < 2) return notify("Enter the sub-group name", "warning");
    setSaving(true);
    try {
      const res = await API.post(API_ENDPOINTS.account_sub_groups, {
        account_group_id: Number(form.account_group_id),
        sub_group_name: form.sub_group_name,
        description: form.description || null,
      });
      notify(res?.data?.message || "Sub-group created");
      setForm((f) => ({ ...EMPTY, account_group_id: f.account_group_id }));
      load();
    } catch (e) {
      notify(errMsg(e, "Could not create the sub-group"), "error");
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (row) => {
    setEditing({
      id: row.id,
      account_group_id: String(row.account_group_id),
      sub_group_name: row.sub_group_name,
      description: row.description || "",
      status: Number(row.status) === 1,
      ledger_count: Number(row.ledger_count) || 0,
    });
    editModal.onOpen();
  };

  const saveEdit = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const res = await API.put(API_ENDPOINTS.account_sub_group(editing.id), {
        account_group_id: Number(editing.account_group_id),
        sub_group_name: editing.sub_group_name,
        description: editing.description || null,
        status: editing.status ? 1 : 0,
      });
      notify(res?.data?.message || "Sub-group updated");
      editModal.onClose();
      load();
    } catch (e) {
      notify(errMsg(e, "Could not update the sub-group"), "error");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setSaving(true);
    try {
      const res = await API.delete(API_ENDPOINTS.account_sub_group(toDelete.id));
      notify(res?.data?.message || "Sub-group deleted");
      deleteModal.onClose();
      load();
    } catch (e) {
      notify(errMsg(e, "Could not delete the sub-group"), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box bg="surface.card" mt={{ base: 2, md: 5 }} px={{ base: 3, md: 6 }} py={{ base: 3, md: 5 }} borderRadius="16px" boxShadow="sm">
      <Breadcrumb color="#8B8D97" mb={1}>
        <BreadcrumbItem>
          <BreadcrumbLink as={Link} to="/dashboard"><GoHomeFill color="#5570F1" /></BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <BreadcrumbLink isCurrentPage color="#8B8D97" fontSize="13px">Ledger Sub-Groups</BreadcrumbLink>
        </BreadcrumbItem>
      </Breadcrumb>
      <Heading size="md" color="var(--chakra-colors-dktx-h1a202c)" mb={1}>Ledger Sub-Groups</Heading>
      <Text fontSize="13px" color="var(--chakra-colors-tx-gray-600)" mb={5}>
        A sub-group sits directly under an account group (for example Sundry Debtors &gt; Local Dealers). A ledger keeps its
        account group, so every report and voucher that works by account group is unchanged; the sub-group is an extra,
        optional level for grouping and filtering ledgers.
      </Text>

      {canCreate && (
        <Box border="1px solid var(--chakra-colors-dkbd-he2e8f0)" borderRadius="12px" p={4} mb={6}>
          <Text fontWeight="600" mb={3}>Create sub-group</Text>
          <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4} alignItems="end">
            <FormControl isRequired>
              <FormLabel fontSize="sm">Account Group</FormLabel>
              <Select placeholder="Select group" value={form.account_group_id}
                onChange={(e) => setForm((f) => ({ ...f, account_group_id: e.target.value }))}>
                {parentGroups.map((g) => <option key={g.id} value={g.id}>{g.group_name}</option>)}
              </Select>
            </FormControl>
            <FormControl isRequired>
              <FormLabel fontSize="sm">Sub-Group Name</FormLabel>
              <Input value={form.sub_group_name} maxLength={150} placeholder="e.g. Local Dealers"
                onChange={(e) => setForm((f) => ({ ...f, sub_group_name: e.target.value }))} />
            </FormControl>
            <FormControl>
              <FormLabel fontSize="sm">Description</FormLabel>
              <Input value={form.description} maxLength={255} placeholder="Optional"
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </FormControl>
            <Button colorScheme="blue" onClick={create} isLoading={saving}>Create</Button>
          </SimpleGrid>
        </Box>
      )}

      <Flex gap={4} mb={4} flexWrap="wrap">
        <Select maxW="260px" placeholder="All account groups" value={filterGroup} onChange={(e) => setFilterGroup(e.target.value)}>
          {parentGroups.map((g) => <option key={g.id} value={g.id}>{g.group_name}</option>)}
        </Select>
        <Input maxW="300px" placeholder="Search sub-group" value={search} onChange={(e) => setSearch(e.target.value)} />
      </Flex>

      {loading ? (
        <Flex justify="center" py={10}><Spinner /></Flex>
      ) : (
        <TableContainer border="1px solid var(--chakra-colors-dkbd-he2e8f0)" borderRadius="14px">
          <Table size="sm">
            <Thead bg="dkbg.hf8fafc">
              <Tr>
                <Th>S.No</Th><Th>Account Group</Th><Th>Sub-Group</Th><Th>Description</Th>
                <Th isNumeric>Ledgers</Th><Th>Status</Th><Th>Created</Th><Th>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {items.length === 0 ? (
                <Tr><Td colSpan={8} textAlign="center" py={6} color="gray.500">No sub-groups found</Td></Tr>
              ) : (
                items.map((row, i) => (
                  <Tr key={row.id}>
                    <Td>{i + 1}</Td>
                    <Td><Badge colorScheme="blue">{row.account_group_name || "-"}</Badge></Td>
                    <Td fontWeight="600">{row.sub_group_name}</Td>
                    <Td maxW="260px" whiteSpace="normal">{row.description || "-"}</Td>
                    <Td isNumeric>{row.ledger_count}</Td>
                    <Td>
                      <Badge colorScheme={Number(row.status) === 1 ? "green" : "gray"}>
                        {Number(row.status) === 1 ? "Active" : "Inactive"}
                      </Badge>
                    </Td>
                    <Td>{row.created_at ? new Date(row.created_at.replace(" ", "T")).toLocaleDateString("en-IN") : "-"}</Td>
                    <Td>
                      <Flex gap={2}>
                        {canUpdate && (
                          <Tooltip label="Edit">
                            <IconButton size="sm" icon={<FiEdit2 />} aria-label="Edit" onClick={() => openEdit(row)} />
                          </Tooltip>
                        )}
                        {canDelete && (
                          <Tooltip label={Number(row.ledger_count) > 0 ? "Used by ledgers - cannot delete" : "Delete"}>
                            <IconButton size="sm" colorScheme="red" variant="outline" icon={<FiTrash2 />} aria-label="Delete"
                              isDisabled={Number(row.ledger_count) > 0}
                              onClick={() => { setToDelete(row); deleteModal.onOpen(); }} />
                          </Tooltip>
                        )}
                      </Flex>
                    </Td>
                  </Tr>
                ))
              )}
            </Tbody>
          </Table>
        </TableContainer>
      )}

      <Modal isOpen={editModal.isOpen} onClose={editModal.onClose} isCentered>
        <ModalOverlay />
        <ModalContent mx="12px">
          <ModalHeader fontSize="16px">Edit sub-group</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {editing && (
              <SimpleGrid columns={1} spacing={4}>
                <FormControl>
                  <FormLabel fontSize="sm">Account Group</FormLabel>
                  <Select value={editing.account_group_id} isDisabled={editing.ledger_count > 0}
                    onChange={(e) => setEditing((x) => ({ ...x, account_group_id: e.target.value }))}>
                    {parentGroups.map((g) => <option key={g.id} value={g.id}>{g.group_name}</option>)}
                  </Select>
                  {editing.ledger_count > 0 && (
                    <Text fontSize="xs" color="gray.500" mt={1}>
                      {editing.ledger_count} ledger(s) use this sub-group, so its account group cannot change.
                    </Text>
                  )}
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="sm">Sub-Group Name</FormLabel>
                  <Input value={editing.sub_group_name} maxLength={150}
                    onChange={(e) => setEditing((x) => ({ ...x, sub_group_name: e.target.value }))} />
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="sm">Description</FormLabel>
                  <Input value={editing.description} maxLength={255}
                    onChange={(e) => setEditing((x) => ({ ...x, description: e.target.value }))} />
                </FormControl>
                <FormControl display="flex" alignItems="center">
                  <FormLabel fontSize="sm" mb={0}>Active (shown when creating / editing ledgers)</FormLabel>
                  <Switch isChecked={editing.status} onChange={(e) => setEditing((x) => ({ ...x, status: e.target.checked }))} />
                </FormControl>
              </SimpleGrid>
            )}
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={editModal.onClose}>Cancel</Button>
            <Button colorScheme="blue" onClick={saveEdit} isLoading={saving}>Save</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={deleteModal.isOpen} onClose={deleteModal.onClose} isCentered>
        <ModalOverlay />
        <ModalContent mx="12px">
          <ModalHeader fontSize="16px">Delete sub-group</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            Delete <b>{toDelete?.sub_group_name}</b> under {toDelete?.account_group_name}? This cannot be undone.
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={deleteModal.onClose}>Cancel</Button>
            <Button colorScheme="red" onClick={confirmDelete} isLoading={saving}>Delete</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default SubGroups;
