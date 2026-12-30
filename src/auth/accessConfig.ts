import type { UserAccess } from "./authTypes";

/**
 * Maps the resource codes returned in the login `access` object to app screens.
 * The first screen of a code takes its label from the backend menu.
 * A code with no entry here has no screen and is not shown.
 */
type Screen = {
  path: string;
  action?: string;
  label?: string;
};

export const RESOURCE_SCREENS: Record<string, Screen[]> = {
  "employee-portal": [{ path: "/my-portal" }, { path: "/payroll/employee-portal" }],
  employees: [{ path: "/employees" }],
  onboarding: [
    { path: "/onboarding-process" },
    { path: "/settings/employee/onboarding-process" },
  ],
  "employee-categories": [
    { path: "/settings/employee/category-settings" },
    { path: "/settings/employee/category-items" },
  ],
  // Payroll
  "loan-advance-requests": [{ path: "/payroll/loan-advance-request" }],
  "salary-history": [{ path: "/payroll/employee-salary-history" }],
  // Attendance
  "attendance-web-admin": [
    { path: "/attendance/overview" },
    { path: "/attendance/records", label: "Attendance Records" },
  ],
  "permission-requests": [{ path: "/leaves/permission-requests" }],
  // Leave
  holidays: [{ path: "/leaves/holiday-calendar" }],
  "comp-offs": [{ path: "/leaves/comp-offs" }],
  "leave-balances": [{ path: "/leaves/hr/balances" }],
  "leave-delegation": [{ path: "/leaves/delegation" }],
  "leave-requests": [
    { path: "/leaves/my-dashboard" },
    { path: "/leaves/apply", action: "NEW", label: "Apply Leave" },
    { path: "/leaves/my-requests", label: "My Requests" },
    { path: "/leaves/approvals", action: "APPROVE", label: "Leave Approvals" },
  ],
  "leave-types": [{ path: "/leaves/admin/leave-types" }],
  // Others
  "policy-evaluation": [{ path: "/policies/simulator" }],
  "support-tickets": [{ path: "/ticketing-system" }],
  "visitor-management": [{ path: "/visitor-management" }],
};

/** Opened from the header's Modules button, so not repeated in the menu. */
const HEADER_MODULE_CODES = ["visitor-management", "support-tickets"];

/** Admins keep the full static menu; everyone else is driven by `access`. */
export function isAccessDriven(access?: UserAccess): access is UserAccess {
  return Boolean(access && !access.admin && Array.isArray(access.menu));
}

const allows = (access: UserAccess, code: string, action = "VIEW") =>
  Boolean(access.rights?.[code]?.includes(action));

const isUnder = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`);

/**
 * true / false when the screen is controlled by access rights,
 * undefined when it is not (the role rules apply).
 */
export function canAccessPath(
  access: UserAccess | undefined,
  pathname: string,
): boolean | undefined {
  if (!isAccessDriven(access)) return undefined;

  const matches = Object.entries(RESOURCE_SCREENS).flatMap(([code, screens]) =>
    screens
      .filter((screen) => isUnder(pathname, screen.path))
      .map((screen) => ({ code, screen })),
  );
  if (!matches.length) return undefined;

  return matches.some(({ code, screen }) => allows(access, code, screen.action));
}

export type AccessNavModule = {
  module: string;
  items: { code: string; text: string; path: string }[];
};

/** Modules and screens the user may open, in the order the backend sends them. */
export function buildAccessModules(
  access: UserAccess,
  employeeId?: string,
): AccessNavModule[] {
  return access.menu
    .map(({ module, items }) => ({
      module,
      items: items.flatMap((item) =>
        (HEADER_MODULE_CODES.includes(item.code)
          ? []
          : RESOURCE_SCREENS[item.code] ?? [])
          // Alias routes of the same screen are listed once
          .filter((screen, index) => index === 0 || screen.label)
          .filter((screen) => allows(access, item.code, screen.action))
          .flatMap((screen) => {
            let path = screen.path;
            if (item.code === "salary-history") {
              // This screen needs the employee in the URL
              if (!employeeId) return [];
              path = `${path}/${employeeId}`;
            }
            return [{ code: item.code, text: screen.label ?? item.name, path }];
          }),
      ),
    }))
    .filter((group) => group.items.length > 0);
}
