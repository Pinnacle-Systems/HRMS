import { describe, expect, it } from "vitest";

import { expiryReminder } from "../../src/pages/insurance/insuranceData";

const record = { status: "Active" as const, endDate: "2027-01-02", reminderStartDays: 3 };
const tone = (today: string, change = {}) => expiryReminder({ ...record, ...change }, today)?.tone ?? null;

describe("insurance expiry reminder", () => {
  it.each([
    ["2026-12-29", null],
    ["2026-12-30", "soon"],
    ["2026-12-31", "soon"],
    ["2027-01-01", "soon"],
    ["2027-01-02", "today"],
    ["2027-01-03", "expired"],
    ["2028-01-01", "expired"],
  ])("on %s shows %s", (today, expected) => {
    expect(tone(today)).toBe(expected);
  });

  it("words the messages with the date and days left", () => {
    expect(expiryReminder(record, "2026-12-30")?.text).toBe(
      "Expires on 02-01-2027 (3 Days Remaining)",
    );
    expect(expiryReminder(record, "2027-01-01")?.text).toBe("Expires on 02-01-2027 (1 Day Remaining)");
    expect(expiryReminder(record, "2027-01-02")?.text).toBe("Expires on 02-01-2027 (Today)");
    expect(expiryReminder(record, "2027-01-03")?.text).toBe("Expired on 02-01-2027");
  });

  it("reports only the day itself and later without reminder days", () => {
    expect(tone("2027-01-01", { reminderStartDays: null })).toBeNull();
    expect(tone("2027-01-01", { reminderStartDays: 0 })).toBeNull();
    expect(tone("2027-01-02", { reminderStartDays: null })).toBe("today");
    expect(tone("2027-01-03", { reminderStartDays: undefined })).toBe("expired");
  });

  it("stays quiet for inactive records and unusable dates", () => {
    expect(tone("2027-01-03", { status: "Inactive" })).toBeNull();
    for (const endDate of ["", "invalid", "2027-02-31"]) expect(tone("2027-01-03", { endDate })).toBeNull();
    expect(tone("2026-12-31", { status: "Pending" })).toBe("soon");
  });
});
