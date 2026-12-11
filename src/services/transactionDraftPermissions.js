// services/transactionDraftPermissions.js — NEW (transaction drafts, Dec 2026)
// Permission codes for transaction drafts (same codes as the server, see
// src_back/services/drafts/draftPermissions.js). Assigned on Permission Management,
// module "Transaction Drafts". Admin / Super Admin have all of them.
// The server decides; these only keep the screens in step.
export const DRAFT_CODES = Object.freeze({
  VIEW: "VIEW_TRANSACTION_DRAFTS",
  CREATE: "CREATE_TRANSACTION_DRAFTS",
  EDIT: "EDIT_TRANSACTION_DRAFTS",
  DELETE: "DELETE_TRANSACTION_DRAFTS",
  MANAGE_ALL: "MANAGE_ALL_TRANSACTION_DRAFTS",
  REVIEW_ALL: "REVIEW_ALL_TRANSACTION_DRAFTS", // see every user's drafts, read only (D3)
});

// any one of these opens the drafts list / a draft (own drafts; everyone's with MANAGE_ALL or REVIEW_ALL)
export const DRAFT_READ = [DRAFT_CODES.VIEW, DRAFT_CODES.CREATE, DRAFT_CODES.EDIT, DRAFT_CODES.DELETE, DRAFT_CODES.MANAGE_ALL, DRAFT_CODES.REVIEW_ALL];
export const DRAFT_CREATE = [DRAFT_CODES.CREATE, DRAFT_CODES.MANAGE_ALL];
export const DRAFT_EDIT = [DRAFT_CODES.EDIT, DRAFT_CODES.MANAGE_ALL];
export const DRAFT_DELETE = [DRAFT_CODES.DELETE, DRAFT_CODES.MANAGE_ALL];
