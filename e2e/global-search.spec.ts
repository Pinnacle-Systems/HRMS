import { expect, test } from "@playwright/test";

import { loginAsAdmin } from "./helpers/auth";
import { disableJoyride } from "./helpers/joyride";

test.describe("global search", () => {
  test.beforeEach(async ({ page }) => {
    await disableJoyride(page);
    await loginAsAdmin(page);
    await page.goto("/admin/dashboard");
  });

  test("opens from the topbar layout", async ({ page }) => {
    await page.getByRole("button", { name: "toggle layout mode" }).click();
    await page.getByRole("button", { name: "search", exact: true }).click();

    await expect(
      page.getByPlaceholder("Search pages, features, settings..."),
    ).toBeVisible();
  });
});
