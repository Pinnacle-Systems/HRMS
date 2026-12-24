import type { Page } from "@playwright/test";

/**
 * Seed the guided-tour completion flag BEFORE the React app boots,
 * so `react-joyride` never mounts its full-screen overlay and never
 * intercepts pointer events during navigation clicks.
 */
export async function disableJoyride(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem("hrms-guided-tour-completed", "true");
    } catch {
      /* localStorage unavailable on about:blank */
    }
  });
}