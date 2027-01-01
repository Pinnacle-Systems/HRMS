/**
 * Employee Self-Service (ESS) portal: what a user who is only an employee sees.
 * Admin, HR and Manager logins are not affected.
 */
import { buildAccessModules, canAccessPath, isAccessDriven } from "./accessConfig";
import type { AuthUser, UserAccess } from "./authTypes";

export const MY_ATTENDANCE_PATH = "/attendance/my-attendance";
export const PERMISSION_REQUESTS_PATH = "/leaves/permission-requests";

const STAFF_ROLES = ["ADMIN", "HR", "MANAGER"];

export function isEssUser(user?: Pick<AuthUser, "roles"> | null): boolean {
  if (!user) return false;
  return (
    user.roles.some((role) => role === "EMPLOYEE" || role === "ESS") &&
    !user.roles.some((role) => STAFF_ROLES.includes(role))
  );
}

/** Screens a self-service login opens without an explicit access right. */
const ESS_PATHS = [
  "/employee/dashboard",
  "/my-info",
  "/profile",
  "/documentation",
  "/onboarding-process",
  "/my-portal",
  MY_ATTENDANCE_PATH,
  "/leaves/my-dashboard",
  "/leaves/apply",
  "/leaves/my-requests",
  PERMISSION_REQUESTS_PATH,
  "/leaves/holiday-calendar",
  "/leaves/comp-offs",
  "/payroll/loan-advance-request",
  "/ticketing-system",
];

/** Screens that carry an employee id in the URL: only the user's own. */
const OWN_RECORD_PATHS = [
  "/employees",
  "/payroll/payslips",
  "/payroll/employee-salary-history",
];

const isUnder = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`);

/** Staff screens the employee view never shows, whatever rights were assigned. */
const HIDDEN_PATHS = [
  "/leaves/delegation",
  "/leaves/approvals",
  "/leaves/team-calendar",
  "/leaves/team-summary",
  "/leaves/hr",
  "/leaves/admin",
];

export function isHiddenFromEss(pathname: string): boolean {
  // The employee list; the user's own record (/employees/{id}) stays reachable
  return (
    pathname === "/employees" ||
    HIDDEN_PATHS.some((path) => isUnder(pathname, path))
  );
}

/** Backend resources of the Employee module, left out of the employee view. */
const HIDDEN_CODES = ["employees", "onboarding", "employee-categories"];

export function isEssPath(
  user: Pick<AuthUser, "userId" | "employeeId">,
  pathname: string,
): boolean {
  if (ESS_PATHS.some((path) => isUnder(pathname, path))) return true;

  const ownIds = [user.employeeId, user.userId].filter(Boolean);
  return OWN_RECORD_PATHS.some((path) =>
    ownIds.some((id) => isUnder(pathname, `${path}/${id}`)),
  );
}

export type EssNavItem = {
  text: string;
  path: string;
  permission?: string;
  children?: EssNavItem[];
  /** Screens shown as tabs on the page instead of a dropdown in the menu */
  tabs?: EssNavItem[];
  /** The menu entry stays highlighted anywhere under this path */
  section?: string;
};

const ESS_MENU: EssNavItem[] = [
  { text: "Dashboard", path: "/employee/dashboard" },
  {
    text: "Onboarding",
    path: "/onboarding-process",
    permission: "EMPLOYEE_WRITE",
  },
  { text: "My Info", path: "/my-info", permission: "EMPLOYEE_READ" },
  {
    text: "Attendance",
    path: MY_ATTENDANCE_PATH,
    children: [{ text: "Attendance Records", path: MY_ATTENDANCE_PATH }],
  },
  {
    text: "Leave",
    path: "/leaves/my-dashboard",
    section: "/leaves",
    tabs: [
      { text: "My Leave", path: "/leaves/my-dashboard" },
      { text: "Apply Leave", path: "/leaves/apply" },
      { text: "My Requests", path: "/leaves/my-requests" },
      { text: "Holiday Calendar", path: "/leaves/holiday-calendar" },
      { text: "Comp Offs", path: "/leaves/comp-offs" },
    ],
  },
  // Its own entry below Leave, not one of the Leave tabs
  { text: "Permission Requests", path: PERMISSION_REQUESTS_PATH },
  {
    text: "Payroll",
    path: "/my-portal",
    children: [
      { text: "My Payslips", path: "/my-portal", permission: "PAYROLL_READ" },
      {
        text: "Loan/Advance Request",
        path: "/payroll/loan-advance-request",
        permission: "PAYROLL_READ",
      },
    ],
  },
];

/** Whether a menu entry stays highlighted: anywhere under its path or section. */
export function isMenuItemActive(
  item: { path: string; section?: string },
  pathname: string,
): boolean {
  if (pathname === item.path) return true;
  // Permission Requests sits under /leaves but has its own menu entry
  if (item.section && isUnder(pathname, PERMISSION_REQUESTS_PATH)) return false;
  return pathname.startsWith(`${item.section ?? item.path}/`);
}

/**
 * The self-service menu, cut down to what the user's permissions and assigned
 * access rights allow, plus any other screen an admin has granted them.
 */
export function buildEssMenu(
  user: Pick<AuthUser, "permissions" | "employeeId">,
  access?: UserAccess,
): EssNavItem[] {
  const allowed = (item: EssNavItem) =>
    canAccessPath(access, item.path) ??
    (!item.permission || user.permissions.includes(item.permission));

  const menu = ESS_MENU.flatMap((item): EssNavItem[] => {
    if (item.tabs) {
      const tabs = item.tabs.filter(allowed);
      return tabs.length ? [{ ...item, path: tabs[0].path, tabs }] : [];
    }
    if (!item.children) return allowed(item) ? [item] : [];
    const children = item.children.filter(allowed);
    return children.length
      ? [{ ...item, path: children[0].path, children }]
      : [];
  });

  if (!isAccessDriven(access)) return menu;

  const listed = new Set(
    ESS_MENU.flatMap((item) => [
      item,
      ...(item.children ?? item.tabs ?? []),
    ]).map(
      (item) => item.path,
    ),
  );
  // Same screen as My Payslips
  listed.add("/payroll/employee-portal");

  for (const { module, items } of buildAccessModules(access, user.employeeId)) {
    const extra = items
      .filter(
        (item) =>
          !listed.has(item.path) &&
          !HIDDEN_CODES.includes(item.code) &&
          !isHiddenFromEss(item.path),
      )
      .map(({ text, path }) => ({
        // Keep it apart from the employee's own screen of the same name
        text: text === "Attendance Records" ? "All Attendance Records" : text,
        path,
      }));
    if (!extra.length) continue;

    const group = menu.find((item) => item.text === module && item.children);
    if (group) group.children = [...group.children!, ...extra];
    else menu.push({ text: module, path: extra[0].path, children: extra });
  }

  return menu;
}
