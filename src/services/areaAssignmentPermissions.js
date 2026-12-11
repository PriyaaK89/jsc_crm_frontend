// services/areaAssignmentPermissions.js — NEW (Area Assignment permissions, Dec 2026)
// Permission codes for Misc → Assign Area (same codes as the server, see
// src_back/services/areaAssignment/areaPermissions.js). Assigned on Permission Management,
// module "Area Assignment". Admin / Super Admin have both automatically.
// The server decides; these only keep the screens in step.
export const AREA_CODES = Object.freeze({
  VIEW: "VIEW_AREA_ASSIGNMENT",     // open the page, see employees' assigned areas
  UPDATE: "UPDATE_AREA_ASSIGNMENT", // assign / change / clear areas (includes viewing)
});

export const AREA_VIEW = [AREA_CODES.VIEW, AREA_CODES.UPDATE];
export const AREA_UPDATE = [AREA_CODES.UPDATE];
