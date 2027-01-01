import { version } from "react";

// src/services/endpoints.js
export const API_ENDPOINTS = {
  LOGIN: "auth/login",
  CREATE_USERS: "auth/create-user",
  GET_USERS: "auth/get-users",
  get_user_list: "auth/user-dropdown",
  update_emp_details: `auth/update-user`,
  get_jobRole_list: `get-jobRole`,
  change_password: `auth/set-password`,
  create_department: `department/create-department`,
  get_department: `department/get-deparments`,
  create_jobRole: `create-jobRole`,
  get_jobRole_list: `get-jobRole`,
  // upload_img: `upload-image`,
  update_profile_image: `/auth/upload-profile-image`,
  auth_my_profile: `/auth/my-profile`,
  upload_img: `upload-document`,
  // notifiction 
  Get_notification: `auth/get-notifications`,
  getUnread_notification_count: "auth/get-unreadCount",
  Mark_single_notificaction: `auth/mark-notification-as-read`,
  Mark_all_asread_notifiction: `auth/mark-allAsRead`,
  Delete_all_notifiction: `auth/deleteAllNotifications`,
  Delete_single_one_notification: `auth/delete-notification`,
  // get user/emp
  get_user_docs: "get-documents",
  get_emp_details: `auth/get-employee-details`,
  update_emp_status: `/auth/user-status`,
  get_deleted_users: `/auth/get-deleted-users`,
  delete_users: `/auth/delete-user`,
  get_ip_requests: `auth/get-ip-requests`,
  approve_ip: `auth/approve-ip`,
  get_Emp_Attendance: `/attendance/daywise`,
  get_Emp_Attendance_Summary: `attendance/monthly-summary`,
  get_Emp_Attendance_filter_search: `get-emp-attendance`,
  get_emp_visit_report: `get-emp-visit`,
  get_city: `get-districts`,
  upload_salary_slip: `upload-emp-salary`,
  get_attendance_images: `get-attendance-images`,
  get_daily_salary_report: `daily-salary-range`,
  get_emp_route: `get-route`,
  upload_emp_letters: `employee-letter`,
  get_emp_docs: `get-employee-documents`,
  document_status: `document-status`,
  send_esign: "documents/send-esign",
  digio_send_eSign: "letters/send-esign",
  verify_pan: "/verify-pan",
  verify_mobile_no: "/digilocker-kyc",
  // get_aadhar_pan_kid:`/kyc-status/response`,
  get_aadhar_pan_kid: (kycId) => `/kyc-status/${kycId}/response`,
  check_digio_Status: `letters/document-status`,
  download_Signed_Letter_digio: `download-signed-pdf`,
  Gst_verify: `verify-gst`,
  set_expense_allocation: `set-expense-allocation`,
  get_uploaded_exp: `admin-expense-summary`,
  emp_daily_summary: `daily-summary`,
  // dashboard charts
  dashboard_filters: `dashboard-analytics/filters`,
  dashboard_orders: `dashboard-analytics/orders`,
  dashboard_approvals: `dashboard-analytics/approvals`,
  dashboard_visits: `dashboard-analytics/visits`,
  dashboard_sales: `dashboard-analytics/sales`,
  dashboard_collections: `dashboard-analytics/collections`,
  dashboard_business: `dashboard-analytics/business`,
  get_distributors: `get-distributorsList`,
  distributor_onbording_form: `/create-distributor`,
  update_distributor: `update-distributor`,
  get_distributor: `get-distributor`,
  delete_distributor: `delete-distributor`,
  uplaod_distributor_agreement_pdf: `/upload-agreement`,
  get_distributor_agreement_pdf: `get-distributor-agreement`,
  get_distributor_send_esign: `distributor/send-esign`,
  get_distributor_esign_status: `/distributor/status`,
  download_distributor_signed_agreement: `distributor/download`,
  create_company: `create-company`,
  Get_comapnies: `get-companies`,
  Get_comapany_by_id: `get-company`,
  Update_comapany: `update-company`,
  Delete_company: `delete-company`,
  //  stock group
  create_stock_group: `create-stockGroup`,
  stock_group_list: `get-stockGroup`,
  Get_stock_group_by_id: `get-stockGroup`,
  Update_stock_group: `update-stockGroup`,
  Delete_stock_group: `delete-stockGroup`,
  get_categories_by_stock_group: 'get-categories-by-stock-group',

  // stock category
  Create_stock_category: `create-stock-category`,
  View_stock_category: `get-stock-categories`,
  View_stock_category_by_id: `/get-stock-category`,
  Update_stock_category_by_id: `update-stock-category`,
  Delete_Stock_category_by_id: `delete-stock-category`,

  //set-team-target
  create_team: `create-team`,
  create_sub_team: `create-subteam`,
  get_subTeam_by_team: 'get-subteams',
  get_team_list: `get-teams`,
  get_team_by_id: `getTeam`,
  get_users_by_role: `users-by-level`,
  assign_target: 'assign-target',
  get_assigned_targets: 'get-assigned-targets',
  get_assigned_targets_by_id: "get-assigned-target",
  edit_assigned_targets: "edit-assigned-target",
  delete_assigned_targets: "delete-assigned-target",

  assign_individual_targets: 'assign-employee-target',
  get_individual_targets: 'get-employee-targets',
  get_individual_targets_by_id: 'get-employee-targets-by-id',
  edit_individual_target: 'update-employee-targets',
  delete_individual_target: 'delete-employee-targets',

  get_team_by_id: 'getTeam',
  edit_team: 'update-team',
  delete_team: "delete-team",
  edit_suTeam: "update-subteam",
  delete_subTeam: "delete-subteam",

  create_godown: "create-godown",
  godown_list: "getGodownList",
  view_godown_by_id: "getGodownDetails",
  update_godown: "update-godown",
  delete_godown: "delete-godown",

  get_unique_quantity_codes: "get-unitOfMeasure-list",
  create_unit_of_measure: "create-unitOfMeasure",
  getUnitList: "getAllUnits",
  getSimpleUnitList: "get-simple-units",
  get_unit_by_id: "getUnitById",
  edit_unitOfMeasure: "editUnitOfMeasure",
  delete_unitOfMeasure: "deleteUnit",

  create_stock_item: "create-stock-item",
  getStockItemsList: "get-stock-items",
  getStockItemById: "getstockItemByID",
  updateStockItem: "update-stock-item",
  deleteStockItem: "delete-stock-item",

  create_account_group: "create-accounting-group",
  get_account_group_list: "account-group-list",
  get_account_by_id: "account-group-details",
  edit_account_group: "update-account-group",
  delete_account_group: "delete-account-group",

  create_ledger: "create-ledger",
  get_ledger: "get-ledgers",
  get_ledger_by_id: "getLedgerDetailsById",
  update_ledger: "update_ledger",
  delete_ledger: "delete_ledger",

  CREATE_VOUCHER: "create_voucher",
  GET_VOUCHER_LIST: "get_voucher_list",
  GET_VOUCHER_DETAILS_BY_ID: "get_voucher_details",
  UPDATE_VOUCHER: "update_voucher",
  DELETE_VOUCHER: "delete_voucher",

  GET_VOUCHER_TYPE_DROPDOWN: "voucher-type-dropdown",
  GET_VOUCHER_LIST_BY_TYPE: "voucher-by-type",
  UPDATE_VOUCHER_STATUS: "activate-voucher",

  GET_STOCK_ITEM_DROPDOWN: "get-stock-items/dropdown",
  CREATE_MANUFACTURING_MATERIAL: "create-material-mfg",
  GET_LEDGER_DROPDOWN: "ledger-dropdown",
  GET_BATCH_BY_STOCK_ITEM_ID: "/get-stock-item/batches",
  GET_AVAILABLE_QTY_OF_STOCK: "get-available-stock",
  GET_MATERIAL_MFG_REPORT: "get-manufacturing-report",

  CREATE_STOCK_TRANSFER: "create-stock-transfer",
  GET_STOCK_TRANSFER_REPORT: "get-stock-transfer-report",
  GET_EMPLOYEE_VISIT_REPORT_SUMMARY: "get-visit-report-summary",

  GET_MONTHLY_SALARY_REPORT: "get-monthly-salary",
  GET_SALARY_MONTHS: "salary-months",
  REASSIGN_LEDGER: "reassign-ledger",
  // NEW — several employees per ledger
  LEDGER_EMPLOYEES: (ledgerId) => `ledger-employees/${ledgerId}`,
  LEDGER_EMPLOYEE: (ledgerId, userId) => `ledger-employees/${ledgerId}/${userId}`,
  LEDGER_EMPLOYEE_PRIMARY: (ledgerId) => `ledger-employees/${ledgerId}/primary`,

  GET_ASSIGNED_RETAILER_LIST: "getRetailerlist",
  CREATE_RETAILER: "create-retailer",
  GET_RETAILER_LIST: "get-retailer-list",
  GET_RETAILER_BY_ID: "getRetailerdetails",
  UPDATE_RETAILER: "update-retailer",
  ASSIGN_RETAILER_TO_EMPLOYEE: "assign-retailer",

  GET_NEXTVOUCHER_NO: "next-voucher-no",
  CREATE_PURCHASE: "create-purchase-order",
  GET_PURCHASE_LEDGER_DROPDOWN: "purchase-ledger-dropdown",
  GET_PARTY_LEDGER_REPORT: "get-party-ledger-report",

  GET_BANK_ACCOUNT_LEDGER_DROPDOWN: "bank-ledger-dropdown",
  GET_BILL_REFERENCE: "bill-references",
  CREATE_PAYMENT: "create-payment",

  GENERATE_PURCHASE_INVOICE: "purchase-invoice/print",
  GENERATE_PAYMENT_INVOICE: "payment-invoice/print",
  PURCHASE_INVOIVE: "purchase/pdf",

  GET_SALES_LEDGER_DROPDOWN: "sales-ledger-dropdown",
  CREATE_SALE: "create-sales-order",

  CREATE_RECEIPT: "createReceipt",
  GET_PENDING_BILLS: "getPendingBills",

  CREATE_CREDIT_NOTE: "create-credit-note",
  GET_SALES_BY_CUSTOMER: "get-sales-by-customer",
  GET_SALE_ITEMS_BY_ID: "get-sales-item",
  GET_SALES_BILL_REFERENCES: "sales-bill-references",

  CREATE_DEBIT_NOTE: "create-debit-note",
  GET_PURCHASE_BY_SUPPLIER: "get-purchase-by-supplier",
  GET_PURCHASE_ITEMS_BY_ID: "get-purchase-items",

  CREATE_CONTRA: "create-contra-entry",

  CREATE_JOURNAL_ENTRY: "create-journal",
  GET_JOURNAL_BILL_REFERENCE: "get-journal-bill-references",

  GET_SALES_INVOICE: "get-sales-invoice",
  GET_CREDIT_NOTE_INVOICE: "get-credit-note-invoice",
  GET_RECEIPT_INVOICE: "get-receipt-invoice",
  GET_DEBIT_NOTE_INVOICE: "get-debitNote-invoice",
  GET_JOURNAL_INVOICE: "get-journal-invoice",
  GET_CONTRA_INVOICE: "get-contra-invoice",

  GET_PARTYTRANSACTION_BILLS: "get-partyTransactionBills",
  GET_PARTY_TRANSACTION_REPORT: "get-party-transaction-report",
  DELETE_PARTY_TRANSACTION: "cancel-party-transaction",
  // NEW (Dec 2026): Tally-like voucher cancellation — `${VOUCHER_CANCEL_BASE}/:type/:id/cancel-preview | cancel | cancellation`
  VOUCHER_CANCEL_BASE: "vouchers",
  VOUCHER_CANCELLATIONS: "voucher-cancellations",

  CREATE_TRANSACTION_APPROVAL: "create-transaction-approval-config",
  GET_TRANSACTION_APPROVAL: "get-transaction-approval-config",
  GET_TRANSACTION_APPROVAL_BY_ID: "get-approvalConfig-employee",
  UPDATE_TRANSACTION_APPROVAL: "update-transaction-approval",

  GET_ORDER_NOTIFICATIONS: "get-notifications",
  GET_ORDER_NOTIFICATION_COUNT: "get-notification-counts",
  GET_PENDING_APPROVALS: "get-pending-approvals",
  GET_PENDING_APPROVALS_BY_ID: "get-order-approval",
  CREATE_SALE_REQUEST_AS_JUNIOR_ACCOUNTANT: "create-sales-approval-request",

  REJECT_SALES_ORDER: "reject-sale-order",
  RETURN_SALES_ORDER: "return-sale-order",
  RESUBMIT_SALES_ORDER: "/resubmit-sale-order",

  CREATE_REQUEST_APPROVE: "approve-sale-order",
  GENERATE_NEXT_ORDER_NO: "next-order-number",

  CREATE_VISIT_TARGET_TEMPLATE: "visit-targets/templates",
  GET_TEMPLATES: "visit-targets/templates",
  GET_TEMPLATES_DROPDOWN: "visit-targets/templates/dropdown",
  GET_ADMIN_PROGRESS: "visit-targets/progress/admin",
  GET_PROGRESS_HISTORY: "visit-targets/progress/history",

  CREATE_RECEIPT_APPROVAL_REQUEST: "create-receipt-approval-request",
  GET_NEXT_ORDER_NUMBER: "next-order-number", // matches router.get("/next-order-number", ...)

  GET_RECEIPT_ORDER_BY_ID: "get-order-approval",
  APPROVE_RECEIPT_REQUEST: "approve-receipt-order",

  RETURN_RECEIPT_REQUEST: "return-receipt-order",
  REJECT_RECEIPT_REQUEST: "reject-receipt-order",
  RESUBMIT_RECEIPT_REQUEST: "resubmit-receipt-order",
  GET_ASSIGNED_LEDGERS_LIST: "get-my-assigned-ledgers",
  GET_AVAILABLE_STOCK_QTY: "/get-available-stock",

  CREATE_CREDIT_NOTE_APPROVAL_REQUEST: "create-credit-note-approval-request",
  APPROVE_CREDIT_NOTE_REQUEST: "approve-credit-note-order",
  RETURN_CREDIT_NOTE_REQUEST: "return-credit-note-order",
  REJECT_CREDIT_NOTE_REQUEST: "reject-credit-note-order",
  RESUBMIT_CREDIT_NOTE_REQUEST: "resubmit-credit-note-order",

  CREATE_PURCHASE_APPROVAL_REQUEST: "/create-purchase-approval-request",
  APPROVE_PURCHASE_ORDER: "/approve-purchase-order",
  REJECT_PURCHASE_ORDER: "/reject-purchase-order",
  RETURN_PURCHASE_ORDER: "/return-purchase-order",
  RESUBMIT_PURCHASE_ORDER: "/resubmit-purchase-order",

  PAYMENT_HOLD_SEARCH: "payment-hold/search",
  PAYMENT_UPDATE_AMOUNT: "payment-hold/update-amount",
  PAYMENT_HOLD_TOGGLE_STATUS: "payment-hold/toggle-status",
  get_employee_expense_by_date: "/admin-expense-by-date",

  GET_TRANSACTION_REPORT_IMAGES: "get-transaction-documents",
  get_next_offer_reference: "/next-offer-reference",
  // NEW (Dec 2026 - Package HR): saved drafts (Offer / Joining Letter, Create User)
  hr_letter_drafts: "/hr-drafts/letters",
  hr_user_drafts: "/hr-drafts/create-user",

  send_penalty_message: "/send-penalty-notice",

  add_company_holidays: "/add-holidays",
  get_company_holidays: "/get-holidays",
  update_company_holidays: "/update-holidays",
  delete_company_hoildays: "/delete-holidays",
  festival_suggestions: "/festival-suggestions",
  get_yearly_holidays: "/get-holidays-yearly",

  get_demo_request_notification: "/get-demo-notifications",
  get_demo_request_notification_unread_count: "/product-demo/notifications/unread-count",
  mark_demo_notification_read: (id) => `/product-demo/notifications/${id}/read`,
  mark_all_demo_notifications_read: "/product-demo/notifications/read-all",
  pending_approval_count: "/pending-approval-count",

  get_demo_requests_list: "/get-demo-request-list",
  get_demo_request_details: (id) => `/get-demo-request-details/${id}`,
  update_demo_request: (id) => `/${id}`,
  approve_demo_request: (id) => `/${id}/approve`,
  reject_demo_request: (id) => `/${id}/reject`,
  get_demo_field_officers: "/field-officers",
  get_demo_party_dropdown: "/get-customers",

  demo_tracks: (id) => `/${id}/tracks`,
  // NEW (22 Dec 2026): product-wise demo results (demo_item_id = the product)
  demo_customers_progress: (id) => `/${id}/customers-progress`,
  demo_customer_results: (id, customerId, demoItemId) =>
    `/${id}/customers/${customerId}/results${demoItemId ? `?demo_item_id=${demoItemId}` : ""}`,
  demo_result_context: (id, customerId, demoItemId) =>
    `/${id}/customers/${customerId}/results/context?demo_item_id=${demoItemId}`,
  demo_growth_form: (id, customerId, demoItemId) =>
    `/${id}/customers/${customerId}/results/2/growth-fields?demo_item_id=${demoItemId}`,
  demo_final_form: (id, customerId, demoItemId) =>
    `/${id}/customers/${customerId}/results/3/final-form?demo_item_id=${demoItemId}`,
  demo_add_result: (id, customerId, resultNo) => `/${id}/customers/${customerId}/results/${resultNo}`,
  demo_set_product_crop: (id) => `/${id}/crop`,
  demo_track_detail: (trackId, maxPoints = 2000) =>
    `/tracking/${trackId}?max_points=${maxPoints}`,

  get_crops_list: "/get-crops-list",
  create_crops: "/create-crops",
  update_crop: "/update-crops",                       // + /:id
  set_crop_active: "/set-crops-active",               // + /:id
  get_crop_growth_form: "/get-crop-growth-form",      // + /:id
  get_unmapped_fields_for_crop: "/get-list-unmapped-fields-for-crops", // + /:id

  growth_fields_list: "/crop-growth-fields-list",
  create_growth_field: "/create-crop-growth-fields",
  update_growth_field: "/update-crop-growth-fields",  // + /:id
  set_growth_field_active: (id) => `/set-crop-growth-fields-active/${id}/active`,

  field_options: (fieldId) => `/crop-growth-fields/${fieldId}/options`,
  set_field_option_active: (optionId) => `/crop-growth-field-options/${optionId}/active`,

  map_field_to_crop: (cropId) => `/crops/${cropId}/fields`,
  unmap_field_from_crop: (mappingId) => `/crop-field-mappings/${mappingId}/unmap`,

  send_ledger_whatsapp: (ledgerId) => `/${ledgerId}/send-whatsapp`,
  send_sale_order_whatsapp: (approvalId) => `/${approvalId}/send-whatsapp-confirmation`,
  send_receipt_whatsapp: (id) => `/${id}/send-receipt-whatsapp`,

  GET_TEMPLATE_BY_ID: (id) => `visit-targets/templates/${id}`,
  UPDATE_TEMPLATE_BY_ID: (id) => `visit-targets/templates/${id}`,
  DELETE_TEMPLATE: (id) => `visit-targets/templates/${id}`,

  GET_ASSIGNMENT: (id) => `visit-targets/assignments/${id}`,
  GET_ASSIGNMENT_PROGRESS: (id) => `visit-targets/assignments/${id}/progress`,
  COMPLETE_ASSIGNMENT: (id) => `visit-targets/assignments/${id}/complete`,
  EXPIRE_ASSIGNMENT: (id) => `visit-targets/assignments/${id}/expire`,
  REACTIVATE_TEMPLATE: (id) => `visit-targets/templates/${id}/reactivate`,
  HOLD_TEMPLATE: (id) => `/visit-targets/templates/${id}/hold`,
  UNHOLD_TEMPLATE: (id) => `/visit-targets/templates/${id}/unhold`,
  DELETE_TEMPLATE_PERMANENT: (id) => `/visit-targets/templates/${id}/permanent-delete`,
  SEND_CREDIT_NOTE_WHATSAPP: (id) => `/send-credit-note-whatsapp/${id}`,

  get_all_targets: "/all-targets",
  // NEW (Target Management, Dec 2026)
  assign_combined_targets: "/assign-employee-targets-combined",
  TARGET_MONTHS: (id) => `/employee-targets/${id}/months`,
  TASK_ASSIGNABLE_ROLES: "/get-assignable-roles",
  TASK_ASSIGNABLE_USERS: "/get-assignable-users",
  CREATE_TASK: "/assign-task",
  TASKS_ASSIGNED_BY_ME: "/get-task-assigned-by-me",

    COLLECTION_AREA_CONFIG: "/collection-area-config",
  COLLECTION_AREA_EMPLOYEES: "/collection-area-employees",
  ASSIGN_COLLECTION_AREAS: "/assign-collection-areas",
  EMPLOYEE_COLLECTION_AREAS: (id) => `/employee-collection-areas/${id}`,
  GEO_STATES: "/geo/states",
  GEO_DISTRICTS: "/geo/districts",
  GEO_TEHSILS: "/geo/tehsils",
  GEO_VILLAGES: "/geo/villages",
  // NEW (Package T): Assign Area territories (separate from Business Plan territories)
  AREA_TERRITORIES: "/area-territories",
  AREA_TERRITORY: (id) => `/area-territories/${id}`,
  AREA_TERRITORY_ASSIGN: (id) => `/area-territories/${id}/assign`,
  AREA_TERRITORY_UNASSIGN: (id) => `/area-territories/${id}/unassign`,
  AREA_TERRITORY_STATUS: (id) => `/area-territories/${id}/status`,
  AREA_TERRITORY_EMPLOYEES: "/area-territory-employees",
  AREA_TERRITORY_SAVE_SELECTION: "/area-territories/save-selection", // Assign Area: Territory name
  EMPLOYEE_AREA_TERRITORIES: (id) => `/employee-territories/${id}`,
  // NEW (1 Jan 2027, Package 11): Territory hierarchy — Named Territory → Area → Region → Zone
  TERRITORY_HIERARCHY: "/territory-hierarchy",
  TERRITORY_HIERARCHY_MINE: "/territory-hierarchy/mine",
  TERRITORY_HIERARCHY_GROUPS: "/territory-hierarchy/groups",
  TERRITORY_HIERARCHY_GROUP: (id) => `/territory-hierarchy/groups/${id}`,
  TERRITORY_HIERARCHY_HEAD: (id) => `/territory-hierarchy/groups/${id}/head`,
  TERRITORY_HIERARCHY_UNASSIGN_HEAD: (id) => `/territory-hierarchy/groups/${id}/unassign-head`,
  TERRITORY_HIERARCHY_ARCHIVE: (id) => `/territory-hierarchy/groups/${id}/archive`,



      // Team Chat (admin, read-only)
  chat_capabilities: "chat/capabilities",
  chat_admin_conversations: "chat/admin/conversations",
  chat_admin_conversation: (id) => `chat/admin/conversations/${id}`,
  chat_admin_messages: (id) => `chat/admin/conversations/${id}/messages`,
  chat_contacts: "chat/contacts",
  chat_groups: "chat/groups",
  chat_group_icon: (id) => `chat/groups/${id}/icon`,

  // NEW (Package B: CRM Chat) — the same /chat API the Flutter APK uses
  chat_conversations: "chat/conversations",
  chat_conversation: (id) => `chat/conversations/${id}`,
  chat_start_direct: "chat/conversations/direct",
  chat_messages: (id) => `chat/conversations/${id}/messages`,
  chat_read: (id) => `chat/conversations/${id}/read`,
  chat_mute: (id) => `chat/conversations/${id}/mute`,
  chat_delete_message: (id) => `chat/messages/${id}`,
  chat_upload: "chat/upload",
  chat_presence: (userId) => `chat/presence/${userId}`,
  chat_group: (id) => `chat/groups/${id}`,
  chat_group_members: (id) => `chat/groups/${id}/members`,
  chat_group_member: (id, userId) => `chat/groups/${id}/members/${userId}`,
  chat_group_member_role: (id, userId) => `chat/groups/${id}/members/${userId}/role`,
  chat_group_leave: (id) => `chat/groups/${id}/leave`,

    // View beats, plans and history
  beat_history_employees: `/beat-plan/beat-history/employees`,
  beat_history_beats: `/beat-plan/beat-history/beats`,
  beat_managed_beat: (id) => `/beat-plan/beats/${id}`, // NEW (Package C): one beat + who added each party
  beat_history_plan_day: `/beat-plan/beat-history/plan-day`,
  beat_history_plans: `/beat-plan/beat-history/plans`,
  beat_plans: `/beat-plan/plans`,
  beat_change_history: `/beat-plan/change-requests/history`,
  // NEW (Package T): Manage Beats / Plan for Employee / Plan Approvals (same APIs as the APK)
  beat_team: `/beat-plan/team`,
  beat_parties_search: `/beat-plan/parties`,
  beat_managed_list: `/beat-plan/beats/managed`,
  beat_create: `/beat-plan/beats`,
  beat_status: (id) => `/beat-plan/beats/${id}/status`,
  beat_my_beats: `/beat-plan/beats/my`, // ?employee_id= -> that employee's beats
  beat_plan: (id) => `/beat-plan/plans/${id}`,
  beat_plan_day: (id, date) => `/beat-plan/plans/${id}/days/${date}`,
  beat_plan_submit: (id) => `/beat-plan/plans/${id}/submit`,
  beat_plan_withdraw: (id) => `/beat-plan/plans/${id}/withdraw`,
  beat_plan_approve: (id) => `/beat-plan/plans/${id}/approve`,
  beat_plan_reject: (id) => `/beat-plan/plans/${id}/reject`,
  beat_approvals_pending: `/beat-plan/approvals/pending`,
  // NEW (Package U): beat areas from the employee's territories / assigned areas; legacy beats
  beat_area_sources: `/beat-plan/areas/sources`, // ?employee_id=
  beat_area_tree: `/beat-plan/areas/tree`, // ?employee_id=&territory_id=<id>|unnamed
  beat_area_villages: `/beat-plan/areas/villages`, // ?employee_id=&territory_id=&tehsil_id=&search=&limit=&offset=
  beat_legacy_list: `/beat-plan/beats/legacy`,
  beat_convert_preview: (id) => `/beat-plan/beats/${id}/convert-preview`,
  beat_convert: (id) => `/beat-plan/beats/${id}/convert`,
  // NEW (Package V): beats employees created for themselves + changes to them
  beat_activity_list: `/beat-plan/beats/activity`,

  // in-app bell (beat_notifications): ?category=ABS | BP | BEAT (Advance Booking / Business Plan / beat plan)
  beat_notifications: `/beat-plan/notifications`,
  beat_notifications_unread_count: `/beat-plan/notifications/unread-count`,
  beat_notifications_read_all: `/beat-plan/notifications/read-all`,
  beat_notification_read: (id) => `/beat-plan/notifications/${id}/read`,

  // Permissions
  permissions_me: "permissions/me",
  permissions_catalog: "permissions",
  permissions_for_user: (id) => `permissions/users/${id}`,
  permissions_admin_users: "permissions/super-admin/users",
  permissions_admin_user: (id) => `permissions/super-admin/users/${id}`,

  // Visit verification (VERIFY_VISIT)
  visit_verification: (id) => `visits/${id}/verification`,
  visit_verification_history: (id) => `visits/${id}/verification-history`,

  // Leave requests (VIEW_LEAVE_REQUEST / APPROVE_LEAVE_REQUEST)
  leave_requests: "leave-requests",
  leave_request: (id) => `leave-requests/${id}`,
  leave_request_approve: (id) => `leave-requests/${id}/approve`,
  leave_request_reject: (id) => `leave-requests/${id}/reject`,

  // NEW (Package X) — holiday attendance permission (VIEW_ / APPROVE_HOLIDAY_ATTENDANCE)
  holiday_attendance_access: "holiday-attendance-requests/access",
  holiday_attendance_requests: "holiday-attendance-requests",
  holiday_attendance_request: (id) => `holiday-attendance-requests/${id}`,
  holiday_attendance_request_approve: (id) => `holiday-attendance-requests/${id}/approve`,
  holiday_attendance_request_reject: (id) => `holiday-attendance-requests/${id}/reject`,

  // NEW — distributor agreement requests
  agreement_requests: "distributor-agreement-requests",
  agreement_request: (id) => `distributor-agreement-requests/${id}`,
  agreement_request_approve: (id) => `distributor-agreement-requests/${id}/approve`,
  agreement_request_reject: (id) => `distributor-agreement-requests/${id}/reject`,
  agreement_status_of_distributor: (id) => `distributor-agreement-requests/distributor/${id}`,
  approved_distributors: "approved-distributors",

  // Ledger sub-groups (one level under an account group)
  account_sub_groups: "account-sub-groups",
  account_sub_group: (id) => `account-sub-groups/${id}`,

  admin_mark_day_over: "/admin-mark-day-over",
  // NEW (Admin attendance edit): GET/PUT /attendance-edit/:id, GET .../history, POST .../regenerate-salary
  attendance_edit: "/attendance-edit",

  // NEW (careers) — Career & Recruitment (Recruitment permissions; see services/careersApi.js)
  careers_meta: "careers/meta",
  careers_jobs: "careers/jobs",
  careers_job: (id) => `careers/jobs/${id}`,
  careers_job_status: (id) => `careers/jobs/${id}/status`,
  careers_job_applications: (id) => `careers/jobs/${id}/applications`,
  careers_applications: "careers/applications",
  careers_application: (id) => `careers/applications/${id}`,
  careers_application_status: (id) => `careers/applications/${id}/status`,
  careers_application_resume: (id) => `careers/applications/${id}/resume`,
  ifsc_lookup: (ifsc) => `/ifsc/${ifsc}`,

  // ── NEW (stock-ledger, Dec 2026) ──
  ledger_status_change: (id) => `ledgers/${id}/status`,
  ledger_status_history: (id) => `ledgers/${id}/status-history`,
  ledger_profile: (id) => `ledgers/${id}/profile`,
  ledger_document_checklist: (id) => `ledgers/${id}/document-checklist`,
  ledger_distributor_matches: (id) => `ledgers/${id}/distributor-matches`,
  ledger_distributor_link: (id) => `ledgers/${id}/distributor-link`,
  ledger_profile_requirements: "ledger-profile-requirements",
  demo_stock_adjustment: (id) => `/${id}/stock-adjustment`,
  item_stock_report: "reports/item-stock",

  // ── NEW (transaction drafts, Dec 2026) ──
  transaction_drafts: "transaction-drafts",
  transaction_draft: (id) => `transaction-drafts/${id}`,
};
// 