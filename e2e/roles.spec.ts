import { expect, test, type Page, type Locator } from "@playwright/test";

import {
  createMockSession,
  seedAuthSession,
  type E2ERole,
} from "./helpers/auth";

/* ============================================================
 * TYPES
 * ========================================================== */

type RoleScenario = {
  name: string;
  roles: E2ERole[];
  visibleNav: string[];
};

type ProtectedRoute = {
  path: string;
  content: string;
  allowedRoles: E2ERole[];
  requiredPermissions: string[];
};

/* ============================================================
 * NAVIGATION
 * ========================================================== */

const ALL_NAV_ITEMS = [
  "Home",
  "Employees",
  "Leave",
  "Attendance",
  "Payroll",
  "Settings",
] as const;

/* ============================================================
 * ROLE PRIORITY
 *
 * ADMIN > HR > MANAGER > EMPLOYEE > ESS
 * ========================================================== */

function getHighestPriorityRole(roles: E2ERole[]): E2ERole {
  if (roles.includes("ADMIN")) return "ADMIN";
  if (roles.includes("HR")) return "HR";
  if (roles.includes("MANAGER")) return "MANAGER";
  if (roles.includes("EMPLOYEE")) return "EMPLOYEE";
  if (roles.includes("ESS")) return "ESS";

  throw new Error(`No valid role found: ${roles.join(", ")}`);
}

/* ============================================================
 * EXPECTED DASHBOARD
 * ========================================================== */

function getExpectedDashboard(roles: E2ERole[]): RegExp {
  switch (getHighestPriorityRole(roles)) {
    case "ADMIN":
      return /\/admin\/dashboard$/;

    case "HR":
      return /\/hr\/dashboard$/;

    case "MANAGER":
      return /\/manager\/dashboard$/;

    case "EMPLOYEE":
    case "ESS":
      return /\/employee\/dashboard$/;

    default:
      throw new Error("Unsupported role");
  }
}

/* ============================================================
 * WORKSPACE LABEL
 * ========================================================== */

function getWorkspaceLabel(roles: E2ERole[]): string {
  switch (getHighestPriorityRole(roles)) {
    case "ADMIN":
      return "Admin Console";

    case "HR":
      return "HR Workspace";

    case "MANAGER":
      return "Manager Workspace";

    case "EMPLOYEE":
    case "ESS":
      return "Employee Portal";

    default:
      throw new Error("Unsupported role");
  }
}

/* ============================================================
 * VISIBLE NAVIGATION
 * ========================================================== */

function getVisibleNavigation(roles: E2ERole[]): string[] {
  const highestRole = getHighestPriorityRole(roles);

  if (highestRole === "ADMIN" || highestRole === "HR") {
    return [
      "Home",
      "Employees",
      "Leave",
      "Attendance",
      "Payroll",
      "Settings",
    ];
  }

  return ["Home", "Leave"];
}

/* ============================================================
 * ROLE SCENARIOS
 * ========================================================== */

const roleScenarios: RoleScenario[] = [
  {
    name: "ADMIN",
    roles: ["ADMIN"],
    visibleNav: getVisibleNavigation(["ADMIN"]),
  },

  {
    name: "HR",
    roles: ["HR"],
    visibleNav: getVisibleNavigation(["HR"]),
  },

  {
    name: "MANAGER",
    roles: ["MANAGER"],
    visibleNav: getVisibleNavigation(["MANAGER"]),
  },

  {
    name: "EMPLOYEE",
    roles: ["EMPLOYEE"],
    visibleNav: getVisibleNavigation(["EMPLOYEE"]),
  },

  {
    name: "ADMIN_HR",
    roles: ["ADMIN", "HR"],
    visibleNav: getVisibleNavigation(["ADMIN", "HR"]),
  },

  {
    name: "ADMIN_MANAGER",
    roles: ["ADMIN", "MANAGER"],
    visibleNav: getVisibleNavigation(["ADMIN", "MANAGER"]),
  },

  {
    name: "ADMIN_EMPLOYEE",
    roles: ["ADMIN", "EMPLOYEE", "ESS"],
    visibleNav: getVisibleNavigation([
      "ADMIN",
      "EMPLOYEE",
      "ESS",
    ]),
  },

  {
    name: "HR_MANAGER",
    roles: ["HR", "MANAGER"],
    visibleNav: getVisibleNavigation([
      "HR",
      "MANAGER",
    ]),
  },

  {
    name: "HR_EMPLOYEE",
    roles: ["HR", "EMPLOYEE", "ESS"],
    visibleNav: getVisibleNavigation([
      "HR",
      "EMPLOYEE",
      "ESS",
    ]),
  },

  {
    name: "MANAGER_EMPLOYEE",
    roles: ["MANAGER", "EMPLOYEE", "ESS"],
    visibleNav: getVisibleNavigation([
      "MANAGER",
      "EMPLOYEE",
      "ESS",
    ]),
  },

  {
    name: "ADMIN_HR_MANAGER",
    roles: ["ADMIN", "HR", "MANAGER"],
    visibleNav: getVisibleNavigation([
      "ADMIN",
      "HR",
      "MANAGER",
    ]),
  },

  {
    name: "ADMIN_HR_EMPLOYEE",
    roles: ["ADMIN", "HR", "EMPLOYEE", "ESS"],
    visibleNav: getVisibleNavigation([
      "ADMIN",
      "HR",
      "EMPLOYEE",
      "ESS",
    ]),
  },

  {
    name: "ADMIN_MANAGER_EMPLOYEE",
    roles: ["ADMIN", "MANAGER", "EMPLOYEE", "ESS"],
    visibleNav: getVisibleNavigation([
      "ADMIN",
      "MANAGER",
      "EMPLOYEE",
      "ESS",
    ]),
  },

  {
    name: "HR_MANAGER_EMPLOYEE",
    roles: ["HR", "MANAGER", "EMPLOYEE", "ESS"],
    visibleNav: getVisibleNavigation([
      "HR",
      "MANAGER",
      "EMPLOYEE",
      "ESS",
    ]),
  },

  {
    name: "ADMIN_HR_MANAGER_EMPLOYEE",
    roles: [
      "ADMIN",
      "HR",
      "MANAGER",
      "EMPLOYEE",
      "ESS",
    ],
    visibleNav: getVisibleNavigation([
      "ADMIN",
      "HR",
      "MANAGER",
      "EMPLOYEE",
      "ESS",
    ]),
  },
];

/* ============================================================
 * PROTECTED ROUTES
 * ========================================================== */

const protectedRoutes: ProtectedRoute[] = [
  {
    path: "/admin/dashboard",
    content: "Welcome back, Admin!",
    allowedRoles: ["ADMIN"],
    requiredPermissions: [],
  },

  {
    path: "/hr/dashboard",
    content: "Welcome back, Hr!",
    allowedRoles: ["HR"],
    requiredPermissions: [],
  },

  {
    path: "/manager/dashboard",
    content: "Welcome back, Manager!",
    allowedRoles: ["MANAGER"],
    requiredPermissions: [],
  },

  {
    path: "/employee/dashboard",
    content: "Welcome back, Employee!",
    allowedRoles: ["EMPLOYEE", "ESS"],
    requiredPermissions: [],
  },

  {
    path: "/employees",
    content: "Employee Management",
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: ["EMPLOYEE_READ"],
  },

  {
    path: "/leaves/my-dashboard",
    content: "My Leave",
    allowedRoles: [
      "ADMIN",
      "HR",
      "MANAGER",
      "EMPLOYEE",
      "ESS",
    ],
    requiredPermissions: [],
  },

  {
    path: "/attendance/shifts",
    content: "Shift Management",
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [],
  },

  {
    path: "/payroll",
    content: "Payroll Dashboard",
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: ["PAYROLL_READ"],
  },

  {
    path: "/settings",
    content: "Company Settings",
    allowedRoles: ["ADMIN", "HR"],
    requiredPermissions: [],
  },
];

/* ============================================================
 * DASHBOARD GREETING
 *
 * The dashboard renders a time-of-day greeting:
 *   "Good Afternoon, admin" / "Good Morning, hr" / etc.
 * (lowercased role name, no exclamation mark)
 *
 * We keep a permissive regex so the test does not couple to
 * the exact time of day or role casing.
 * ========================================================== */

const DASHBOARD_GREETING_REGEX =
  /Good (Morning|Afternoon|Evening|Night),/i;

/* ============================================================
 * PERMISSIONS
 * ========================================================== */

function getPermissionsForRole(
  roles: E2ERole[],
): string[] {
  const permissions = new Set<string>();

  for (const role of roles) {
    switch (role) {
      case "ADMIN":
        permissions.add("EMPLOYEE_READ");
        permissions.add("EMPLOYEE_WRITE");
        permissions.add("EMPLOYEE_DELETE");
        permissions.add("EMPLOYEE_UPLOAD");

        permissions.add("PAYROLL_READ");
        permissions.add("PAYROLL_WRITE");

        permissions.add("REPORT_READ");
        permissions.add("REPORT_EXPORT");

        permissions.add("SETTINGS_READ");
        permissions.add("SETTINGS_WRITE");

        permissions.add("POLICY_READ");
        permissions.add("POLICY_WRITE");

        permissions.add("ATTENDANCE_READ");
        permissions.add("ATTENDANCE_WRITE");

        permissions.add("LEAVE_READ");
        permissions.add("LEAVE_WRITE");
        permissions.add("LEAVE_APPROVE");

        permissions.add("USER_MANAGE");
        permissions.add("ROLE_MANAGE");

        permissions.add("PROFILE_READ");
        permissions.add("PROFILE_WRITE");
        break;

      case "HR":
        permissions.add("EMPLOYEE_READ");
        permissions.add("EMPLOYEE_WRITE");
        permissions.add("EMPLOYEE_UPLOAD");

        permissions.add("PAYROLL_READ");
        permissions.add("PAYROLL_WRITE");

        permissions.add("REPORT_READ");
        permissions.add("REPORT_EXPORT");

        permissions.add("SETTINGS_READ");
        permissions.add("SETTINGS_WRITE");

        permissions.add("POLICY_READ");
        permissions.add("POLICY_WRITE");

        permissions.add("ATTENDANCE_READ");
        permissions.add("ATTENDANCE_WRITE");

        permissions.add("LEAVE_READ");
        permissions.add("LEAVE_WRITE");
        permissions.add("LEAVE_APPROVE");

        permissions.add("PROFILE_READ");
        permissions.add("PROFILE_WRITE");
        break;

      case "MANAGER":
        permissions.add("EMPLOYEE_READ");
        permissions.add("PAYROLL_READ");
        permissions.add("REPORT_READ");

        permissions.add("ATTENDANCE_READ");

        permissions.add("LEAVE_READ");
        permissions.add("LEAVE_WRITE");
        permissions.add("LEAVE_APPROVE");

        permissions.add("PROFILE_READ");
        permissions.add("PROFILE_WRITE");
        break;

      case "EMPLOYEE":
      case "ESS":
        permissions.add("PAYROLL_READ");
        permissions.add("EMPLOYEE_READ");
        permissions.add("REPORT_READ");

        permissions.add("PROFILE_READ");
        permissions.add("PROFILE_WRITE");

        permissions.add("ATTENDANCE_READ");

        permissions.add("LEAVE_READ");
        permissions.add("LEAVE_WRITE");
        break;
    }
  }

  return [...permissions];
}

/* ============================================================
 * ROLE CHECK
 * ========================================================== */

function hasAnyRole(
  userRoles: E2ERole[],
  allowedRoles: E2ERole[],
): boolean {
  return allowedRoles.some((role) =>
    userRoles.includes(role),
  );
}

/* ============================================================
 * PERMISSION CHECK
 * ========================================================== */

function hasPermissions(
  userPermissions: string[],
  requiredPermissions: string[],
): boolean {
  return requiredPermissions.every((permission) =>
    userPermissions.includes(permission),
  );
}

/* ============================================================
 * SETTINGS REDIRECT
 * ========================================================== */

function getSettingsRedirectPath(
  roles: E2ERole[],
): string {
  if (roles.includes("ADMIN")) {
    return "/settings/general/company-settings";
  }

  return "/settings/general/audit-logs";
}

/* ============================================================
 * DISABLE JOYRIDE
 *
 * The guided tour (`react-joyride`) renders a full-screen
 * overlay that intercepts pointer events until the user
 * dismisses it. Seed the completion flag BEFORE the app
 * boots so the overlay never mounts.
 * ========================================================== */

async function disableJoyride(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem(
        "hrms-guided-tour-completed",
        "true",
      );
    } catch {
      /* localStorage may be unavailable on about:blank */
    }
  });
}

/* ============================================================
 * LOGIN
 * ========================================================== */

async function loginAs(
  page: Page,
  scenario: RoleScenario,
): Promise<void> {
  await disableJoyride(page);

  const permissions = getPermissionsForRole(
    scenario.roles,
  );

  await seedAuthSession(
    page,
    createMockSession({
      roles: scenario.roles,
      permissions,
      email: `${scenario.name.toLowerCase()}@company.com`,
      tenantId: "tenant-1",
      branchId: "branch-1",
      fiscalYearId: "fy-2026",
    }),
  );
}

/* ============================================================
 * OPEN NAVIGATION
 * ========================================================== */

async function openNavigation(
  page: Page,
): Promise<void> {
  const menuButton = page.getByRole("button", {
    name: /open drawer/i,
  });

  // Wait for the app shell to settle (auth bootstrap + joyride init)
  await expect(menuButton).toBeVisible({ timeout: 10_000 });

  // Only click if the drawer is actually closed. On wide viewports
  // the permanent drawer may already be open, in which case the
  // toggle button can be hidden/disabled.
  if (await menuButton.isEnabled().catch(() => false)) {
    const sidebarVisible = await page
      .getByTestId("sidebar-navigation")
      .isVisible()
      .catch(() => false);

    if (!sidebarVisible) {
      await menuButton.click();
    }
  }

  await expect(
    page.getByTestId("sidebar-navigation"),
  ).toBeVisible({ timeout: 10_000 });

  // Home entry is a stable anchor — it is present for every role
  // that reaches this point. Use role-based locators (not text)
  // to avoid strict-mode collisions with page headings.
  const homeLink = page
    .getByTestId("sidebar-navigation")
    .getByRole("link", { name: "Home", exact: true });

  const homeButton = page
    .getByTestId("sidebar-navigation")
    .getByRole("button", { name: "Home", exact: true });

  await expect(
    homeLink.or(homeButton).first(),
  ).toBeVisible({ timeout: 5_000 });
}

/* ============================================================
 * NAVIGATION ITEM
 * ========================================================== */

function getNavigationItem(
  nav: Locator,
  name: string,
) {
  return {
    link: nav.getByRole("link", { name, exact: true }),
    button: nav.getByRole("button", { name, exact: true }),
    text: nav.getByText(name, { exact: true }),
  };
}

async function expectNavigationItem(
  nav: Locator,
  name: string,
  visible: boolean,
): Promise<void> {
  const { link, button, text } = getNavigationItem(nav, name);

  const isVisible =
    (await link.isVisible().catch(() => false)) ||
    (await button.isVisible().catch(() => false)) ||
    (await text.isVisible().catch(() => false));

  expect(isVisible, `Sidebar item "${name}" visibility`).toBe(visible);
}

/* ============================================================
 * DASHBOARD URL
 * ========================================================== */

async function waitForDashboard(
  page: Page,
  expectedDashboard: RegExp,
): Promise<void> {
  try {
    await expect(page).toHaveURL(
      expectedDashboard,
      {
        timeout: 10_000,
      },
    );
  } catch {
    throw new Error(
      [
        "Dashboard redirect failed.",
        `Expected URL: ${expectedDashboard}`,
        `Actual URL: ${page.url()}`,
        "",
        "Check tenant / branch / fiscal-year session",
        "and the application's route guard.",
      ].join("\n"),
    );
  }
}

/* ============================================================
 * ROUTE CONTENT ASSERTION
 * ========================================================== */

async function expectRouteContent(
  page: Page,
  route: ProtectedRoute,
  roles: E2ERole[],
): Promise<void> {
  /* ==========================================================
   * PAYROLL
   * ======================================================== */

  if (route.path === "/payroll") {
    await expect(
      page.getByText("Payroll Dashboard", { exact: true }).first(),
    ).toBeVisible({ timeout: 15_000 });
    return;
  }

  /* ==========================================================
   * SETTINGS
   * ======================================================== */

  if (route.path === "/settings") {
    const expected = roles.includes("ADMIN")
      ? "Company Settings"
      : "Audit Logs";

    await expect(
      page.getByText(expected, {
        exact: true,
      }).first(),
    ).toBeVisible({
      timeout: 15_000,
    });

    return;
  }

  /* ==========================================================
   * OTHER ROUTES
   * ======================================================== */

  await expect(
    page.getByText(route.content, {
      exact: false,
    }).first(),
  ).toBeVisible({
    timeout: 15_000,
  });
}

/* ============================================================
 * TEST SUITE
 * ========================================================== */

test.describe(
  "role and permission access matrix",
  () => {
    /* ========================================================
     * TEST 1
     * Dashboard + Navigation
     * ====================================================== */

    for (const scenario of roleScenarios) {
      test(
        `${scenario.name} uses highest-priority dashboard and combined nav`,
        async ({ page }) => {
          await loginAs(
            page,
            scenario,
          );

          await page.goto("/", {
            waitUntil: "domcontentloaded",
          });

          await waitForDashboard(
            page,
            getExpectedDashboard(scenario.roles),
          );

          await expect(
            page.getByText(
              getWorkspaceLabel(scenario.roles),
              {
                exact: true,
              },
            ).first(),
          ).toBeVisible({
            timeout: 10_000,
          });

          await openNavigation(page);
          const sidebar = page.getByTestId("sidebar-navigation");
          await expect(sidebar).toBeVisible();

          for (const item of ALL_NAV_ITEMS) {
            await expectNavigationItem(
              sidebar,
              item,
              scenario.visibleNav.includes(item),
            );
          }
        },
      );
    }

    /* ========================================================
     * TEST 2
     * Protected Route Access
     * ====================================================== */

    for (const scenario of roleScenarios) {
      for (const route of protectedRoutes) {
        test(
          `${scenario.name} ${route.path} route access`,
          async ({ page }) => {
            /* ------------------------------------------------
             * Calculate permissions
             * ---------------------------------------------- */

            const userPermissions =
              getPermissionsForRole(
                scenario.roles,
              );

            /* ------------------------------------------------
             * Calculate authorization
             * ---------------------------------------------- */

            const roleAllowed =
              hasAnyRole(
                scenario.roles,
                route.allowedRoles,
              );

            const permissionAllowed =
              hasPermissions(
                userPermissions,
                route.requiredPermissions,
              );

            const isAllowed =
              roleAllowed &&
              permissionAllowed;

            /* ------------------------------------------------
             * Login
             * ---------------------------------------------- */

            await loginAs(
              page,
              scenario,
            );

            /* ------------------------------------------------
             * Navigate
             * ---------------------------------------------- */

            await page.goto(
              route.path,
              {
                waitUntil: "domcontentloaded",
              },
            );

            /* =================================================
             * UNAUTHORIZED
             * =============================================== */

            if (!isAllowed) {
              await expect(
                page.getByRole("heading", {
                  name: "Unable to determine access",
                }),
              ).toBeVisible({
                timeout: 10_000,
              });

              return;
            }

            /* =================================================
             * ALLOWED ROUTE
             * =============================================== */

            const expectedPath =
              route.path === "/settings"
                ? getSettingsRedirectPath(
                  scenario.roles,
                )
                : route.path;

            const escapedPath =
              expectedPath.replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&",
              );

            await expect(
              page,
            ).toHaveURL(
              new RegExp(
                `${escapedPath}$`,
              ),
              {
                timeout: 15_000,
              },
            );

            /* =================================================
             * DASHBOARD ROUTES
             * =============================================== */

            if (
              route.path.endsWith(
                "/dashboard",
              )
            ) {
              // The dashboard renders a time-of-day greeting,
              // e.g. "Good Afternoon, admin". Assert on that
              // (case-insensitive) instead of the legacy
              // "Welcome back, Admin!" copy.
              await expect(
                page
                  .getByText(DASHBOARD_GREETING_REGEX)
                  .first(),
              ).toBeVisible({
                timeout: 20_000,
              });

              return;
            }

            /* =================================================
             * OTHER PROTECTED ROUTES
             * =============================================== */

            await expectRouteContent(
              page,
              route,
              scenario.roles,
            );
          },
        );
      }
    }
  },
);