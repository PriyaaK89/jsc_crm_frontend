import { BrowserRouter as Router, Routes, Route, Navigate, } from "react-router-dom";
import Dashboard from "../pages/Dashboard/Dashboard";
import UserLogin from "../pages/Login/UserLogin";
import AddEmpLayout from "../components/layout/AddEmpLayout";
import ChangePasswordLayout from "../components/layout/ChangePasswordLayout";
import DepartmentLayout from "../components/layout/AddDepartmentLayout";
import JobRoleLayout from "../components/layout/AddJobRoleLayout";
import EmployeeListLayout from "../components/layout/EmployeeList";
import UploadEmpDocumentsLayout from "../components/layout/UploadEmpDocumentsLayout";
import EditEmployeePage from "../components/layout/EditEmployee";
import ViewEmpDetailsLayout from '../components/layout/ViewEmpDetailsLayout'
import OfferLetterLayout from "../components/layout/GenerateLetters/OfferLetterLayout";
import JoiningLetterLayout from "../components/layout/GenerateLetters/JoiningLetterLayout";
import AgreementLetterLayout from '../components/layout/GenerateLetters/AgreementLetterLayout';
import ProfileLayout from "../components/layout/ProfileLayout";
import CreateTeamLayout from "../components/layout/CreateteamLayout";
import CreateSubTeamLayout from "../components/layout/CreateSubTeamLayout";
import AssignTargetRSMLayout from "../components/layout/AssignTargetRSMLayout";
import CreateCompanyLayout from "../components/layout/CompanyMaster/CreateCompanyLayout";
import CompanyListLayout from '../components/layout/CompanyMaster/CompanyListLayout'
import ApproveIpUserListLayout from "../components/layout/ApproveIpUserListLayout";
import CreateGroupLayout from '../components/layout/AccountingMasterLayout/CreateGroupLayout';
import ViewGroupLayout from '../components/layout/AccountingMasterLayout/ViewGroupLayout';
import CreateLedgerLayout from '../components/layout/AccountingMasterLayout/CreateLedgerLayout';
import ONBordingdistributoragreement from '../components/layout/AccountingMasterLayout/ONBordingdistributoragreement';
import ViewLedgerLayout from "../components/layout/AccountingMasterLayout/ViewLedgerLayout";
import CreateVoucherLayout from '../components/layout/AccountingMasterLayout/CreateVoucherLayout';
import ViewVoucherLayout from '../components/layout/AccountingMasterLayout/ViewVoucherLayout';
import EditLedgerAssignmentLayout from '../components/layout/AccountingMasterLayout/EditLedgerAssignmentLayout';
import RetailerAssignmentLayout from '../components/layout/AccountingMasterLayout/RetailerAssignmentLayout';
import CreateStockGroupLayout from "../components/layout/CreateStockGroupLayout";
import ViewStockGroupLayout from "../components/layout/ViewStockGroupLayout";
import CreateStockCategoryLayout from "../components/layout/CreateStockCategoryLayout";
import ViewStockCategoryLayout from "../components/layout/ViewStockCategoryLayout";
import UploadSalarySlipLayout from "../components/layout/UploadSalarySlipLayout";
import PaymentLayout from "../components/layout/PaymentLayout";
import PrintShippingLablePrinterLayout from '../components/layout/Print MGMT/PrintShippingLablePrinterLayout';
import PrintTruthfulLablePrintLayout from '../components/layout/Print MGMT/PrintTruthfulLablePrintLayout';
import PurchaseLayout from "../components/layout/PurchaseLayout";
import ReceiptLayout from "../components/layout/ReceiptLayout";
import SalesLayout from "../components/layout/SalesLayout";
import CreditLayout from "../components/layout/CreditLayout";
import DebitLayout from "../components/layout/DebitLayout";
import ESignSuccess from "../components/redirection-pages/esign-success";
import ESignError from "../components/redirection-pages/esign-error";
import EmpAttendanceLayout from "../components/layout/Reports/EmpAttendaneLayout";
import ViewDistributorLayout from "../components/layout/Reports/ViewDistributorLayout";

import SchedulingAlertsReportLayout from "../components/layout/Reports/Scheduling&AlertReportLayout";
import PartyTransactionReportLayout from '../components/layout/Reports/PartyTransactionReportLayout';
import DistributorCreditReportLayout from '../components/layout/Reports/DistributorCreditReportLayout'; // NEW (31 Dec 2026)
import AgingReportLayout from '../components/layout/Reports/AgingReportLayout'; // NEW (31 Dec 2026, Package 9)
import TeamLedgersLayout from '../components/layout/Reports/TeamLedgersLayout'; // NEW (31 Dec 2026, Package 9)
import GetEmployeeExpenseReportLayout from '../components/layout/Reports/GetEmployeeExpenseReportLayout';
import PartyLedgerReportLayout from "../components/layout/Reports/PartyLedgerReportLayout";
import CreditDaysReminderReportLayout from '../components/layout/Reports/CreditDaysReminderReportLayout';
import EmployeeBalanceSheetLayout from '../components/layout/Reports/EmployeeBalanceSheetLayout';
import InterestReportLayout from '../components/layout/Reports/InterestReportLayout';
import EmployeeSalaryReportLayout from "../components/layout/Reports/EmployeeSalaryReportLayout";
import ProductReportLayout from '../components/layout/Reports/ProductReportLayout';
import ItemStockReportLayout from '../components/layout/Reports/ItemStockReportLayout';
import EmployeeVisitReportLayout from '../components/layout/Reports/EmployeeVisitReportLayout';
import EmployeeDistributorLayout from '../components/layout/Reports/EmployeeDistributorLayout';
import SupercashBillReportLayout from '../components/layout/Reports/SupercashBillReportLayout';
import PsLReportLayout from "../components/layout/Reports/P&LReportLayout";
import FrightReportLayout from '../components/layout/Reports/FrightReportLayout';
import TransportFrightReportLayout from '../components/layout/Reports/TransportFrightReportLayout';
import ItemPsLReportLayout from '../components/layout/Reports/ItemP&LReportLayout';
import ManufacturingReportLayout from "../components/layout/Reports/ManufacturingReportLayout";
import StockTransferReportLayout from "../components/layout/Reports/StockTransferReportLayout";
import PendingCollectionReportLayout from "../components/layout/Reports/PendingCollectionReportLayout";
import EmpPerformanceReportLayout from "../components/layout/Reports/EmpPerformanceReportLayout";
import TrackEmpLayout from "../components/layout/Reports/TrackEmpLayout";
import UploadEmployeeExpenses from "../components/layout/UploadEmployeeExpensesLayout";
import Distributors from "../components/layout/Distributors";
import EditDistributorLayout from "../components/layout/EditDistributeLayout"
import KYCReport from "../components/layout/Reports/KYCReport";
import EditComapnyLayout from "../components/layout/CompanyMaster/EditComapnyLayout";
import ViewComapnyLayout from "../components/layout/CompanyMaster/ViewComapnyLayout";
import EditStockGroupLayout from '../components/layout/EditStockGroupLayout';
import EditStockCategaryLayout from "../components/layout/EditStockCategaryLayout";
import AssignTargetLayout from "../components/layout/BusinessDevelopment/AssignTargetLayout";
import TeamLayout from "../components/layout/BusinessDevelopment/TeamLayout";
import ViewSubTeamLayout from "../components/layout/BusinessDevelopment/ViewSubteamLayout";
import ViewAssignedTargets from "../pages/BusinessDevelopment/ViewAssignedTargets";
import CreateGodownLayout from "../components/layout/InventoryMaster/CreateGodownLayout";
import ViewGodownLayout from "../components/layout/InventoryMaster/ViewGodownList";
import CreateUnitLayout from "../components/layout/InventoryMaster/CreateUnitOfMeasureLayout";
import UnitLayout from "../components/layout/InventoryMaster/UnitOfMeasureList";
import ViewEmployeeTargets from "../pages/BusinessDevelopment/ViewEmployeeTargets";
import CreateStockItemLayout from "../components/layout/InventoryMaster/CreateStockItemLayout";
import ViewStockItemListLayout from "../components/layout/InventoryMaster/ViewStockItemListLayout";
import EditStockItemListLayout from "../components/layout/InventoryMaster/EditStockItemListLayout";
import EditVoucherLayout from "../components/layout/AccountingMasterLayout/EditVoucherLayout";
import ActivateVoucherLayout from "../components/layout/MiscActions/ActivateVoucherLayout";
import MaterialManufacturingLayout from "../components/layout/InventoryMaster/MatrialManufacturingLayout";
import StockTransferLayout from "../components/layout/InventoryMaster/StockTransferLayout";
import EmpMonthlySalaryLayout from "../components/layout/Reports/EmpMonthlySalaryLayout";
import CreateRetailerLayout from "../components/layout/MiscActions/CreateRetailerLayout";
import ViewRetailerLayout from "../components/layout/MiscActions/ViewRetailersLayout";
import PurchaseTxnMasterLayout from "../components/layout/TransactionMasterLayout/PurchaseLayout";
import EditLedgerLayout from "../components/layout/AccountingMasterLayout/EditLedgerLayout";
import PaymentTxnMasterLayout from "../components/layout/TransactionMasterLayout/PaymentLayout";
import PurchaseInvoice from "../pages/Reports/Invoice/PurchaseInvoice";
import PaymentInvoice from "../pages/Reports/Invoice/PaymentInvoice";
import SalesTxnMasterLayout from "../components/layout/TransactionMasterLayout/SalesLayout";
import ReceiptTxnMasterLayout from "../components/layout/TransactionMasterLayout/ReceiptLayout";
import CreditNoteTxnMasterLayout from "../components/layout/TransactionMasterLayout/CreditNoteLayout";
import DebitNoteTxnMasterLayout from "../components/layout/TransactionMasterLayout/DebitNoteLayout";
import ContraTxnMasterLayout from "../components/layout/TransactionMasterLayout/ContraLayout";
import JournalTxnMasterLayout from "../components/layout/TransactionMasterLayout/JournalLayout";
import DraftsTxnMasterLayout from "../components/layout/TransactionMasterLayout/DraftsLayout"; // NEW (transaction drafts)
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import TransactionApprovalLayout from "../components/layout/MiscActions/TransactionApprovalLayout";
import CreateSalesLayout from "../components/layout/TransactionMasterLayout/CreateSalesLayout";
import DashboardLayout from "../components/layout/DashboardLayout";
import VisitTargetAssignmentLayout from "../components/layout/BusinessDevelopment/AssignVisitTargetLayout";
import ProgressHistory from "../pages/BusinessDevelopment/VisitProgressHistory";
import OrderVoucherReceiptLayout from "../components/layout/ReceiptLayout";
import Receipt from "../components/layout/OrderVoucher/Receipt";
import CreditNoteApprovalLayout from "../components/layout/OrderVoucher/CreditNoteApprovalLayout";
import EmPaymentHoldLayout from "../components/layout/HRMaster/EmPaymentHoldLayout";
import TransactionDocuments from "../components/layout/MiscActions/TransactionDocuments";
import PurchaseApprovalLayout from "../components/layout/OrderVoucher/PurchaseApprovalLayout";
import PenaltyLayout from "../components/layout/MiscActions/PenalityLayout";
import HolidayCalendarLayout from "../components/layout/HRMaster/HolidayCalendarLayout";
import YearlyHolidayCalendarLayout from "../pages/HrMgmt/YearlyHolidayCalenderList";
import ViewDemoRequestLayout from "../pages/ProductDemo/ViewDemoRequest";
import CreateCropLayout from "../components/ProductDemo/Crop/CreateCropLayout";
import DemoResultsLayout from "../components/ProductDemo/DemoResultsLayout";
// Business Plan
import BpDashboard from "../pages/BusinessPlan/BpDashboard";
import BpPlanList from "../pages/BusinessPlan/BpPlanList";
import BpPlanDetail from "../pages/BusinessPlan/BpPlanDetail";
import BpAnalysis from "../pages/BusinessPlan/BpAnalysis";
import BpReports from "../pages/BusinessPlan/BpReports";
import BpSettings from "../pages/BusinessPlan/BpSettings";
import BpTargetSheets from "../pages/BusinessPlan/BpTargetSheets";
import BpTargetSheetView from "../pages/BusinessPlan/BpTargetSheetView";
// Advance Booking (ABS)
import AbsLayout from "../components/layout/AdvanceBooking/AbsLayout";
import AbsDashboard from "../pages/AdvanceBooking/AbsDashboard";
import AbsBookings from "../pages/AdvanceBooking/AbsBookings";
import AbsBookingDetail from "../pages/AdvanceBooking/AbsBookingDetail";
import AbsBookingPrint from "../pages/AdvanceBooking/AbsBookingPrint";
import AbsAllocation from "../pages/AdvanceBooking/AbsAllocation";
import AbsPayments from "../pages/AdvanceBooking/AbsPayments";
import AbsDispatches from "../pages/AdvanceBooking/AbsDispatches";
import AbsSettings from "../pages/AdvanceBooking/AbsSettings";
import AdrLayout from "../components/AdditionalDiscount/AdrLayout";
import AdrDashboard from "../pages/AdditionalDiscount/AdrDashboard";
import AdrRequestList from "../pages/AdditionalDiscount/AdrRequestList";
import AdrRequestForm from "../pages/AdditionalDiscount/AdrRequestForm";
import AdrRequestDetail from "../pages/AdditionalDiscount/AdrRequestDetail";
import AdrDecision from "../pages/AdditionalDiscount/AdrDecision";
import AdrPartyHistory from "../pages/AdditionalDiscount/AdrPartyHistory";
import AdrUtilization from "../pages/AdditionalDiscount/AdrUtilization";
import AdrReports from "../pages/AdditionalDiscount/AdrReports";
import AdrApprovalMatrix from "../pages/AdditionalDiscount/AdrApprovalMatrix";
import AdrSettings from "../pages/AdditionalDiscount/AdrSettings";
// NEW (Incentive Management, Release 1)
import IncLayout from "../components/layout/Incentives/IncLayout";
import IncentiveManagementPage from "../pages/IncentiveManagement/IncentiveManagementPage"; // NEW (Incentive Management, prototype match)
import DemoResultsList from "../pages/ProductDemo/DemoResultsList";
import DemoResultsView from "../pages/ProductDemo/DemoResultsView";
import ViewAllIndividualTargetsLayout from "../components/layout/BusinessDevelopment/ViewAllIndividualTragetslayout";
import AssignTaskToEmployeeLayout from "../components/layout/MiscActions/AssignTaskToEmployeeLayout";
import AssignAreaToEmployeeLayout from "../components/layout/MiscActions/AssignAreaLayout";
import ChatMonitorLayout from "../components/layout/MiscActions/ChatMonitorLayout";
import ChatLayout from "../components/layout/MiscActions/ChatLayout"; // NEW (Package B: CRM Chat)
import BeatLayout from "../components/layout/MiscActions/BeatHIstoryLayout";
import AssignPermissionsLayout from "../components/layout/HRMaster/AssignPermissionsLayout";
import PermissionGate from "../routes/PermissionGate";
import PermissionManagementLayout from "../components/layout/HRMaster/PermissionManagementLayout";
import LeaveRequestsLayout from "../components/layout/HRMaster/LeaveRequestsLayout";
import JobOpeningsLayout from "../components/layout/Careers/JobOpeningsLayout"; // NEW (careers)
import CandidateApplicationsLayout from "../components/layout/Careers/CandidateApplicationsLayout"; // NEW (careers)
import AgreementRequestsLayout from "../components/layout/DistributorLayout/AgreementRequestsLayout"; // NEW
import ApprovedDistributorsLayout from "../components/layout/DistributorLayout/ApprovedDistributorsLayout"; // NEW
import SubGroupsLayout from "../components/layout/AccountingMasterLayout/SubGroupsLayout";
import BusinessPlanLayout from "../components/layout/BusinessPlan/BusinessPlanLayout";


function App() {
  return (
    <Router>
      <ToastContainer />
      <PermissionGate>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<UserLogin />} />
        <Route path="/dashboard" element={<DashboardLayout />} />
        <Route path="/hr-mgmt/add-employee" element={<AddEmpLayout />} />
        <Route path="/hr-mgmt/change-password" element={<ChangePasswordLayout />} />
        <Route path="/hr-mgmt/assign-permissions/:userId" element={<AssignPermissionsLayout />} />
        <Route path="/hr-mgmt/permission-management" element={<PermissionManagementLayout />} />
        <Route path="/hr-mgmt/leave-requests" element={<LeaveRequestsLayout />} />
        <Route path="/hr-mgmt/careers/jobs" element={<JobOpeningsLayout />} />
        <Route path="/hr-mgmt/careers/applications" element={<CandidateApplicationsLayout />} />
        <Route path="/hr-mgmt/dept/add-department" element={<DepartmentLayout />} />
        <Route path="/hr-mgmt/roles/add-job-role" element={<JobRoleLayout />} />
        <Route path="/hr-mgmt/view-employee-list" element={<EmployeeListLayout />} />
        <Route path="/hr-mgmt/upload-emp-salary" element={<UploadSalarySlipLayout />} />
        <Route path="/hr-mgmt/emp-payment-hold" element={<EmPaymentHoldLayout />} />
        <Route path="/upload-documents" element={<UploadEmpDocumentsLayout />} />
        <Route path='/hr-mgmt/emp-salary-report' element={<EmployeeSalaryReportLayout />} />
        <Route path='/hr-mgmt/holiday-calendar' element={<HolidayCalendarLayout />} />
        <Route path='/hr-mgmt/yearly-holiday-calendar-list' element={<YearlyHolidayCalendarLayout />} />

        <Route path="/edit-employee-details/:empId" element={<EditEmployeePage />} />
        <Route path="/view-employee-details/:id" element={<ViewEmpDetailsLayout />} />
        <Route path="/generate-offer-letter/:id" element={<OfferLetterLayout />} />
        <Route path="/generate-agreement/:id" element={<AgreementLetterLayout />} />
        <Route path="/generate-joining-letter/:id" element={<JoiningLetterLayout />} />

        <Route path="/generate-agreement/:id" element={<AgreementLetterLayout />} />
        <Route path="/dashboard/profile/:empId" element={<ProfileLayout />} />
        <Route path="/approve-ip-user-list" element={<ApproveIpUserListLayout />} />

        <Route path='/accounting-master/create-group' element={<CreateGroupLayout />} />
        <Route path='/accounting-master/view-group' element={<ViewGroupLayout />} />
        <Route path='/accounting-master/sub-groups' element={<SubGroupsLayout />} />
        <Route path='/accounting-master/edit-group/:id' element={<CreateGroupLayout />} />
        <Route path='/accounting-master/create-ledger' element={<CreateLedgerLayout />} />
        <Route path='/distributor/distributorlist' element={<Distributors />} />
        <Route path='/distributor/distributorlist/edit-distributor/:id' element={<EditDistributorLayout />} />
        <Route path='/distributor/distributorlist/view-distributor/:id' element={<ViewDistributorLayout />} />
        <Route path='/distributor/onboarding-ledger' element={<ONBordingdistributoragreement />} />
        <Route path='/distributor/agreement-requests' element={<AgreementRequestsLayout />} />
        <Route path='/distributor/approved-distributors' element={<ApprovedDistributorsLayout />} />
        <Route path='/accounting-master/view-ledger' element={<ViewLedgerLayout />} />
        <Route path='/accounting-master/create-voucher' element={<CreateVoucherLayout />} />
        <Route path='/accounting-master/view-voucher' element={<ViewVoucherLayout />} />
        <Route path='/accounting-master/retail-assignment' element={<RetailerAssignmentLayout />} />
        <Route path="/accounting-master/edit-ledger-assignment" element={<EditLedgerAssignmentLayout />} />
        <Route path="/accounting-master/edit-voucher/:id" element={<EditVoucherLayout />} />
        <Route path="/accounting-master/edit-ledger/:id" element={<EditLedgerLayout />} />

        {/* print mgmt */}
        <Route path='/print/mgmt/shipping_lable_printer' element={<PrintShippingLablePrinterLayout />} />
        <Route path='/print/mgmt/truthful_labelprint' element={<PrintTruthfulLablePrintLayout />} />
        {/*  */}
        <Route path="/business-development/create-team" element={<CreateTeamLayout />} />
        <Route path="/business-development/edit-team/:id" element={<CreateTeamLayout />} />

        <Route path="/business-development/view-teams" element={<TeamLayout />} />
        <Route path="/business-development/view-subteams/:id" element={<ViewSubTeamLayout />} />

        <Route path="/business-development/create-sub-team" element={<CreateSubTeamLayout />} />
        <Route path="/business-development/assign-target" element={<AssignTargetLayout />} />
        <Route path="/business-development/assign-target-rsm" element={<AssignTargetRSMLayout />} />
        <Route path="/business-development/view-assigned-targets" element={<ViewAssignedTargets />} />
        <Route path="/business-development/view-employee-targets" element={<ViewEmployeeTargets />} />
        <Route path="/business-development/view-visit-target" element={<VisitTargetAssignmentLayout />} />
        <Route path="/business-development/visit-progress-history" element={<ProgressHistory />} />
        <Route path="/business-development/view-individual-target-list" element={<ViewAllIndividualTargetsLayout/>} />

        <Route path="/company-master/create-company" element={<CreateCompanyLayout />} />
        <Route path="/company-master/comapny-list" element={<CompanyListLayout />} />
        <Route path="/company-master/comapny-list/edit/:id" element={<EditComapnyLayout />} />
        <Route path="/company-master/comapny-list/view_comapny/:id" element={<ViewComapnyLayout />} />

        <Route path="/approve-ip-user-list" element={<ApproveIpUserListLayout />} />

        <Route path="/inventory/create-stock-group" element={<CreateStockGroupLayout />} />
        <Route path="/inventory/view-stock-group" element={<ViewStockGroupLayout />} />
        <Route path="/inventory/view-stock-group/edit/:id" element={<EditStockGroupLayout />} />
        <Route path="/inventory/create-stock-category" element={<CreateStockCategoryLayout />} />
        <Route path="/inventory/view-stock-category/edit/:id" element={<EditStockCategaryLayout />} />
        <Route path="/inventory/create-godown" element={<CreateGodownLayout />} />
        <Route path="/inventory/edit-godown/:id" element={<CreateGodownLayout />} />
        <Route path="/inventory/view-godown-list" element={<ViewGodownLayout />} />
        <Route path="/inventory/create-unitOfMeasure" element={<CreateUnitLayout />} />
        <Route path="/inventory/unit-list" element={<UnitLayout />} />
        <Route path="/inventory/create-stock-item" element={<CreateStockItemLayout />} />
        <Route path="/inventory/view-stock-item" element={<ViewStockItemListLayout />} />
        <Route path="/inventory/edit-stock-item/:id" element={<EditStockItemListLayout />} />
        <Route path="/inventory/material-manufacturing" element={<MaterialManufacturingLayout />} />
        <Route path="/inventory/stock-transfer" element={<StockTransferLayout />} />
        <Route path="/inventory/view-stock-category" element={<ViewStockCategoryLayout />} />

        <Route path="/order-vochor/payment" element={<PaymentLayout />} />
        <Route path="/order-vochor/purchase" element={<PurchaseLayout />} />
        <Route path="/order-voucher/sales/:approvalId" element={<SalesLayout />} />
        <Route path="/order-voucher/receipt/:approvalId" element={<OrderVoucherReceiptLayout />} />
        <Route path="/order-voucher/credit-note/:approvalId" element={<CreditNoteApprovalLayout />} />
        <Route path="/order-voucher/purchase/:approvalId" element={<PurchaseApprovalLayout />} />

        <Route path="/order-voucher/receipt-request" element={<Receipt />} />
        <Route path="/order-vochor/credit" element={<CreditLayout />} />
        <Route path="/order-vochor/debit" element={<DebitLayout />} />
        <Route path="/esign-success" element={<ESignSuccess />} />
        <Route path="/esign-error" element={<ESignError />} />

        <Route path="/order-voucher/create-sales" element={<CreateSalesLayout />} />

        {/* reports */}
        <Route path="/report/emp-attendance-report" element={<EmpAttendanceLayout />} />
        <Route path="/report/scheduling-alert-report" element={<SchedulingAlertsReportLayout />} />
        <Route path="/report/party-transaction-report" element={<PartyTransactionReportLayout />} />
        <Route path="/report/distributor-credit-report" element={<DistributorCreditReportLayout />} />{/* NEW (31 Dec 2026) */}
        <Route path="/report/aging-report" element={<AgingReportLayout />} />{/* NEW (31 Dec 2026, Package 9) */}
        <Route path="/report/team-ledgers" element={<TeamLedgersLayout />} />{/* NEW (31 Dec 2026, Package 9) */}
        <Route path="/report/get-emp-expense-report" element={<GetEmployeeExpenseReportLayout />} />
        <Route path="/report/party-ledger-report" element={<PartyLedgerReportLayout />} />
        <Route path="/report/credit-days-reminder-report" element={<CreditDaysReminderReportLayout />} />
        <Route path="/report/emp-balance-sheet" element={<EmployeeBalanceSheetLayout />} />
        <Route path="/report/interest-report" element={<InterestReportLayout />} />
        <Route path='/report/emp-salary-report' element={<EmployeeSalaryReportLayout />} />
        <Route path="/report/emp-monthly-salary-report" element={<EmpMonthlySalaryLayout />} />
        <Route path="/report/product-report" element={<ProductReportLayout />} />
        <Route path="/report/item-stock-report" element={<ItemStockReportLayout />} />
        <Route path="/report/emp-visit-report" element={<EmployeeVisitReportLayout />} />
        <Route path="/report/emp-distributor-details" element={<EmployeeDistributorLayout />} />
        <Route path="/report/supercash-bill-report" element={<SupercashBillReportLayout />} />
        <Route path="/report/psl-report" element={<PsLReportLayout />} />
        <Route path="/report/fright-report" element={<FrightReportLayout />} />
        <Route path="/report/transport-fright-report" element={<TransportFrightReportLayout />} />
        <Route path="/report/item-psl-report" element={<ItemPsLReportLayout />} />
        <Route path="/report/manufacturing-report" element={<ManufacturingReportLayout />} />
        <Route path="/report/stock-transfer-report" element={<StockTransferReportLayout />} />
        <Route path="/report/pending-collection-report" element={<PendingCollectionReportLayout />} />
        <Route path="/report/emp-performance-report" element={<EmpPerformanceReportLayout />} />
        <Route path="/report/track-employee" element={<TrackEmpLayout />} />
        <Route path="/hr-mgmt/upload-employee-expenses" element={<UploadEmployeeExpenses />} />
        <Route path="/report/emp-kyc-report" element={<KYCReport />} />

        <Route path="/misc/voucher-action" element={<ActivateVoucherLayout />} />
        <Route path="/misc/create-retailer" element={<CreateRetailerLayout />} />
        <Route path="/misc/view-retailers" element={<ViewRetailerLayout />} />
        <Route path="/misc/transaction-approval" element={<TransactionApprovalLayout />} />
        <Route path="/misc/transaction-documents" element={<TransactionDocuments />} />
        <Route path="/misc/emp-penalty" element={<PenaltyLayout />} />
        <Route path="/misc/assign-task-to-employee" element={<AssignTaskToEmployeeLayout/>}/>
        <Route path="/misc/assign-areas-to-employee" element={<AssignAreaToEmployeeLayout/>}/>
        <Route path="/misc/beatPlan" element={<BeatLayout/>}/>
        <Route path="/chat/monitor" element={<ChatMonitorLayout />} />
        <Route path="/chat" element={<ChatLayout />} /> {/* NEW (Package B: CRM Chat) */}

        <Route path="/transaction-master/purchase" element={<PurchaseTxnMasterLayout />} />
        <Route path="/transaction-master/payment" element={<PaymentTxnMasterLayout />} />
        <Route path="/transaction-master/sale" element={<SalesTxnMasterLayout />} />
        <Route path="/transaction-master/receipt" element={<ReceiptTxnMasterLayout />} />
        <Route path="/transaction-master/credit-note" element={<CreditNoteTxnMasterLayout />} />
        <Route path="/transaction-master/debit-note" element={<DebitNoteTxnMasterLayout />} />
        <Route path="/transaction-master/contra" element={<ContraTxnMasterLayout />} />
        <Route path="/transaction-master/journal" element={<JournalTxnMasterLayout />} />
        <Route path="/transaction-master/drafts" element={<DraftsTxnMasterLayout />} /> {/* NEW (transaction drafts) */}

        <Route path="/print/purchase/:id" element={<PurchaseInvoice />} />
        <Route path="/print/payment/:id" element={<PaymentInvoice />} />

        <Route path="/product-demo/view-demo-request/:id" element={<ViewDemoRequestLayout />} />
        <Route path="/product-demo/crop/create-crop" element={<CreateCropLayout />} />
        <Route
          path="/product-demo/demo-results"
          element={
            <DemoResultsLayout crumbs={[{ label: "Demo Results" }]}>
              <DemoResultsList />
            </DemoResultsLayout>
          }
        />
        <Route
          path="/product-demo/demo-results/:id"
          element={
            <DemoResultsLayout crumbs={[{ label: "Demo Results", to: "/product-demo/demo-results" }, { label: "View Results" }]}>
              <DemoResultsView />
            </DemoResultsLayout>
          }
        />

        {/* Business Plan */}
        <Route path="/business-plan" element={<Navigate to="/business-plan/dashboard" replace />} />
        <Route path="/business-plan/dashboard" element={<BusinessPlanLayout crumbs={[{ label: "Dashboard" }]}><BpDashboard /></BusinessPlanLayout>} />
        <Route path="/business-plan/plans" element={<BusinessPlanLayout crumbs={[{ label: "All Plans" }]}><BpPlanList /></BusinessPlanLayout>} />
        <Route path="/business-plan/plans/:id" element={<BusinessPlanLayout crumbs={[{ label: "All Plans", to: "/business-plan/plans" }, { label: "Plan Detail" }]}><BpPlanDetail /></BusinessPlanLayout>} />
        <Route path="/business-plan/analysis" element={<BusinessPlanLayout crumbs={[{ label: "Analysis" }]}><BpAnalysis /></BusinessPlanLayout>} />
        <Route path="/business-plan/reports" element={<BusinessPlanLayout crumbs={[{ label: "Reports" }]}><BpReports /></BusinessPlanLayout>} />
        <Route path="/business-plan/settings" element={<BusinessPlanLayout crumbs={[{ label: "Settings" }]}><BpSettings /></BusinessPlanLayout>} />
        <Route path="/business-plan/target-sheets" element={<BusinessPlanLayout crumbs={[{ label: "Employee Target Sheets" }]}><BpTargetSheets /></BusinessPlanLayout>} />
        <Route path="/business-plan/target-sheets/:id" element={<BusinessPlanLayout crumbs={[{ label: "Employee Target Sheets", to: "/business-plan/target-sheets" }, { label: "Sheet" }]}><BpTargetSheetView /></BusinessPlanLayout>} />

        {/* Advance Booking System */}
        <Route path="/advance-booking" element={<Navigate to="/advance-booking/dashboard" replace />} />
        <Route path="/advance-booking/dashboard" element={<AbsLayout crumbs={[{ label: "Dashboard" }]}><AbsDashboard /></AbsLayout>} />
        <Route path="/advance-booking/bookings" element={<AbsLayout crumbs={[{ label: "Bookings" }]}><AbsBookings /></AbsLayout>} />
        <Route path="/advance-booking/bookings/:id" element={<AbsLayout crumbs={[{ label: "Bookings", to: "/advance-booking/bookings" }, { label: "Booking" }]}><AbsBookingDetail /></AbsLayout>} />
        <Route path="/advance-booking/bookings/:id/print" element={<AbsBookingPrint />} />
        <Route path="/advance-booking/allocation" element={<AbsLayout crumbs={[{ label: "Stock Allocation" }]}><AbsAllocation /></AbsLayout>} />
        <Route path="/advance-booking/payments" element={<AbsLayout crumbs={[{ label: "Advance Payments" }]}><AbsPayments /></AbsLayout>} />
        <Route path="/advance-booking/dispatches" element={<AbsLayout crumbs={[{ label: "Dispatches" }]}><AbsDispatches /></AbsLayout>} />
        <Route path="/advance-booking/settings" element={<AbsLayout crumbs={[{ label: "Settings" }]}><AbsSettings /></AbsLayout>} />

        {/* Additional Discount */}
        <Route path="/additional-discount" element={<Navigate to="/additional-discount/dashboard" replace />} />
        <Route path="/additional-discount/dashboard" element={<AdrLayout crumbs={[{ label: "Dashboard" }]}><AdrDashboard /></AdrLayout>} />
        <Route path="/additional-discount/requests/new" element={<AdrLayout crumbs={[{ label: "New Request" }]}><AdrRequestForm /></AdrLayout>} />
        <Route path="/additional-discount/requests" element={<AdrLayout crumbs={[{ label: "All Requests" }]}><AdrRequestList view="all" /></AdrLayout>} />
        <Route path="/additional-discount/requests/:id" element={<AdrLayout crumbs={[{ label: "All Requests", to: "/additional-discount/requests" }, { label: "Request Detail" }]}><AdrRequestDetail /></AdrLayout>} />
        <Route path="/additional-discount/requests/:id/edit" element={<AdrLayout crumbs={[{ label: "My Requests", to: "/additional-discount/my-requests" }, { label: "Edit Request" }]}><AdrRequestForm /></AdrLayout>} />
        <Route path="/additional-discount/requests/:id/rsm-approval" element={<AdrLayout crumbs={[{ label: "Pending RSM Approvals", to: "/additional-discount/pending-rsm" }, { label: "RSM Approval" }]}><AdrDecision mode="rsm" /></AdrLayout>} />
        <Route path="/additional-discount/requests/:id/final-approval" element={<AdrLayout crumbs={[{ label: "Pending Final Approvals", to: "/additional-discount/pending-final" }, { label: "Final Approval" }]}><AdrDecision mode="final" /></AdrLayout>} />
        <Route path="/additional-discount/my-requests" element={<AdrLayout crumbs={[{ label: "My Requests" }]}><AdrRequestList view="mine" /></AdrLayout>} />
        <Route path="/additional-discount/pending-rsm" element={<AdrLayout crumbs={[{ label: "Pending RSM Approvals" }]}><AdrRequestList view="pending_rsm" /></AdrLayout>} />
        <Route path="/additional-discount/pending-final" element={<AdrLayout crumbs={[{ label: "Pending Final Approvals" }]}><AdrRequestList view="pending_final" /></AdrLayout>} />
        <Route path="/additional-discount/approved" element={<AdrLayout crumbs={[{ label: "Approved" }]}><AdrRequestList view="approved" /></AdrLayout>} />
        <Route path="/additional-discount/rejected" element={<AdrLayout crumbs={[{ label: "Rejected" }]}><AdrRequestList view="rejected" /></AdrLayout>} />
        <Route path="/additional-discount/expired" element={<AdrLayout crumbs={[{ label: "Expired" }]}><AdrRequestList view="expired" /></AdrLayout>} />
        <Route path="/additional-discount/clarifications" element={<AdrLayout crumbs={[{ label: "Clarifications" }]}><AdrRequestList view="clarification" /></AdrLayout>} />
        <Route path="/additional-discount/party-history" element={<AdrLayout crumbs={[{ label: "Party Discount History" }]}><AdrPartyHistory /></AdrLayout>} />
        <Route path="/additional-discount/utilization" element={<AdrLayout crumbs={[{ label: "Utilization" }]}><AdrUtilization /></AdrLayout>} />
        <Route path="/additional-discount/reports" element={<AdrLayout crumbs={[{ label: "Reports" }]}><AdrReports /></AdrLayout>} />
        <Route path="/additional-discount/approval-matrix" element={<AdrLayout crumbs={[{ label: "Approval Matrix" }]}><AdrApprovalMatrix /></AdrLayout>} />
        <Route path="/additional-discount/settings" element={<AdrLayout crumbs={[{ label: "Settings" }]}><AdrSettings /></AdrLayout>} />

        {/* Incentive Management: one page (the prototype's 23 tabs, ?tab=&month=). The old incentive
            screens were removed; their addresses redirect to the matching tab so old links still work. */}
        <Route path="/incentives" element={<Navigate to="/incentives/manage" replace />} />
        {[
          ["/incentives/my", "my"], ["/incentives/my/:id", "my"], ["/incentives/team", "team"],
          ["/incentives/approvals", "approval"], ["/incentives/dashboard", "dashboard"],
          ["/incentives/schemes", "active"], ["/incentives/schemes/new", "create"], ["/incentives/schemes/:id", "active"],
          ["/incentives/schemes/:id/edit", "active"], ["/incentives/calculations", "calculation"],
          ["/incentives/calculations/:id", "calculation"], ["/incentives/reports/unattributed-credit-notes", "reports"],
          ["/incentives/settings", "settings"], ["/incentives/audit", "audit"],
        ].map(([path, tab]) => <Route key={path} path={path} element={<Navigate to={`/incentives/manage?tab=${tab}`} replace />} />)}
        <Route path="/incentives/manage" element={<IncLayout crumbs={[{ label: "Incentive Management" }]}><IncentiveManagementPage /></IncLayout>} />
        {/* NEW (Incentives sidebar): one sidebar item per section -> /incentives/manage/<section> */}
        <Route path="/incentives/manage/:tab" element={<IncLayout crumbs={[{ label: "Incentive Management" }]}><IncentiveManagementPage /></IncLayout>} />

      </Routes>
      </PermissionGate>
    </Router>
  );
}

export default App;