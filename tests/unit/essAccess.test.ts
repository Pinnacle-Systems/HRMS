import { describe, expect, it } from "vitest";
import { buildEssMenu, isEssPath, isEssUser, isHiddenFromEss } from "../../src/auth/essAccess";
import type { UserAccess } from "../../src/auth/authTypes";

const user = {
  userId: "user-1",
  employeeId: "emp-1",
  roles: ["EMPLOYEE"],
  permissions: ["PROFILE_READ", "EMPLOYEE_READ", "PAYROLL_READ"],
};

const names = (menu: ReturnType<typeof buildEssMenu>) =>
  menu.map((item) => item.text);
const paths = (menu: ReturnType<typeof buildEssMenu>) =>
  menu.flatMap((item) => (item.children ?? item.tabs ?? [item]).map((child) => child.path));

describe("employee self-service access", () => {
  it("applies only to logins with no staff role", () => {
    expect(isEssUser(user)).toBe(true);
    expect(isEssUser({ roles: ["EMPLOYEE", "MANAGER"] })).toBe(false);
    expect(isEssUser({ roles: ["HR"] })).toBe(false);
    expect(isEssUser(null)).toBe(false);
  });

  it("opens the portal screens and the user's own records only", () => {
    expect(isEssPath(user, "/attendance/my-attendance")).toBe(true);
    expect(isEssPath(user, "/leaves/permission-requests")).toBe(true);
    expect(isEssPath(user, "/payroll/payslips/emp-1/May%202026")).toBe(true);
    expect(isEssPath(user, "/payroll/employee-salary-history/emp-1")).toBe(true);

    expect(isEssPath(user, "/payroll/payslips")).toBe(false);
    expect(isEssPath(user, "/payroll/payslips/emp-2/May%202026")).toBe(false);
    expect(isEssPath(user, "/payroll/employee-salary-history/emp-2")).toBe(false);
    expect(isEssPath(user, "/employees/emp-10")).toBe(false);
    expect(isEssPath(user, "/attendance/records")).toBe(false);
    expect(isEssPath(user, "/insurance/add")).toBe(false);
    expect(isEssPath(user, "/home")).toBe(false);
  });

  it("builds the portal menu and hides what permissions do not allow", () => {
    const menu = buildEssMenu(user);
    // Onboarding needs EMPLOYEE_WRITE
    expect(
      names(buildEssMenu({ ...user, permissions: ["EMPLOYEE_WRITE"] }))[1],
    ).toBe("Onboarding");
    expect(names(menu)).toEqual([
      "Dashboard",
      "My Info",
      "Attendance",
      "Leave",
      "Permission Requests",
      "Payroll",
    ]);
    // Leave is one entry with tabs, not a dropdown
    const leave = menu.find((item) => item.text === "Leave");
    expect(leave?.children).toBeUndefined();
    expect(leave?.tabs?.map((tab) => tab.text)).not.toContain("Leave Delegation");
    // Permission Requests is its own entry, not a Leave tab
    expect(leave?.tabs?.map((tab) => tab.text)).not.toContain("Permission Requests");
    expect(paths(menu)).toContain("/leaves/permission-requests");

    expect(names(buildEssMenu({ ...user, permissions: [] }))).not.toContain(
      "Payroll",
    );
  });

  it("drops staff leave screens and the Employee module even when granted", () => {
    const access = {
      admin: false,
      menu: [
        { module: "Employee", items: [{ code: "employees", name: "Employees" }] },
        {
          module: "Leave",
          items: [
            { code: "leave-delegation", name: "Delegation" },
            { code: "leave-balances", name: "Balances" },
            { code: "leave-types", name: "Leave Types" },
          ],
        },
      ],
      rights: {
        employees: ["VIEW"],
        "leave-delegation": ["VIEW"],
        "leave-balances": ["VIEW"],
        "leave-types": ["VIEW"],
      },
    } as unknown as UserAccess;

    const menu = buildEssMenu(user, access);
    expect(names(menu)).not.toContain("Employee");
    for (const path of paths(menu)) expect(isHiddenFromEss(path)).toBe(false);
    expect(isHiddenFromEss("/leaves/hr/balances")).toBe(true);
    expect(isHiddenFromEss("/employees")).toBe(true);
    expect(isHiddenFromEss("/employees/emp-1")).toBe(false);
  });

  it("follows assigned access rights and lists extra grants", () => {
    const access: UserAccess = {
      admin: false,
      menu: [
        {
          module: "Leave",
          items: [{ code: "leave-requests", name: "My Leave" }],
        },
        {
          module: "Others",
          items: [{ code: "visitor-management", name: "Visitors" }],
        },
      ],
      rights: {
        "leave-requests": ["VIEW"],
        "visitor-management": ["VIEW"],
      },
    } as unknown as UserAccess;

    const menu = buildEssMenu(user, access);
    expect(paths(menu)).toContain("/leaves/my-dashboard");
    // No NEW right, and no employee-portal right
    expect(paths(menu)).not.toContain("/leaves/apply");
    expect(paths(menu)).not.toContain("/my-portal");
    // Visitor management is opened from the header's Modules button
    expect(names(menu)).not.toContain("Others");
    // The employee's own attendance is not an access-controlled screen
    expect(paths(menu)).toContain("/attendance/my-attendance");
  });
});
