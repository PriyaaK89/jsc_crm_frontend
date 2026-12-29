// Sub-group dropdown for a ledger: shows only the sub-groups of the selected account group
// (GET /account-sub-groups?account_group_id=), with an optional "+ New" button that creates a
// sub-group under that group (POST /account-sub-groups; needs CREATE_ACCOUNT_GROUP) and selects it.
//
// mode="form"   (ledger create / edit): "No sub-group" + the active sub-groups
// mode="filter" (ledger list):          "All" + "Without sub-group" + every sub-group
import React, { useCallback, useEffect, useState } from "react";
import {
  Box, Button, Flex, FormControl, FormLabel, Input, Modal, ModalBody, ModalCloseButton, ModalContent,
  ModalFooter, ModalHeader, ModalOverlay, Select, Text, useDisclosure, useToast,
} from "@chakra-ui/react";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import { usePermissions } from "../../context/PermissionContext";

const SubGroupSelect = ({
  groupId,
  groupName,
  value,
  onChange,
  mode = "form",
  label = "Sub-Group",
  size = "md",
  showLabel = true,
}) => {
  const toast = useToast();
  const { can } = usePermissions();
  const canCreate = mode === "form" && can(["CREATE_ACCOUNT_GROUP"]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!groupId) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const res = await API.get(API_ENDPOINTS.account_sub_groups, {
        params: { account_group_id: groupId, limit: 500, ...(mode === "form" ? { status: 1 } : {}) },
      });
      setItems(res?.data?.data || []);
    } catch (e) {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [groupId, mode]);

  useEffect(() => {
    load();
  }, [load]);

  const create = async () => {
    const name = newName.trim();
    if (name.length < 2) {
      toast({ title: "Enter the sub-group name", status: "warning", duration: 3000, isClosable: true });
      return;
    }
    setSaving(true);
    try {
      const res = await API.post(API_ENDPOINTS.account_sub_groups, { account_group_id: Number(groupId), sub_group_name: name });
      const created = res?.data?.data;
      toast({ title: res?.data?.message || "Sub-group created", status: "success", duration: 3000, isClosable: true });
      await load();
      if (created?.id) onChange(String(created.id));
      setNewName("");
      onClose();
    } catch (err) {
      toast({ title: err?.response?.data?.message || "Could not create the sub-group", status: "error", duration: 4000, isClosable: true });
    } finally {
      setSaving(false);
    }
  };

  const disabled = !groupId;
  return (
    <FormControl>
      {showLabel && <FormLabel fontSize={size === "sm" ? "sm" : undefined}>{label}</FormLabel>}
      <Flex gap={2}>
        <Select
          size={size}
          value={value === null || value === undefined ? "" : String(value)}
          onChange={(e) => onChange(e.target.value)}
          isDisabled={disabled || loading}
          placeholder={mode === "filter" ? "All sub-groups" : undefined}
        >
          {mode === "form" && <option value="">{disabled ? "Select the group first" : "No sub-group"}</option>}
          {mode === "filter" && <option value="none">Without sub-group</option>}
          {items.map((sg) => (
            <option key={sg.id} value={String(sg.id)}>
              {sg.sub_group_name}{Number(sg.status) === 1 ? "" : " (inactive)"}
            </option>
          ))}
        </Select>
        {canCreate && (
          <Button size={size} onClick={onOpen} isDisabled={disabled} flexShrink={0}>
            + New
          </Button>
        )}
      </Flex>
      {mode === "form" && !disabled && !loading && items.length === 0 && (
        <Text fontSize="xs" color="gray.500" mt={1}>
          {canCreate ? "No sub-groups under this group yet. Use + New to create one." : "No sub-groups under this group."}
        </Text>
      )}

      <Modal isOpen={isOpen} onClose={onClose} isCentered>
        <ModalOverlay />
        <ModalContent mx="12px">
          <ModalHeader fontSize="16px">New sub-group</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Box fontSize="sm" mb={3} color="var(--chakra-colors-tx-gray-600)">
              Under account group: <b>{groupName || `#${groupId}`}</b>
            </Box>
            <Input
              autoFocus
              placeholder="e.g. Local Dealers"
              value={newName}
              maxLength={150}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && create()}
            />
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>Cancel</Button>
            <Button colorScheme="blue" onClick={create} isLoading={saving}>Create</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </FormControl>
  );
};

export default SubGroupSelect;
