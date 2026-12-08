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
import PayrollDashboard from "../pages/payroll/payroll.tsx";
import EditRevision from "../pages/payroll/Operations/EditRevision.tsx";

// Lazy imports (keeping your existing imports)
const Employees = lazy(() => import("../pages/employees/employeeManagement"));
const ForgotPassword = lazy(() => import("../pages/auth/ForgotPassword/ForgotPassword"));
const Home = lazy(() => import("../pages/home/home"));
const EmployeeHome = lazy(() => import("../pages/home/employeeHome"));
const BIWorkspacePage = lazy(() => import("../pages/home/BiWorkspacePage.tsx"));
const ApplyLeavePage = lazy(() => import("../pages/leave/EmployeeComponents/ApplyLeavePage"));
const PermissionRequestPage = lazy(() => import("../pages/permission/PermissionRequestPage"));
const CompOffsPage = lazy(() => import("../pages/leave/EmployeeComponents/CompOffsPage"));
const HolidayCalendarPage = lazy(() => import("../pages/leave/EmployeeComponents/HolidayCalendarPage"));
const LeavePlaceholderPage = lazy(() => import("../pages/leave/LeavePlaceholderPage"));
const ManagerLeaveApprovalsPage = lazy(() => import("../pages/leave/ManagerComponents/ManagerLeaveApprovalsPage"));
const MyLeaveDashboard = lazy(() => import("../pages/leave/EmployeeComponents/MyLeaveDashboard"));
const MyLeaveRequestsPage = lazy(() => import("../pages/leave/EmployeeComponents/MyLeaveRequestsPage"));
const UpcomingEventsPage = lazy(() => import("../pages/leave/HrComponents/UpcomingEventsPage"));
const TeamCalendarPage = lazy(() => import("../pages/leave/ManagerComponents/TeamCalendarPage"));
const TeamSummaryPage = lazy(() => import("../pages/leave/ManagerComponents/TeamSummaryPage"));
const HrLeaveRequestsPage = lazy(() => import("../pages/leave//HrComponents/HrLeaveRequestsPage"));
const HrLeaveBalancesPage = lazy(() => import("../pages/leave/HrComponents/HrLeaveBalancesPage"));
const HrLeaveAdjustmentsPage = lazy(() => import("../pages/leave/HrComponents/HrLeaveAdjustmentsPage"));
const HrLopReviewPage = lazy(() => import("../pages/leave/HrComponents/HrLopReviewPage"));
const HrPayrollInputsPage = lazy(() => import("../pages/payroll/Operations/HrPayrollInputsPage"));
const HrLeaveReportsPage = lazy(() => import("../pages/leave/HrComponents/HrLeaveReportsPage"));
const AdminLeaveTypesPage = lazy(() => import("../pages/leave/AdminComponents/AdminLeaveTypesPage"));
const AdminLeavePoliciesPage = lazy(() => import("../pages/leave/AdminComponents/AdminLeavePoliciesPage"));
const AdminHolidayCalendarsPage = lazy(() => import("../pages/leave/AdminComponents/AdminHolidayCalendarsPage"));
const AdminWorkCalendarsPage = lazy(() => import("../pages/leave/AdminComponents/AdminWorkCalendarsPage"));
const AdminWorkflowsPage = lazy(() => import("../pages/leave/AdminComponents/AdminWorkflowsPage"));
const Login = lazy(() => import("../pages/auth/Login/Login"));
const Signup = lazy(() => import("../pages/auth/signUp.tsx"));
const MfaPage = lazy(() => import("../pages/auth/MfaPage"));
const ResetPassword = lazy(() => import("../pages/auth/ResetPassword/ResetPassword"));
const Settings = lazy(() => import("../pages/settings/settings"));
const TenantSelectPage = lazy(() => import("../pages/auth/TenantSelectPage"));
const UnauthorizedPage = lazy(() => import("../pages/UnauthorizedPage"));
const VerifyOTP = lazy(() => import("../pages/auth/VerifyOTP/otp"));
const PasswordConfig = lazy(() => import("../pages/settings/general/passwordConfig"));
const ApprovalWorkflowSettings = lazy(() => import("../pages/settings/general/approvalWorkflow/approvalWorkflowHome"));
const CompanySettings = lazy(() => import("../pages/settings/general/companySettings"));
const Profile = lazy(() => import("../pages/myProfile/myprofile"));
const BranchSettings = lazy(() => import("../pages/settings/general/branchSettings"));
const DepartmentSettings = lazy(() => import("../pages/settings/employee/depSettings"));
const CategoryItems = lazy(() => import("../pages/settings/employee/categoryItems"));
const CategorySettings = lazy(() => import("../pages/settings/employee/otherCategory"));
const EmployeeDetails = lazy(() => import("../pages/employees/employeeDetails"));
const OnBoardingProcess = lazy(() => import("../pages/settings/employee/onBoardingProcess/onboard"));
const Documentation = lazy(() => import("../pages/Documentation/doc.tsx"));
const ShiftSettings = lazy(() => import("../pages/attendance/shiftSettings/shiftSettings"));
const AttendanceReports = lazy(() => import("../pages/attendance/attendanceReport"));
const PolicyDashboard = lazy(() => import("../pages/policies/PolicyDashboard"));
const CreatePolicy = lazy(() => import("../pages/policies/CreatePolicy"));
const EditPolicy = lazy(() => import("../pages/policies/EditPolicy"));
const PolicyDetails = lazy(() => import("../pages/policies/PolicyDetails"));
const PolicySimulator = lazy(() => import("../pages/policies/PolicySimulator"));
const PolicyReports = lazy(() => import("../pages/policies/PolicyReports"));
const AuditLogs = lazy(() => import("../pages/settings/general/auditLogs"));
const AllowanceComponents = lazy(() => import("../pages/settings/policy/allowanceComponents"));
const DeductionComponents = lazy(() => import("../pages/settings/policy/deductionComponents"));
const ExpenseCategory = lazy(() => import("../pages/settings/policy/expenseCategory"));
const AttendanceOverview = lazy(() => import("../pages/attendance/attendanceOverview"));
const AttendanceManagement = lazy(() => import("../pages/attendance/attendanceManagement"));
const AttendanceProcessing = lazy(() => import("../pages/attendance/attendanceProcessing"));
const AttendanceRecords = lazy(() => import("../pages/attendance/attendanceRecords"));
const MfaSetupPage = lazy(() => import("../pages/auth/MfaSetupPage.tsx"));
const PayrollRuns = lazy(() => import("../pages/payroll/Operations/PayrollRuns.tsx"));
const GeneratePayroll = lazy(() => import("../pages/payroll/Operations/GeneratePayroll"));
const PayrollDetails = lazy(() => import("../pages/payroll/Operations/PayrollDetails.tsx"));
const EmployeePayslips = lazy(() => import("../pages/payroll/Operations/EmployeePayslips.tsx"));
const EmployeePayslip = lazy(() => import("../pages/payroll/Operations/EmployeePayslip.tsx"));
const EmployeeSalaryView = lazy(() => import("../pages/payroll/Operations/EmployeeView.tsx"));
const SalaryComponentBuilder = lazy(() => import("../pages/payroll/Configuration/SalaryCompBuider.tsx"));
const SalaryStructureTemplate = lazy(() => import("../pages/payroll/Configuration/SalaryStructure.tsx"));
const AssignSalaryStructure = lazy(() => import("../pages/payroll/Configuration/AssignSalary.tsx"));
const DeductionConfiguration = lazy(() => import("../pages/payroll/Configuration/Deductions.tsx"));
const PayrollPeriodConfig = lazy(() => import("../pages/payroll/Configuration/PayrollPeriod.tsx"));
const LoanAdvanceRequestPage = lazy(() => import("../pages/payroll/AdvancedFeature/LoanAdvanceRequestPage.tsx"));
const StatutoryCompliance = lazy(() => import("../pages/payroll/AdvancedFeature/StatutoryCompliance.tsx"));
const BankAdvice = lazy(() => import("../pages/payroll/AdvancedFeature/BankAdvice.tsx"));
const PayrollSettings = lazy(() => import("../pages/settings/payroll/payrollSettings.tsx"));
const PayrollReports = lazy(() => import("../pages/payroll/AdvancedFeature/PayrollReports.tsx"));
const PayrollAudit = lazy(() => import("../pages/payroll/AdvancedFeature/PayrolAudit.tsx"));
const EmployeePortal = lazy(() => import("../pages/payroll/AdvancedFeature/EmployeePortal"));
const SubscriptionBillingPage = lazy(() => import("../pages/subscription/SubscriptionBillingPage"));
const UserManagement = lazy(() => import("../pages/userManagement/userMangement"));
const MusterSettings = lazy(() => import("../pages/settings/attendance/musterSettings.tsx"));
const SalaryRevisionList = lazy(() => import("../pages/payroll/Operations/SalaryRevisionList"));
const CreateRevision = lazy(() => import("../pages/payroll/Operations/CreateRevision"));
const RevisionDetails = lazy(() => import("../pages/payroll/Operations/RevisionDetails"));
const IncrementLetter = lazy(() => import("../pages/payroll/Operations/IncrementLetter"));
const RevisionTemplates = lazy(() => import("../pages/payroll/Configuration/RevisionTemplates"));
const SalaryHistory = lazy(() => import("../pages/payroll/AdvancedFeature/SalaryHistory"));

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
    element: <UserManagement />,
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

  // ===================== LEAVE ROUTES (Handled separately) =====================
  // Leave routes are dynamic and handled below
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