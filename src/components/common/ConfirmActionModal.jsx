// components/common/ConfirmActionModal.jsx — NEW (Package F, Dec 2026)
// One consistent confirmation dialog for simple "Are you sure?" actions (delete, activate /
// deactivate, …). It only shows things: the caller keeps its own handler and business logic.
//
//   <ConfirmActionModal
//     isOpen={isOpen} onClose={onClose}
//     onConfirm={handleDelete}          // may be async: the button spins until it finishes
//     isLoading={loading}               // optional, the caller's own flag (OR-ed with the above)
//     tone="danger"                     // danger | warning | success | primary
//     title="Delete Ledger"
//     message={<>Are you sure you want to <b>delete</b> this ledger?</>}
//     note="This action cannot be undone."
//     confirmLabel="Delete"
//   />
//
// While the request runs: Confirm shows a spinner, nothing can be clicked twice, and the dialog
// cannot be closed (overlay, Esc, ×, Cancel) so the result is never missed.
import React, { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  Flex,
  Icon,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalOverlay,
  Text,
} from "@chakra-ui/react";
import { FiAlertCircle, FiAlertTriangle, FiCheckCircle, FiInfo, FiTrash2 } from "react-icons/fi";

const TONES = {
  danger: { scheme: "red", icon: FiTrash2 },
  warning: { scheme: "orange", icon: FiAlertTriangle },
  success: { scheme: "green", icon: FiCheckCircle },
  primary: { scheme: "blue", icon: FiInfo },
  info: { scheme: "blue", icon: FiAlertCircle },
};

const ConfirmActionModal = ({
  isOpen,
  onClose,
  onConfirm,
  isLoading = false,
  tone = "danger",
  icon,
  title = "Are you sure?",
  message,
  note,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  loadingText,
  children,
}) => {
  const t = TONES[tone] || TONES.danger;
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  useEffect(() => { if (!isOpen) { running.current = false; setBusy(false); } }, [isOpen]);

  const working = busy || !!isLoading;
  const safeClose = () => { if (!working && onClose) onClose(); };

  const handleConfirm = () => {
    if (running.current || working || !onConfirm) return;
    const r = onConfirm();
    if (r && typeof r.then === "function") {
      running.current = true;
      setBusy(true);
      const done = () => {
        running.current = false;
        if (mounted.current) setBusy(false);
      };
      r.then(done, done);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={safeClose}
      isCentered
      closeOnOverlayClick={!working}
      closeOnEsc={!working}
      motionPreset="slideInBottom"
      size="md"
    >
      <ModalOverlay bg="blackAlpha.500" backdropFilter="blur(3px)" />
      <ModalContent mx={3} borderRadius="16px" overflow="hidden" boxShadow="0 20px 50px rgba(15, 23, 42, 0.25)">
        <Box h="4px" bg={`${t.scheme}.400`} />
        <ModalCloseButton isDisabled={working} top="14px" right="12px" borderRadius="full" />
        <ModalBody px={{ base: 5, md: 6 }} pt={6} pb={5}>
          <Flex gap={4} align="flex-start">
            <Flex
              flexShrink={0}
              w="46px"
              h="46px"
              borderRadius="full"
              bg={`${t.scheme}.50`}
              color={`${t.scheme}.500`}
              align="center"
              justify="center"
            >
              <Icon as={icon || t.icon} boxSize="22px" />
            </Flex>
            <Box flex="1" minW={0} pr={6}>
              <Text fontSize="17px" fontWeight="700" color="var(--chakra-colors-tx-gray-800)" lineHeight="1.35">
                {title}
              </Text>
              {message ? (
                <Box mt={2} fontSize="14px" color="var(--chakra-colors-tx-gray-600)" lineHeight="1.6">
                  {message}
                </Box>
              ) : null}
              {note ? (
                <Text mt={3} fontSize="12.5px" color={`${t.scheme}.600`} fontWeight="500">
                  {note}
                </Text>
              ) : null}
              {children}
            </Box>
          </Flex>
        </ModalBody>
        <ModalFooter bg="gray.50" borderTop="1px solid" borderColor="gray.100" gap={3} py={3.5} px={{ base: 5, md: 6 }}>
          <Button variant="outline" bg="surface.card" onClick={safeClose} isDisabled={working} minW="96px" fontWeight="500">
            {cancelLabel}
          </Button>
          <Button
            colorScheme={t.scheme}
            onClick={handleConfirm}
            isLoading={working}
            loadingText={loadingText}
            minW="110px"
            fontWeight="600"
            data-testid="confirm-action"
          >
            {confirmLabel}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default ConfirmActionModal;
