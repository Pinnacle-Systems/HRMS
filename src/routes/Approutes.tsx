import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Suspense, lazy } from "react";
import type { ReactElement } from "react";
import { AuthProvider } from "../auth/AuthProvider";
import { useAuth } from "../auth/authContext";
import { getDefaultRoute, hasWorkspaceContext } from "../auth/authMapper";
import ProtectedRoute from "../auth/ProtectedRoute";
import Layout from "../components/Layout";
import { logger } from "../utils/logger";
import {
  getLeaveRouteGroupAllowedRoles,
  getLeaveRoutesByGroup,
  type LeaveRouteConfig,
  type LeaveRouteId,
} from "../pages/leave/leaveRoutes";
import { PERMISSIONS } from '../auth/Permissions.ts';
import BranchFiscalYearSelectPage from "../pages/auth/BranchFYSelect.tsx";
import WorkspaceGuard from "../auth/workSpaceGuard.tsx";
import type { AppRole, Permission } from "../auth/authTypes.ts";
import PayrollDashboard from "../pages/payroll/Payroll.tsx";
import BonusEntryPage from "../pages/payroll/payroll-adjustments/BonusEntry.tsx";
import ArrearsEntryPage from "../pages/payroll/payroll-adjustments/ArrearsEntry.tsx";
import SalaryRevisionList from "../pages/payroll/employee-management/SalaryRevisionList.tsx";
import CreateRevision from "../pages/payroll/employee-management/CreateRevision.tsx";
import RevisionDetails from "../pages/payroll/employee-management/RevisionDetails.tsx";
import EditRevision from "../pages/payroll/employee-management/EditRevision.tsx";
import SalaryHold from "../pages/payroll/payroll-adjustments/SalaryHold.tsx";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "../services/api/queryClient.ts";
import { ToastProvider } from "../pages/compliance/Toast.tsx";
import TicketingHome from "../pages/ticketing-system/TicketingHome.tsx";
import VisitorsPage from "../pages/visitor-management/visitorsPage.tsx";
import RoleAdminPage from "../pages/user-management/RoleAdminPage.tsx";

// Lazy imports (keeping your existing imports)
const Employees = lazy(() => import("../pages/employees/EmployeeManagement.tsx"));
const ForgotPassword = lazy(() => import("../pages/auth/forgot-password/ForgotPassword.tsx"));
const Home = lazy(() => import("../pages/home/Home.tsx"));
const EmployeeHome = lazy(() => import("../pages/home/EmployeeHome.tsx"));
const BIWorkspacePage = lazy(() => import("../pages/home/BiWorkspacePage.tsx"));
const ApplyLeavePage = lazy(() => import("../pages/leave/employee-components/ApplyLeavePage.tsx"));
const PermissionRequestPage = lazy(() => import("../pages/permission/PermissionRequestPage"));
const CompOffsPage = lazy(() => import("../pages/leave/employee-components/CompOffsPage.tsx"));
const HolidayCalendarPage = lazy(() => import("../pages/leave/employee-components/HolidayCalendarPage.tsx"));
const LeavePlaceholderPage = lazy(() => import("../pages/leave/LeavePlaceholderPage"));
const ManagerLeaveApprovalsPage = lazy(() => import("../pages/leave/manager-components/ManagerLeaveApprovalsPage.tsx"));
const MyLeaveDashboard = lazy(() => import("../pages/leave/employee-components/MyLeaveDashboard.tsx"));
const MyLeaveRequestsPage = lazy(() => import("../pages/leave/employee-components/MyLeaveRequestsPage.tsx"));
const UpcomingEventsPage = lazy(() => import("../pages/leave/hr-components/UpcomingEventsPage.tsx"));
const TeamCalendarPage = lazy(() => import("../pages/leave/manager-components/TeamCalendarPage.tsx"));
const TeamSummaryPage = lazy(() => import("../pages/leave/manager-components/TeamSummaryPage.tsx"));
const HrLeaveRequestsPage = lazy(() => import("../pages/leave/hr-components/HrLeaveRequestsPage.tsx"));
const HrLeaveBalancesPage = lazy(() => import("../pages/leave/hr-components/HrLeaveBalancesPage.tsx"));
const HrLeaveAdjustmentsPage = lazy(() => import("../pages/leave/hr-components/HrLeaveAdjustmentsPage.tsx"));
const HrLopReviewPage = lazy(() => import("../pages/leave/hr-components/HrLopReviewPage.tsx"));
const HrPayrollInputsPage = lazy(() => import("../pages/payroll/payroll-adjustments/HrPayrollInputsPage.tsx"));
const HrLeaveReportsPage = lazy(() => import("../pages/leave/hr-components/HrLeaveReportsPage.tsx"));
const AdminLeaveTypesPage = lazy(() => import("../pages/leave/admin-components/AdminLeaveTypesPage.tsx"));
const AdminLeavePoliciesPage = lazy(() => import("../pages/leave/admin-components/AdminLeavePoliciesPage.tsx"));
const AdminHolidayCalendarsPage = lazy(() => import("../pages/leave/admin-components/AdminHolidayCalendarsPage.tsx"));
const AdminWorkCalendarsPage = lazy(() => import("../pages/leave/admin-components/AdminWorkCalendarsPage.tsx"));
const AdminWorkflowsPage = lazy(() => import("../pages/leave/admin-components/AdminWorkflowsPage.tsx"));
const LeaveDelegationPage = lazy(() => import("../pages/leave/admin-components/LeaveDelegation.tsx"));
const Login = lazy(() => import("../pages/auth/login/Login.tsx"));
const Signup = lazy(() => import("../pages/auth/SignUp.tsx"));
const MfaPage = lazy(() => import("../pages/auth/MfaPage"));
const ResetPassword = lazy(() => import("../pages/auth/reset-password/ResetPassword.tsx"));
const Settings = lazy(() => import("../pages/settings/Settings.tsx"));
const TenantSelectPage = lazy(() => import("../pages/auth/TenantSelectPage"));
const UnauthorizedPage = lazy(() => import("../pages/UnauthorizedPage"));
const VerifyOTP = lazy(() => import("../pages/auth/verify-otp/otp.tsx"));
const PasswordConfig = lazy(() => import("../pages/settings/general/PasswordConfig.tsx"));
const ApprovalWorkflowSettings = lazy(() => import("../pages/settings/general/approval-workflow/ApprovalWorkflowHome.tsx"));
const CompanySettings = lazy(() => import("../pages/settings/general/CompanySettings.tsx"));
const Profile = lazy(() => import("../pages/my-profile/MyProfile.tsx"));
const BranchSettings = lazy(() => import("../pages/settings/general/BranchSettings.tsx"));
const DepartmentSettings = lazy(() => import("../pages/settings/employee/DepSettings.tsx"));
const CategoryItems = lazy(() => import("../pages/settings/employee/CategoryItems.tsx"));
const CategorySettings = lazy(() => import("../pages/settings/employee/OtherCategory.tsx"));
const EmployeeDetails = lazy(() => import("../pages/employees/EmployeeDetails.tsx"));
const OnBoardingProcess = lazy(() => import("../pages/settings/employee/onboarding-process/Onboard.tsx"));
const Documentation = lazy(() => import("../pages/documentation/DocFile.tsx"));
const ShiftSettings = lazy(() => import("../pages/attendance/shift-settings/ShiftSettings.tsx"));
const AttendanceReports = lazy(() => import("../pages/attendance/AttendanceReport.tsx"));
const PolicyDashboard = lazy(() => import("../pages/policies/PolicyDashboard"));
const CreatePolicy = lazy(() => import("../pages/policies/CreatePolicy"));
const EditPolicy = lazy(() => import("../pages/policies/EditPolicy"));
const PolicyDetails = lazy(() => import("../pages/policies/PolicyDetails"));
const PolicySimulator = lazy(() => import("../pages/policies/PolicySimulator"));
const PolicyReports = lazy(() => import("../pages/policies/PolicyReports"));
const AuditLogs = lazy(() => import("../pages/settings/general/AuditLogs.tsx"));
const AllowanceComponents = lazy(() => import("../pages/settings/policy/AllowanceComponents.tsx"));
const DeductionComponents = lazy(() => import("../pages/settings/policy/DeductionComponents.tsx"));
const ExpenseCategory = lazy(() => import("../pages/settings/policy/ExpenseCategory.tsx"));
const AttendanceOverview = lazy(() => import("../pages/attendance/attendance-overview/index.tsx"));
const AttendanceManagement = lazy(() => import("../pages/attendance/attendance-management/index.tsx"));
const AttendanceProcessing = lazy(() => import("../pages/attendance/attendance-processing/index.tsx"));
const AttendanceRecords = lazy(() => import("../pages/attendance/attendance-records/index.tsx"));
const MfaSetupPage = lazy(() => import("../pages/auth/MfaSetupPage.tsx"));
const PayrollRuns = lazy(() => import("../pages/payroll/payroll-processing/PayrollRuns.tsx"));
const GeneratePayroll = lazy(() => import("../pages/payroll/payroll-processing/GeneratePayroll.tsx"));
const PayrollDetails = lazy(() => import("../pages/payroll/operations/PayrollDetails.tsx"));
const EmployeePayslips = lazy(() => import("../pages/payroll/payroll-processing/EmployeePayslips.tsx"));
const EmployeePayslip = lazy(() => import("../pages/payroll/operations/EmployeePayslip.tsx"));
const EmployeeSalaryView = lazy(() => import("../pages/payroll/employee-management/EmployeeView.tsx"));
const SalaryComponentBuilder = lazy(() => import("../pages/payroll/configuration/SalaryCompBuider.tsx"));
const SalaryStructureTemplate = lazy(() => import("../pages/payroll/configuration/SalaryStructure.tsx"));
const AssignSalaryStructure = lazy(() => import("../pages/payroll/configuration/AssignSalary.tsx"));
const DeductionConfiguration = lazy(() => import("../pages/payroll/configuration/Deductions.tsx"));
const PayrollPeriodConfig = lazy(() => import("../pages/payroll/configuration/PayrollPeriod.tsx"));
const LoanAdvanceRequestPage = lazy(() => import("../pages/payroll/advanced-feature/LoanAdvanceRequestPage.tsx"));
const StatutoryCompliance = lazy(() => import("../pages/payroll/advanced-feature/StatutoryCompliance.tsx"));
const BankAdvice = lazy(() => import("../pages/payroll/advanced-feature/BankAdvice.tsx"));
const PayrollSettings = lazy(() => import("../pages/settings/payroll/PayrollSettings.tsx"));
const PayrollReports = lazy(() => import("../pages/payroll/advanced-feature/PayrollReports.tsx"));
const PayrollAudit = lazy(() => import("../pages/payroll/advanced-feature/PayrolAudit.tsx"));
const EmployeePortal = lazy(() => import("../pages/payroll/advanced-feature/EmployeePortal.tsx"));
const SubscriptionBillingPage = lazy(() => import("../pages/subscription/SubscriptionBillingPage"));
const MusterSettings = lazy(() => import("../pages/settings/attendance/MusterSettings.tsx"));
// const CreateRevision = lazy(() => import("../pages/payroll/operations/CreateRevision.tsx"));
const IncrementLetter = lazy(() => import("../pages/payroll/operations/IncrementLetter.tsx"));
const RevisionTemplates = lazy(() => import("../pages/payroll/configuration/RevisionTemplates.tsx"));
const SalaryHistory = lazy(() => import("../pages/payroll/advanced-feature/SalaryHistory.tsx"));
const AllReportsPage = lazy(() => import("../pages/reports/ReportsPage.tsx"));
const ComplianceShell = lazy(() => import("../pages/compliance/ComplianceShell.tsx"));
const InsuranceDashboardPage = lazy(() => import("../pages/insurance/InsuranceDashboardPage.tsx"));
const InsuranceListPage = lazy(() => import("../pages/insurance/InsuranceListPage.tsx"));
const InsuranceFormPage = lazy(() => import("../pages/insurance/InsuranceFormPage.tsx"));
const InsurancePlaceholderPage = lazy(() => import("../pages/insurance/InsurancePlaceholderPage.tsx"));
const CoveragePageConfigPage = lazy(() => import("../pages/insurance/CoveragePageConfigPage.tsx"));
const CoverageMasterPage = lazy(() => import("../pages/insurance/CoverageMasterPage.tsx"));
const CoverageCategoryMasterPage = lazy(() => import("../pages/insurance/CoverageCategoryMasterPage.tsx"));
const VehicleMasterPage = lazy(() => import("../pages/insurance/vehicle-master/VehicleMasterPage.tsx"));
const MachineMasterPage = lazy(() => import("../pages/insurance/machine-master/MachineMasterPage.tsx"));
const PropertyMasterPage = lazy(() => import("../pages/insurance/property-master/PropertyMasterPage.tsx"));
const VehicleMasterRedirect = lazy(() => import("../pages/insurance/VehicleMasterRedirect.tsx"));
const ItemMasterRedirect = lazy(() =>
  import("../pages/insurance/VehicleMasterRedirect.tsx").then((m) => ({ default: m.ItemMasterRedirect })),
);
// const FuelTokenSystem = lazy(() => import("../pages/modules/FuelTokenSystem.tsx"));
// const GatePass = lazy(() => import("../pages/modules/GatePass.tsx"));
// const Canteen = lazy(() => import("../pages/modules/Canteen.tsx"));
// const VisitorManagement = lazy(() => import("../pages/modules/VisitorManagement.tsx"));
// const HostelManagement = lazy(() => import("../pages/modules/HostelManagement.tsx"));
// const HostelStorePos = lazy(() => import("../pages/modules/HostelStorePos.tsx"));

// ============================================================================
// ROUTE CONFIGURATION - Single Source of Truth
// ============================================================================

/**
 * Route configuration object that defines all protected routes with their
 * required roles and permissions. This is the single source of truth for
 * route protection.
 */
interface RouteConfig {
  path: string;
  element: ReactElement;
  allowedRoles?: AppRole[];
  requiredPermissions?: Permission[];
  permissionMode?: 'all' | 'any';
  requiresWorkspace?: boolean;
}

const routeConfigs: RouteConfig[] = [
  {
    path: "subscription-billing",
    element: <SubscriptionBillingPage />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  // ===================== BASIC ACCESS ROUTES =====================
  // Routes accessible to all authenticated users with basic permissions
  {
    path: "home",
    element: <Home />,
    allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiredPermissions: [PERMISSIONS.PROFILE_READ],
    requiresWorkspace: true,
  },
  {
    path: "bi-workspace/:tab?/:subtab?",
    element: <BIWorkspacePage />,
    allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiredPermissions: [PERMISSIONS.REPORT_READ],
    requiresWorkspace: true,
  },
  {
    path: "profile/:tab?",
    element: <Profile />,
    allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiredPermissions: [PERMISSIONS.PROFILE_READ],
    requiresWorkspace: true,
  },
  {
    path: "documentation",
    element: <Documentation />,
    allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiredPermissions: [PERMISSIONS.PROFILE_READ],
    requiresWorkspace: true,
  },
  {
    path: "my-info",
    element: <EmployeeDetails />,
    allowedRoles: ["HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiredPermissions: [PERMISSIONS.EMPLOYEE_READ],
    requiresWorkspace: true,
  },
  {
    path: "onboarding-process/:tab?",
    element: <OnBoardingProcess />,
    allowedRoles: ["HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiredPermissions: [PERMISSIONS.EMPLOYEE_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "payroll/loan-advance-request/:tab?",
    element: <LoanAdvanceRequestPage />,
    allowedRoles: ["HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiredPermissions: [PERMISSIONS.PAYROLL_READ],
    requiresWorkspace: true,
  },
  {
    path: "my-portal",
    element: <EmployeePortal />,
    allowedRoles: ["HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiredPermissions: [PERMISSIONS.PAYROLL_READ],
    requiresWorkspace: true,
  },

  // ===================== EMPLOYEE MANAGEMENT =====================
  {
    path: "user-management/:tab?",
    element: <RoleAdminPage />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.USER_MANAGE],
    requiresWorkspace: true,
  },
  {
    path: "employees",
    element: <Employees />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.EMPLOYEE_READ],
    requiresWorkspace: true,
  },
  {
    path: "employees/:id/:tab?",
    element: <EmployeeDetails />,
    allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiredPermissions: [PERMISSIONS.EMPLOYEE_READ],
    requiresWorkspace: true,
  },

  // ===================== POLICY MANAGEMENT =====================
  {
    path: "policies",
    element: <PolicyDashboard />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.POLICY_READ],
    requiresWorkspace: true,
  },
  {
    path: "policies/create",
    element: <CreatePolicy />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.POLICY_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "policies/:id/:tab?",
    element: <PolicyDetails />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.POLICY_READ],
    requiresWorkspace: true,
  },
  {
    path: "policies/:id/edit/:tab?",
    element: <EditPolicy />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.POLICY_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "policies/simulator",
    element: <PolicySimulator />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.POLICY_READ],
    requiresWorkspace: true,
  },
  {
    path: "policies/reports",
    element: <PolicyReports />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.POLICY_READ, PERMISSIONS.REPORT_READ],
    requiresWorkspace: true,
  },

  // ===================== ATTENDANCE MANAGEMENT =====================
  {
    path: "attendance/shifts/:tab?",
    element: <ShiftSettings />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.ATTENDANCE_READ, PERMISSIONS.SETTINGS_READ],
    requiresWorkspace: true,
  },
  {
    path: "attendance/overview/:tab?",
    element: <AttendanceOverview />,
    allowedRoles: ["ADMIN", "HR", "MANAGER"],
    requiredPermissions: [PERMISSIONS.ATTENDANCE_READ],
    requiresWorkspace: true,
  },
  {
    path: "attendance/management/:tab?",
    element: <AttendanceManagement />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.ATTENDANCE_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "attendance/process/:tab?",
    element: <AttendanceProcessing />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.ATTENDANCE_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "attendance/records/:tab?",
    element: <AttendanceRecords />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.ATTENDANCE_READ],
    requiresWorkspace: true,
  },
  {
    path: "attendance/my-attendance",
    element: <AttendanceRecords selfOnly />,
    allowedRoles: ["HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiredPermissions: [PERMISSIONS.PROFILE_READ],
    requiresWorkspace: true,
  },
  {
    path: "attendance/reports",
    element: <AttendanceReports />,
    allowedRoles: ["ADMIN", "HR", "MANAGER"],
    requiredPermissions: [PERMISSIONS.ATTENDANCE_READ, PERMISSIONS.REPORT_READ],
    requiresWorkspace: true,
  },

  // ===================== PAYROLL - READ ACCESS =====================
  {
    path: "payroll",
    element: <PayrollDashboard />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_READ],
    requiresWorkspace: true,
  },
  {
    path: "payroll/runs",
    element: <PayrollRuns />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_READ],
    requiresWorkspace: true,
  },
  {
    path: "payroll/inputs",
    element: <HrPayrollInputsPage />,
    allowedRoles: ["ADMIN", "HR"],
    requiresWorkspace: true,
  },
  {
    path: "leaves/hr/payroll-inputs",
    element: <Navigate to="/payroll/inputs" replace />,
    allowedRoles: ["ADMIN", "HR"],
    requiresWorkspace: true,
  },
  {
    path: "payroll/payslips",
    element: <EmployeePayslips />,
    allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiredPermissions: [PERMISSIONS.PAYROLL_READ],
    requiresWorkspace: true,
  },
  {
    path: "payroll/payslips/:empId/:period",
    element: <EmployeePayslip />,
    allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiredPermissions: [PERMISSIONS.PAYROLL_READ],
    requiresWorkspace: true,
  },
  {
    path: "payroll/employee-salary/:tab?",
    element: <EmployeeSalaryView />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_READ],
    requiresWorkspace: true,
  },
  {
    path: "payroll/runs/:id/:tab?",
    element: <PayrollDetails />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_READ],
    requiresWorkspace: true,
  },

  // ===================== PAYROLL - WRITE ACCESS =====================
  {
    path: "payroll/generate",
    element: <GeneratePayroll />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "payroll/bonuses",
    element: <BonusEntryPage />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "payroll/arrears",
    element: <ArrearsEntryPage />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "payroll/salary-holds",
    element: <SalaryHold />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "payroll/components",
    element: <SalaryComponentBuilder />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "payroll/structures/:tab?",
    element: <SalaryStructureTemplate />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "payroll/assign/:tab?",
    element: <AssignSalaryStructure />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "payroll/deductions/:tab?",
    element: <DeductionConfiguration />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "payroll/periods",
    element: <PayrollPeriodConfig />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "payroll/compliance",
    element: <StatutoryCompliance />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "payroll/bank-advice",
    element: <BankAdvice />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "payroll/reports",
    element: <PayrollReports />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE, PERMISSIONS.REPORT_READ],
    requiresWorkspace: true,
  },
  {
    path: "payroll/audit",
    element: <PayrollAudit />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE, PERMISSIONS.REPORT_READ],
    requiresWorkspace: true,
  },
  {
    path: "payroll/employee-portal/:tab?",
    element: <EmployeePortal />,
    allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE],
    requiresWorkspace: true,
  },

  // ===================== SALARY REVISION =====================
  {
    path: "payroll/revision",
    element: <SalaryRevisionList />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_READ],
    requiresWorkspace: true,
  },
  {
    path: "payroll/revision/create",
    element: <CreateRevision />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "payroll/revision/templates",
    element: <RevisionTemplates />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "payroll/revision/:id/:tab?",
    element: <RevisionDetails />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_READ],
    requiresWorkspace: true,
  },
  {
    path: "payroll/revision/edit/:id",
    element: <EditRevision />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_WRITE],
    requiresWorkspace: true,
  },
  {
    path: "payroll/revision/:id/letter/:employeeId",
    element: <IncrementLetter />,
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [PERMISSIONS.PAYROLL_READ],
    requiresWorkspace: true,
  },
  {
    path: "payroll/employee-salary-history/:id",
    element: <SalaryHistory />,
    allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiredPermissions: [PERMISSIONS.PAYROLL_READ],
    requiresWorkspace: true,
  },

  // ===================== ROLE-SPECIFIC DASHBOARDS =====================
  {
    path: "admin/dashboard",
    element: <Home />,
    allowedRoles: ["ADMIN"],
    requiredPermissions: [PERMISSIONS.REPORT_READ],
    requiresWorkspace: true,
  },
  {
    path: "hr/dashboard",
    element: <Home />,
    allowedRoles: ["HR"],
    requiredPermissions: [PERMISSIONS.REPORT_READ],
    requiresWorkspace: true,
  },
  {
    path: "manager/dashboard",
    element: <Home />,
    allowedRoles: ["MANAGER"],
    requiredPermissions: [PERMISSIONS.REPORT_READ],
    requiresWorkspace: true,
  },
  {
    path: "employee/dashboard",
    element: <EmployeeHome />,
    allowedRoles: ["EMPLOYEE", "ESS"],
    requiredPermissions: [PERMISSIONS.PROFILE_READ],
    requiresWorkspace: true,
  },
  // ===================== COMPLIANCE =====================
  {
    path: "reports",
    element: <AllReportsPage />,
    allowedRoles: ["ADMIN", "HR", "MANAGER"],
    requiresWorkspace: true,
  },
  {
    path: "compliance/:tab?",
    element: <ComplianceShell />,
    allowedRoles: ["ADMIN", "HR", "MANAGER"],
    requiredPermissions: [PERMISSIONS.PAYROLL_READ],
    requiresWorkspace: true,
  },

  // ===================== EXTRA MODULES =====================
  {
    path: "insurance",
    element: <InsuranceDashboardPage />,
    allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/insurance",
    element: <InsuranceListPage />,
    allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/add",
    element: <InsuranceFormPage />,
    allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/edit/:id",
    element: <InsuranceFormPage />,
    allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/vehicle-master",
    element: <VehicleMasterPage />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/transaction",
    element: <InsurancePlaceholderPage title="Transaction" />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/vehicle-type",
    element: <VehicleMasterRedirect master="vehicleType" />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/vehicle-category",
    element: <VehicleMasterRedirect master="vehicleCategory" />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/fuel-type",
    element: <VehicleMasterRedirect master="fuelType" />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/vehicle-ownership-type",
    element: <VehicleMasterRedirect master="ownershipType" />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/owner-type",
    element: <VehicleMasterRedirect master="ownerType" />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/property-type",
    element: <ItemMasterRedirect master="propertyType" />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/property-category",
    element: <ItemMasterRedirect master="propertyCategory" />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/property-usage",
    element: <ItemMasterRedirect master="propertyUsage" />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/machine-group",
    element: <ItemMasterRedirect master="machineGroup" />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/manufacturer",
    element: <ItemMasterRedirect master="manufacturer" />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/supplier",
    element: <ItemMasterRedirect master="supplier" />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/machine-category",
    element: <ItemMasterRedirect master="machineCategory" />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/capacity-unit",
    element: <ItemMasterRedirect master="capacityUnit" />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/machine-type",
    element: <ItemMasterRedirect master="machineType" />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/insurance-type",
    element: <VehicleMasterRedirect master="insuranceType" />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/coverage",
    element: <CoverageMasterPage />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/coverage-group",
    element: <CoverageCategoryMasterPage />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/machine-master",
    element: <MachineMasterPage />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/building-master",
    element: <PropertyMasterPage />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  {
    path: "insurance/insurance-configuration",
    element: <CoveragePageConfigPage />,
    allowedRoles: ["ADMIN"],
    requiresWorkspace: true,
  },
  // {
  //   path: "fuel-tokens",
  //   element: <FuelTokenSystem />,
  //   allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
  //   requiresWorkspace: true,
  // },
  // {
  //   path: "gate-pass",
  //   element: <GatePass />,
  //   allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
  //   requiresWorkspace: true,
  // },
  // {
  //   path: "canteen",
  //   element: <Canteen />,
  //   allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
  //   requiresWorkspace: true,
  // },
  {
    path: "visitor-management",
    element: <VisitorsPage />,
    allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
    requiresWorkspace: true,
  },
  // {
  //   path: "hostel",
  //   element: <HostelManagement />,
  //   allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
  //   requiresWorkspace: true,
  // },
  // {
  //   path: "hostel-store-pos",
  //   element: <HostelStorePos />,
  //   allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
  //   requiresWorkspace: true,
  // },
  {
    path: "ticketing-system",
    element: <TicketingHome />,
    allowedRoles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
    // requiredPermissions: [PERMISSIONS.PROFILE_READ],
    requiresWorkspace: true,
  },
];

// ============================================================================
// LEAVE ROUTE CONFIGURATION
// ============================================================================

const leaveRouteElements: Partial<Record<LeaveRouteId, ReactElement>> = {
  myDashboard: <MyLeaveDashboard />,
  apply: <ApplyLeavePage />,
  myRequests: <MyLeaveRequestsPage />,
  permissionRequests: <PermissionRequestPage />,
  hrUpcomingEvents: <UpcomingEventsPage />,
  holidayCalendar: <HolidayCalendarPage />,
  compOffs: <CompOffsPage />,
  managerApprovals: <ManagerLeaveApprovalsPage />,
  teamCalendar: <TeamCalendarPage />,
  teamSummary: <TeamSummaryPage />,
  hrRequests: <HrLeaveRequestsPage />,
  hrBalances: <HrLeaveBalancesPage />,
  hrAdjustments: <HrLeaveAdjustmentsPage />,
  hrLopReview: <HrLopReviewPage />,
  hrReports: <HrLeaveReportsPage />,
  adminLeaveTypes: <AdminLeaveTypesPage />,
  adminPolicies: <AdminLeavePoliciesPage />,
  adminHolidayCalendars: <AdminHolidayCalendarsPage />,
  adminWorkCalendars: <AdminWorkCalendarsPage />,
  adminWorkflows: <AdminWorkflowsPage />,
  delegation: <LeaveDelegationPage />,
};

function getLeaveRouteElement(route: LeaveRouteConfig) {
  return leaveRouteElements[route.id] ?? <LeavePlaceholderPage route={route} />;
}

// ============================================================================
// ROOT REDIRECT COMPONENT
// ============================================================================

function RootRedirect() {
  const { session, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 text-sm text-gray-500">
        Loading...
      </div>
    );
  }

  let redirectTo = "/login";
  if (session) {
    if (hasWorkspaceContext(session)) {
      redirectTo = getDefaultRoute(session.user);
    } else {
      redirectTo = "/branch-fiscal-year";
    }
  }

  logger.info("Root redirect resolved", {
    redirectTo,
    isAuthenticated: Boolean(session),
    userId: session?.user.userId,
    roles: session?.user.roles,
  });

  return <Navigate to={redirectTo} replace />;
}

// ============================================================================
// HELPER FUNCTION: Create Protected Route with Config
// ============================================================================

/**
 * Creates a protected route element with the specified configuration
 */
function createProtectedRouteElement(
  element: ReactElement,
  allowedRoles?: AppRole[],
  requiredPermissions?: Permission[],
  permissionMode: 'all' | 'any' = 'any'
): ReactElement {
  return (
    <ProtectedRoute
      allowedRoles={allowedRoles}
      requiredPermissions={requiredPermissions}
      permissionMode={permissionMode}
    >
      {element}
    </ProtectedRoute>
  );
}

// ============================================================================
// MAIN ROUTES COMPONENT
// ============================================================================

function AppRoutesContent() {
  const employeeLeaveRoutes = getLeaveRoutesByGroup("employee");
  const managerLeaveRoutes = getLeaveRoutesByGroup("manager");
  const hrLeaveRoutes = getLeaveRoutesByGroup("hr");
  const adminLeaveRoutes = getLeaveRoutesByGroup("admin");

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center bg-gray-50 text-sm text-gray-500">
              Loading...
            </div>
          }>
            <Routes>
              {/* ===================== PUBLIC ROUTES ===================== */}
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/verify-otp" element={<VerifyOTP />} />
              <Route path="/mfa" element={<MfaPage />} />
              <Route path="/mfa-setup" element={<MfaSetupPage />} />
              <Route path="/select-tenant" element={<TenantSelectPage />} />
              <Route path="/branch-fiscal-year" element={<BranchFiscalYearSelectPage />} />
              <Route path="/unauthorized" element={<UnauthorizedPage />} />
              <Route path="/" element={<RootRedirect />} />

              {/* ===================== PROTECTED ROUTES ===================== */}
              <Route element={<ProtectedRoute />}>
                <Route element={<Layout />}>
                  <Route element={<WorkspaceGuard />}>
                    {/* 
                  ============================================================
                  LEAVE ROUTES - Employee
                  ============================================================
                */}
                    <Route
                      element={
                        <ProtectedRoute
                          allowedRoles={getLeaveRouteGroupAllowedRoles("employee")}
                        />
                      }
                    >
                      {employeeLeaveRoutes.map((route) => (
                        <Route
                          key={route.path}
                          path={route.path.replace(/^\//, "")}
                          element={getLeaveRouteElement(route)}
                        />
                      ))}
                    </Route>

                    {/* 
                  ============================================================
                  LEAVE ROUTES - Manager
                  ============================================================
                */}
                    <Route
                      element={
                        <ProtectedRoute
                          allowedRoles={getLeaveRouteGroupAllowedRoles("manager")}
                        />
                      }
                    >
                      {managerLeaveRoutes.map((route) => (
                        <Route
                          key={route.path}
                          path={route.path.replace(/^\//, "")}
                          element={getLeaveRouteElement(route)}
                        />
                      ))}
                    </Route>

                    {/* 
                  ============================================================
                  LEAVE ROUTES - HR
                  ============================================================
                */}
                    <Route
                      element={
                        <ProtectedRoute
                          allowedRoles={getLeaveRouteGroupAllowedRoles("hr")}
                        />
                      }
                    >
                      {hrLeaveRoutes.map((route) => (
                        <Route
                          key={route.path}
                          path={`${route.path.replace(/^\//, "")}${route.id === "hrReports" ? "/:tab?" : ""}`}
                          element={getLeaveRouteElement(route)}
                        />
                      ))}
                    </Route>

                    {/* 
                  ============================================================
                  LEAVE ROUTES - Admin
                  ============================================================
                */}
                    <Route
                      element={
                        <ProtectedRoute
                          allowedRoles={getLeaveRouteGroupAllowedRoles("admin")}
                        />
                      }
                    >
                      {adminLeaveRoutes.map((route) => (
                        <Route
                          key={route.path}
                          path={route.path.replace(/^\//, "")}
                          element={getLeaveRouteElement(route)}
                        />
                      ))}
                    </Route>

                    {/* 
                  ============================================================
                  DYNAMIC ROUTES - Based on Configuration
                  ============================================================
                */}
                    {routeConfigs.map((config) => (
                      <Route
                        key={config.path}
                        path={config.path}
                        element={
                          config.requiresWorkspace ? (
                            <ProtectedRoute
                              allowedRoles={config.allowedRoles}
                              requiredPermissions={config.requiredPermissions}
                              permissionMode={config.permissionMode || 'any'}
                            >
                              {config.element}
                            </ProtectedRoute>
                          ) : (
                            createProtectedRouteElement(
                              config.element,
                              config.allowedRoles,
                              config.requiredPermissions,
                              config.permissionMode || 'any'
                            )
                          )
                        }
                      />
                    ))}

                    {/* 
                  ============================================================
                  SETTINGS ROUTES - Nested Route
                  ============================================================
                */}
                    <Route
                      element={
                        <ProtectedRoute
                          allowedRoles={["ADMIN", "HR"]}
                          requiredPermissions={[PERMISSIONS.SETTINGS_READ]}
                        />
                      }
                    >
                      <Route path="settings" element={<Settings />}>
                        {/* General Settings - Admin Only with WRITE access */}
                        <Route
                          element={
                            <ProtectedRoute
                              allowedRoles={["ADMIN"]}
                              requiredPermissions={[PERMISSIONS.SETTINGS_WRITE]}
                            />
                          }
                        >
                          <Route path="general/company-settings" element={<CompanySettings />} />
                          <Route path="general/branch-settings" element={<BranchSettings />} />
                          <Route path="general/shift-settings" element={<ShiftSettings />} />
                          <Route path="general/password-config" element={<PasswordConfig />} />
                          <Route path="general/approval-workflow" element={<ApprovalWorkflowSettings />} />
                        </Route>

                        {/* Audit Logs - Admin, HR, Manager with REPORT_READ */}
                        <Route
                          element={
                            <ProtectedRoute
                              allowedRoles={["ADMIN", "HR", "MANAGER"]}
                              requiredPermissions={[PERMISSIONS.REPORT_READ]}
                            />
                          }
                        >
                          <Route path="general/audit-logs" element={<AuditLogs />} />
                        </Route>

                        {/* Employee Settings - Admin & HR with EMPLOYEE_WRITE */}
                        <Route
                          element={
                            <ProtectedRoute
                              allowedRoles={["ADMIN", "HR"]}
                              requiredPermissions={[PERMISSIONS.EMPLOYEE_WRITE]}
                            />
                          }
                        >
                          <Route path="employee/onboarding-process/:tab?" element={<OnBoardingProcess />} />
                          <Route path="employee/department-settings" element={<DepartmentSettings />} />
                          <Route path="employee/category-settings" element={<CategorySettings />} />
                          <Route path="employee/category-items/:categoryId/:categoryName" element={<CategoryItems />} />
                        </Route>

                        {/* Policy Settings - Admin & HR with POLICY_WRITE */}
                        <Route
                          element={
                            <ProtectedRoute
                              allowedRoles={["ADMIN", "HR"]}
                              requiredPermissions={[PERMISSIONS.POLICY_WRITE]}
                            />
                          }
                        >
                          <Route path="policy/allowance-components" element={<AllowanceComponents />} />
                          <Route path="policy/deduction-components" element={<DeductionComponents />} />
                          <Route path="policy/expense-category" element={<ExpenseCategory />} />
                        </Route>

                        {/* Payroll Settings - Admin Only with PAYROLL_WRITE & SETTINGS_WRITE */}
                        <Route
                          element={
                            <ProtectedRoute
                              allowedRoles={["ADMIN"]}
                              requiredPermissions={[PERMISSIONS.PAYROLL_WRITE, PERMISSIONS.SETTINGS_WRITE]}
                              permissionMode="all"
                            />
                          }
                        >
                          <Route path="payroll/payroll-settings" element={<PayrollSettings />} />
                          <Route path="payroll/payroll-settings/:tab" element={<PayrollSettings />} />
                        </Route>

                        {/* Attendance Settings - Admin & HR with ATTENDANCE_WRITE */}
                        <Route
                          element={
                            <ProtectedRoute
                              allowedRoles={["ADMIN", "HR"]}
                              requiredPermissions={[PERMISSIONS.ATTENDANCE_WRITE]}
                            />
                          }
                        >
                          <Route path="attendance/muster-settings" element={<MusterSettings />} />
                        </Route>

                        <Route index element={<CompanySettings />} />
                      </Route>
                    </Route>

                    <Route
                      path="permission-requests"
                      element={<Navigate to="/leaves/permission-requests" replace />}
                    />

                    {/* Leave redirect */}
                    <Route
                      path="leave"
                      element={<Navigate to="/leaves/my-dashboard" replace />}
                    />
                  </Route>

                  {/* Catch-all route */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

// ============================================================================
// EXPORT
// ============================================================================

export default function AppRoutes() {
  return (
    <AuthProvider>
      <AppRoutesContent />
    </AuthProvider>
  );
}