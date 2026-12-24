import { expect, test } from "@playwright/test";

import { loginAsAdmin, mockLogoutApi } from "./helpers/auth";
import { disableJoyride } from "./helpers/joyride";

test.describe("mocked admin flow", () => {
  test.beforeEach(async ({ page }) => {
    await disableJoyride(page);
    await loginAsAdmin(page);
    await mockLogoutApi(page);

    await page.route("**/api/payroll/dashboard", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            totalEmployees: 150,
            netPayroll: 1250000,
            pendingApprovals: 3,
            totalCost: 1850000,
            processingStatus: [
              { label: "Submitted", count: 5 },
              { label: "Processing", count: 2 },
              { label: "Approved", count: 8 },
              { label: "Failed", count: 1 },
            ],
            upcomingPayrolls: [
              { period: "Feb 2026", status: "pending" },
              { period: "Mar 2026", status: "scheduled" },
            ],
            recentActivities: [
              {
                text: "Payroll processed for January",
                time: "2 hours ago",
                user: "Admin",
                type: "processed",
              },
            ],
            departmentWiseData: [
              { department: "Engineering", total: 450000 },
              { department: "Sales", total: 320000 },
            ],
            deductionComposition: [
              { name: "Tax", value: 150000 },
              { name: "Insurance", value: 45000 },
            ],
            monthlyTrend: [
              { month: "Jan", amount: 1200000 },
              { month: "Feb", amount: 1250000 },
            ],
          },
        }),
      });
    });
  });

  test("root redirects to the admin dashboard", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    // The dashboard renders a time-of-day greeting ("Good Afternoon, admin").
    // Match it case-insensitively; fall back to legacy "Welcome back" copy.
    await expect(
      page
        .getByText(/(Good (Morning|Afternoon|Evening|Night),|Welcome back)/i)
        .first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("admin can open primary workspaces", async ({ page }) => {
    // --------------------------------------------------
    // Admin Dashboard
    // --------------------------------------------------
    await page.goto("/admin/dashboard");

    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    // --------------------------------------------------
    // Employees
    // --------------------------------------------------
    await page.getByLabel("open drawer").click();

    // Scope to the sidebar so the heading inside <main>
    // ("Employees") doesn't collide with the nav entry.
    await page
      .getByTestId("sidebar-navigation")
      .getByRole("button", { name: "Employees", exact: true })
      .click();

    await expect(page).toHaveURL(/\/employees$/);

    await expect(
      page.getByText("Employee Management", { exact: true }).first(),
    ).toBeVisible();

    // --------------------------------------------------
    // Get roles
    // --------------------------------------------------
    const roles = await page.evaluate(() => {
      const session = localStorage.getItem("hrms.auth.session");

      if (!session) {
        return [];
      }

      try {
        return JSON.parse(session).user?.roles ?? [];
      } catch {
        return [];
      }
    });

    // --------------------------------------------------
    // Leave
    // --------------------------------------------------
    await page
      .getByTestId("sidebar-navigation")
      .getByRole("button", { name: "Leave", exact: true })
      .click();

    if (roles.includes("ADMIN")) {
      await page
        .getByText("Manager Approvals", { exact: true })
        .first()
        .click();

      await expect(page).toHaveURL(/\/leaves\/approvals$/);

      await expect(
        page.getByText("Leave Approval Inbox", { exact: true }).first(),
      ).toBeVisible();
    } else {
      await page
        .getByText("My Dashboard", { exact: true })
        .first()
        .click();

      await expect(page).toHaveURL(/\/leaves\/my-dashboard$/);

      await expect(
        page.getByText("My Leave", { exact: true }).first(),
      ).toBeVisible();
    }

    // --------------------------------------------------
    // Payroll
    // --------------------------------------------------
    await page
      .getByTestId("sidebar-navigation")
      .getByRole("button", { name: "Payroll", exact: true })
      .click();

    // const payrollOperations = page.getByRole("button", {
    //   name: "PAYROLL OPERATIONS",
    // });

    // await expect(payrollOperations).toBeVisible();

    const payrollProcessing = page.getByRole("button", {
      name: "PAYROLL PROCESSING",
    });

    await expect(payrollProcessing).toBeVisible();

    const dashboardButton = page.getByRole("button", {
      name: "Dashboard",
    });

    await expect(dashboardButton).toBeVisible();

    await dashboardButton.click();

    // --------------------------------------------------
    // Payroll Dashboard
    // --------------------------------------------------
    await expect(page).toHaveURL(/\/payroll$/);

    await expect(
      page.getByText("Payroll Dashboard", { exact: true }).first(),
    ).toBeVisible({ timeout: 15000 });

    await expect(page.locator("body")).toContainText(/Payroll|Dashboard/i);

    // --------------------------------------------------
    // Settings
    // --------------------------------------------------
    await page
      .getByTestId("sidebar-navigation")
      .getByRole("button", { name: "Settings", exact: true })
      .click();

    await expect(page).toHaveURL(/\/settings/);

    // Make authorization failure explicit.
    const accessDenied = page.getByRole("heading", {
      name: "Unable to determine access",
    });

    await expect(accessDenied).not.toBeVisible({ timeout: 5000 });

    // --------------------------------------------------
    // Company Settings
    // --------------------------------------------------
    await expect(
      page.getByText("Company Settings", { exact: true }).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("logout clears the session and returns to login", async ({ page }) => {
    await page.goto("/admin/dashboard");

    await page.getByLabel("Account").click();

    await page.getByRole("menuitem", { name: "Logout" }).click();

    await expect(page).toHaveURL(/\/login$/);

    await expect(
      page.getByRole("button", { name: "Sign in" }),
    ).toBeVisible();

    await expect(
      page.evaluate(() => window.localStorage.getItem("hrms.auth.session")),
    ).resolves.toBeNull();
  });
});