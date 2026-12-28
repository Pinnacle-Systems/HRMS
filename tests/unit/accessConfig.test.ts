import { describe, expect, it } from "vitest";
import { buildAccessModules, canAccessPath } from "../../src/auth/accessConfig";
import type { UserAccess } from "../../src/auth/authTypes";

const access: UserAccess = {
  admin: false,
  rights: {
    employees: ["VIEW"],
    "leave-requests": ["VIEW", "APPROVE"],
    "expense-claims": ["VIEW"],
  },
  menu: [
    { module: "Employee", items: [{ code: "employees", name: "Employees", type: "TRANSACTION", actions: ["VIEW"] }] },
    { module: "Payroll", items: [{ code: "expense-claims", name: "Expense Claims", type: "TRANSACTION", actions: ["VIEW"] }] },
    { module: "Leave", items: [{ code: "leave-requests", name: "Leave Requests", type: "TRANSACTION", actions: ["VIEW", "APPROVE"] }] },
  ],
};

describe("accessConfig", () => {
  it("builds modules from the menu and drops modules without screens", () => {
    const modules = buildAccessModules(access);

    expect(modules.map((m) => m.module)).toEqual(["Employee", "Leave"]);
    expect(modules[1].items.map((i) => i.text)).toEqual(["Leave Requests", "My Requests", "Leave Approvals"]);
  });

  it("allows and denies screens by rights", () => {
    expect(canAccessPath(access, "/employees/123")).toBe(true);
    expect(canAccessPath(access, "/leaves/apply")).toBe(false);
    expect(canAccessPath(access, "/visitor-management")).toBe(false);
  });

  it("leaves uncontrolled screens and admins to the role rules", () => {
    expect(canAccessPath(access, "/home")).toBeUndefined();
    expect(canAccessPath({ ...access, admin: true }, "/employees")).toBeUndefined();
    expect(canAccessPath(undefined, "/employees")).toBeUndefined();
  });
});
