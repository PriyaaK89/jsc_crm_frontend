// NEW (Dec 2026 - Package HR): footer actions for the Offer / Joining Letter previews.
// Download and Upload are now separate:
//   * Download PDF   - saves the draft, builds the PDF and downloads it. Nothing is uploaded.
//   * Upload         - saves the draft, builds the PDF and uploads it. Only a successful upload
//                      puts the letter in Verify Documents (employee_documents).
//   * Save Draft     - keeps the details so they can be edited / downloaded / uploaded later.
// A failed upload keeps the saved details, so nothing has to be typed again.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Box, Button, Flex, HStack, Icon, Text, useDisclosure, useToast } from "@chakra-ui/react";
import { FiDownload, FiSave, FiUploadCloud, FiAlertTriangle, FiCheckCircle } from "react-icons/fi";
import API from "../../../services/api";
import { API_ENDPOINTS } from "../../../services/endpoints";
import ConfirmActionModal from "../../../components/common/ConfirmActionModal";
import { buildLetterPdfBlob, saveBlobAs, draftErrorMessage } from "./letterDraft";

const SIGNED = ["signed", "completed"];

const LetterPdfActions = ({
  employee,
  documentType,          // "offer_letter" | "joining_letter"
  letterName,            // "Offer Letter"
  fileLabel,             // "Offer_Letter"
  referenceNo,
  maxBytes = 5 * 1024 * 1024,
  onSaveDraft,           // async ({ silent }) => saved draft | null   (from the form page)
  onDownloaded,          // async () => void   (records the download on the draft)
  onUploaded,            // async () => void   (reloads the draft status)
  onClose,               // optional: shows a Close button
  missingForUpload = [], // labels of fields that must be filled before uploading
}) => {
  const toast = useToast();
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(null); // "save" | "download" | "upload" | null
  const [existingDoc, setExistingDoc] = useState(null);
  const replaceConfirm = useDisclosure();

  const fileName = `${fileLabel}_${employee?.name || "Employee"}.pdf`;

  const loadExisting = useCallback(async () => {
    if (!employee?.id) return;
    try {
      const res = await API.get(`${API_ENDPOINTS.get_emp_docs}/${employee.id}`);
      const docs = res?.data?.data || [];
      setExistingDoc(docs.find((d) => d.document_type === documentType) || null);
    } catch (e) {
      // only an information line; the actions still work
      console.error("Existing document check failed:", e);
    }
  }, [employee?.id, documentType]);

  useEffect(() => {
    loadExisting();
  }, [loadExisting]);

  const run = async (kind, fn) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(kind);
    // let the spinner paint before the heavy page-to-image work starts
    await new Promise((resolve) => setTimeout(resolve, 50));
    try {
      await fn();
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  };

  // Saves the draft first; a draft problem never blocks the download / upload itself.
  const saveFirst = async () => {
    if (!onSaveDraft) return null;
    try {
      return await onSaveDraft({ silent: true });
    } catch (e) {
      toast({
        description: `${draftErrorMessage(e, "The draft could not be saved")}. Continuing without saving.`,
        status: "warning",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
      return null;
    }
  };

  const handleSave = () =>
    run("save", async () => {
      try {
        await onSaveDraft?.({ silent: false });
      } catch (_) {
        /* the page already showed the error */
      }
    });

  const handleDownload = () =>
    run("download", async () => {
      await saveFirst();
      try {
        const blob = await buildLetterPdfBlob();
        saveBlobAs(blob, fileName);
        await onDownloaded?.();
        toast({
          description: `${letterName} downloaded. It is not uploaded - use "Upload to Verify Documents" when ready.`,
          status: "success",
          duration: 3500,
          isClosable: true,
          position: "top-right",
        });
      } catch (error) {
        console.error("PDF generation error:", error);
        toast({
          description: error?.message || "Could not build the PDF, please try again.",
          status: "error",
          duration: 3000,
          isClosable: true,
          position: "top-right",
        });
      }
    });

  const doUpload = () =>
    run("upload", async () => {
      await saveFirst();
      try {
        const blob = await buildLetterPdfBlob();
        if (blob.size > maxBytes) {
          toast({
            description: `PDF too large (${(blob.size / 1024 / 1024).toFixed(1)} MB). Please reduce content.`,
            status: "error",
            duration: 3500,
            isClosable: true,
          });
          return;
        }
        const fd = new FormData();
        fd.append("file", blob, fileName);
        fd.append("type", "employee_letters");
        fd.append("employee_id", employee?.id);
        fd.append("employee_name", employee?.name);
        fd.append("document_type", documentType);
        fd.append("email", employee?.email || "");
        fd.append("phone", employee?.contact_no || "");
        fd.append("reference_no", referenceNo || "");

        const res = await API.post(API_ENDPOINTS?.upload_emp_letters, fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        if (res?.status === 200) {
          toast({
            description: `${letterName} uploaded. It is now listed under Verify Documents.`,
            duration: 3000,
            status: "success",
            position: "top-right",
          });
          await Promise.allSettled([loadExisting(), onUploaded?.()]);
        }
      } catch (error) {
        console.error("Letter upload error:", error);
        toast({
          title: "Upload failed",
          description: `${error?.response?.data?.message || error?.message || "Something went wrong"}. Your details are kept as a draft - you can upload again later.`,
          status: "error",
          duration: 5000,
          isClosable: true,
          position: "top-right",
        });
      }
    });

  const handleUpload = () => {
    if (busyRef.current) return;
    if (missingForUpload.length) {
      toast({
        title: "Fill these before uploading",
        description: missingForUpload.join(", "),
        status: "error",
        duration: 4000,
        isClosable: true,
        position: "top-right",
      });
      return;
    }
    if (existingDoc) replaceConfirm.onOpen();
    else doUpload();
  };

  const signed = existingDoc && SIGNED.includes(existingDoc.signing_status);

  return (
    <Box width="100%">
      {existingDoc && (
        <HStack spacing={2} px={4} pt={2} justify="center">
          <Icon as={signed ? FiAlertTriangle : FiCheckCircle} color={signed ? "orange.500" : "green.500"} />
          <Text fontSize="12px" color="gray.600">
            Already in Verify Documents
            {existingDoc.signing_status ? ` (status: ${existingDoc.signing_status})` : ""}. Uploading again replaces that file.
          </Text>
        </HStack>
      )}
      <Flex p={2} justify="center" gap={3} wrap="wrap" align="center">
        {busy && (
          <Text fontSize="12px" color="gray.600">
            {busy === "upload" ? "Please wait - building and uploading the letter" : busy === "download" ? "Please wait - building the PDF" : "Saving draft"}
          </Text>
        )}
        {onClose && (
          <Button colorScheme="gray" onClick={onClose} isDisabled={!!busy}>
            Close
          </Button>
        )}
        {onSaveDraft && (
          <Button
            variant="outline"
            colorScheme="orange"
            leftIcon={<FiSave />}
            onClick={handleSave}
            isLoading={busy === "save"}
            loadingText="Saving..."
            isDisabled={!!busy && busy !== "save"}
          >
            Save Draft
          </Button>
        )}
        <Button
          colorScheme="blue"
          variant="outline"
          leftIcon={<FiDownload />}
          onClick={handleDownload}
          isLoading={busy === "download"}
          loadingText="Preparing PDF..."
          spinnerPlacement="start"
          isDisabled={!!busy && busy !== "download"}
        >
          Download PDF
        </Button>
        <Button
          colorScheme="green"
          leftIcon={<FiUploadCloud />}
          onClick={handleUpload}
          isLoading={busy === "upload"}
          loadingText="Uploading..."
          spinnerPlacement="start"
          isDisabled={!!busy && busy !== "upload"}
        >
          {existingDoc ? "Re-upload to Verify Documents" : "Upload to Verify Documents"}
        </Button>
      </Flex>

      <ConfirmActionModal
        isOpen={replaceConfirm.isOpen}
        onClose={replaceConfirm.onClose}
        tone="warning"
        title={`Replace the uploaded ${letterName}?`}
        message={
          <>
            A {letterName} for <b>{employee?.name}</b> is already in Verify Documents
            {existingDoc?.signing_status ? <> (status: <b>{existingDoc.signing_status}</b>)</> : null}. Uploading
            again replaces that file.
          </>
        }
        note={signed ? "The current file is already signed. Replace it only if a new letter must be signed again." : undefined}
        confirmLabel="Replace"
        onConfirm={() => {
          replaceConfirm.onClose();
          doUpload();
        }}
      />
    </Box>
  );
};

export default LetterPdfActions;
