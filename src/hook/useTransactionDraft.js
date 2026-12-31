// hooks/useTransactionDraft.js — NEW (transaction drafts, Dec 2026)
//
// Shared draft logic for the eight direct transaction forms.
//   const draft = useTransactionDraft("CONTRA", { onLoad: (formState, draftRow) => restore(...) });
//   draft.saveDraft({ formState, summary, files })   -> Save as Draft (first save creates, later saves update)
//   draft.appendPostFields(formData) / draft.postFields() -> adds draft_id to the existing create call
//   draft.handlePosted()          -> after the existing create call succeeded
//   draft.handlePostError(error)  -> true when the error was a draft problem (already shown)
//   draft.closeDraft()            -> leave the draft without changing it
// A draft is opened with ?draft=<id> on the form's usual address.
// NEW (31 Dec 2026): a CANCELLED voucher is opened for a full edit with ?edit=<TYPE>:<id>
// (hook/useVoucherFullEdit.js): the same onLoad fills the form, the form's Save updates that voucher.
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useToast } from "@chakra-ui/react";
import { createDraft, updateDraft, getDraft, newDraftKey } from "../services/transactionDraftApi";
import useDraftPermissions from "./useDraftPermissions";
import useVoucherFullEdit from "./useVoucherFullEdit"; // NEW (31 Dec 2026): full edit of a cancelled voucher

const DRAFT_ERRORS = ["DRAFT_ALREADY_POSTED", "DRAFT_DISCARDED", "DRAFT_NOT_FOUND", "DRAFT_TYPE_MISMATCH", "INVALID_DRAFT", "DRAFT_PERMISSION_DENIED"];

export default function useTransactionDraft(transactionType, { onLoad } = {}) {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlDraftId = searchParams.get("draft");
  const perms = useDraftPermissions();

  const [draft, setDraft] = useState(null);          // the open draft (as returned by the API)
  const [keptFields, setKeptFields] = useState({});  // field -> keep the saved file? (true/false)
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const clientKeyRef = useRef(newDraftKey());
  const onLoadRef = useRef(onLoad);
  onLoadRef.current = onLoad;
  const savingRef = useRef(false);
  const edit = useVoucherFullEdit(transactionType, { onLoad }); // NEW (31 Dec 2026)

  const savedAttachments = (draft?.attachments || []).filter((a) => a.status === "ACTIVE");

  const applyDraft = useCallback((d) => {
    setDraft(d);
    const kept = {};
    (d?.attachments || []).forEach((a) => {
      if (a.status === "ACTIVE") kept[a.field_name] = true;
    });
    setKeptFields(kept);
  }, []);

  const removeDraftParam = useCallback(() => {
    if (!searchParams.get("draft")) return;
    const next = new URLSearchParams(searchParams);
    next.delete("draft");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  // open the draft named in the address (?draft=12)
  useEffect(() => {
    if (!urlDraftId || perms.loading || edit.isEditing) return; // CHANGED (31 Dec 2026): no draft while editing a voucher
    if (draft && String(draft.id) === String(urlDraftId)) return;
    if (!perms.canRead) {
      // no Transaction Drafts permission: the form stays a normal, empty form
      toast({ title: "You do not have permission to open transaction drafts", status: "warning", duration: 4000, isClosable: true });
      removeDraftParam();
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await getDraft(urlDraftId);
        const d = res?.data?.data;
        if (cancelled || !d) return;
        if (d.transaction_type !== transactionType) {
          toast({ title: "This draft belongs to another transaction type", status: "error", duration: 4000, isClosable: true });
          return;
        }
        if (d.status !== "DRAFT") {
          toast({
            title: d.status === "POSTED" ? `Draft #${d.id} is already posted as voucher ${d.posted_voucher_no}` : `Draft #${d.id} has been deleted`,
            status: "warning", duration: 5000, isClosable: true,
          });
          removeDraftParam();
          return;
        }
        applyDraft(d);
        if (onLoadRef.current) await onLoadRef.current(d.form_state || {}, d);
        toast({ title: `Draft #${d.id} opened`, status: "info", duration: 2500, isClosable: true });
      } catch (err) {
        if (!cancelled) {
          toast({ title: err?.response?.data?.message || "Could not open the draft", status: "error", duration: 4000, isClosable: true });
          removeDraftParam();
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlDraftId, transactionType, perms.loading, perms.canRead]);

  // Save as Draft: creates the draft the first time, updates it afterwards.
  // Returns the saved draft, or null when saving failed (the form is never cleared here).
  const saveDraft = useCallback(async ({ formState, summary = {}, files = {} }) => {
    if (edit.isEditing) return null; // NEW (31 Dec 2026): an edited voucher is never saved as a draft
    if (savingRef.current) return null;
    savingRef.current = true;
    setSaving(true);
    try {
      const removeAttachments = Object.entries(keptFields).filter(([, keep]) => !keep).map(([f]) => f);
      const args = { formState, summary, files, removeAttachments };
      const res = draft
        ? await updateDraft(draft.id, { ...args, version: draft.version })
        : await createDraft({ ...args, transactionType, clientKey: clientKeyRef.current });
      const saved = res?.data?.data;
      applyDraft(saved);
      if (!urlDraftId || String(urlDraftId) !== String(saved.id)) {
        const next = new URLSearchParams(searchParams);
        next.set("draft", String(saved.id));
        setSearchParams(next, { replace: true });
      }
      toast({ title: res?.data?.message || `Draft #${saved.id} saved`, status: "success", duration: 2500, isClosable: true });
      return saved;
    } catch (err) {
      const data = err?.response?.data || {};
      toast({
        title: data.error_type === "DRAFT_VERSION_CONFLICT" ? "Draft changed elsewhere" : "Draft not saved",
        description: data.message || err.message,
        status: "error", duration: 5000, isClosable: true,
      });
      return null;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [draft, keptFields, transactionType, applyDraft, toast, urlDraftId, searchParams, setSearchParams, edit.isEditing]);

  // fields whose saved file is still used (no new file chosen on the form for that field)
  const usedAttachmentFields = useCallback((newFiles = {}) =>
    savedAttachments
      .filter((a) => keptFields[a.field_name] && !(newFiles[a.field_name] instanceof Blob))
      .map((a) => a.field_name), [savedAttachments, keptFields]);

  const postFields = useCallback((newFiles = {}) => (draft
    ? { draft_id: draft.id, draft_use_attachments: JSON.stringify(usedAttachmentFields(newFiles)) }
    : {}), [draft, usedAttachmentFields]);

  const appendPostFields = useCallback((formData, newFiles = {}) => {
    Object.entries(postFields(newFiles)).forEach(([k, v]) => formData.append(k, v));
    return formData;
  }, [postFields]);

  const resetDraftState = useCallback(() => {
    setDraft(null);
    setKeptFields({});
    clientKeyRef.current = newDraftKey();
    removeDraftParam();
  }, [removeDraftParam]);

  // the existing create call succeeded: the draft is now POSTED on the server
  const handlePosted = useCallback(() => {
    if (edit.isEditing) { edit.handleSaved(); return; } // NEW (31 Dec 2026): edited voucher saved -> back
    if (draft) resetDraftState();
  }, [draft, resetDraftState, edit]);

  // a draft problem from the create call (already posted, deleted, someone else's ...)
  const handlePostError = useCallback((error) => {
    const data = error?.response?.data || {};
    // NEW (31 Dec 2026): full edit without a reason (nothing was sent)
    if (edit.isEditing && (data.error_type === "REASON_REQUIRED" || data.error_type === "EDIT_CLOSED")) {
      toast({ title: data.error_type === "REASON_REQUIRED" ? "Reason needed" : "Not saved", description: data.message, status: "warning", duration: 5000, isClosable: true });
      return true;
    }
    if (!draft || !DRAFT_ERRORS.includes(data.error_type)) return false;
    toast({
      title: data.error_type === "DRAFT_ALREADY_POSTED" ? "Already posted" : "Draft problem",
      description: data.message,
      status: data.error_type === "DRAFT_ALREADY_POSTED" ? "info" : "error",
      duration: 6000,
      isClosable: true,
    });
    if (["DRAFT_ALREADY_POSTED", "DRAFT_DISCARDED", "DRAFT_NOT_FOUND", "DRAFT_PERMISSION_DENIED"].includes(data.error_type)) resetDraftState();
    return true;
  }, [draft, toast, resetDraftState, edit.isEditing]);

  const closeDraft = useCallback(() => resetDraftState(), [resetDraftState]);

  const setKeepAttachment = useCallback((field, keep) => {
    setKeptFields((prev) => ({ ...prev, [field]: keep }));
  }, []);

  return {
    transactionType,
    draft,
    draftId: draft?.id || null,
    isDraftOpen: !!draft,
    // another user's draft opened with REVIEW_ALL_TRANSACTION_DRAFTS only: look, don't post
    readOnly: !!draft && draft.can_post === false,
    loading,
    saving,
    savedAttachments,
    keptFields,
    setKeepAttachment,
    saveDraft,
    postFields,
    appendPostFields,
    handlePosted,
    handlePostError,
    closeDraft,
    // NEW (31 Dec 2026): full edit of a cancelled voucher (see hook/useVoucherFullEdit.js)
    isEditing: edit.isEditing,
    editLoading: edit.editLoading,
    editInfo: edit.editInfo,
    editReason: edit.editReason,
    setEditReason: edit.setEditReason,
    cancelEdit: edit.cancelEdit,
  };
}
