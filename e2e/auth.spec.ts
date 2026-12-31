import { expect, test } from "@playwright/test";
import { Buffer } from "node:buffer";

function createJwt(payload: Record<string, unknown>) {
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
    "base64url",
  );
  return `header.${encodedPayload}.signature`;
}

const ADMIN_PERMISSIONS = [
  "EMPLOYEE_READ",
  "PAYROLL_READ",
  "PAYROLL_WRITE",
  "REPORT_READ",
  "SETTINGS_READ",
  "PROFILE_READ",
];

test.describe("public auth flow", () => {
  test("login page renders the sign-in form", async ({ page }) => {
    page.on("pageerror", (err) => {
//       console.log("PAGEERROR:", err.message);
//       console.log("STACK:", err.stack);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
//         console.log("CONSOLE ERROR:", msg.text());
      }
    });
    await page.goto("/login");

    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  test("protected routes redirect unauthenticated users to login", async ({
    page,
  }) => {
    await page.goto("/employees");

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  test("multi-tenant login selects a company through the tenant API", async ({
    page,
  }) => {
    // Seed joyride flag so the guided tour never mounts and blocks clicks.
    await page.addInitScript(() => {
      try {
        window.localStorage.setItem("hrms-guided-tour-completed", "true");
      } catch {
        /* noop */
      }
    });

    let selectedTenantId = "";
    let selectedSessionToken = "";
    let selectedPassword = "";

    // -------------------------------------------------------
    // Catch-all mock for ALL fetch/xhr requests.
    //
    // Using `resourceType()` is the canonical Playwright way to
    // intercept only API calls. It skips:
    //   - Vite's `/src/**` module scripts (resourceType "script")
    //   - CSS, images, fonts
    //   - Document requests
    // so the app bundle always loads normally.
    //
    // Registered FIRST so the specific /api/auth/* mocks below
    // take precedence (Playwright matches routes in reverse
    // registration order).
    //
    // Without this, the dashboard's real data requests
    // (/dashboard/pages, /bi/reports, /org/company,
    // /notifications/approvals, /subscription/status, …)
    // would hit the real backend, return 401, and trigger
    // interceptors.ts to clear the session and redirect
    // to /login — which is what's been failing the test.
    // -------------------------------------------------------
    await page.route("**/*", async (route) => {
      const request = route.request();
      const type = request.resourceType();
      if (type === "fetch" || type === "xhr") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: {} }),
        });
        return;
      }
      await route.continue();
    });

    // -------------------------------------------------------
    // Mock: POST /api/auth/login (initial multi-tenant login)
    // -------------------------------------------------------
    await page.route("**/api/auth/login", async (route) => {
      const request = route.request();
      const body = request.postDataJSON() as {
        loginId: string;
        password: string;
        tenantId?: string;
      };

      if (!body.tenantId) {
        selectedSessionToken = "temporary-tenant-token";
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              multiTenant: true,
              sessionToken: "temporary-tenant-token",
              tenants: [
                { id: "tenant-1", name: "Tenant One" },
                { id: "tenant-2", name: "Tenant Two" },
              ],
            },
          }),
        });
        return;
      }

      selectedTenantId = body.tenantId;
      selectedPassword = body.password;

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            accessToken: createJwt({
              roles: ["ADMIN"],
              permissions: ADMIN_PERMISSIONS,
            }),
            refreshToken: "refresh-token",
            expiresIn: 900,
            userId: "user-1",
            tenantId: body.tenantId,
            email: "admin@company.com",
            roles: ["ADMIN"],
            branchId: "branch-1",
            fiscalYearId: "fy-2025",
            branchName: "Main Branch",
            fiscalYearLabel: "2025",
            profile: {
              id: "user-1",
              firstName: "Admin",
              email: "admin@company.com",
              roles: ["ADMIN"],
              permissions: ADMIN_PERMISSIONS,
            },
          },
        }),
      });
    });

    // -------------------------------------------------------
    // Mock: POST /api/auth/login/select-tenant
    // -------------------------------------------------------
    await page.route("**/api/auth/login/select-tenant", async (route) => {
      const request = route.request();
      const body = request.postDataJSON() as {
        tenantId: string;
        email?: string;
      };
      const authorization = request.headers()["authorization"] ?? "";

      selectedTenantId = body.tenantId;
      selectedSessionToken = authorization.startsWith("Bearer ")
        ? authorization.slice("Bearer ".length)
        : authorization;

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            accessToken: createJwt({
              roles: ["ADMIN"],
              permissions: ADMIN_PERMISSIONS,
            }),
            refreshToken: "refresh-token",
            expiresIn: 900,
            userId: "user-1",
            tenantId: body.tenantId,
            email: body.email ?? "admin@company.com",
            roles: ["ADMIN"],
            branchId: "branch-1",
            fiscalYearId: "fy-2025",
            branchName: "Main Branch",
            fiscalYearLabel: "2025",
            profile: {
              id: "user-1",
              firstName: "Admin",
              email: "admin@company.com",
              roles: ["ADMIN"],
              permissions: ADMIN_PERMISSIONS,
            },
          },
        }),
      });
    });

    // -------------------------------------------------------
    // Mock: POST /api/auth/refresh-token (interceptor path)
    // -------------------------------------------------------
    await page.route("**/api/auth/refresh-token", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            accessToken: createJwt({
              roles: ["ADMIN"],
              permissions: ADMIN_PERMISSIONS,
            }),
            refreshToken: "refresh-token",
            expiresIn: 900,
            userId: "user-1",
            tenantId: "tenant-2",
            email: "admin@company.com",
            roles: ["ADMIN"],
            branchId: "branch-1",
            fiscalYearId: "fy-2025",
          },
        }),
      });
    });

    // Alias for authApi.refreshSession path (`/auth/refresh`)
    await page.route("**/api/auth/refresh", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            accessToken: createJwt({
              roles: ["ADMIN"],
              permissions: ADMIN_PERMISSIONS,
            }),
            refreshToken: "refresh-token",
            expiresIn: 900,
            userId: "user-1",
            tenantId: "tenant-2",
            email: "admin@company.com",
            roles: ["ADMIN"],
            branchId: "branch-1",
            fiscalYearId: "fy-2025",
          },
        }),
      });
    });

    // -------------------------------------------------------
    // Mock: GET /api/auth/session
    // -------------------------------------------------------
    await page.route("**/api/auth/session", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            user: {
              userId: "user-1",
              roles: ["ADMIN"],
              permissions: ADMIN_PERMISSIONS,
              email: "admin@company.com",
              tenantId: "tenant-2",
              branchId: "branch-1",
              fiscalYearId: "fy-2025",
            },
          },
        }),
      });
    });

    // -------------------------------------------------------
    // Mock: GET /api/auth/context
    // -------------------------------------------------------
    await page.route("**/api/auth/context", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            branchAssociated: true,
            assignedBranchId: "branch-1",
            branches: [{ id: "branch-1", name: "Main Branch" }],
            fiscalYears: [{ id: "fy-2025", label: "2025", active: true }],
            activeFiscalYearId: "fy-2025",
          },
        }),
      });
    });

    // -------------------------------------------------------
    // Mock: GET /api/auth/profile
    // -------------------------------------------------------
    await page.route("**/api/auth/profile", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            id: "user-1",
            userId: "user-1",
            employeeId: "emp-100",
            email: "admin@company.com",
            firstName: "Admin",
            roles: ["ADMIN"],
            permissions: ADMIN_PERMISSIONS,
            tenantId: "tenant-2",
            employee: {
              id: "emp-100",
              employeeId: "emp-100",
              userId: "user-1",
            },
          },
        }),
      });
    });

    // -------------------------------------------------------
    // Flow
    // -------------------------------------------------------
    page.on("pageerror", (err) => {
//       console.log("PAGEERROR:", err.message);
//       console.log("STACK:", err.stack);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
//         console.log("CONSOLE ERROR:", msg.text());
      }
    });
    await page.goto("/login");
    await page.getByLabel("Email").fill("admin@company.com");
    await page.getByLabel("Password").fill("password");

    const signInButton = page.getByRole("button", { name: "Sign in" });
    await expect(signInButton).toBeEnabled();
    await signInButton.click();

    await expect(
      page.getByRole("heading", { name: "Select company" }),
    ).toBeVisible();

    await page.getByLabel("Company").selectOption("tenant-2");
    await page.getByRole("button", { name: "Continue" }).click();

    await page.waitForURL(/\/admin\/dashboard$/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => { });
    await page.waitForTimeout(2000);
//     console.log("URL:", page.url());
//     console.log("BODY:", (await page.locator("body").innerText()).slice(0, 600));
//     console.log(
//       "HEADING TEXTS:",
//       await page.locator("h1, h2, h3, [class*='text-base font-bold']").allTextContents(),
//     );

    await expect(
      page
        .getByText(/(Good (Morning|Afternoon|Evening|Night),|Welcome back)/i)
        .first(),
    ).toBeVisible({ timeout: 15000 });

    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    expect(selectedTenantId).toBe("tenant-2");
    expect(selectedSessionToken).toBe("temporary-tenant-token");
  });
});