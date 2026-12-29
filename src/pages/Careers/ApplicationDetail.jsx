// NEW (careers) — one candidate application in a side drawer: details, resume preview / download,
// status change with remarks (MANAGE_JOB_APPLICATIONS) and the full status history.
// The resume is fetched with the login token from /careers/applications/:id/resume and shown from
// a temporary in-browser copy (blob URL) that is released when the drawer closes. No file link is
// ever received from the server.
import React, { useEffect, useRef, useState } from "react";

import {
  Badge, Box, Button, Checkbox, CheckboxGroup, Divider, Drawer, DrawerBody, DrawerCloseButton, DrawerContent,
  DrawerHeader, DrawerOverlay, Flex, FormControl, FormErrorMessage, FormLabel, HStack, Link as ChakraLink, Select,
  SimpleGrid, Spinner, Text, Textarea, useBreakpointValue, useToast, VStack,
} from "@chakra-ui/react";
import { DownloadIcon, ViewIcon } from "@chakra-ui/icons";
import {
  APP_STATUS_COLOR, blobErrorText, careersApi, errorText, fmtDate, fmtDateTime, fmtSize,
} from "../../services/careersApi";

// long answers take the full width
const LONG_FIELDS = ["address", "skills", "crops_products", "reason_for_leaving"];
// documents HR can ask the candidate to bring (keys match the backend list)
const INTERVIEW_DOCUMENTS = [
  { key: "AADHAAR", label: "Aadhaar Card" },
  { key: "PAN", label: "PAN Card" },
  { key: "EDUCATION", label: "Education Documents" },
  { key: "BANK_DETAILS", label: "Bank Details" },
  { key: "DL", label: "Driving Licence (DL)" },
  { key: "JOINING_LETTER", label: "Last Company Joining Letter" },
  { key: "SALARY_STATEMENT", label: "Last Company 6 Months Salary Account Statement" },
  { key: "SALARY_SLIPS", label: "Last 3 Months Salary Slips" },
  { key: "PHOTOS", label: "2 Passport Size Photographs" },
];

const Row = ({ label, children }) => (
  <Flex gap={2} fontSize="14px" align="baseline">
    <Text color="gray.500" minW="110px" fontSize="13px">{label}</Text>
    <Box flex="1" wordBreak="break-word">{children}</Box>
  </Flex>
);

const ApplicationDetail = ({ id, isOpen, onClose, canManage, statuses = [], onChanged }) => {
  const toast = useToast();
  const size = useBreakpointValue({ base: "full", md: "lg" });
  const [app, setApp] = useState(null);
  const [loading, setLoading] = useState(false);
  const [nextStatus, setNextStatus] = useState("");
  const [remarks, setRemarks] = useState("");
  const [remarksError, setRemarksError] = useState("");
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(null); // blob URL of a PDF
  const [resumeBusy, setResumeBusy] = useState(null); // "view" | "download"
  const [documents, setDocuments] = useState([]);
  const urls = useRef([]);

  const notify = (title, s = "success") => toast({ title, status: s, duration: 5000, isClosable: true });

  const releaseUrls = () => {
    urls.current.forEach((u) => URL.revokeObjectURL(u));
    urls.current = [];
  };

  const load = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const d = await careersApi.getApplication(id);
      setApp(d);
      setNextStatus(d?.status || "");
      setRemarks("");
      setDocuments([]);
      setRemarksError("");
    } catch (e) {
      setApp(null);
      notify(errorText(e, "Could not load the application"), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && id) load();
    if (!isOpen) {
      setPreview(null);
      releaseUrls();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, id]);

  useEffect(() => () => releaseUrls(), []);

  const isPdf = app && String(app.resume_name || "").toLowerCase().endsWith(".pdf");

  const viewResume = async () => {
    setResumeBusy("view");
    try {
      const blob = await careersApi.resumeBlob(app.id, false);
      const url = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
      urls.current.push(url);
      setPreview(url);
    } catch (e) {
      notify(await blobErrorText(e, "Could not open the resume"), "error");
    } finally {
      setResumeBusy(null);
    }
  };

  const downloadResume = async () => {
    setResumeBusy("download");
    try {
      const blob = await careersApi.resumeBlob(app.id, true);
      const url = URL.createObjectURL(blob);
      urls.current.push(url);
      const a = document.createElement("a");
      a.href = url;
      a.download = app.resume_name || `resume-${app.reference}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) {
      notify(await blobErrorText(e, "Could not download the resume"), "error");
    } finally {
      setResumeBusy(null);
    }
  };

  const saveStatus = async () => {
    if (!app || saving) return;
    const text = remarks.trim();
    if (nextStatus === "REJECTED" && text.length < 3) {
      setRemarksError("Please enter a reason for rejecting");
      return;
    }
    if (nextStatus === app.status && !text) {
      setRemarksError("Choose a different status or add a remark");
      return;
    }
    setSaving(true);
    try {
      const res = await careersApi.setApplicationStatus(
        app.id,
        nextStatus,
        text || null,
        nextStatus === "INTERVIEW_SCHEDULED" ? documents : [],
      );
      notify(res?.data?.message || "Status updated");

      // result of the email to the candidate (works whether the API wraps data in data.data or not)
      const payload = res?.data?.data ?? res?.data;
      const mail = payload?.mail;
      if (mail?.sent) {
        notify(`Email sent to ${app.email}`, "success");
      } else if (mail?.error) {
        toast({
          title: "Status updated, but the email could not be sent",
          description: `${mail.error}. Please inform the candidate manually.`,
          status: "warning",
          duration: 9000,
          isClosable: true,
        });
      }

      await load();
      onChanged && onChanged();
    } catch (e) {
      notify(errorText(e, "Could not update the status"), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer isOpen={isOpen} onClose={onClose} placement="right" size={size}>
      <DrawerOverlay />
      <DrawerContent>
        <DrawerCloseButton />
        <DrawerHeader fontSize="16px" borderBottomWidth="1px">
          {app ? `${app.full_name} · ${app.reference}` : "Application"}
        </DrawerHeader>
        <DrawerBody py={4}>
          {loading && !app ? (
            <Flex justify="center" py={10}><Spinner /></Flex>
          ) : !app ? (
            <Text color="gray.500">Application not found.</Text>
          ) : (
            <VStack align="stretch" spacing={4}>
              <Box p={3} bg="gray.50" borderRadius="md">
                <VStack align="stretch" spacing={1}>
                  <Row label="Status"><Badge colorScheme={APP_STATUS_COLOR[app.status] || "gray"}>{app.status_label}</Badge></Row>
                  <Row label="Applied for">
                    {app.is_general ? <Badge colorScheme="purple">General Application</Badge> : (
                      <>
                        <Text as="span" fontWeight="600">{app.job_title}</Text>
                        {app.job?.is_deleted && <Badge ml={2} colorScheme="red" variant="outline">Job removed</Badge>}
                        {app.job?.location ? <Text fontSize="12px" color="gray.500">{app.job.location}</Text> : null}
                      </>
                    )}
                  </Row>
                  <Row label="Email"><ChakraLink href={`mailto:${app.email}`} color="var(--chakra-colors-tx-blue-600)">{app.email}</ChakraLink></Row>
                  <Row label="Phone"><ChakraLink href={`tel:${app.phone}`} color="var(--chakra-colors-tx-blue-600)">{app.phone}</ChakraLink></Row>
                  <Row label="Applied on">{fmtDateTime(app.created_at)}</Row>
                  {app.job?.application_deadline && <Row label="Job deadline">{fmtDate(app.job.application_deadline)}</Row>}
                  {app.remarks && <Row label="Latest remark">{app.remarks}</Row>}
                </VStack>
              </Box>

              <Box>
                <Flex align="center" gap={2} mb={2}>
                  <Text fontWeight="600">Candidate details</Text>
                  {app.profile_type && (
                    <Badge colorScheme={app.profile_type === "MARKETING" ? "green" : "gray"}>
                      {app.profile_type === "MARKETING" ? "Marketing form" : "General form"}
                    </Badge>
                  )}
                </Flex>
                {app.details?.length ? (
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3} p={3} border="1px solid var(--chakra-colors-dkbd-hedf2f7)" borderRadius="md">
                    {app.details.map((f) => (
                      <Box key={f.key} gridColumn={LONG_FIELDS.includes(f.key) ? "1 / -1" : undefined}>
                        <Text fontSize="12px" color="gray.500">{f.label}</Text>
                        <Text fontSize="14px" whiteSpace="pre-wrap" wordBreak="break-word">{f.value}</Text>
                      </Box>
                    ))}
                  </SimpleGrid>
                ) : (
                  <Text fontSize="13px" color="gray.500">No additional details for this application.</Text>
                )}
              </Box>

              <Box>
                <Text fontWeight="600" mb={2}>Resume</Text>
                <Flex gap={2} align="center" flexWrap="wrap">
                  <Text fontSize="13px" flex="1" minW="160px" wordBreak="break-all">
                    {app.resume_name} <Text as="span" color="gray.500">({fmtSize(app.resume_size)})</Text>
                  </Text>
                  {isPdf && (
                    <Button size="sm" leftIcon={<ViewIcon />} onClick={viewResume} isLoading={resumeBusy === "view"}>Preview</Button>
                  )}
                  <Button size="sm" colorScheme="blue" leftIcon={<DownloadIcon />} onClick={downloadResume} isLoading={resumeBusy === "download"}>
                    Download
                  </Button>
                </Flex>
                {!isPdf && (
                  <Text fontSize="12px" color="gray.500" mt={1}>Word files cannot be previewed in the browser; download to open.</Text>
                )}
                {preview && (
                  <Box mt={3} border="1px solid var(--chakra-colors-dkbd-he2e8f0)" borderRadius="md" overflow="hidden" h={{ base: "60vh", md: "70vh" }}>
                    <iframe title="Resume preview" src={preview} style={{ width: "100%", height: "100%", border: 0 }} />
                  </Box>
                )}
              </Box>

              {canManage && (
                <Box p={3} border="1px solid var(--chakra-colors-dkbd-he2e8f0)" borderRadius="md">
                  <Text fontWeight="600" mb={2}>Update status</Text>
                  <SimpleGrid columns={{ base: 1 }} spacing={3}>
                    <FormControl>
                      <FormLabel fontSize="sm">Status</FormLabel>
                      <Select
                        value={nextStatus}
                        onChange={(e) => { setNextStatus(e.target.value); setRemarksError(""); }}
                      >
                        {statuses.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                      </Select>

                      {nextStatus && nextStatus !== app.status && nextStatus !== "NEW" && (
                        <Text fontSize="12px" color="gray.500" mt={1}>
                          The candidate will be notified by email. Remarks entered below will be shown to the candidate.
                        </Text>
                      )}
                    </FormControl>

                    {nextStatus === "INTERVIEW_SCHEDULED" && (
                      <FormControl>
                        <FormLabel fontSize="sm">Documents candidate should bring (optional)</FormLabel>
                        <Box border="1px solid var(--chakra-colors-dkbd-he2e8f0)" borderRadius="md" p={3} maxH="260px" overflowY="auto">
                          <CheckboxGroup colorScheme="blue" value={documents} onChange={(v) => setDocuments(v)}>
                            <VStack align="stretch" spacing={2}>
                              {INTERVIEW_DOCUMENTS.map((d) => (
                                <Checkbox key={d.key} value={d.key} size="sm">{d.label}</Checkbox>
                              ))}
                            </VStack>
                          </CheckboxGroup>
                        </Box>
                        <Text fontSize="12px" color="gray.500" mt={1}>
                          {documents.length
                            ? `${documents.length} selected. These will be listed in the email.`
                            : "If none is selected, the email asks for a resume copy and a valid photo ID."}
                        </Text>
                      </FormControl>
                    )}

                    <FormControl isInvalid={!!remarksError}>
                      <FormLabel fontSize="sm">
                        {nextStatus === "INTERVIEW_SCHEDULED" ? "Interview details" : "Remarks"}{" "}
                        {nextStatus === "REJECTED" ? "(required)" : "(optional)"}
                      </FormLabel>
                      <Textarea
                        size="sm"
                        value={remarks}
                        maxLength={1000}
                        onChange={(e) => { setRemarks(e.target.value); setRemarksError(""); }}
                        placeholder={
                          nextStatus === "INTERVIEW_SCHEDULED"
                            ? "e.g. Monday, 15 Dec 2026, 11:00 AM. JSC Head Office, Jaipur."
                            : "Message for the candidate (shown in the email)"
                        }
                      />
                      <FormErrorMessage>{remarksError}</FormErrorMessage>
                    </FormControl>

                    <Flex justify="end">
                      <Button colorScheme="blue" onClick={saveStatus} isLoading={saving}>Save status</Button>
                    </Flex>
                  </SimpleGrid>
                </Box>
              )}

              <Box>
                <Text fontWeight="600" mb={2}>History</Text>
                <VStack align="stretch" spacing={0} divider={<Divider />} border="1px solid var(--chakra-colors-dkbd-hedf2f7)" borderRadius="md">
                  {(app.history || []).map((h) => (
                    <Box key={h.id} px={3} py={2}>
                      <HStack spacing={2} flexWrap="wrap">
                        {h.from_label && <Badge variant="subtle">{h.from_label}</Badge>}
                        {h.from_label && <Text fontSize="12px" color="gray.500">→</Text>}
                        <Badge colorScheme={APP_STATUS_COLOR[h.to_status] || "gray"}>{h.to_label}</Badge>
                      </HStack>
                      <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)" mt={1}>{h.changed_by_name} · {fmtDateTime(h.created_at)}</Text>
                      {h.remarks && <Text fontSize="13px" mt={1}>{h.remarks}</Text>}
                    </Box>
                  ))}
                </VStack>
              </Box>
            </VStack>
          )}
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
};

export default ApplicationDetail;