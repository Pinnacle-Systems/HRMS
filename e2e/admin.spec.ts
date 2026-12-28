import { expect, test, type Locator } from "@playwright/test";

import { loginAsAdmin, mockLogoutApi } from "./helpers/auth";
import { disableJoyride } from "./helpers/joyride";

test.describe("mocked admin flow", () => {
  // The Vite dev server compiles lazy routes on first visit; allow 3x the timeout.
  test.slow();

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

  // One test per workspace: each gets its own timeout and fails on its own.
  test.describe("primary workspaces", () => {
    let sidebar: Locator;

    test.beforeEach(async ({ page }) => {
      sidebar = page.getByTestId("sidebar-navigation");
      await page.goto("/admin/dashboard");
      await page.getByLabel("open drawer").click();
    });

    test("opens Employees", async ({ page }) => {
      await sidebar.getByRole("button", { name: "Employees", exact: true }).click();

      await expect(page).toHaveURL(/\/employees$/);
      await expect(
        page.getByText("Employee Management", { exact: true }).first(),
      ).toBeVisible();
    });

    test("opens Leave approvals", async ({ page }) => {
      await sidebar.getByRole("button", { name: "Leave", exact: true }).click();
      await sidebar.getByRole("button", { name: "Manager Approvals" }).click();

      await expect(page).toHaveURL(/\/leaves\/approvals$/);
      await expect(
        page.getByText("Leave Approval Inbox", { exact: true }).first(),
      ).toBeVisible();
    });

    test("opens the Payroll dashboard", async ({ page }) => {
      await sidebar.getByRole("button", { name: "Payroll", exact: true }).click();
      await sidebar.getByRole("button", { name: "Dashboard", exact: true }).click();

      await expect(page).toHaveURL(/\/payroll$/);
      await expect(
        page.getByText("Payroll Dashboard", { exact: true }).first(),
      ).toBeVisible({ timeout: 15000 });
    });

    test("opens Company Settings", async ({ page }) => {
      await sidebar.getByRole("button", { name: "Settings", exact: true }).click();

      await expect(page).toHaveURL(/\/settings/);
      await expect(
        page.getByText("Company Settings", { exact: true }).first(),
      ).toBeVisible({ timeout: 10000 });
    });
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