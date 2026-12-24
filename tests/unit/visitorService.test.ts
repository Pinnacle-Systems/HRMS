import { describe, expect, it, vi, beforeEach } from "vitest";

const post = vi.fn();
const get = vi.fn();
vi.mock("../../src/services/api/api.config", () => ({ apiService: { post: (...a: unknown[]) => post(...a), get: (...a: unknown[]) => get(...a) } }));

import { fromApiVisitor, lookupMobile, toCreateVisitorPayload, toIstLocalDateTime, visitorService } from "../../src/services/modules/visitors";
import type { VisitorRecord } from "../../src/pages/visitor-management/visitorData";

const record: VisitorRecord = {
  id: "uuid-1", visitorId: "VIS-20261223-1004", mobile: "9865326598", name: "Ronaldo", company: "Pinnacle",
  idProofType: "Aadhaar Card", idNumber: "123265986532", employeeId: "emp-001", employeeName: "Harishan N",
  department: "Developer", purpose: "talk", hasVehicle: true, vehicleNumber: "TB 38 DF 5415",
  hasExtraMembers: true, extraMembers: "12", badgeNo: "2154", remarks: "Coming Soon",
  checkedInAt: "2026-12-23T06:30:00.000Z", staffStatus: "Pending", gateStatus: "Pending",
};

describe("visitor service", () => {
  beforeEach(() => post.mockReset());

  it("formats check-in as IST wall-clock time", () => {
    expect(toIstLocalDateTime("2026-12-23T06:30:00.000Z")).toBe("2026-12-23T12:00:00");
  });

  it("maps the record to the API body", () => {
    expect(toCreateVisitorPayload(record)).toEqual({
      id: "uuid-1", visitorId: "VIS-20261223-1004", mobile: "9865326598", name: "Ronaldo", company: "Pinnacle",
      idProofType: "Aadhaar Card", idNumber: "123265986532", employeeId: "emp-001", employeeName: "Harishan N",
      department: "Developer", purpose: "talk", hasVehicle: true, vehicleNumber: "TB 38 DF 5415",
      hasExtraMembers: true, extraMembers: 12, badgeNo: "2154", remarks: "Coming Soon", photoUrl: "",
      checkedInAt: "2026-12-23T12:00:00", checkedOutAt: null, staffStatus: "PENDING", gateStatus: "CHECKED_IN",
      staffRemarks: null, gateRemarks: null,
    });
  });

  it("zeroes vehicle / extra members when not applicable", () => {
    const p = toCreateVisitorPayload({ ...record, hasVehicle: false, vehicleNumber: "X", hasExtraMembers: false, extraMembers: "5" });
    expect(p.vehicleNumber).toBe("");
    expect(p.extraMembers).toBe(0);
  });

  it("POSTs to /visitors and throws on success:false", async () => {
    post.mockResolvedValueOnce({ success: true, data: { visitorId: "x" } });
    await visitorService.create(record);
    expect(post).toHaveBeenCalledWith("/visitors", expect.objectContaining({ id: "uuid-1" }));
    post.mockResolvedValueOnce({ success: false, message: "Duplicate visitor" });
    await expect(visitorService.create(record)).rejects.toThrow("Duplicate visitor");
  });

  it("list() maps API rows (array, envelope or page) and never touches storage", async () => {
    const row = { id: "1", visitorId: "VIS-1", name: "A", checkedInAt: "2026-12-23T12:00:00", checkedOutAt: null,
      hasExtraMembers: true, extraMembers: 3, staffStatus: "PENDING", gateStatus: "CHECKED_IN", photoUrl: "" };
    for (const body of [[row], { success: true, data: [row] }, { success: true, data: { content: [row] } }]) {
      get.mockResolvedValueOnce(body);
      const rows = await visitorService.list();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ visitorId: "VIS-1", extraMembers: "3", gateStatus: "CHECKED IN", photo: undefined, checkedOutAt: undefined });
      expect(rows[0].checkedInAt).toBe("2026-12-23T12:00:00+05:30");
    }
    get.mockResolvedValueOnce({ success: true, data: [] });
    expect(await visitorService.list()).toEqual([]);
  });

  it("list() rejects on API failure instead of falling back", async () => {
    get.mockResolvedValueOnce({ success: false, message: "boom" });
    await expect(visitorService.list()).rejects.toThrow("boom");
    get.mockRejectedValueOnce(new Error("network"));
    await expect(visitorService.list()).rejects.toThrow("network");
  });

  it("keeps an explicit offset on timestamps", () => {
    expect(fromApiVisitor({ checkedInAt: "2026-12-23T06:30:00Z" }).checkedInAt).toBe("2026-12-23T06:30:00Z");
  });

  it("fills Person to Meet from the employee record when the list only has employee_id", async () => {
    const base = { checkedInAt: "2026-12-23T12:00:00", staffStatus: "PENDING", gateStatus: "PENDING" };
    get.mockImplementation(async (url: string) => {
      if (url === "/visitors") {
        return { success: true, data: [
          { ...base, id: "1", visitorId: "V1", employeeId: "uuid-john" },
          { ...base, id: "2", visitorId: "V2", employeeId: "uuid-kumar" },
          { ...base, id: "3", visitorId: "V3", employeeId: "uuid-john" },
          { ...base, id: "4", visitorId: "V4", employeeId: "uuid-gone" },
          { ...base, id: "5", visitorId: "V5" },
          { ...base, id: "6", visitorId: "V6", employeeId: "uuid-x", employeeName: "From API", department: "HR" },
        ] };
      }
      if (url.endsWith("uuid-john")) return { data: { id: "uuid-john", firstName: "John", lastName: "D", department: "Sales" } };
      if (url.endsWith("uuid-kumar")) return { data: { id: "uuid-kumar", name: "Kumar", department: "IT" } };
      throw new Error("404");
    });
    const rows = await visitorService.list();
    expect(rows.map((r) => [r.employeeName, r.department])).toEqual([
      ["John D", "Sales"], ["Kumar", "IT"], ["John D", "Sales"], ["", ""], ["", ""], ["From API", "HR"],
    ]);
    // one lookup per distinct employee that needed it (john once, kumar, gone) � not per row
    const lookups = get.mock.calls.map((c) => c[0] as string).filter((u) => u !== "/visitors");
    expect(lookups).toHaveLength(3);
    get.mockReset();
  });

  it("reads a nested employee object from the list response", () => {
    const v = fromApiVisitor({ id: "1", visitorId: "V1", employee: { id: "e1", fullName: "Nested Name", department: { departmentName: "Ops" } } });
    expect([v.employeeId, v.employeeName, v.department]).toEqual(["e1", "Nested Name", "Ops"]);
  });
});

describe("lookupMobile", () => {
  const v = (over: Partial<VisitorRecord>): VisitorRecord => ({ ...record, ...over });
  it("groups visits by mobile (ignoring +91/spaces), newest first, and finds the active one", () => {
    const rows = [
      v({ id: "a", visitorId: "V-OLD", mobile: "9865326598", checkedInAt: "2026-12-22T05:00:00.000Z", checkedOutAt: "2026-12-22T07:00:00.000Z" }),
      v({ id: "b", visitorId: "V-NEW", mobile: "+91 98653 26598", checkedInAt: "2026-12-23T05:00:00.000Z" }),
      v({ id: "c", visitorId: "V-OTHER", mobile: "9000000000" }),
    ];
    const r = lookupMobile(rows, "9865326598");
    expect(r.visits.map((x) => x.visitorId)).toEqual(["V-NEW", "V-OLD"]);
    expect(r.last?.visitorId).toBe("V-NEW");
    expect(r.active?.visitorId).toBe("V-NEW");
  });
  it("known number with every visit checked out → no active visit; unknown number → nothing", () => {
    const rows = [v({ mobile: "9865326598", checkedOutAt: "2026-12-23T07:00:00.000Z" })];
    const r = lookupMobile(rows, "9865326598");
    expect(r.last).toBeDefined();
    expect(r.active).toBeUndefined();
    expect(lookupMobile(rows, "9111111111")).toEqual({ visits: [], last: undefined, active: undefined });
    expect(lookupMobile(rows, "123")).toEqual({ visits: [], last: undefined, active: undefined });
  });
});
