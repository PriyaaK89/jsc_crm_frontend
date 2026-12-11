// hooks/useDraftPermissions.js — NEW (transaction drafts, Dec 2026)
// What the logged-in user may do with transaction drafts (from /permissions/me).
// Per-draft rights (own vs. everyone's) come from the server as can_edit / can_delete / can_post.
import { usePermissions } from "../context/PermissionContext";
import { DRAFT_CODES, DRAFT_READ, DRAFT_CREATE, DRAFT_EDIT, DRAFT_DELETE } from "../services/transactionDraftPermissions";

export default function useDraftPermissions() {
  const { can, loading } = usePermissions();
  return {
    loading,
    canRead: can(DRAFT_READ),
    canCreate: can(DRAFT_CREATE),
    canEdit: can(DRAFT_EDIT),
    canDelete: can(DRAFT_DELETE),
    canManageAll: can([DRAFT_CODES.MANAGE_ALL]),
    canSeeAll: can([DRAFT_CODES.MANAGE_ALL, DRAFT_CODES.REVIEW_ALL]),
  };
}
