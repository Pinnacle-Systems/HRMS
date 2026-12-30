import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import CssBaseline from "@mui/material/CssBaseline";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Toolbar from "@mui/material/Toolbar";
import Avatar from "@mui/material/Avatar";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Divider from "@mui/material/Divider";
import Badge from "@mui/material/Badge";
import Tooltip from "@mui/material/Tooltip";
import Popover from "@mui/material/Popover";

import MenuIcon from "@mui/icons-material/Menu";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import AttachMoneyOutlinedIcon from "@mui/icons-material/AttachMoneyOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import NotificationsNoneOutlinedIcon from "@mui/icons-material/NotificationsNoneOutlined";
import Person4OutlinedIcon from "@mui/icons-material/Person4Outlined";
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined";
import ContrastOutlinedIcon from "@mui/icons-material/ContrastOutlined";
import HelpOutlineTwoTone from "@mui/icons-material/HelpOutlineTwoTone";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import { useAuth } from "../auth/authContext";
import { clearPageHistories } from "../auth/authSession";
import GlobalSearch from "./GlobalSearch";
import {
  canShowNavItem,
  getDefaultRoute,
  getWorkspaceLabel,
} from "../auth/authMapper";
import type { NavItem } from "../auth/authTypes";
import { buildAccessModules, canAccessPath, isAccessDriven } from "../auth/accessConfig";
import { buildEssMenu, isEssPath, isEssUser } from "../auth/essAccess";
import { getModuleIcon } from "./moduleIcons";
import logo from "../assets/logo.jpg";
import {
  CloseOutlined,
  DarkModeOutlined,
  HistoryOutlined as HistoryOutlinedIcon,
  LightModeOutlined,
  PolicyOutlined,
  PowerSettingsNewOutlined,
  SearchOutlined,
  TrackChangesOutlined,
  ReceiptOutlined,
  WorkOutlineOutlined,
  CategoryOutlined,
  AccountBalanceOutlined,
  AttachMoney,
  PercentOutlined,
  CalendarTodayOutlined,
  AssignmentIndOutlined,
  Verified,
  AssessmentOutlined,
  ViewQuiltOutlined,
  HubOutlined,
  AccountCircleOutlined,
  HowToRegOutlined,
  GroupOutlined,
  RequestQuoteOutlined,
  RuleOutlined,
  RequestPageOutlined,
  LockOutlined,
  CardGiftcardOutlined,
  PostAddOutlined,
  VerifiedUserOutlined,
  AppsOutlined,
  RouteOutlined,
  SummarizeOutlined,
} from "@mui/icons-material";
import Collapse from "@mui/material/Collapse";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import { useThemeApp } from "../context/themeContext";
import { Chip, MenuList, Typography } from "@mui/material";
import { companyService } from "../services/modules/company";
import {
  notificationsService,
  type PendingApprovalNotification,
} from "../services/modules/notifications";
import { hasPermission, PAYROLL_PERMISSIONS } from "../const";
import { PERMISSIONS } from "../auth/Permissions";
import { PasswordExpiryAlert } from "./PasswordExpiryAlert";
import { SubscriptionExpiryAlert } from "./SubscriptionExpiryAlert";
import GuidedTour from "./GuidedTour";
import MasterMenu from "./MasterMenu";
import { formatDate } from "../utils/dateFormatter";
import React from "react";
import type { EventData } from "react-joyride";
import dotBgWhite from "../assets/dotBgWhite.jpeg";
import { useLayoutMode } from "../context/LayoutModeContext";
import TopNavBar from "../components/TopNavbar";
import SwapHorizOutlined from "@mui/icons-material/SwapHorizOutlined";

const drawerWidth = 200;

const guidedTourStorageKey = "hrms-guided-tour-completed";

interface PreviousPage {
  path: string;
  label: string;
}

const getFallbackRouteLabel = (path: string) => {
  const segment = path.split("/").filter(Boolean).pop() || "Home";
  return segment
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
};

const tabRouteLabels: Record<string, Record<string, string>> = {
  "attendance/overview": {
    summary: "Summary",
    "on-leave": "On Leave Today",
    holidays: "Holidays",
  },
  "attendance/records": {
    "daily-register": "Daily Register",
    detailed: "Detailed View",
    "muster-register": "Muster Register",
    "employee-view": "Employee View",
  },
  "attendance/management": {
    corrections: "Corrections",
    "remote-checkins": "Remote Check-ins",
    overtime: "Overtime",
    lop: "LOP",
    biometric: "Device Integration",
    "offline-sync": "Offline Sync",
  },
  "attendance/process": {
    run: "Process Attendance",
    finalisation: "Period Finalisation",
  },
  "attendance/shifts": {
    list: "Shift List",
    rotation: "Shift Rotation",
    roster: "Shift Roster",
    schedule: "Shift Schedule",
    "swap-requests": "Swap Requests",
  },
  profile: {
    info: "Profile Info",
    "login-history": "Login History",
  },
  "user-management": {
    "role-mapping": "Role Mapping",
    configurations: "Configurations",
    permissions: "Permission Settings",
  },
  "bi-workspace": {
    reports: "Reports",
    "query-engine": "Query Engine",
    exports: "Exports",
    datasets: "Datasets",
    builder: "Builder",
    "query-sets": "Query Sets",
    widgets: "Widgets",
    filters: "Filters",
  },
  "payroll/loan-advance-request": {
    "all-requests": "All Requests",
    pending: "Pending",
    approved: "Approved",
    rejected: "Rejected",
  },
  "payroll/employee-salary": {
    "current-structure": "Current Structure",
    "payroll-history": "Payroll History",
    "loans-advances": "Loans & Advances",
    "tax-summary": "Tax Summary",
    "salary-history": "View Salary History",
  },
  "payroll/employee-portal": {
    employees: "Employee List",
    "self-service": "Self-Service Features",
    payslips: "Employee Payslips",
    "tax-summary": "Tax Summary",
  },
  "payroll/runs": {
    breakdown: "Employee Breakdown",
    earnings: "Earnings",
    deductions: "Deductions",
    taxes: "Taxes",
    summary: "Summary",
    history: "Approval History",
  },
  "payroll/revision": {
    summary: "Summary",
    employees: "Employee Revisions",
    components: "Component Breakdown",
  },
  "payroll/structures": {
    list: "My Structures",
    create: "Create Structure",
  },
  "payroll/assign": {
    list: "Assign Salary",
    breakdown: "Detailed Breakdown",
  },
  "payroll/deductions": {
    active: "Active Deductions",
    all: "All Deductions",
  },
  "payroll/salary-holds": {
    active: "Active Holds",
    released: "Released",
    all: "All Holds",
  },
  "policies/details": {
    overview: "Overview",
    versions: "Versions",
    assignments: "Assignments",
    "audit-log": "Audit Log",
  },
  "policies/edit": {
    overview: "Overview",
    versions: "Version History",
    assignments: "Assignments",
  },
  "leaves/hr/reports": {
    overview: "Overview",
    usage: "Usage",
    pending: "Pending",
    lop: "LOP",
    balance: "Balance",
    "comp-off": "Comp Off",
    snapshot: "Snapshot",
  },
};

const getTabRouteLabel = (pathname: string, search: string, isAdmin: boolean) => {
  const segments = pathname.split("/").filter(Boolean);
  let routeKey: string | undefined;
  let tab: string | null = null;

  if (segments[0] === "attendance" && segments.length <= 3) {
    routeKey = segments.slice(0, 2).join("/");
    tab = segments[2] ?? null;
  } else if (segments[0] === "profile" || segments[0] === "user-management") {
    routeKey = segments[0];
    tab = segments[1] ?? null;
  } else if (
    segments[0] === "onboarding-process" ||
    (segments[0] === "settings" &&
      segments[1] === "employee" &&
      segments[2] === "onboarding-process")
  ) {
    const oldTab = new URLSearchParams(search).get("tab");
    tab =
      segments[segments.length - 1] === "onboarding-process"
        ? oldTab
        : segments[segments.length - 1];
    routeKey = "onboarding-process";
  } else if (segments[0] === "bi-workspace") {
    routeKey = "bi-workspace";
    tab =
      segments[1] === "builder" ? segments[2] ?? "builder" : segments[1] ?? null;
  } else if (segments[0] === "my-portal" && isAdmin) {
    routeKey = "payroll/employee-portal";
    tab = "employees";
  } else if (segments[0] === "payroll") {
    if (
      segments[1] === "loan-advance-request" ||
      segments[1] === "employee-salary" ||
      segments[1] === "employee-portal" ||
      segments[1] === "structures" ||
      segments[1] === "assign" ||
      segments[1] === "deductions" ||
      segments[1] === "salary-holds"
    ) {
      routeKey = segments.slice(0, 2).join("/");
      tab = segments[2] ?? null;
    } else if (segments[1] === "runs" && segments.length >= 3) {
      routeKey = "payroll/runs";
      tab = segments[3] ?? null;
    } else if (
      segments[1] === "revision" &&
      segments.length >= 3 &&
      segments.length <= 4
    ) {
      routeKey = "payroll/revision";
      tab = segments[3];
    }
  } else if (segments[0] === "policies" && segments.length >= 2) {
    if (segments[2] === "edit") {
      routeKey = "policies/edit";
      tab = segments[3] ?? null;
    } else if (!["create", "simulator", "reports"].includes(segments[1])) {
      routeKey = "policies/details";
      tab = segments[2] ?? null;
    }
  } else if (segments[0] === "employees" && segments.length >= 2) {
    routeKey = "employees";
    tab = segments[2] ?? null;
  } else if (
    segments[0] === "leaves" &&
    segments[1] === "hr" &&
    segments[2] === "reports"
  ) {
    routeKey = "leaves/hr/reports";
    tab = segments[3] ?? null;
  } else if (segments[0] === "insurance") {
    if (segments[1] === "add") return "Add Coverage";
    if (segments[1] === "edit") return "Edit Coverage";
    if (!segments[1]) return "Insurance Dashboard";
    if (segments[1] === "insurance") return "Document Management";
    return "Insurance";
  }

  if (routeKey === "onboarding-process") {
    const onboardingTabs: Record<string, string> = {
      checklist: "Checklist Builder",
      assign: "Assign Onboarding",
      progress: "Progress Tracking",
      documents: "Documents",
      myonboarding: "My Onboarding",
    };
    const onboardingTab = tab ?? (isAdmin ? "checklist" : "myonboarding");
    return onboardingTabs[onboardingTab] ?? null;
  }

  if (routeKey === "employees") {
    const employeeTabs: Record<string, string> = {
      "personal-info": "Personal Info",
      addresses: "Addresses",
      qualifications: "Qualifications",
      "employee-details": "Employee Details",
      "training-details": "Training Details",
      "previous-employment": "Previous Employment",
      identification: "Identification Details",
      "family-details": "Family Details",
      nominations: "Nominations",
      attachments: "Attachments",
      "salary-breakdown": "Salary Breakdown",
      policies: "Policies",
    };
    return employeeTabs[tab ?? "personal-info"] ?? null;
  }

  if (routeKey && tabRouteLabels[routeKey]) {
    if (routeKey === "attendance/records" && !tab) {
      tab =
        new URLSearchParams(search).get("tab") === "detailed"
          ? "detailed"
          : "daily-register";
    }
    const defaultTab: Record<string, string> = {
      "attendance/overview": "summary",
      "attendance/records": "daily-register",
      "attendance/management": "corrections",
      "attendance/process": "run",
      "attendance/shifts": "list",
      profile: "info",
      "user-management": "role-mapping",
      "payroll/loan-advance-request": "all-requests",
      "payroll/employee-salary": "current-structure",
      "payroll/employee-portal": "employees",
      "payroll/runs": "breakdown",
      "payroll/revision": "summary",
      "payroll/structures": "list",
      "payroll/assign": "list",
      "payroll/deductions": "active",
      "payroll/salary-holds": "active",
      "policies/details": "overview",
      "policies/edit": "overview",
      "leaves/hr/reports": "overview",
    };
    const label = tabRouteLabels[routeKey][tab ?? defaultTab[routeKey]];
    if (label) return label;
  }

  return null;
};

export default function Layout() {
  const [open, setOpen] = useState(false);
  const [tourKey, setTourKey] = useState(0);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [settingsAnchorEl, setSettingsAnchorEl] = useState<null | HTMLElement>(
    null,
  );
  const { mode, toggleMode } = useThemeApp();
  const navigate = useNavigate();
  const location = useLocation();
  const { session, logout } = useAuth();
  // const { session, hasPermission, hasAnyPermission, hasAllPermissions,logout } = useAuth();
  const user = session?.user;
  const userPermissions = user?.permissions || [];
  // Remembered per user, so skipping survives logout without hiding the tour
  // from the next person on the same browser.
  const userTourStorageKey = `${guidedTourStorageKey}:${user?.userId || "guest"}`;
  const [tourRun, setTourRun] = useState(
    () =>
      localStorage.getItem(guidedTourStorageKey) !== "true" &&
      localStorage.getItem(userTourStorageKey) !== "true",
  );
  const pageHistoryStorageKey = `hrms-page-history-${user?.userId || "guest"}`;

  const { layoutMode, toggleLayoutMode } = useLayoutMode();
  const isSidebar = layoutMode === "sidebar";

  // Refs used to coordinate logout vs. history persistence
  const closingPagePathRef = useRef<string | null>(null);
  const loggingOutRef = useRef(false);

  const [pageHistory, setPageHistory] = useState<PreviousPage[]>(() => {
    try {
      const storedPages = localStorage.getItem(pageHistoryStorageKey);
      const parsedPages = storedPages ? JSON.parse(storedPages) : [];
      return Array.isArray(parsedPages) ? parsedPages : [];
    } catch {
      return [];
    }
  });

  const [attendanceOpen, setAttendanceOpen] = useState(
    location.pathname.startsWith("/attendance"),
  );
  const [policyOpen, setPolicyOpen] = useState(
    location.pathname.startsWith("/policies"),
  );
  const [leaveOpen, setLeaveOpen] = useState(
    location.pathname.startsWith("/leaves"),
  );
  const [payrollOpen, setPayrollOpen] = useState(
    location.pathname.startsWith("/payroll"),
  );

  // Payroll section collapse states
  const [payrollProcessingOpen, setPayrollProcessingOpen] = useState(false);
  const [payrollAdjustmentsOpen, setPayrollAdjustmentsOpen] = useState(false);
  const [payrollEmployeeManagementOpen, setPayrollEmployeeManagementOpen] =
    useState(false);
  const [payrollConfigOpen, setPayrollConfigOpen] = useState(false);
  const [payrollAdvancedOpen, setPayrollAdvancedOpen] = useState(false);

  const [notificationAnchorEl, setNotificationAnchorEl] =
    useState<null | HTMLElement>(null);
  const [notifications, setNotifications] = useState<
    PendingApprovalNotification[]
  >([]);
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [companyInfo, setCompanyInfo] = useState<Partial<any>>({});

  const handleDrawerToggle = () => {
    setOpen(!open);
  };

  const handleTourComplete = (data: EventData) => {
    if (data.status === "finished" || data.status === "skipped") {
      localStorage.setItem(userTourStorageKey, "true");
      setTourRun(false);
    }
  };

  const startGuidedTour = () => {
    setTourKey((currentKey) => currentKey + 1);
    setTourRun(true);
  };

  const handleProfileMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleProfileMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = async () => {
    handleProfileMenuClose();
    loggingOutRef.current = true;
    setPageHistory([]);
    closingPagePathRef.current = null;
    try {
      await logout();
    } catch {
    } finally {
      clearPageHistories();
      try {
        // Move a dismissal saved by the older, browser-wide flag to this user.
        if (localStorage.getItem(guidedTourStorageKey) === "true") {
          localStorage.setItem(userTourStorageKey, "true");
          localStorage.removeItem(guidedTourStorageKey);
        }
      } catch {
        /* noop */
      }
      navigate("/login", { replace: true });
      setTimeout(() => {
        loggingOutRef.current = false;
      }, 0);
    }
  };

  const handleConMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setSettingsAnchorEl(event.currentTarget);
  };

  const handleSettingsMenuClose = () => {
    setSettingsAnchorEl(null);
  };

  const handleMyProfile = async () => {
    handleProfileMenuClose();
    navigate("/profile");
  };

  const handleNotificationClick = (event: React.MouseEvent<HTMLElement>) => {
    setNotificationAnchorEl(event.currentTarget);
    fetchNotifications();
  };

  const handleNotificationClose = () => {
    setNotificationAnchorEl(null);
  };

  const fetchNotifications = useCallback(async () => {
    const params = {
      userId: user?.userId,
      tenantId: user?.tenantId,
    };

    try {
      setIsLoadingNotifications(true);
      const [approvalsResult, countResult] = await Promise.allSettled([
        notificationsService.getPendingApprovals(params),
        notificationsService.getPendingApprovalsCount(params),
      ]);

      if (approvalsResult.status === "fulfilled") {
        const items = approvalsResult.value?.data?.items;
        setNotifications(Array.isArray(items) ? items : []);
      } else {
        console.error(
          "Error fetching pending approvals:",
          approvalsResult.reason,
        );
      }

      if (countResult.status === "fulfilled") {
        const total = countResult.value?.data?.total;
        setPendingApprovalCount(typeof total === "number" ? total : 0);
      } else {
        console.error(
          "Error fetching pending approval count:",
          countResult.reason,
        );
      }
    } catch (error) {
      console.error("Error fetching pending approvals:", error);
    } finally {
      setIsLoadingNotifications(false);
    }
  }, [user?.tenantId, user?.userId]);

  const handleNotificationItemClick = (
    notification: PendingApprovalNotification,
  ) => {
    if (notification.actionPath) {
      navigate(notification.actionPath);
    }
    handleNotificationClose();
  };

  const formatNotificationTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (Number.isNaN(date.getTime())) return "Recently";
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return formatDate(date);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "p" || e.key === "P")) {
        e.preventDefault();
        setSearchOpen(true);
      }
      if ((e.metaKey || e.ctrlKey) && (e.key === "d" || e.key === "D")) {
        e.preventDefault();
        toggleMode();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (layoutMode === "topbar") setOpen(false);
  }, [layoutMode]);

  // ─── PAYROLL MENU GROUPS ───────────────────────────────────────────────

  const payrollDashboard = [
    {
      text: "Dashboard",
      path: "/payroll",
      icon: <DashboardOutlinedIcon className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.DASHBOARD,
    },
  ];

  const payrollProcessing = [
    {
      text: "Payroll Runs",
      path: "/payroll/runs",
      icon: <ReceiptOutlined className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.RUNS,
    },
    {
      text: "Generate Payroll",
      path: "/payroll/generate",
      icon: <WorkOutlineOutlined className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.GENERATE,
    },
    {
      text: "Employee Payslips",
      path: "/payroll/payslips",
      icon: <AssignmentIndOutlined className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.PAYSLIPS,
    },
  ];

  const payrollAdjustments = [
    {
      text: "Payroll Inputs",
      path: "/payroll/inputs",
      icon: <RequestQuoteOutlined className="!w-4" />,
      permissions: [],
    },
    {
      text: "Bonus Entry",
      path: "/payroll/bonuses",
      icon: <CardGiftcardOutlined className="!w-4" />,
      permissions: [],
    },
    {
      text: "Arrear Entry",
      path: "/payroll/arrears",
      icon: <PostAddOutlined className="!w-4" />,
      permissions: [],
    },
    {
      text: "Salary Holds",
      path: "/payroll/salary-holds",
      icon: <LockOutlined className="!w-4" />,
      permissions: [],
    },
  ];

  const payrollEmployeeManagement = [
    {
      text: "Employee View",
      path: "/payroll/employee-salary",
      icon: <Person4OutlinedIcon className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.EMPLOYEE_VIEW,
    },
    {
      text: "Salary Revision",
      path: "/payroll/revision",
      icon: <TrackChangesOutlined className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.RUNS,
    },
  ];

  const payrollConfiguration = [
    {
      text: "Salary Components",
      path: "/payroll/components",
      icon: <CategoryOutlined className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.COMPONENTS,
    },
    {
      text: "Salary Structure",
      path: "/payroll/structures",
      icon: <AccountBalanceOutlined className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.STRUCTURES,
    },
    {
      text: "Assign Salary",
      path: "/payroll/assign",
      icon: <AttachMoney className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.ASSIGN,
    },
    {
      text: "Deductions",
      path: "/payroll/deductions",
      icon: <PercentOutlined className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.DEDUCTIONS,
    },
    {
      text: "Payroll Periods",
      path: "/payroll/periods",
      icon: <CalendarTodayOutlined className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.PERIODS,
    },
    {
      text: "Revision Templates",
      path: "/payroll/revision/templates",
      icon: <RuleOutlined className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.STRUCTURES,
    },
  ];

  const payrollAdvanced = [
    {
      text: "Loan/Advance Request",
      path: "/payroll/loan-advance-request",
      icon: <RequestPageOutlined className="!w-4" />,
      // permissions: PAYROLL_PERMISSIONS.LOAN_ADVANCE,
      permissions: []
    },
    {
      text: "Statutory Compliance",
      path: "/payroll/compliance",
      icon: <Verified className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.STATUTORY,
    },
    {
      text: "Bank Advice",
      path: "/payroll/bank-advice",
      icon: <AccountBalanceOutlined className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.BANK_ADVICE,
    },
    {
      text: "Payroll Reports",
      path: "/payroll/reports",
      icon: <AssessmentOutlined className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.REPORTS,
    },
    {
      text: "Audit Logs",
      path: "/payroll/audit",
      icon: <HistoryOutlinedIcon className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.AUDIT,
    },
    {
      text: "Employee Portal",
      path: "/payroll/employee-portal",
      icon: <ViewQuiltOutlined className="!w-4" />,
      permissions: PAYROLL_PERMISSIONS.PORTAL,
    },
  ];

  // ─── FILTERED ARRAYS ───────────────────────────────────────────────────

  const filteredPayrollDashboard = payrollDashboard.filter((item) =>
    hasPermission(userPermissions, item.permissions),
  );

  const filteredPayrollProcessing = payrollProcessing.filter((item) =>
    hasPermission(userPermissions, item.permissions),
  );

  const filteredPayrollAdjustments = payrollAdjustments.filter((item) =>
    hasPermission(userPermissions, item.permissions),
  );

  const filteredPayrollEmployeeManagement =
    payrollEmployeeManagement.filter((item) =>
      hasPermission(userPermissions, item.permissions),
    );

  const filteredPayrollConfiguration = payrollConfiguration.filter((item) =>
    hasPermission(userPermissions, item.permissions),
  );

  const filteredPayrollAdvanced = payrollAdvanced.filter((item) =>
    hasPermission(userPermissions, item.permissions),
  );

  const menuItems: NavItem[] = [
    {
      text: "Home",
      icon: <DashboardOutlinedIcon />,
      path: user ? getDefaultRoute(user) : "/home",
      roles: ["EMPLOYEE", "MANAGER", "HR", "ADMIN"],
    },
    {
      text: "Onboarding",
      icon: <HowToRegOutlined />,
      path: "/onboarding-process",
      roles: ["EMPLOYEE", "MANAGER"],
    },
    {
      text: "My Info",
      icon: getModuleIcon("My Info"),
      path: "/my-info",
      roles: ["EMPLOYEE", "MANAGER", "HR"],
    },
    {
      text: "Employees",
      icon: <PeopleAltOutlinedIcon />,
      path: "/employees",
      roles: ["HR", "ADMIN"],
      permissions: [PERMISSIONS.EMPLOYEE_READ],
    },
    {
      text: "Leave",
      icon: getModuleIcon("Leave"),
      path: user?.roles.includes("ADMIN")
        ? "/leaves/approvals"
        : "/leaves/my-dashboard",
      roles: ["EMPLOYEE", "MANAGER", "HR", "ADMIN"],
      children: [
        ...(user?.roles.some((role) => role !== "ADMIN")
          ? [{ text: "My Leave", path: "/leaves/my-dashboard" }]
          : []),
        ...(user?.roles.some((role) => role === "MANAGER" || role === "ADMIN")
          ? [{ text: "Manager Approvals", path: "/leaves/approvals" }]
          : []),
        ...(user?.roles.some((role) => role === "HR" || role === "ADMIN")
          ? [{ text: "HR Approvals", path: "/leaves/hr/requests" }]
          : []),
        // ...(user?.roles.some((role) => role === "HR" || role === "ADMIN")?
        { text: "Leave Delegation", path: "/leaves/delegation" },
        // : []),
        ...(user?.roles.includes("ADMIN")
          ? [{ text: "Leave Settings", path: "/leaves/admin/leave-types" }]
          : []),
        ...(user?.roles.some((role) =>
          ["EMPLOYEE", "MANAGER", "HR", "ADMIN"].includes(role),
        )
          ? [{ text: "Permission Requests", path: "/leaves/permission-requests" }]
          : []),
      ],
    },
    {
      text: "Attendance",
      icon: getModuleIcon("Attendance"),
      path: "/attendance",
      roles: ["HR", "ADMIN"],
      children: [
        { text: "Shift Management", path: "/attendance/shifts" },
        { text: "Attendance Overview", path: "/attendance/overview" },
        { text: "Attendance Records", path: "/attendance/records" },
        { text: "Attendance Management", path: "/attendance/management" },
        { text: "Attendance Processing", path: "/attendance/process" },
        { text: "Reports", path: "/attendance/reports" },
      ],
    },
    {
      text: "Loan/Advance Request",
      icon: <RequestQuoteOutlined />,
      path: "/payroll/loan-advance-request",
      roles: ["EMPLOYEE", "MANAGER", "HR"],
    },
    {
      text: "My Portal",
      icon: <AssessmentOutlined />,
      path: "/my-portal",
      roles: ["EMPLOYEE", "MANAGER", "HR"],
    },
    {
      text: "Payroll",
      icon: <AttachMoneyOutlinedIcon />,
      path: "/payroll",
      roles: ["HR", "ADMIN"],
      isPayroll: true,
    },
    {
      text: "Policy Engine",
      icon: <PolicyOutlined />,
      path: "/policies",
      roles: ["HR", "ADMIN"],
      children: [
        { text: "Policy Dashboard", path: "/policies" },
        { text: "Policy Simulator", path: "/policies/simulator" },
        { text: "Reports", path: "/policies/reports" },
      ],
    },
    {
      text: "Reports",
      icon: <SummarizeOutlined />,
      path: "/reports",
      roles: ["HR", "ADMIN", "MANAGER"],
    },
    {
      text: "Compliance",
      icon: <VerifiedUserOutlined />,
      path: "/compliance",
      roles: ["HR", "ADMIN"],
      permissions: [PERMISSIONS.PAYROLL_READ],
    },
  ];

  const menuBottomItems: NavItem[] = [
    {
      text: "Subscription & Billing",
      icon: <ReceiptOutlined />,
      path: "/subscription-billing",
      roles: ["ADMIN"],
    },
    {
      text: "Settings",
      icon: <SettingsOutlinedIcon />,
      path: user?.roles.includes("ADMIN")
        ? "/settings/general/company-settings"
        : "/settings/general/audit-logs",
      roles: ["HR", "ADMIN"],
    },
    {
      text: "Help",
      icon: <HelpOutlineTwoTone />,
      path: "/documentation",
      roles: ["EMPLOYEE", "MANAGER", "HR", "ADMIN"],
    },
  ];

  // Non-admins get their menu from the login `access` object, grouped by module.
  const access = session?.access;
  const moduleItems: NavItem[] = isAccessDriven(access)
    ? buildAccessModules(access, user?.employeeId).map(({ module, items }) => ({
      text: module,
      icon: getModuleIcon(module, items[0].code),
      path: items[0].path,
      roles: [],
      children: items,
      isModule: true,
    }))
    : [];
  const roleMenuItems = user
    ? menuItems.filter((item) => canShowNavItem(user, item))
    : [];
  // An employee-only login gets the self-service portal menu
  const essItems: NavItem[] | null =
    user && isEssUser(user)
      ? buildEssMenu(user, access).map((item) => ({
        text: item.text,
        path: item.path,
        children: item.children,
        section: item.section,
        icon: getModuleIcon(item.text),
        roles: [],
        isModule: Boolean(item.children),
      }))
      : null;
  const visibleMenuItems = essItems ?? (isAccessDriven(access)
    ? [
      // Personal pages are not part of the access catalogue
      ...roleMenuItems.filter((item) => ["Home", "My Info"].includes(item.text)),
      ...moduleItems,
    ]
    : roleMenuItems);
  const visibleBottomMenuItems = user
    ? menuBottomItems.filter(
      (item) =>
        canShowNavItem(user, item) &&
        canAccessPath(access, item.path) !== false,
    )
    : [];
  const avatarInitial = user?.email?.charAt(0).toUpperCase() || "U";

  // Memoized so the history-persistence effect doesn't re-run on every render
  const routeLabels = useMemo(
    () => [
      ...visibleMenuItems.flatMap((item) => [
        // A module opens on its first screen, so that screen's name wins
        ...(item.isModule ? [] : [{ path: item.path, label: item.text }]),
        ...(item.children || []).map((child) => ({
          path: child.path,
          label: child.text,
        })),
      ]),
      ...visibleBottomMenuItems.map((item) => ({
        path: item.path,
        label: item.text,
      })),
      ...filteredPayrollDashboard.map((item) => ({
        path: item.path,
        label: item.text,
      })),
      ...filteredPayrollProcessing.map((item) => ({
        path: item.path,
        label: item.text,
      })),
      ...filteredPayrollAdjustments.map((item) => ({
        path: item.path,
        label: item.text,
      })),
      ...filteredPayrollEmployeeManagement.map((item) => ({
        path: item.path,
        label: item.text,
      })),
      ...filteredPayrollConfiguration.map((item) => ({
        path: item.path,
        label: item.text,
      })),
      ...filteredPayrollAdvanced.map((item) => ({
        path: item.path,
        label: item.text,
      })),
    ],
    [
      visibleMenuItems,
      visibleBottomMenuItems,
      filteredPayrollDashboard,
      filteredPayrollProcessing,
      filteredPayrollAdjustments,
      filteredPayrollEmployeeManagement,
      filteredPayrollConfiguration,
      filteredPayrollAdvanced,
    ],
  );

  const routeLabelsRef = useRef(routeLabels);
  routeLabelsRef.current = routeLabels;

  const extraModules = [
    { text: "Document M/S", path: "/insurance", color: "#3b82f6" },
    { text: "Fuel Token System", path: "/fuel-tokens", color: "#22c55e" },
    { text: "Gate Pass", path: "/gate-pass", color: "#f97316" },
    { text: "Canteen", path: "/canteen", color: "#a855f7" },
    { text: "Visitor M/S", path: "/visitor-management", color: "#14b8a6" },
    { text: "Hostel M/S", path: "/hostel", color: "#ec4899" },
    { text: "Hostel Store POS", path: "/hostel-store-pos", color: "#700b85" },
    { text: "Ticketing System", path: "/ticketing-system", color: "#ef4444" },
  ];

  const visibleExtraModules =
    user && isEssUser(user)
      ? extraModules.filter(
        (mod) => canAccessPath(access, mod.path) ?? isEssPath(user, mod.path),
      )
      : isAccessDriven(access)
        ? extraModules.filter((mod) => canAccessPath(access, mod.path) === true)
        : extraModules;

  const [openModule, setOpenModule] = useState<string | null>(null);

  const [modulesAnchorEl, setModulesAnchorEl] = useState<null | HTMLElement>(null);

  const handleModulesOpen = (event: React.MouseEvent<HTMLElement>) => {
    setModulesAnchorEl(event.currentTarget);
  };

  const handleModulesClose = () => {
    setModulesAnchorEl(null);
  };

  const handleModuleClick = (path: string) => {
    navigate(path);
    handleModulesClose();
  };

  const getRouteLabel = useCallback(
    (path: string) => {
      const [pathname, search = ""] = path.split("?");
      const isAdmin = Boolean(
        user?.roles.some((role) => role === "ADMIN" || role === "HR"),
      );
      const tabLabel = getTabRouteLabel(pathname, search, isAdmin);
      if (tabLabel) return tabLabel;

      const matchingRoute = routeLabelsRef.current
        .filter(
          (route) => path === route.path || path.startsWith(`${route.path}/`),
        )
        .sort((first, second) => second.path.length - first.path.length)[0];
      return matchingRoute?.label || getFallbackRouteLabel(path);
    },
    [user],
  );

  useEffect(() => {
    if (loggingOutRef.current) return;

    const currentPath = `${location.pathname}${location.search}`;
    const homePath = user ? getDefaultRoute(user) : "/home";

    if (currentPath === homePath) {
      return;
    }

    if (closingPagePathRef.current === currentPath) {
      closingPagePathRef.current = null;
      return;
    }

    const removePageHistoryPath =
      location.pathname === "/employees"
        ? (location.state as { removePageHistoryPath?: string } | null)
          ?.removePageHistoryPath
        : undefined;

    setPageHistory((currentHistory) => {
      const shouldRemovePage =
        removePageHistoryPath &&
        currentHistory.some(
          (page) =>
            page.path === removePageHistoryPath ||
            page.path.startsWith(`${removePageHistoryPath}?`),
        );
      const historyWithoutRemovedPage = shouldRemovePage
        ? currentHistory.filter(
          (page) =>
            page.path !== removePageHistoryPath &&
            !page.path.startsWith(`${removePageHistoryPath}?`),
        )
        : currentHistory;
      const nextPage = { path: currentPath, label: getRouteLabel(currentPath) };
      const existingPage = historyWithoutRemovedPage.find(
        (page) => page.path === currentPath,
      );
      const nextHistory =
        existingPage?.label === nextPage.label
          ? historyWithoutRemovedPage
          : existingPage
            ? historyWithoutRemovedPage.map((page) =>
              page.path === currentPath ? nextPage : page,
            )
            : [...historyWithoutRemovedPage, nextPage];

      if (nextHistory === currentHistory) return currentHistory;

      try {
        localStorage.setItem(
          pageHistoryStorageKey,
          JSON.stringify(nextHistory),
        );
      } catch {
        /* noop */
      }
      return nextHistory;
    });
  }, [
    location.pathname,
    location.search,
    location.state,
    pageHistoryStorageKey,
    getRouteLabel,
  ]);

  useEffect(() => {
    if (loggingOutRef.current) return;

    try {
      const storedPages = localStorage.getItem(pageHistoryStorageKey);
      const parsedPages = storedPages ? JSON.parse(storedPages) : [];
      const normalizedPages: PreviousPage[] = Array.isArray(parsedPages)
        ? parsedPages
          .filter((page): page is PreviousPage => typeof page?.path === "string")
          .map((page) => ({ ...page, label: getRouteLabel(page.path) }))
        : [];
      setPageHistory((currentHistory) =>
        currentHistory.length === normalizedPages.length &&
          currentHistory.every(
            (page, index) =>
              page.path === normalizedPages[index].path &&
              page.label === normalizedPages[index].label,
          )
          ? currentHistory
          : normalizedPages,
      );
      if (JSON.stringify(parsedPages) !== JSON.stringify(normalizedPages)) {
        localStorage.setItem(
          pageHistoryStorageKey,
          JSON.stringify(normalizedPages),
        );
      }
    } catch {
      setPageHistory((currentHistory) =>
        currentHistory.length === 0 ? currentHistory : [],
      );
    }
    closingPagePathRef.current = null;
  }, [pageHistoryStorageKey, getRouteLabel]);

  const handleRemovePage = (pathToRemove: string) => {
    setPageHistory((currentHistory) => {
      const removedPageIndex = currentHistory.findIndex(
        (page) => page.path === pathToRemove,
      );
      const nextHistory = currentHistory.filter(
        (page) => page.path !== pathToRemove,
      );
      try {
        localStorage.setItem(
          pageHistoryStorageKey,
          JSON.stringify(nextHistory),
        );
      } catch {
        /* noop */
      }

      const currentPath = `${location.pathname}${location.search}`;
      if (pathToRemove === currentPath && removedPageIndex >= 0) {
        closingPagePathRef.current = pathToRemove;
        const previousPage =
          removedPageIndex > 0 ? nextHistory[removedPageIndex - 1] : undefined;
        const nextPage =
          removedPageIndex >= 0 ? nextHistory[removedPageIndex] : undefined;
        const fallbackPath = user ? getDefaultRoute(user) : "/home";
        navigate(previousPage?.path || nextPage?.path || fallbackPath);
      }

      return nextHistory;
    });
  };

  const handleClearAllHistory = () => {
    const currentPath = `${location.pathname}${location.search}`;
    closingPagePathRef.current = currentPath;
    setPageHistory([]);
    try {
      localStorage.removeItem(pageHistoryStorageKey);
    } catch {
    }
    const fallbackPath = user ? getDefaultRoute(user) : "/home";
    navigate(fallbackPath);
  };

  const fetchCompanyData = async () => {
    try {
      const companyData: any = await companyService.getCompany();
      const companyId = Array.isArray(companyData?.data) && companyData.data.length > 0 ? companyData.data?.[0].id : "";
      if (companyId) {
        const response: any = await companyService.getCompanyById(companyId);
        setCompanyInfo(response.data || []);
      }
    } catch (error) {
      console.error("Error fetching company data:", error);
    }
  };

  useEffect(() => {
    if (user?.roles.includes("ADMIN")) {
      fetchCompanyData();
    } else {
      setCompanyInfo(session?.company || {});
    }
    fetchNotifications();
  }, [fetchNotifications, session?.company, user?.roles]);

  const homePath = user ? getDefaultRoute(user) : "/home";
  const isHomeActive = location.pathname === homePath;

  const closeOtherPayrollSections = (
    keep: "processing" | "adjustments" | "employee" | "config" | "advanced",
  ) => {
    setPayrollProcessingOpen(keep === "processing");
    setPayrollAdjustmentsOpen(keep === "adjustments");
    setPayrollEmployeeManagementOpen(keep === "employee");
    setPayrollConfigOpen(keep === "config");
    setPayrollAdvancedOpen(keep === "advanced");
  };

  return (
    <Box className="flex">
      <CssBaseline />
      <GuidedTour
        key={tourKey}
        run={tourRun}
        hasModules={visibleExtraModules.length > 0}
        onComplete={handleTourComplete}
      />
      {isSidebar ? (
        <AppBar
          position="fixed"
          className="text-gray-800 shadow-sm z-[1200]"
          sx={{
            zIndex: (theme) => theme.zIndex.drawer + 1,
            backgroundColor: "white",
            minHeight: "10px !important",
          }}
        >
          <Toolbar className="bg-white !grid !min-h-[48px] !py-0">
            <div className="bg-white w-full min-w-0">
              {/* First Row - Main Toolbar */}
              <div className="flex justify-between items-center mt-0.5 gap-4">
                {/* ── Left: Menu + Customer Card + "by" Connector + Brand ── */}
                <Box className="flex items-center gap-1 flex-shrink-0 min-w-0">
                  <IconButton
                    color="inherit"
                    aria-label="open drawer"
                    onClick={handleDrawerToggle}
                    edge="start"
                    className="rounded-lg hover:bg-gray-100 transition-colors"
                    data-tour="menu-toggle"
                  >
                    <MenuIcon fontSize="small" className="!text-primary !p-0" />
                  </IconButton>

                  {/* Customer Card */}
                  <Box
                    className="flex items-center gap-2 pl-2 pr-3.5 pt-1.5 pb-1 rounded-md"
                    data-tour="customer-brand"
                  >
                    <div className="hidden md:flex flex-cl items-center min-w-0 ml-1">
                      <img
                        src={dotBgWhite}
                        alt="DoT.HR"
                        className="h-4 w-auto object-contain"
                      />
                      <div className="text-[10px] font-medium text-gray-400 ml-1 mt-0.5">
                        {user && getWorkspaceLabel
                          ? getWorkspaceLabel(user)
                          : "Workspace"}
                      </div>
                    </div>
                  </Box>
                </Box>

                {/* ── Right: Context + Actions + Avatar ── */}
                <Box className="flex items-center flex-shrink-0">
                  {/* Branch / Fiscal-year context pill */}
                  {session && (
                    <div className="hidden lg:flex items-center gap-1.5 mr-1 pl-3 pr-3.5 py-1 rounded-lg bg-gray-50 border border-gray-200 whitespace-nowrap">
                      <span className="text-[10px] font-medium text-gray-600">
                        {session.branchName}
                        {session.branchCode && (
                          <span className="text-gray-400">
                            {" "}
                            · {session.branchCode}
                          </span>
                        )}
                      </span>
                      <span className="text-[10px] font-semibold text-primary bg-primary-50 px-1.5 py-0.5 rounded">
                        FY {session.fiscalYearLabel}
                      </span>
                    </div>
                  )}

                  {/* Search */}
                  <Tooltip title="Search (Ctrl + P)">
                    <IconButton
                      size="small"
                      aria-label="search"
                      color="inherit"
                      onClick={() => setSearchOpen?.(true)}
                      className="!p-2 rounded-lg hover:bg-gray-100 transition-colors"
                      data-tour="global-search"
                    >
                      <SearchOutlined className="text-gray-500 !w-4 !h-4" />
                    </IconButton>
                  </Tooltip>

                  {/* Notifications */}
                  <Tooltip title="Notifications">
                    <IconButton
                      size="small"
                      aria-label={
                        pendingApprovalCount > 0
                          ? `${pendingApprovalCount} pending`
                          : "No notifications"
                      }
                      color="inherit"
                      onClick={handleNotificationClick}
                      className="!p-1 rounded-lg hover:bg-gray-100 transition-colors"
                      data-tour="notifications"
                    >
                      <Badge
                        badgeContent={pendingApprovalCount}
                        color="error"
                        max={99}
                        overlap="circular"
                      >
                        <NotificationsNoneOutlinedIcon className="text-gray-500 !w-4 !h-4" />
                      </Badge>
                    </IconButton>
                  </Tooltip>

                  {/* Theme Settings */}
                  <Tooltip title="Theme Settings">
                    <IconButton
                      size="small"
                      onClick={handleConMenuOpen}
                      aria-label="theme settings"
                      className="!p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                      data-tour="theme-settings"
                    >
                      <ContrastOutlinedIcon className="!w-4 !h-4" />
                    </IconButton>
                  </Tooltip>

                  {/* Modules Grid */}
                  <Tooltip title="Modules">
                    <IconButton
                      size="small"
                      onClick={handleModulesOpen}
                      aria-label="modules menu"
                      className="!p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                      data-tour="modules"
                    >
                      <AppsOutlined className="!w-4 !h-4" />
                    </IconButton>
                  </Tooltip>

                  {/* Guided tour */}
                  <Tooltip title="Start guided tour">
                    <IconButton
                      size="small"
                      onClick={startGuidedTour}
                      aria-label="start guided tour"
                      className="!p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                      data-tour="start-tour"
                    >
                      <RouteOutlined className="!w-3.5 !h-4" />
                    </IconButton>
                  </Tooltip>

                  {/* Layout mode toggle */}
                  <Tooltip
                    title={
                      isSidebar
                        ? "Switch to Top Navigation"
                        : "Switch to Sidebar"
                    }
                  >
                    <IconButton
                      size="small"
                      onClick={toggleLayoutMode}
                      aria-label="toggle layout mode"
                      className="!p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                      data-tour="layout-toggle"
                    >
                      <SwapHorizOutlined className="!w-4 !h-4" />
                    </IconButton>
                  </Tooltip>

                  {/* Divider before avatar */}
                  <span className="h-6 w-px bg-gray-200 mx-1.5" />

                  {/* Avatar */}
                  <Tooltip title={user?.email || "Account"}>
                    <IconButton
                      size="small"
                      edge="end"
                      onClick={handleProfileMenuOpen}
                      color="inherit"
                      aria-label="account menu"
                      className="!p-0.5 rounded-full hover:bg-gray-100 transition-colors"
                      data-tour="account-menu"
                    >
                      <Avatar
                        src={user?.profilePic}
                        alt={user?.email || "User avatar"}
                        className="!w-7 !h-7 !border !border-gray-200 text-[10px] cursor-pointer"
                      >
                        {avatarInitial ||
                          user?.email?.charAt(0)?.toUpperCase() ||
                          "U"}
                      </Avatar>
                    </IconButton>
                  </Tooltip>
                </Box>
              </div>

              {/* Second Row - Page History Chips */}
              {pageHistory?.length > 0 && (
                <Box
                  className="mb-1 min-w-0"
                  sx={{
                    // marginLeft: open ? "180px" : "40px",
                    width: open
                      ? `calc(100% - ${drawerWidth}px)`
                      : "calc(100% - 60px)",
                    transition: (theme) =>
                      theme.transitions.create(["margin-left", "width"], {
                        easing: theme.transitions.easing.sharp,
                        duration: theme.transitions.duration.enteringScreen,
                      }),
                  }}
                >
                  <Box
                    className="overflow-x-auto overflow-y-hidden"
                    sx={{
                      overflowX: "auto",
                      overflowY: "hidden",
                      width: "100%",
                      maxWidth: "100%",
                      minWidth: 0,
                      WebkitOverflowScrolling: "touch",
                      scrollbarWidth: "none",
                      msOverflowStyle: "none",
                      "&::-webkit-scrollbar": {
                        display: "none",
                      },
                    }}
                  >
                    <Box
                      className="flex items-center gap-1"
                      sx={{
                        display: "flex",
                        flexWrap: "nowrap",
                        whiteSpace: "nowrap",
                        width: "max-content",
                        minWidth: "max-content",
                        "& > *": {
                          flexShrink: 0,
                        },
                      }}
                    >
                      <Chip
                        clickable
                        label="Home"
                        onClick={() => navigate(homePath)}
                        variant="outlined"
                        className={`${isHomeActive
                          ? "!bg-primary !text-white"
                          : "!text-gray-800 !bg-gray-200 hover:!bg-primary hover:!text-white"
                          } !border-none !h-4 flex-shrink-0 !text-[10px]`}
                        aria-label="Go to Home"
                      />
                      <span className="text-gray-300 flex-shrink-0">|</span>

                      {pageHistory.map((page, index) => (
                        <React.Fragment key={page.path}>
                          <Chip
                            clickable
                            label={page.label || "Page"}
                            onClick={() => navigate?.(page.path)}
                            onDelete={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              handleRemovePage(page.path);
                            }}
                            deleteIcon={
                              <CloseOutlined
                                fontSize="small"
                                className="!text-error !bg-red-100 rounded-full !w-3 !h-3"
                              />
                            }
                            variant="outlined"
                            className={`${page.path ===
                              `${location.pathname}${location.search}`
                              ? "!bg-primary !text-white"
                              : "!text-gray-800 !bg-gray-200 hover:!bg-primary hover:!text-white"
                              } !border-none !h-4 flex-shrink-0 !text-[10px]`}
                            aria-label={`Go to ${page.label || "page"}`}
                          />
                          {index < pageHistory.length - 1 && (
                            <span className="text-gray-300 flex-shrink-0">|</span>
                          )}
                        </React.Fragment>
                      ))}
                      <div className="sticky right-0 bg-white">
                        <Chip
                          clickable
                          label="Clear All"
                          onClick={handleClearAllHistory}
                          variant="outlined"
                          className="!h-4 !text-gray-800 !text-[10px]"
                        />
                      </div>
                    </Box>
                  </Box>
                </Box>
              )}
            </div>
          </Toolbar>
        </AppBar>
      ) : (
        <TopNavBar
          visibleMenuItems={visibleMenuItems}
          visibleBottomMenuItems={visibleBottomMenuItems}
          onSearchOpen={() => setSearchOpen(true)}
          onNotificationClick={handleNotificationClick}
          pendingApprovalCount={pendingApprovalCount}
          onThemeSettingsOpen={handleConMenuOpen}
          onStartTour={startGuidedTour}
          onProfileMenuOpen={handleProfileMenuOpen}
          avatarInitial={avatarInitial}
          onToggleLayout={toggleLayoutMode}
          companyInfo={companyInfo}
          pageHistory={pageHistory}
          homePath={homePath}
          onNavigateHome={() => navigate(homePath)}
          onNavigatePage={(path) => navigate(path)}
          onRemovePage={handleRemovePage}
          onClearAllHistory={handleClearAllHistory}
          drawerWidth={drawerWidth}
          onModulesOpen={handleModulesOpen}
        />
      )}

      {/* Outside the header so it works in both sidebar and topbar layouts */}
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Profile Menu */}
      <Menu
        anchorEl={anchorEl}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        keepMounted
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        open={Boolean(anchorEl)}
        onClose={handleProfileMenuClose}
        classes={{ paper: "bg-white" }}
      >
        <MenuItem onClick={handleMyProfile} className="bg-white-50 !py-0">
          <ListItemIcon>
            <AccountCircleOutlined className="!w-4 !h-4 text-gray-400 dark:text-primary" />
          </ListItemIcon>
          <div>
            <div className="text-gray-800">My Profile</div>
            <div className="text-gray-400 !text-[10px]">
              {session?.user.email}
            </div>
          </div>
        </MenuItem>
        <Divider />
        {user?.roles.includes("ADMIN") && (
          <>
            <MenuItem
              onClick={() => {
                navigate("/settings/general/company-settings");
                handleProfileMenuClose();
              }}
              className="bg-white-50"
            >
              <ListItemIcon>
                <SettingsOutlinedIcon className="!w-4 text-gray-400 dark:text-primary" />
              </ListItemIcon>
              <div className="text-gray-800">Company Settings</div>
            </MenuItem>
            <MenuItem
              onClick={() => {
                navigate("/user-management");
                handleProfileMenuClose();
              }}
              className="bg-white-50"
            >
              <ListItemIcon>
                <GroupOutlined className="!w-4 text-gray-400 dark:text-primary" />
              </ListItemIcon>
              <div className="text-gray-800">User Management</div>
            </MenuItem>
          </>
        )}
        <MenuItem
          onClick={() => {
            handleProfileMenuClose();
            navigate("/branch-fiscal-year");
          }}
          className="bg-white-50"
        >
          <ListItemIcon>
            <HubOutlined className="!w-3 text-gray-400 dark:text-primary" />
          </ListItemIcon>
          <div className="text-gray-800">Select Workspace</div>
        </MenuItem>
        <MenuItem
          onClick={() => {
            handleProfileMenuClose();
            navigate("/settings/general/audit-logs");
          }}
          className="bg-white-50"
        >
          <ListItemIcon>
            <HistoryOutlinedIcon className="!w-4 text-gray-400 dark:text-primary" />
          </ListItemIcon>
          <div className="text-gray-800">Audit Logs</div>
        </MenuItem>
        <Divider className="border border-gray-200" />
        <MenuItem onClick={handleLogout} className="bg-white text-error">
          <ListItemIcon>
            <LogoutOutlinedIcon className="!w-4 text-gray-400 dark:text-error" />
          </ListItemIcon>
          <div>Logout</div>
        </MenuItem>
      </Menu>

      {/* Notification Menu */}
      <Menu
        anchorEl={notificationAnchorEl}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        keepMounted
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        open={Boolean(notificationAnchorEl)}
        onClose={handleNotificationClose}
        sx={{
          "& .MuiPaper-root": {
            maxHeight: "450px !important",
            width: "500px !important",
            p: 0,
            overflow: "hidden",
            borderRadius: 2,
          },
        }}
      >
        <Box
          sx={{
            p: 1,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
          className="border-b border-gray-200"
        >
          <Typography
            variant="subtitle1"
            className="!ml-2"
            sx={{ fontWeight: "bold" }}
          >
            Notifications
          </Typography>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <IconButton size="small" onClick={handleNotificationClose}>
              <CloseOutlined fontSize="small" className="text-gray-800" />
            </IconButton>
          </Box>
        </Box>

        {isLoadingNotifications ? (
          <Box sx={{ p: 3, textAlign: "center" }}>
            <Typography variant="body2" color="text.secondary">
              Loading pending approvals...
            </Typography>
          </Box>
        ) : (notifications ?? []).length === 0 ? (
          <Box sx={{ p: 3, textAlign: "center" }}>
            <NotificationsNoneOutlinedIcon sx={{ fontSize: 40, mb: 1 }} />
            <Typography variant="body2" color="text.secondary">
              No pending approvals
            </Typography>
          </Box>
        ) : (
          <MenuList
            sx={{
              p: 0,
              overflow: "auto",
              maxHeight: "calc(100vh - 300px) !important",
            }}
          >
            {(notifications ?? []).map((notification) => (
              <MenuItem
                key={`${notification.type}:${notification.id}`}
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  p: 2,
                  "&:hover": {
                    backgroundColor: "var(--head) !important",
                  },
                  "&:last-child": {
                    borderBottom: "none",
                  },
                }}
                className="!border-b !border-gray-200"
              >
                <Box
                  sx={{
                    display: "flex",
                    width: "100%",
                    justifyContent: "space-between",
                    mb: 0.5,
                  }}
                >
                  <ListItemText
                    primary={
                      <Typography variant="body2" sx={{ fontWeight: "medium" }}>
                        {notification.title}
                      </Typography>
                    }
                    secondary={
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mt: 0.5 }}
                      >
                        {notification.employeeName}
                        {notification.employeeCode
                          ? ` (${notification.employeeCode})`
                          : ""}
                        {notification.detail
                          ? ` · ${notification.detail}`
                          : ""}
                      </Typography>
                    }
                  />
                </Box>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    width: "100%",
                    mt: 0.5,
                  }}
                >
                  <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                    <Typography
                      component="button"
                      type="button"
                      variant="caption"
                      color="primary"
                      onClick={() => handleNotificationItemClick(notification)}
                      sx={{
                        cursor: "pointer",
                        border: 0,
                        padding: 0,
                        background: "none",
                        font: "inherit",
                      }}
                    >
                      View Details
                    </Typography>
                    <Chip
                      label={notification.type.replace(/_/g, " ")}
                      size="small"
                      color="primary"
                      variant="filled"
                      className="!bg-primary"
                      sx={{ fontSize: "10px", height: 20 }}
                    />
                  </Box>
                  <Typography variant="caption" color="text.secondary">
                    {formatNotificationTime(notification.submittedAt)}
                  </Typography>
                </Box>
              </MenuItem>
            ))}
          </MenuList>
        )}
      </Menu>

      {/* Theme Settings Popover */}
      <Popover
        anchorEl={settingsAnchorEl}
        open={Boolean(settingsAnchorEl)}
        onClose={handleSettingsMenuClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        sx={{
          "& .MuiPopover-paper": {
            backgroundColor: "transparent",
            boxShadow: "none",
          },
        }}
      >
        <ThemeSwitcher />
      </Popover>

      <Popover
        anchorEl={modulesAnchorEl}
        open={Boolean(modulesAnchorEl)}
        onClose={handleModulesClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        sx={{
          "& .MuiPopover-paper": {
            // borderRadius: 2,
            p: 1.5,
            width: 340,
            boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
            background: "var(--bg-primary)"
          },
        }}
      >
        <div className="grid grid-cols-4 gap-2">
          {visibleExtraModules.map((mod) => (
            <button
              key={mod.path}
              onClick={() => handleModuleClick(mod.path)}
              className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <span
                className="flex items-center justify-center w-9 h-9 rounded-lg text-white text-sm font-semibold"
                style={{ backgroundColor: mod.color }}
              >
                {mod.text.charAt(0)}
              </span>
              <span className="text-[10px] text-gray-700 text-center leading-tight">
                {mod.text}
              </span>
            </button>
          ))}
        </div>
      </Popover>

      {/* Mini Variant Drawer */}
      {isSidebar && (
        <Drawer
          variant="permanent"
          slotProps={{
            paper: {
              "data-tour": "sidebar",
              "data-testid": "sidebar-navigation",
            } as any,
          }}
          sx={{
            flexShrink: 0,
            [`& .MuiDrawer-paper`]: {
              width: open ? drawerWidth : 60,
              boxSizing: "border-box",
              backgroundColor: "var(--bg-primary)",
              transition: (theme) =>
                theme.transitions.create("width", {
                  easing: theme.transitions.easing.sharp,
                  duration: theme.transitions.duration.enteringScreen,
                }),
              overflowX: "hidden",
              borderRight: "1px solid #afb0b1",
              marginTop: "55px",
              height: "calc(100% - 55px)",
              position: "fixed",
              justifyContent: "space-between",
            },
          }}
          open={open}
        >
          <List className="!pb-0">
            {open && (
              <Box className="px-3 py-1">
                <Box className="flex items-center gap-2 shadow-sm">
                  {companyInfo?.logoUrl ? (
                    <img
                      src={companyInfo.logoUrl}
                      alt={`${companyInfo.companyName || "Company"} logo`}
                      className="!w-6 !h-6 mr-1 rounded object-contain border border-gray-200"
                    />
                  ) : (
                    <span className="text-sm font-bold text-primary">
                      {companyInfo?.companyName?.slice(0, 2)?.toUpperCase() ||
                        "HR"}
                    </span>
                  )}
                  <Box className="min-w-0">
                    <div className="text-gray-500 text-[10px]">Organization</div>
                    <div className="text-gray-800 font-bold text-[10px] truncate">
                      {companyInfo?.companyName || "Company Name"}
                    </div>
                  </Box>
                </Box>
              </Box>
            )}
            {visibleMenuItems.map((item: any, index) => (
              <Box key={`item-${index}-${item.text}`}>
                {item.isModule ? (
                  <>
                    <Tooltip title={!open ? item.text : ""}>
                      <ListItem disablePadding className="block whitespace-nowrap">
                        <ListItemButton
                          className={`min-h-[30px] px-2.5 !py-1 text-[12px] ${item.children.some((child: any) => location.pathname === child.path)
                            ? "text-primary !bg-primary-50"
                            : "text-gray-400"
                            } ${open ? "justify-start" : "justify-center"} hover:!bg-primary-50`}
                          onClick={() => {
                            setOpenModule((prev) =>
                              open && prev === item.text ? null : item.text,
                            );
                            setOpen(true);
                          }}
                        >
                          <ListItemIcon
                            className={`!min-w-0 ml-2 dark:text-primary ${open ? "mr-5" : "mr-0"} w-2 justify-center`}
                            sx={{ "& svg": { fontSize: "16px !important" } }}
                          >
                            {item.icon}
                          </ListItemIcon>
                          <ListItemText
                            primary={item.text}
                            className={open ? "opacity-100 text-gray-800" : "opacity-0"}
                            sx={{ "& .MuiTypography-root": { fontSize: "12px" } }}
                          />
                          {open &&
                            (openModule === item.text ? (
                              <ExpandLess fontSize="small" className="text-gray-800" />
                            ) : (
                              <ExpandMore fontSize="small" className="text-gray-800" />
                            ))}
                        </ListItemButton>
                      </ListItem>
                    </Tooltip>
                    <Collapse
                      in={openModule === item.text && open}
                      timeout="auto"
                      unmountOnExit
                    >
                      <List component="div" disablePadding>
                        {item.children.map((child: any) => (
                          <ListItemButton
                            key={child.path}
                            sx={{ pl: 6 }}
                            className={`min-h-[32px] ${location.pathname === child.path
                              ? "text-primary !bg-primary-50"
                              : "text-gray-400"
                              }`}
                            onClick={() => navigate(child.path)}
                          >
                            <ListItemText
                              primary={child.text}
                              className="!mt-0 !mb-0 text-gray-800"
                              sx={{ "& .MuiTypography-root": { fontSize: "12px" } }}
                            />
                          </ListItemButton>
                        ))}
                      </List>
                    </Collapse>
                  </>
                ) : item.isPayroll ? (
                  <>
                    {/* Payroll Parent Item */}
                    <Tooltip title={!open ? "Payroll" : ""}>
                      <ListItem
                        disablePadding
                        className="block whitespace-nowrap"
                      >
                        <ListItemButton
                          className={`min-h-[30px] px-2.5 py-1 text-[12px] ${location.pathname.startsWith("/payroll")
                            ? "text-primary !bg-primary-50"
                            : "text-gray-400"
                            } ${open ? "justify-start" : "justify-center"
                            } hover:!bg-primary-50`}
                          onClick={() => {
                            setOpen(true);
                            setPayrollOpen((prev) => !prev);
                            setAttendanceOpen(false);
                            setPolicyOpen(false);
                            setLeaveOpen(false);
                            navigate("/payroll");
                          }}
                        >
                          <ListItemIcon
                            className={`!min-w-0 ml-2 dark:text-primary ${open ? "mr-5" : "mr-0"
                              } w-2 justify-center`}
                            sx={{ "& svg": { fontSize: 10 } }}
                          >
                            <AttachMoneyOutlinedIcon />
                          </ListItemIcon>
                          <ListItemText
                            primary="Payroll"
                            className={
                              open ? "opacity-100 text-gray-800" : "opacity-0"
                            }
                            sx={{
                              "& .MuiTypography-root": {
                                fontSize: "12px",
                              },
                            }}
                          />
                          {open &&
                            (payrollOpen ? (
                              <ExpandLess
                                fontSize="small"
                                className="text-gray-800"
                              />
                            ) : (
                              <ExpandMore
                                fontSize="small"
                                className="text-gray-800"
                              />
                            ))}
                        </ListItemButton>
                      </ListItem>
                    </Tooltip>

                    {/* Payroll Sub Menu with Expandable Sections */}
                    {open && (
                      <Collapse in={payrollOpen} timeout="auto" unmountOnExit>
                        <List component="div" disablePadding>
                          {/* Dashboard (direct item) */}
                          {filteredPayrollDashboard.map((child) => (
                            <ListItemButton
                              key={child.path}
                              sx={{ pl: 2 }}
                              className={`min-h-[32px] text-[12px] ${location.pathname === child.path
                                ? "text-primary !bg-primary-50"
                                : "text-gray-400"
                                }`}
                              onClick={() => navigate(child.path)}
                            >
                              <ListItemIcon
                                sx={{
                                  minWidth: 28,
                                  color:
                                    location.pathname === child.path
                                      ? "var(--color-primary)"
                                      : "#9ca3af",
                                }}
                              >
                                {child.icon}
                              </ListItemIcon>
                              <ListItemText
                                primary={child.text}
                                className="!mt-0 !mb-0 text-gray-800"
                                sx={{
                                  "& .MuiTypography-root": {
                                    fontSize: "12px",
                                  },
                                }}
                              />
                            </ListItemButton>
                          ))}

                          {/* PAYROLL PROCESSING */}
                          <ListItemButton
                            sx={{ pl: 1.5, pr: 1, minHeight: "28px" }}
                            className="hover:!bg-transparent"
                            onClick={() => {
                              setPayrollProcessingOpen((prev) => !prev);
                              closeOtherPayrollSections(
                                payrollProcessingOpen ? "config" : "processing",
                              );
                            }}
                          >
                            <ListItemIcon sx={{ minWidth: 24, color: "#9ca3af" }}>
                              {payrollProcessingOpen ? (
                                <ExpandLess sx={{ fontSize: 16 }} />
                              ) : (
                                <ExpandMore sx={{ fontSize: 16 }} />
                              )}
                            </ListItemIcon>
                            <ListItemText
                              primary="PAYROLL PROCESSING"
                              className="!mt-0 !mb-0"
                              sx={{
                                "& .MuiTypography-root": {
                                  fontSize: "10px",
                                  fontWeight: 600,
                                  color: "#9ca3af",
                                  textTransform: "uppercase",
                                  letterSpacing: "0.5px",
                                },
                              }}
                            />
                          </ListItemButton>

                          <Collapse
                            in={payrollProcessingOpen}
                            timeout="auto"
                            unmountOnExit
                          >
                            {filteredPayrollProcessing.map((child) => (
                              <ListItemButton
                                key={child.path}
                                sx={{ pl: 4 }}
                                className={`min-h-[32px] text-[12px] ${location.pathname === child.path
                                  ? "text-primary !bg-primary-50"
                                  : "text-gray-400"
                                  }`}
                                onClick={() => navigate(child.path)}
                              >
                                <ListItemIcon
                                  sx={{
                                    minWidth: 28,
                                    color:
                                      location.pathname === child.path
                                        ? "var(--color-primary)"
                                        : "#9ca3af",
                                  }}
                                >
                                  {child.icon}
                                </ListItemIcon>
                                <ListItemText
                                  primary={child.text}
                                  className="!mt-0 !mb-0 text-gray-800"
                                  sx={{
                                    "& .MuiTypography-root": {
                                      fontSize: "12px",
                                    },
                                  }}
                                />
                              </ListItemButton>
                            ))}
                          </Collapse>

                          {/* PAYROLL ADJUSTMENTS */}
                          <ListItemButton
                            sx={{ pl: 1.5, pr: 1, minHeight: "28px" }}
                            className="hover:!bg-transparent"
                            onClick={() => {
                              setPayrollAdjustmentsOpen((prev) => !prev);
                              closeOtherPayrollSections(
                                payrollAdjustmentsOpen
                                  ? "config"
                                  : "adjustments",
                              );
                            }}
                          >
                            <ListItemIcon sx={{ minWidth: 24, color: "#9ca3af" }}>
                              {payrollAdjustmentsOpen ? (
                                <ExpandLess sx={{ fontSize: 16 }} />
                              ) : (
                                <ExpandMore sx={{ fontSize: 16 }} />
                              )}
                            </ListItemIcon>
                            <ListItemText
                              primary="PAYROLL ADJUSTMENTS"
                              className="!mt-0 !mb-0"
                              sx={{
                                "& .MuiTypography-root": {
                                  fontSize: "10px",
                                  fontWeight: 600,
                                  color: "#9ca3af",
                                  textTransform: "uppercase",
                                  letterSpacing: "0.5px",
                                },
                              }}
                            />
                          </ListItemButton>

                          <Collapse
                            in={payrollAdjustmentsOpen}
                            timeout="auto"
                            unmountOnExit
                          >
                            {filteredPayrollAdjustments.map((child) => (
                              <ListItemButton
                                key={child.path}
                                sx={{ pl: 4 }}
                                className={`min-h-[32px] text-[12px] ${location.pathname === child.path
                                  ? "text-primary !bg-primary-50"
                                  : "text-gray-400"
                                  }`}
                                onClick={() => navigate(child.path)}
                              >
                                <ListItemIcon
                                  sx={{
                                    minWidth: 28,
                                    color:
                                      location.pathname === child.path
                                        ? "var(--color-primary)"
                                        : "#9ca3af",
                                  }}
                                >
                                  {child.icon}
                                </ListItemIcon>
                                <ListItemText
                                  primary={child.text}
                                  className="!mt-0 !mb-0 text-gray-800"
                                  sx={{
                                    "& .MuiTypography-root": {
                                      fontSize: "12px",
                                    },
                                  }}
                                />
                              </ListItemButton>
                            ))}
                          </Collapse>

                          {/* EMPLOYEE MANAGEMENT */}
                          <ListItemButton
                            sx={{ pl: 1.5, pr: 1, minHeight: "28px" }}
                            className="hover:!bg-transparent"
                            onClick={() => {
                              setPayrollEmployeeManagementOpen((prev) => !prev);
                              closeOtherPayrollSections(
                                payrollEmployeeManagementOpen
                                  ? "config"
                                  : "employee",
                              );
                            }}
                          >
                            <ListItemIcon sx={{ minWidth: 24, color: "#9ca3af" }}>
                              {payrollEmployeeManagementOpen ? (
                                <ExpandLess sx={{ fontSize: 16 }} />
                              ) : (
                                <ExpandMore sx={{ fontSize: 16 }} />
                              )}
                            </ListItemIcon>
                            <ListItemText
                              primary="EMPLOYEE MANAGEMENT"
                              className="!mt-0 !mb-0"
                              sx={{
                                "& .MuiTypography-root": {
                                  fontSize: "10px",
                                  fontWeight: 600,
                                  color: "#9ca3af",
                                  textTransform: "uppercase",
                                  letterSpacing: "0.5px",
                                },
                              }}
                            />
                          </ListItemButton>

                          <Collapse
                            in={payrollEmployeeManagementOpen}
                            timeout="auto"
                            unmountOnExit
                          >
                            {filteredPayrollEmployeeManagement.map((child) => (
                              <ListItemButton
                                key={child.path}
                                sx={{ pl: 4 }}
                                className={`min-h-[32px] text-[12px] ${location.pathname === child.path
                                  ? "text-primary !bg-primary-50"
                                  : "text-gray-400"
                                  }`}
                                onClick={() => navigate(child.path)}
                              >
                                <ListItemIcon
                                  sx={{
                                    minWidth: 28,
                                    color:
                                      location.pathname === child.path
                                        ? "var(--color-primary)"
                                        : "#9ca3af",
                                  }}
                                >
                                  {child.icon}
                                </ListItemIcon>
                                <ListItemText
                                  primary={child.text}
                                  className="!mt-0 !mb-0 text-gray-800"
                                  sx={{
                                    "& .MuiTypography-root": {
                                      fontSize: "12px",
                                    },
                                  }}
                                />
                              </ListItemButton>
                            ))}
                          </Collapse>

                          {/* Divider before CONFIGURATION */}
                          <Divider
                            className="!my-1"
                            sx={{ borderColor: "rgba(255,255,255,0.08)" }}
                          />

                          {/* CONFIGURATION */}
                          <ListItemButton
                            sx={{ pl: 1.5, pr: 1, minHeight: "28px" }}
                            className="hover:!bg-transparent"
                            onClick={() => {
                              setPayrollConfigOpen((prev) => !prev);
                              closeOtherPayrollSections(
                                payrollConfigOpen ? "advanced" : "config",
                              );
                            }}
                          >
                            <ListItemIcon sx={{ minWidth: 24, color: "#9ca3af" }}>
                              {payrollConfigOpen ? (
                                <ExpandLess sx={{ fontSize: 16 }} />
                              ) : (
                                <ExpandMore sx={{ fontSize: 16 }} />
                              )}
                            </ListItemIcon>
                            <ListItemText
                              primary="CONFIGURATION"
                              className="!mt-0 !mb-0"
                              sx={{
                                "& .MuiTypography-root": {
                                  fontSize: "10px",
                                  fontWeight: 600,
                                  color: "#9ca3af",
                                  textTransform: "uppercase",
                                  letterSpacing: "0.5px",
                                },
                              }}
                            />
                          </ListItemButton>

                          <Collapse
                            in={payrollConfigOpen}
                            timeout="auto"
                            unmountOnExit
                          >
                            {filteredPayrollConfiguration.map((child) => (
                              <ListItemButton
                                key={child.path}
                                sx={{ pl: 4 }}
                                className={`min-h-[32px] text-[12px] ${location.pathname === child.path
                                  ? "text-primary !bg-primary-50"
                                  : "text-gray-400"
                                  }`}
                                onClick={() => navigate(child.path)}
                              >
                                <ListItemIcon
                                  sx={{
                                    minWidth: 28,
                                    color:
                                      location.pathname === child.path
                                        ? "var(--color-primary)"
                                        : "#9ca3af",
                                  }}
                                >
                                  {child.icon}
                                </ListItemIcon>
                                <ListItemText
                                  primary={child.text}
                                  className="!mt-0 !mb-0 text-gray-800"
                                  sx={{
                                    "& .MuiTypography-root": {
                                      fontSize: "12px",
                                    },
                                  }}
                                />
                              </ListItemButton>
                            ))}
                          </Collapse>

                          {/* ADVANCED FEATURES */}
                          <ListItemButton
                            sx={{ pl: 1.5, pr: 1, minHeight: "28px" }}
                            className="hover:!bg-transparent"
                            onClick={() => {
                              setPayrollAdvancedOpen((prev) => !prev);
                              closeOtherPayrollSections(
                                payrollAdvancedOpen ? "config" : "advanced",
                              );
                            }}
                          >
                            <ListItemIcon sx={{ minWidth: 24, color: "#9ca3af" }}>
                              {payrollAdvancedOpen ? (
                                <ExpandLess sx={{ fontSize: 16 }} />
                              ) : (
                                <ExpandMore sx={{ fontSize: 16 }} />
                              )}
                            </ListItemIcon>
                            <ListItemText
                              primary="ADVANCED FEATURES"
                              className="!mt-0 !mb-0"
                              sx={{
                                "& .MuiTypography-root": {
                                  fontSize: "10px",
                                  fontWeight: 600,
                                  color: "#9ca3af",
                                  textTransform: "uppercase",
                                  letterSpacing: "0.5px",
                                },
                              }}
                            />
                          </ListItemButton>

                          <Collapse
                            in={payrollAdvancedOpen}
                            timeout="auto"
                            unmountOnExit
                          >
                            {filteredPayrollAdvanced.map((child) => (
                              <ListItemButton
                                key={child.path}
                                sx={{ pl: 4 }}
                                className={`min-h-[32px] text-[12px] ${location.pathname === child.path
                                  ? "text-primary !bg-primary-50"
                                  : "text-gray-400"
                                  }`}
                                onClick={() => navigate(child.path)}
                              >
                                <ListItemIcon
                                  sx={{
                                    minWidth: 28,
                                    color:
                                      location.pathname === child.path
                                        ? "var(--color-primary)"
                                        : "#9ca3af",
                                  }}
                                >
                                  {child.icon}
                                </ListItemIcon>
                                <ListItemText
                                  primary={child.text}
                                  className="!mt-0 !mb-0 text-gray-800"
                                  sx={{
                                    "& .MuiTypography-root": {
                                      fontSize: "12px",
                                    },
                                  }}
                                />
                              </ListItemButton>
                            ))}
                          </Collapse>
                        </List>
                      </Collapse>
                    )}
                  </>
                ) : (
                  // Regular menu item rendering
                  <>
                    <Tooltip title={!open ? item.text : ""}>
                      <ListItem
                        disablePadding
                        className="block whitespace-nowrap"
                      >
                        <ListItemButton
                          className={`min-h-[30px] px-2.5 !py-1 text-[12px] ${location.pathname === item.path ||
                            location.pathname.startsWith(`${item.section ?? item.path}/`)
                            ? "text-primary !bg-primary-50"
                            : "text-gray-400"
                            } ${open ? "justify-start" : "justify-center"
                            } hover:!bg-primary-50`}
                          onClick={() => {
                            if (item.children) {
                              setOpen(true);
                              if (item.text === "Attendance") {
                                setAttendanceOpen((prev) => !prev);
                                setPolicyOpen(false);
                                setLeaveOpen(false);
                                setPayrollOpen(false);
                                navigate("/attendance/overview");
                              }
                              if (item.text === "Policy Engine") {
                                setPolicyOpen((prev) => !prev);
                                setAttendanceOpen(false);
                                setLeaveOpen(false);
                                setPayrollOpen(false);
                                navigate("/policies");
                              }
                              if (item.text === "Leave") {
                                setLeaveOpen((prev) => !prev);
                                setAttendanceOpen(false);
                                setPolicyOpen(false);
                                setPayrollOpen(false);
                                navigate(
                                  session?.user.roles.includes("ADMIN")
                                    ? "/leaves/approvals"
                                    : "/leaves/my-dashboard",
                                );
                              }
                              return;
                            }
                            navigate(item.path);
                          }}
                        >
                          <ListItemIcon
                            className={`!min-w-0 ml-2 dark:text-primary ${open ? "mr-5" : "mr-0"
                              } w-2 justify-center`}
                            sx={{ "& svg": { fontSize: "16px !important" } }}
                          >
                            {item.icon}
                          </ListItemIcon>
                          <ListItemText
                            primary={item.text}
                            className={
                              open ? "opacity-100 text-gray-800" : "opacity-0"
                            }
                            sx={{
                              "& .MuiTypography-root": {
                                fontSize: "12px",
                              },
                            }}
                          />
                          {item.children &&
                            open &&
                            ((item.text === "Attendance" &&
                              (attendanceOpen ? (
                                <ExpandLess
                                  fontSize="small"
                                  className="text-gray-800"
                                />
                              ) : (
                                <ExpandMore
                                  fontSize="small"
                                  className="text-gray-800"
                                />
                              ))) ||
                              (item.text === "Policy Engine" &&
                                (policyOpen ? (
                                  <ExpandLess
                                    fontSize="small"
                                    className="text-gray-800"
                                  />
                                ) : (
                                  <ExpandMore
                                    fontSize="small"
                                    className="text-gray-800"
                                  />
                                ))) ||
                              (item.text === "Leave" &&
                                (leaveOpen ? (
                                  <ExpandLess
                                    fontSize="small"
                                    className="text-gray-800"
                                  />
                                ) : (
                                  <ExpandMore
                                    fontSize="small"
                                    className="text-gray-800"
                                  />
                                ))))}
                        </ListItemButton>
                      </ListItem>
                    </Tooltip>

                    {/* Sub Menus for other items */}
                    {item.text === "Attendance" && item.children && (
                      <Collapse
                        in={attendanceOpen && open}
                        timeout="auto"
                        unmountOnExit
                      >
                        <List component="div" disablePadding>
                          {item.children.map((child: any) => (
                            <ListItemButton
                              key={child.path}
                              sx={{ pl: 2 }}
                              className={`min-h-[40px] text-[12px] ${location.pathname === child.path
                                ? "text-primary !bg-primary-50"
                                : "text-gray-400"
                                }`}
                              onClick={() => navigate(child.path)}
                            >
                              <ListItemIcon
                                sx={{
                                  minWidth: 30,
                                  color:
                                    location.pathname === child.path
                                      ? "#2563eb"
                                      : "#9ca3af",
                                }}
                              >
                                {child.icon}
                              </ListItemIcon>
                              <ListItemText
                                primary={child.text}
                                className="!mt-0 !mb-0 text-gray-800"
                                sx={{
                                  "& .MuiTypography-root": {
                                    fontSize: "12px",
                                  },
                                }}
                              />
                            </ListItemButton>
                          ))}
                        </List>
                      </Collapse>
                    )}

                    {item.text === "Policy Engine" && item.children && (
                      <Collapse
                        in={policyOpen && open}
                        timeout="auto"
                        unmountOnExit
                      >
                        <List component="div" disablePadding>
                          {item.children.map((child: any) => (
                            <ListItemButton
                              key={child.path}
                              sx={{ pl: 2 }}
                              className={`min-h-[40px] text-[12px] ${location.pathname === child.path
                                ? "text-primary !bg-primary-50"
                                : "text-gray-400"
                                }`}
                              onClick={() => navigate(child.path)}
                            >
                              <ListItemIcon
                                sx={{
                                  minWidth: 30,
                                  color:
                                    location.pathname === child.path
                                      ? "#2563eb"
                                      : "#9ca3af",
                                }}
                              >
                                {child.icon}
                              </ListItemIcon>
                              <ListItemText
                                primary={child.text}
                                className="!mt-0 !mb-0 text-gray-800"
                                sx={{
                                  "& .MuiTypography-root": {
                                    fontSize: "12px",
                                  },
                                }}
                              />
                            </ListItemButton>
                          ))}
                        </List>
                      </Collapse>
                    )}

                    {item.text === "Leave" && item.children && (
                      <Collapse in={leaveOpen && open} timeout="auto" unmountOnExit>
                        <List component="div" disablePadding>
                          {item.children.map((child: any) => (
                            <ListItemButton
                              key={child.path}
                              sx={{ pl: 2 }}
                              className={`min-h-[40px] text-[12px] ${location.pathname === child.path
                                ? "!bg-primary-50"
                                : "text-gray-400"
                                }`}
                              onClick={() => navigate(child.path)}
                            >
                              <ListItemIcon
                                sx={{
                                  minWidth: 30,
                                  color:
                                    location.pathname === child.path
                                      ? "#2563eb"
                                      : "#9ca3af",
                                }}
                              >
                                {child.icon}
                              </ListItemIcon>
                              <ListItemText
                                primary={child.text}
                                className="!mt-0 !mb-0 text-gray-800"
                                sx={{
                                  "& .MuiTypography-root": {
                                    fontSize: "12px",
                                  },
                                }}
                              />
                            </ListItemButton>
                          ))}
                        </List>
                      </Collapse>
                    )}
                  </>
                )}
              </Box>
            ))}
          </List>

          <div>
            <List className="!p-0">
              {visibleBottomMenuItems.map((item: any, index) => (
                <Box key={`item-${index}-${item.text}`}>
                  <Tooltip title={!open ? item.text : ""}>
                    <ListItem disablePadding className="block whitespace-nowrap">
                      <ListItemButton
                        className={`min-h-[48px] px-2.5 text-[12px] ${location.pathname === item.path ||
                          location.pathname.startsWith(`${item.path}/`)
                          ? "text-primary !bg-primary-50"
                          : "text-gray-400"
                          } ${open ? "justify-start" : "justify-center"
                          } hover:!bg-primary-50`}
                        onClick={() => {
                          navigate(item.path);
                        }}
                      >
                        <ListItemIcon
                          className={`!min-w-0 ml-2 dark:text-primary ${open ? "mr-5" : "mr-0"
                            } w-2 justify-center`}
                          sx={{ "& svg": { fontSize: 20 } }}
                        >
                          {item.icon}
                        </ListItemIcon>
                        <ListItemText
                          primary={item.text}
                          className={
                            open ? "opacity-100 text-gray-800" : "opacity-0"
                          }
                          sx={{
                            "& .MuiTypography-root": {
                              fontSize: "12px",
                            },
                          }}
                        />
                      </ListItemButton>
                    </ListItem>
                  </Tooltip>
                </Box>
              ))}
            </List>
            {open ? (
              <>
                <div className="flex items-center justify-between cursor-pointer py-3 pl-4 border-t border-gray-200">
                  <div className="flex items-center gap-2">
                    <div className="relative group">
                      <Avatar
                        src={user?.profilePic}
                        className="!w-8 !h-8 text-2xl cursor-pointer"
                      >
                        {avatarInitial}
                      </Avatar>
                    </div>
                    <div className="text-[12px] text-gray-800">
                      <div>{user?.roles}</div>
                      <div className="text-gray-500 text-[5px]">
                        {user?.email}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center">
                    <Tooltip title="Logout" onClick={() => handleLogout()}>
                      <IconButton
                        className={`dark:!text-primary ${open ? "!mr-1" : "!mr-4"
                          }`}
                      >
                        <PowerSettingsNewOutlined />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Theme" onClick={() => toggleMode()}>
                      <IconButton
                        className={`dark:!text-primary ${open ? "!mr-1" : "!mr-4"
                          }`}
                      >
                        {mode === "dark" ? (
                          <LightModeOutlined className="h-5 w-5" />
                        ) : (
                          <DarkModeOutlined className="h-5 w-5" />
                        )}
                      </IconButton>
                    </Tooltip>
                  </div>
                </div>
                <Box className="px-3 py-1 border-t border-gray-200">
                  <Box className="flex items-center gap-1 shadow-sm">
                    <img src={logo} className="!w-6 !h-6 mr-2" alt="logo" />
                    <Box>
                      <div className="text-gray-500 text-[10px]">
                        Powered By
                      </div>
                      <div className="text-gray-800 font-bold text-[10px]">
                        Pinnacle Systems
                      </div>
                    </Box>
                  </Box>
                </Box>
              </>
            ) : (
              <div>
                <Tooltip title="Theme CTRL + D" onClick={() => toggleMode()}>
                  <IconButton className="dark:!text-primary !ml-3 !mb-4">
                    {mode === "dark" ? (
                      <LightModeOutlined className="h-5 w-5" />
                    ) : (
                      <DarkModeOutlined className="h-5 w-5" />
                    )}
                  </IconButton>
                </Tooltip>
              </div>
            )}
          </div>
        </Drawer>
      )}

      {/* Main Content */}
      <Box
        component="main"
        className="min-w-0 overflow-x-hidden"
        sx={{
          flexGrow: 1,
          position: "relative",
          p: "15px",
          pb: 0,
          mt: "58px",
          paddingLeft: isSidebar
            ? open
              ? `${drawerWidth + 16}px`
              : "76px"
            : "16px",
          backgroundColor: "var(--bg-gray-50)",
          minHeight: "calc(100vh - 58px)",
          overflowY: "auto",
          transition: (theme) =>
            theme.transitions.create("padding", {
              easing: theme.transitions.easing.sharp,
              duration: theme.transitions.duration.enteringScreen,
            }),
        }}
      >
        <PasswordExpiryAlert />
        {user?.roles.includes("ADMIN") && <SubscriptionExpiryAlert />}
        <Outlet />
        {user?.roles.includes("ADMIN") &&
          location.pathname.startsWith("/insurance") && (
            <MasterMenu />
          )}
      </Box>
    </Box>
  );
}