// NEW (careers) — create / edit a job opening (MANAGE_JOB_OPENINGS). The server validates again.
import React, { useEffect, useState } from "react";
import {
  Badge, Box, Button, Flex, FormControl, FormErrorMessage, FormHelperText, FormLabel, Icon, Input, Modal, ModalBody,
  ModalCloseButton, ModalContent, ModalFooter, ModalHeader, ModalOverlay, NumberInput, NumberInputField, Select,
  SimpleGrid, Text, Textarea, useToast,
} from "@chakra-ui/react";
import { careersApi, errorText, fieldErrorsOf } from "../../services/careersApi";

const EMPTY = {
  title: "",
  department_id: "",
  job_type: "FULL_TIME",
  location: "",
  vacancies: "1",
  experience: "",
  salary_range: "",
  application_deadline: "",
  description: "",
  qualifications: "",
  skills: "",
};

const todayYmd = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const check = (f) => {
  const e = {};
  if (f.title.trim().length < 3) e.title = "Job title is required (at least 3 characters)";
  if (!f.location.trim()) e.location = "Location is required";
  if (f.description.trim().length < 10) e.description = "Job description is required (at least 10 characters)";
  const v = Number(f.vacancies);
  if (!Number.isInteger(v) || v < 1 || v > 999) e.vacancies = "Vacancies must be between 1 and 999";
  return e;
};

/* ───────────── Design tokens ───────────── */

const HEADER_BG = [
  "radial-gradient(circle at 92% -20%, rgba(255,255,255,0.18) 0, rgba(255,255,255,0.18) 110px, transparent 111px)",
  "radial-gradient(circle at 74% 130%, rgba(255,255,255,0.10) 0, rgba(255,255,255,0.10) 80px, transparent 81px)",
  "linear-gradient(120deg, #14532d 0%, #166534 45%, #15803d 100%)",
].join(", ");

const controlStyle = {
  bg: "var(--chakra-colors-surface-card)",
  color: "var(--chakra-colors-tx-gray-800)",
  fontSize: "14px",
  fontWeight: "500",
  borderWidth: "1px",
  borderColor: "var(--chakra-colors-bd-gray-300)",
  borderRadius: "10px",
  _placeholder: { color: "gray.400", fontWeight: "400" },
  _hover: { borderColor: "gray.400" },
  _focusVisible: { borderColor: "green.600", boxShadow: "0 0 0 1px var(--chakra-colors-green-600)" },
  _invalid: { borderColor: "red.500", boxShadow: "0 0 0 1px var(--chakra-colors-red-500)" },
};

const inputStyle = { ...controlStyle, h: "42px" };
const areaStyle = { ...controlStyle, py: "10px", lineHeight: "1.6", resize: "vertical" };

const labelStyle = { fontSize: "13px", fontWeight: "600", color: "var(--chakra-colors-tx-gray-700)", mb: "6px" };
const errorStyle = { fontSize: "12px", fontWeight: "500", mt: "6px" };
const helperStyle = { fontSize: "12px", color: "var(--chakra-colors-tx-gray-600)", mt: "6px" };

const buttonStyle = { h: "40px", px: "18px", fontSize: "13.5px", fontWeight: "600", borderRadius: "10px" };

/* ───────────── Presentational helpers ───────────── */

const BriefcaseIcon = (props) => (
  <Icon viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <rect x="3" y="7" width="18" height="13" rx="2.5" />
    <path d="M8 7V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V7" />
    <path d="M3 12.5h18" />
  </Icon>
);

const Section = ({ title, hint, children }) => (
  <Box bg="surface.card" border="1px solid" borderColor="gray.200" borderRadius="14px" overflow="hidden">
    <Flex
      align="center"
      justify="space-between"
      flexWrap="wrap"
      gap={1}
      px={{ base: 4, md: 5 }}
      py="12px"
      borderBottom="1px solid"
      borderColor="gray.100"
    >
      <Flex align="center" gap="10px">
        <Box w="4px" h="16px" borderRadius="full" bg="green.600" />
        <Text fontSize="13.5px" fontWeight="700" color="var(--chakra-colors-tx-gray-800)">{title}</Text>
      </Flex>
      {hint && <Text fontSize="12px" color="gray.500">{hint}</Text>}
    </Flex>
    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} p={{ base: 4, md: 5 }}>
      {children}
    </SimpleGrid>
  </Box>
);

/* ───────────── Component ───────────── */

const JobOpeningForm = ({ isOpen, onClose, job, meta, onSaved }) => {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(null); // "DRAFT" | "PUBLISHED" | "SAVE"
  const editing = !!job;

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setSaving(null);
    setForm(
      job
        ? {
            title: job.title || "",
            department_id: job.department_id ? String(job.department_id) : "",
            job_type: job.job_type || "FULL_TIME",
            location: job.location || "",
            vacancies: String(job.vacancies || 1),
            experience: job.experience || "",
            salary_range: job.salary_range || "",
            application_deadline: job.application_deadline || "",
            description: job.description || "",
            qualifications: job.qualifications || "",
            skills: job.skills || "",
          }
        : EMPTY,
    );
  }, [isOpen, job]);

  const set = (k) => (e) => {
    const value = e && e.target ? e.target.value : e;
    setForm((f) => ({ ...f, [k]: value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const save = async (mode) => {
    if (saving) return;
    const e = check(form);
    setErrors(e);
    if (Object.keys(e).length) return;
    const body = {
      ...form,
      department_id: form.department_id ? Number(form.department_id) : null,
      vacancies: Number(form.vacancies),
      application_deadline: form.application_deadline || null,
      ...(editing ? {} : { status: mode }),
    };
    setSaving(mode);
    try {
      const res = editing ? await careersApi.updateJob(job.id, body) : await careersApi.createJob(body);
      toast({ title: res?.data?.message || "Saved", status: "success", duration: 4000, isClosable: true });
      onSaved && onSaved(res?.data?.data);
      onClose();
    } catch (err) {
      setErrors(fieldErrorsOf(err));
      toast({ title: errorText(err, "Could not save the job"), status: "error", duration: 5000, isClosable: true });
    } finally {
      setSaving(null);
    }
  };

  const published = editing && job.status === "PUBLISHED";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      scrollBehavior="inside"
      closeOnOverlayClick={!saving}
      // No scale animation: scaled layers can make text look soft.
      motionPreset="none"
    >
      <ModalOverlay bg="rgba(15, 23, 42, 0.62)" />
      <ModalContent mx="12px" borderRadius="18px" overflow="hidden" boxShadow="0 24px 60px rgba(15, 23, 42, 0.30)">
        {/* Header */}
        <ModalHeader bgImage={HEADER_BG} color="white" pl={{ base: 4, md: 6 }} pr="68px" py="18px">
          <Flex align="center" gap="14px">
            <Flex
              flexShrink={0}
              align="center"
              justify="center"
              w="44px"
              h="44px"
              borderRadius="12px"
              bg="whiteAlpha.200"
              border="1px solid"
              borderColor="whiteAlpha.400"
            >
              <BriefcaseIcon boxSize="22px" />
            </Flex>
            <Box minW={0}>
              <Flex align="center" gap="8px" flexWrap="wrap">
                <Text fontSize="17px" fontWeight="700" lineHeight="1.35" wordBreak="break-word">
                  {editing ? `Edit job: ${job.title}` : "New job opening"}
                </Text>
                {editing && job.status && (
                  <Badge bg="surface.card" color="var(--chakra-colors-tx-green-800)" fontSize="10.5px" fontWeight="700" borderRadius="full" px="9px" py="2px">
                    {job.status}
                  </Badge>
                )}
              </Flex>
              <Text mt="2px" fontSize="12.5px" fontWeight="500" lineHeight="1.45" color="green.50">
                {editing ? "Update the details of this opening." : "Add the details, then save as draft or publish."}
              </Text>
            </Box>
          </Flex>
        </ModalHeader>

        {/* Close button */}
        <ModalCloseButton
          isDisabled={!!saving}
          top="22px"
          right={{ base: "14px", md: "20px" }}
          w="36px"
          h="36px"
          fontSize="11px"
          color="white"
          bg="whiteAlpha.200"
          border="1px solid"
          borderColor="whiteAlpha.400"
          borderRadius="full"
          transition="background-color 0.18s ease, color 0.18s ease"
          _hover={{ bg: "var(--chakra-colors-surface-card)", color: "var(--chakra-colors-tx-green-800)", _disabled: { bg: "whiteAlpha.200", color: "white" } }}
          _active={{ bg: "green.50", color: "var(--chakra-colors-tx-green-900)" }}
          _focusVisible={{ boxShadow: "0 0 0 3px rgba(255,255,255,0.55)" }}
        />

        {/* Body */}
        <ModalBody bg="gray.50" px={{ base: 3, md: 5 }} py={{ base: 4, md: 5 }}>
          <Flex direction="column" gap={4}>
            <Section title="Basic details" hint="Fields marked * are required">
              <FormControl isRequired isInvalid={!!errors.title} gridColumn={{ md: "span 2" }}>
                <FormLabel {...labelStyle}>Job title</FormLabel>
                <Input {...inputStyle} value={form.title} onChange={set("title")} maxLength={150} placeholder="e.g. Field Sales Officer" />
                <FormErrorMessage {...errorStyle}>{errors.title}</FormErrorMessage>
              </FormControl>
              <FormControl isInvalid={!!errors.department_id}>
                <FormLabel {...labelStyle}>Department</FormLabel>
                <Select {...inputStyle} value={form.department_id} onChange={set("department_id")} placeholder="Select department">
                  {(meta?.departments || []).map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </Select>
                <FormErrorMessage {...errorStyle}>{errors.department_id}</FormErrorMessage>
              </FormControl>
              <FormControl isRequired isInvalid={!!errors.job_type}>
                <FormLabel {...labelStyle}>Job type</FormLabel>
                <Select {...inputStyle} value={form.job_type} onChange={set("job_type")}>
                  {(meta?.job_types || []).map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </Select>
                <FormErrorMessage {...errorStyle}>{errors.job_type}</FormErrorMessage>
              </FormControl>
              <FormControl isRequired isInvalid={!!errors.location}>
                <FormLabel {...labelStyle}>Location</FormLabel>
                <Input {...inputStyle} value={form.location} onChange={set("location")} maxLength={150} placeholder="City, State" />
                <FormErrorMessage {...errorStyle}>{errors.location}</FormErrorMessage>
              </FormControl>
              <FormControl isRequired isInvalid={!!errors.vacancies}>
                <FormLabel {...labelStyle}>Vacancies</FormLabel>
                <NumberInput min={1} max={999} value={form.vacancies} onChange={(v) => set("vacancies")(v)}>
                  <NumberInputField {...inputStyle} />
                </NumberInput>
                <FormErrorMessage {...errorStyle}>{errors.vacancies}</FormErrorMessage>
              </FormControl>
            </Section>

            <Section title="Requirements & timeline">
              <FormControl isInvalid={!!errors.experience}>
                <FormLabel {...labelStyle}>Experience</FormLabel>
                <Input {...inputStyle} value={form.experience} onChange={set("experience")} maxLength={100} placeholder="e.g. 1-3 years" />
                <FormErrorMessage {...errorStyle}>{errors.experience}</FormErrorMessage>
              </FormControl>
              <FormControl isInvalid={!!errors.salary_range}>
                <FormLabel {...labelStyle}>Salary range</FormLabel>
                <Input {...inputStyle} value={form.salary_range} onChange={set("salary_range")} maxLength={100} placeholder="Optional, shown as typed" />
                <FormErrorMessage {...errorStyle}>{errors.salary_range}</FormErrorMessage>
              </FormControl>
              <FormControl isInvalid={!!errors.application_deadline}>
                <FormLabel {...labelStyle}>Application deadline</FormLabel>
                <Input {...inputStyle} type="date" value={form.application_deadline} min={published ? todayYmd() : undefined} onChange={set("application_deadline")} />
                {errors.application_deadline ? (
                  <FormErrorMessage {...errorStyle}>{errors.application_deadline}</FormErrorMessage>
                ) : (
                  <FormHelperText {...helperStyle}>Empty = open until you close it. After this date the job leaves the website.</FormHelperText>
                )}
              </FormControl>
              <FormControl isInvalid={!!errors.skills}>
                <FormLabel {...labelStyle}>Skills</FormLabel>
                <Input {...inputStyle} value={form.skills} onChange={set("skills")} maxLength={2000} placeholder="Comma separated, e.g. Sales, Hindi" />
                <FormErrorMessage {...errorStyle}>{errors.skills}</FormErrorMessage>
              </FormControl>
            </Section>

            <Section title="Job content">
              <FormControl isRequired isInvalid={!!errors.description} gridColumn={{ md: "span 2" }}>
                <FormLabel {...labelStyle}>Job description</FormLabel>
                <Textarea {...areaStyle} value={form.description} onChange={set("description")} rows={6} maxLength={20000} placeholder="Role, responsibilities, territory..." />
                <FormErrorMessage {...errorStyle}>{errors.description}</FormErrorMessage>
              </FormControl>
              <FormControl isInvalid={!!errors.qualifications} gridColumn={{ md: "span 2" }}>
                <FormLabel {...labelStyle}>Qualifications</FormLabel>
                <Textarea {...areaStyle} value={form.qualifications} onChange={set("qualifications")} rows={3} maxLength={5000} />
                <FormErrorMessage {...errorStyle}>{errors.qualifications}</FormErrorMessage>
              </FormControl>
            </Section>
          </Flex>
        </ModalBody>

        {/* Footer */}
        <ModalFooter
          gap={2}
          flexWrap="wrap"
          bg="surface.card"
          borderTop="1px solid"
          borderColor="gray.200"
          px={{ base: 4, md: 6 }}
          py="14px"
        >
          <Button {...buttonStyle} variant="ghost" color="var(--chakra-colors-tx-gray-600)" mr="auto" onClick={onClose} isDisabled={!!saving}>
            Cancel
          </Button>
          {editing ? (
            <Button {...buttonStyle} colorScheme="green" bg="green.700" _hover={{ bg: "green.800" }} onClick={() => save("SAVE")} isLoading={saving === "SAVE"}>
              Save changes
            </Button>
          ) : (
            <>
              <Button
                {...buttonStyle}
                variant="outline"
                borderColor="bd.gray.300"
                color="var(--chakra-colors-tx-gray-700)"
                onClick={() => save("DRAFT")}
                isLoading={saving === "DRAFT"}
                isDisabled={!!saving && saving !== "DRAFT"}
              >
                Save as draft
              </Button>
              <Button
                {...buttonStyle}
                colorScheme="green"
                bg="green.700"
                _hover={{ bg: "green.800" }}
                onClick={() => save("PUBLISHED")}
                isLoading={saving === "PUBLISHED"}
                isDisabled={!!saving && saving !== "PUBLISHED"}
              >
                Save &amp; publish
              </Button>
            </>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default JobOpeningForm;