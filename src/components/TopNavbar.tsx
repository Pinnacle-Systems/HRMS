import React, { useState } from "react";
import { isMenuItemActive } from "../auth/essAccess";
import { useNavigate, useLocation } from "react-router-dom";
import {
    AppBar,
    Toolbar,
    Box,
    Button,
    Menu,
    MenuItem,
    ListItemText,
    ListItemIcon,
    IconButton,
    Tooltip,
    Badge,
    Avatar,
    Chip,
    Divider,
} from "@mui/material";
import {
    ExpandMore,
    ChevronRight,
    NotificationsNoneOutlined as NotificationsNoneOutlinedIcon,
    SearchOutlined,
    ContrastOutlined as ContrastOutlinedIcon,
    HelpOutlineTwoTone,
    CloseOutlined,
    SwapHorizOutlined,
    MoreVertOutlined,
    // Payroll icons
    DashboardOutlined as DashboardOutlinedIcon,
    ReceiptOutlined,
    RequestQuoteOutlined,
    AttachMoney as AttachMoneyIcon,
    WorkOutlineOutlined,
    AssignmentIndOutlined,
    Person4Outlined as Person4OutlinedIcon,
    TrackChangesOutlined,
    CategoryOutlined,
    AccountBalanceOutlined,
    PercentOutlined,
    CalendarTodayOutlined,
    RuleOutlined,
    Verified,
    AssessmentOutlined,
    HistoryOutlined as HistoryOutlinedIcon,
    ViewQuiltOutlined,
    LockOutlined,
    AppsOutlined,
} from "@mui/icons-material";
import { useAuth } from "../auth/authContext";
import { getWorkspaceLabel } from "../auth/authMapper";
import type { NavItem } from "../auth/authTypes";
import dotBgWhite from "../assets/dotBgWhite.jpeg";
import { hasPermission, PAYROLL_PERMISSIONS } from "../const";

interface PreviousPage {
    path: string;
    label: string;
}

interface TopNavBarProps {
    visibleMenuItems: NavItem[];
    visibleBottomMenuItems: NavItem[];
    onSearchOpen: () => void;
    onNotificationClick: (e: React.MouseEvent<HTMLElement>) => void;
    pendingApprovalCount: number;
    onThemeSettingsOpen: (e: React.MouseEvent<HTMLElement>) => void;
    onStartTour: () => void;
    onProfileMenuOpen: (e: React.MouseEvent<HTMLElement>) => void;
    avatarInitial: string;
    onToggleLayout: () => void;
    renderPayrollMenu?: () => React.ReactNode;

    companyInfo?: Partial<any>;
    pageHistory?: PreviousPage[];
    homePath: string;
    onNavigateHome: () => void;
    onNavigatePage: (path: string) => void;
    onRemovePage: (path: string) => void;
    onClearAllHistory: () => void;
    drawerWidth: number;
    onModulesOpen: (e: React.MouseEvent<HTMLElement>) => void;
}

/* ──────────────────────────────────────────────────────────────
   Payroll menu definitions — mirror Layout.tsx split
────────────────────────────────────────────────────────────── */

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
        icon: <AttachMoneyIcon className="!w-4" />,
        permissions: [],
    },
    {
        text: "Arrear Entry",
        path: "/payroll/arrears",
        icon: <AttachMoneyIcon className="!w-4" />,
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
        icon: <AttachMoneyIcon className="!w-4" />,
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

/* ──────────────────────────────────────────────────────────────
   Payroll dropdown — Dashboard + 5 nested sections
   Level 1: "Payroll" button
   Level 2: Dashboard (direct) + 5 section headers (open submenus)
   Level 3: individual screens
────────────────────────────────────────────────────────────── */
function PayrollMenuButton({
    isPayrollActive,
    userPermissions,
}: {
    isPayrollActive: boolean;
    userPermissions: string[];
}) {
    const navigate = useNavigate();
    const location = useLocation();

    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
    const [submenuAnchor, setSubmenuAnchor] = useState<null | HTMLElement>(null);
    const [activeSection, setActiveSection] = useState<string | null>(null);

    const filteredDashboard = payrollDashboard.filter((i) =>
        hasPermission(userPermissions, i.permissions),
    );
    const filteredProcessing = payrollProcessing.filter((i) =>
        hasPermission(userPermissions, i.permissions),
    );
    const filteredAdjustments = payrollAdjustments.filter((i) =>
        hasPermission(userPermissions, i.permissions),
    );
    const filteredEmployeeMgmt = payrollEmployeeManagement.filter((i) =>
        hasPermission(userPermissions, i.permissions),
    );
    const filteredCfg = payrollConfiguration.filter((i) =>
        hasPermission(userPermissions, i.permissions),
    );
    const filteredAdv = payrollAdvanced.filter((i) =>
        hasPermission(userPermissions, i.permissions),
    );

    const isActive = (path: string) => location.pathname === path;

    const sections = [
        { key: "processing", label: "Payroll Processing", items: filteredProcessing },
        { key: "adjustments", label: "Payroll Adjustments", items: filteredAdjustments },
        { key: "employee", label: "Employee Management", items: filteredEmployeeMgmt },
        { key: "configuration", label: "Configuration", items: filteredCfg },
        { key: "advanced", label: "Advanced Features", items: filteredAdv },
    ].filter((s) => s.items.length > 0);

    const activeItems =
        sections.find((s) => s.key === activeSection)?.items ?? [];

    const closeAll = () => {
        setAnchorEl(null);
        setSubmenuAnchor(null);
        setActiveSection(null);
    };

    const handleSectionOpen = (
        key: string,
        e: React.MouseEvent<HTMLElement>,
    ) => {
        setActiveSection(key);
        setSubmenuAnchor(e.currentTarget);
    };

    const sectionItemSx = {
        fontSize: 11,
        minHeight: 32,
        display: "flex",
        justifyContent: "space-between",
    };

    const directItemSx = {
        fontSize: 11,
        minHeight: 32,
        "& .MuiListItemIcon-root": { minWidth: 26, color: "#9ca3af" },
        "&.Mui-selected": {
            backgroundColor: "var(--primary-50, #eff6ff)",
            color: "var(--color-primary, #2563eb)",
            "& .MuiListItemIcon-root": {
                color: "var(--color-primary, #2563eb)",
            },
        },
    };

    return (
        <>
            <Button
                size="small"
                onClick={(e) => setAnchorEl(e.currentTarget)}
                endIcon={<ExpandMore sx={{ fontSize: 14 }} />}
                sx={{
                    minWidth: 0,
                    px: 1,
                    py: 0.25,
                    fontSize: 11,
                    lineHeight: 1.4,
                    textTransform: "none",
                    fontWeight: isPayrollActive ? 600 : 400,
                    color: isPayrollActive ? "var(--color-primary)" : "var(--text-primary)",
                    whiteSpace: "nowrap",
                }}
            >
                Payroll
            </Button>

            {/* Level 2 — Dashboard + 5 sections */}
            <Menu
                anchorEl={anchorEl}
                open={Boolean(anchorEl)}
                onClose={closeAll}
                anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
                transformOrigin={{ vertical: "top", horizontal: "left" }}
                slotProps={{ paper: { sx: { mt: 0.5, minWidth: 220 } } }}
            >
                {filteredDashboard.map((item) => (
                    <MenuItem
                        key={item.path}
                        dense
                        selected={isActive(item.path)}
                        onClick={() => {
                            navigate(item.path);
                            closeAll();
                        }}
                        sx={directItemSx}
                    >
                        <ListItemIcon>{item.icon}</ListItemIcon>
                        <ListItemText
                            primary={item.text}
                            slotProps={{ primary: { sx: { fontSize: 11 } } }}
                        />
                    </MenuItem>
                ))}

                {filteredDashboard.length > 0 && sections.length > 0 && (
                    <Divider sx={{ my: 0.5 }} />
                )}

                {sections.length === 0 && filteredDashboard.length === 0 ? (
                    <MenuItem disabled sx={{ fontSize: 12 }}>
                        No payroll access
                    </MenuItem>
                ) : (
                    sections.map((section) => (
                        <MenuItem
                            key={section.key}
                            dense
                            selected={activeSection === section.key}
                            onClick={(e) => handleSectionOpen(section.key, e)}
                            sx={sectionItemSx}
                        >
                            <ListItemText
                                primary={section.label}
                                slotProps={{
                                    primary: {
                                        sx: { fontSize: 11, fontWeight: 500 },
                                    },
                                }}
                            />
                            <ChevronRight sx={{ fontSize: 16, color: "#9ca3af" }} />
                        </MenuItem>
                    ))
                )}
            </Menu>

            {/* Level 3 — screens of the active section */}
            <Menu
                anchorEl={submenuAnchor}
                open={Boolean(submenuAnchor)}
                onClose={() => {
                    setSubmenuAnchor(null);
                    setActiveSection(null);
                }}
                anchorOrigin={{ vertical: "top", horizontal: "right" }}
                transformOrigin={{ vertical: "top", horizontal: "left" }}
                slotProps={{
                    paper: { sx: { ml: 0.5, minWidth: 230, maxHeight: 420 } },
                }}
            >
                {activeItems.map((child) => (
                    <MenuItem
                        key={child.path}
                        dense
                        selected={isActive(child.path)}
                        onClick={() => {
                            navigate(child.path);
                            closeAll();
                        }}
                        sx={{
                            fontSize: 11,
                            minHeight: 30,
                            "& .MuiListItemIcon-root": { minWidth: 26, color: "#9ca3af" },
                            "&.Mui-selected": {
                                backgroundColor: "var(--primary-50, #eff6ff)",
                                color: "var(--color-primary, #2563eb)",
                                "& .MuiListItemIcon-root": {
                                    color: "var(--color-primary, #2563eb)",
                                },
                            },
                        }}
                    >
                        <ListItemIcon>{child.icon}</ListItemIcon>
                        <ListItemText
                            primary={child.text}
                            slotProps={{
                                primary: {
                                    sx: { fontSize: 11 },
                                },
                            }}
                        />
                    </MenuItem>
                ))}
            </Menu>
        </>
    );
}

export default function TopNavBar({
    visibleMenuItems,
    visibleBottomMenuItems,
    onSearchOpen,
    onNotificationClick,
    pendingApprovalCount,
    onThemeSettingsOpen,
    onStartTour,
    onProfileMenuOpen,
    avatarInitial,
    onToggleLayout,
    renderPayrollMenu,
    pageHistory = [],
    homePath,
    onNavigateHome,
    onNavigatePage,
    onRemovePage,
    onClearAllHistory,
    onModulesOpen
}: TopNavBarProps) {
    const navigate = useNavigate();
    const location = useLocation();
    const { session } = useAuth();
    const user = session?.user;
    const userPermissions = user?.permissions || [];

    const [anchorEls, setAnchorEls] = useState<Record<string, HTMLElement | null>>(
        {},
    );

    const handleOpen = (key: string, e: React.MouseEvent<HTMLElement>) =>
        setAnchorEls((prev) => ({ ...prev, [key]: e.currentTarget }));

    const handleClose = (key: string) =>
        setAnchorEls((prev) => ({ ...prev, [key]: null }));

    const isActive = (path: string) =>
        location.pathname === path || location.pathname.startsWith(`${path}/`);

    const isHomeActive = location.pathname === homePath;

    /* ──────────────────────────────────────────────────────────────
       Compact horizontal menu item renderer
    ────────────────────────────────────────────────────────────── */
    const renderMenuItem = (item: NavItem, index: number) => {
        const key = `${item.text}-${index}`;

        // Payroll → nested submenu (injected override still wins)
        if ((item as any).isPayroll) {
            if (renderPayrollMenu) {
                return (
                    <Box key={key} className="relative flex-shrink-0">
                        {renderPayrollMenu()}
                    </Box>
                );
            }
            return (
                <Box key={key} className="flex-shrink-0">
                    <PayrollMenuButton
                        isPayrollActive={location.pathname.startsWith("/payroll")}
                        userPermissions={userPermissions}
                    />
                </Box>
            );
        }

        if (item.children?.length) {
            const isGroupActive = item.isModule
                ? item.children.some((child) => isActive(child.path))
                : isActive(item.path);
            return (
                <Box key={key} className="flex-shrink-0">
                    <Button
                        size="small"
                        onClick={(e) => handleOpen(key, e)}
                        endIcon={<ExpandMore sx={{ fontSize: 14 }} />}
                        sx={{
                            minWidth: 0,
                            px: 1,
                            py: 0.25,
                            fontSize: 11,
                            lineHeight: 1.4,
                            textTransform: "none",
                            fontWeight: isGroupActive ? 600 : 400,
                            color: isGroupActive ? "var(--color-primary)" : "var(--text-primary)",
                            whiteSpace: "nowrap",
                        }}
                    >
                        {item.text}
                    </Button>
                    <Menu
                        anchorEl={anchorEls[key] || null}
                        open={Boolean(anchorEls[key])}
                        onClose={() => handleClose(key)}
                        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
                        transformOrigin={{ vertical: "top", horizontal: "left" }}
                        slotProps={{ paper: { sx: { mt: 0.5 } } }}
                    >
                        {item.children.map((child) => (
                            <MenuItem
                                key={child.path}
                                selected={isActive(child.path)}
                                dense
                                onClick={() => {
                                    navigate(child.path);
                                    handleClose(key);
                                }}
                                sx={{ fontSize: 10, minHeight: 32 }}
                            >
                                <ListItemText primary={child.text} />
                            </MenuItem>
                        ))}
                    </Menu>
                </Box>
            );
        }

        return (
            <Button
                key={key}
                size="small"
                onClick={() => navigate(item.path)}
                sx={{
                    minWidth: 0,
                    px: 1,
                    py: 0.25,
                    fontSize: 11,
                    lineHeight: 1.4,
                    textTransform: "none",
                    fontWeight: isMenuItemActive(item, location.pathname) ? 600 : 400,
                    color: isMenuItemActive(item, location.pathname) ? "var(--color-primary)" : "var(--text-primary)",
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                }}
            >
                {item.text}
            </Button>
        );
    };

    const hasChips = pageHistory.length > 0;

    return (
        <AppBar
            position="fixed"
            className="text-gray-800 shadow-sm z-[1200]"
            sx={{
                zIndex: (theme) => theme.zIndex.drawer + 1,
                backgroundColor: "white",
            }}
        >
            <Toolbar
                disableGutters
                className="!bg-white !grid"
                sx={{ minHeight: "52px !important", px: 1.5 }}
            >
                <div className="bg-white w-full min-w-0">
                    {/* ROW 1 — brand · menu · actions · avatar */}
                    <div className="flex items-center gap-2 h-10 min-w-0">
                        <Box
                            className="flex items-center gap-1.5 cursor-pointer flex-shrink-0"
                            data-tour="customer-brand"
                            onClick={onNavigateHome}
                        >
                            <img
                                src={dotBgWhite}
                                alt="DoT.HR"
                                className="h-4 w-auto object-contain"
                            />
                            <span className="text-[10px] font-medium text-gray-400 whitespace-nowrap">
                                {user && getWorkspaceLabel
                                    ? getWorkspaceLabel(user)
                                    : "Workspace"}
                            </span>
                        </Box>

                        <span className="h-5 w-px bg-gray-200 flex-shrink-0" />

                        <Box className="flex items-center gap-0.5 overflow-x-auto min-w-0 flex-1" data-tour="nav-menu">
                            {visibleMenuItems.map(renderMenuItem)}
                        </Box>

                        <Box className="flex items-center gap-0.5 flex-shrink-0">
                            {/* Branch / FY pill */}
                            {session && (
                                <div className="hidden xl:flex items-center gap-1 mr-1 pl-2 pr-2 py-0.5 rounded bg-gray-50 border border-gray-200 whitespace-nowrap">
                                    <span className="text-[10px] font-medium text-gray-600">
                                        {session.branchName}
                                        {session.branchCode && (
                                            <span className="text-gray-400">
                                                {" "}
                                                · {session.branchCode}
                                            </span>
                                        )}
                                    </span>
                                    <span className="text-[10px] font-semibold text-primary bg-primary-50 px-1 py-0.5 rounded">
                                        FY {session.fiscalYearLabel}
                                    </span>
                                </div>
                            )}

                            <Tooltip title="Search (Ctrl + P)">
                                <IconButton
                                    size="small"
                                    aria-label="search"
                                    onClick={onSearchOpen}
                                    className="!p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
                                    data-tour="global-search"
                                >
                                    <SearchOutlined className="text-gray-500 !w-4 !h-4" />
                                </IconButton>
                            </Tooltip>

                            <Tooltip title="Notifications">
                                <IconButton
                                    size="small"
                                    onClick={onNotificationClick}
                                    className="!p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
                                    data-tour="notifications"
                                >
                                    <Badge
                                        badgeContent={pendingApprovalCount}
                                        color="error"
                                        max={99}
                                        overlap="circular"
                                        sx={{
                                            "& .MuiBadge-badge": {
                                                fontSize: 9,
                                                height: 14,
                                                minWidth: 14,
                                            },
                                        }}
                                    >
                                        <NotificationsNoneOutlinedIcon className="text-gray-500 !w-4 !h-4" />
                                    </Badge>
                                </IconButton>
                            </Tooltip>

                            <Tooltip title="Theme Settings">
                                <IconButton
                                    size="small"
                                    onClick={onThemeSettingsOpen}
                                    aria-label="theme settings"
                                    className="!p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                                    data-tour="theme-settings"
                                >
                                    <ContrastOutlinedIcon className="!w-4 !h-4" />
                                </IconButton>
                            </Tooltip>

                            <Tooltip title="Modules">
                                <IconButton
                                    size="small"
                                    onClick={onModulesOpen}
                                    aria-label="modules menu"
                                    className="!p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                                    data-tour="modules"
                                >
                                    <AppsOutlined className="!w-4 !h-4" />
                                </IconButton>
                            </Tooltip>

                            <Tooltip title="Start guided tour">
                                <IconButton
                                    size="small"
                                    onClick={onStartTour}
                                    aria-label="start guided tour"
                                    className="!p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                                    data-tour="start-tour"
                                >
                                    <HelpOutlineTwoTone className="!w-4 !h-4" />
                                </IconButton>
                            </Tooltip>

                            <Tooltip title="Switch to Sidebar layout">
                                <IconButton
                                    size="small"
                                    onClick={onToggleLayout}
                                    aria-label="switch to sidebar layout"
                                    className="!p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                                    data-tour="layout-toggle"
                                >
                                    <SwapHorizOutlined className="!w-4 !h-4" />
                                </IconButton>
                            </Tooltip>

                            {/* More (Settings / Help / Subscription & Billing) */}
                            {visibleBottomMenuItems.length > 0 && (
                                <>
                                    <Tooltip title="More">
                                        <IconButton
                                            size="small"
                                            onClick={(e) => handleOpen("__more__", e)}
                                            aria-label="more options"
                                            className="!p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
                                        >
                                            <MoreVertOutlined className="text-gray-500 !w-4 !h-4" />
                                        </IconButton>
                                    </Tooltip>
                                    <Menu
                                        anchorEl={anchorEls["__more__"] || null}
                                        open={Boolean(anchorEls["__more__"])}
                                        onClose={() => handleClose("__more__")}
                                        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                                        transformOrigin={{ vertical: "top", horizontal: "right" }}
                                        slotProps={{ paper: { sx: { mt: 0.5, minWidth: 210 } } }}
                                    >
                                        {visibleBottomMenuItems.map((item) => (
                                            <MenuItem
                                                key={item.path}
                                                dense
                                                selected={isMenuItemActive(item, location.pathname)}
                                                onClick={() => {
                                                    navigate(item.path);
                                                    handleClose("__more__");
                                                }}
                                                sx={{ fontSize: 10, minHeight: 30 }}
                                            >
                                                <ListItemIcon className="!text-primary"
                                                    sx={{ minWidth: 26, "& svg": { fontSize: 16 } }}
                                                >
                                                    {item.icon}
                                                </ListItemIcon>
                                                <ListItemText
                                                    primary={item.text}
                                                    slotProps={{
                                                        primary: {
                                                            sx: { fontSize: 11 },
                                                        },
                                                    }}
                                                />
                                            </MenuItem>
                                        ))}
                                    </Menu>
                                </>
                            )}

                            <span className="h-5 w-px bg-gray-200 mx-1" />

                            <Tooltip title={user?.email || "Account"}>
                                <IconButton
                                    size="small"
                                    edge="end"
                                    onClick={onProfileMenuOpen}
                                    aria-label="account menu"
                                    className="!p-0.5 rounded-full hover:bg-gray-100 transition-colors"
                                    data-tour="account-menu"
                                >
                                    <Avatar
                                        src={user?.profilePic}
                                        alt={user?.email || "User avatar"}
                                        className="!w-7 !h-7 !border !border-gray-200 text-xs cursor-pointer"
                                    >
                                        {avatarInitial}
                                    </Avatar>
                                </IconButton>
                            </Tooltip>
                        </Box>
                    </div>

                    {/* ROW 2 — Chips only */}
                    {hasChips && (
                        <Box
                            className="overflow-x-auto overflow-y-hidden w-full"
                            sx={{
                                WebkitOverflowScrolling: "touch",
                                scrollbarWidth: "none",
                                msOverflowStyle: "none",
                                "&::-webkit-scrollbar": { display: "none" },
                            }}
                        >
                            <Box
                                className="flex items-center gap-1"
                                sx={{
                                    flexWrap: "nowrap",
                                    whiteSpace: "nowrap",
                                    width: "max-content",
                                    minWidth: "max-content",
                                    pb: 0.5,
                                    "& > *": { flexShrink: 0 },
                                }}
                            >
                                <Chip
                                    clickable
                                    label="Home"
                                    size="small"
                                    onClick={onNavigateHome}
                                    variant="outlined"
                                    className={`${isHomeActive
                                        ? "!bg-primary !text-white"
                                        : "!text-gray-800 !bg-gray-200 hover:!bg-primary hover:!text-white"
                                        } !border-none !h-4 !text-[10px]`}
                                    aria-label="Go to Home"
                                />
                                <span className="text-gray-300">|</span>

                                {pageHistory.map((page, index) => (
                                    <React.Fragment key={page.path}>
                                        <Chip
                                            clickable
                                            size="small"
                                            label={page.label || "Page"}
                                            onClick={() => onNavigatePage(page.path)}
                                            onDelete={(event) => {
                                                event.preventDefault();
                                                event.stopPropagation();
                                                onRemovePage(page.path);
                                            }}
                                            deleteIcon={
                                                <CloseOutlined
                                                    fontSize="small"
                                                    className="!text-error !bg-red-100 rounded-full !w-3 !h-3"
                                                />
                                            }
                                            variant="outlined"
                                            className={`${page.path === `${location.pathname}${location.search}`
                                                ? "!bg-primary !text-white"
                                                : "!text-gray-800 !bg-gray-200 hover:!bg-primary hover:!text-white"
                                                } !border-none !h-4 !text-[10px]`}
                                            aria-label={`Go to ${page.label || "page"}`}
                                        />
                                        {index < pageHistory.length - 1 && (
                                            <span className="text-gray-300">|</span>
                                        )}
                                    </React.Fragment>
                                ))}

                                <div className="sticky right-0 bg-white pl-1">
                                    <Chip
                                        clickable
                                        size="small"
                                        label="Clear All"
                                        onClick={onClearAllHistory}
                                        variant="outlined"
                                        className="!h-4 !text-[10px] !text-gray-800"
                                    />
                                </div>
                            </Box>
                        </Box>
                    )}
                </div>
            </Toolbar>
        </AppBar>
    );
}