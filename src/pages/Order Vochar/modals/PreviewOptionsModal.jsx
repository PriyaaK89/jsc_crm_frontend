// modals/PreviewOptionsModal.jsx
import React, { useEffect, useState } from "react";
import {
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalCloseButton,
  ModalBody, ModalFooter, Button, Checkbox, Radio, RadioGroup, HStack,
  Box, Text,
} from "@chakra-ui/react";
import { ADDITIONAL_RULES } from "./salesOrderRules";

const PreviewOptionsModal = ({ isOpen, onClose, onContinue }) => {
  const [language, setLanguage] = useState("en");
  const [showAdditional, setShowAdditional] = useState(false);

  // Reset to defaults every time the modal opens
  useEffect(() => {
    if (isOpen) {
      setLanguage("en");
      setShowAdditional(false);
    }
  }, [isOpen]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="xl" isCentered scrollBehavior="inside">
      <ModalOverlay bg="blackAlpha.500" />
      <ModalContent borderRadius="8px" overflow="hidden">
        <ModalHeader bg="dkbg.he4eced" fontSize="13px" fontWeight="700" color="var(--chakra-colors-dktx-h1e4a2e)">
          Bill Preview Options
        </ModalHeader>
        <ModalCloseButton />

        <ModalBody p={4}>
          <Text fontSize="12px" fontWeight="600" color="var(--chakra-colors-dktx-h555555)" mb={2}>
            Rules Language
          </Text>
          <RadioGroup value={language} onChange={setLanguage} mb={4}>
            <HStack spacing={6}>
              <Radio value="en" colorScheme="teal" size="sm">English</Radio>
              <Radio value="hi" colorScheme="teal" size="sm">हिन्दी (Hindi)</Radio>
            </HStack>
          </RadioGroup>

          <Checkbox
            colorScheme="teal"
            size="sm"
            isChecked={showAdditional}
            onChange={(e) => setShowAdditional(e.target.checked)}
          >
            Show additional rules &amp; regulations
          </Checkbox>

          {showAdditional && (
            <Box mt={3} p={3} bg="dkbg.hf0f7f7" border="1px solid var(--chakra-colors-dkbd-hc0d4c8)" borderRadius="6px">
              {ADDITIONAL_RULES[language].map((rule, i) => (
                <Text key={i} fontSize="11px" mt={i ? 1 : 0}>
                  {i + 1}. {rule}
                </Text>
              ))}
            </Box>
          )}
        </ModalBody>

        <ModalFooter bg="dkbg.hf7f9f8" gap={3}>
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button
            size="sm" px={6} borderRadius="12px" bg="#237086" color="white"
            _hover={{ bg: "#1B5A6B" }}
            onClick={() => onContinue({ language, showAdditional })}
          >
            Show Preview
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default PreviewOptionsModal;