import { describe, expect, it } from "vitest";
import {
  isPaidStatus,
  isVerified,
  readDocuments,
  readDue,
  readOrder,
  readStatus,
  readUsage,
  validateProfile,
} from "../../src/pages/subscription/billingLogic";

describe("readStatus", () => {
  it("prefers the server's days left and flags an expired plan", () => {
    expect(readStatus({ status: "ACTIVE", daysLeft: 30 }).tone).toBe("success");
    expect(readStatus({ data: { status: "EXPIRED", daysLeft: -2 } })).toMatchObject({
      expired: true,
      tone: "error",
    });
  });

  it("derives days left from the period end when missing", () => {
    const now = Date.parse("2026-12-30T00:00:00Z");
    expect(readStatus({ periodEnd: "2027-01-04T00:00:00Z" }, now).daysLeft).toBe(5);
  });
});

describe("readDue", () => {
  it("returns null when nothing is open", () => {
    expect(readDue({ open: false })).toBeNull();
    expect(readDue({ data: null })).toBeNull();
    expect(readDue("")).toBeNull();
    expect(readDue({ open: false, paymentRequest: null })).toBeNull();
  });

  it("shows the server total, not a sum of the lines", () => {
    const due = readDue({
      data: {
        open: true,
        paymentRequest: {
          id: 7,
          totalAmount: 1180,
          gstAmount: 180,
          lineItems: [{ description: "Plan", amount: 999 }],
        },
      },
    });
    expect(due).toMatchObject({ id: "7", total: 1180 });
    expect(due?.lines).toEqual([{ label: "Plan", detail: "", amount: 999 }]);
    expect(due?.summary).toEqual([{ label: "Tax", amount: 180 }]);
  });
});

describe("readUsage", () => {
  it("never calculates the ESS charge itself", () => {
    const { ess } = readUsage({
      essPool: { free: 10, used: 14, extraBillable: 4, pricePerUserPerMonth: 25 },
    });
    expect(ess).toMatchObject({ billable: 4, rate: 25, expectedCharge: null });
  });
});

describe("payments", () => {
  it("reads the order without converting the amount", () => {
    expect(
      readOrder({ orderId: "order_1", keyId: "rzp_test_x", amount: 118000, paymentId: 42 }),
    ).toMatchObject({ orderId: "order_1", amount: 118000, currency: "INR", statusId: "42" });
    expect(() => readOrder({ orderId: "order_1" })).toThrow(/checkout details/);
  });

  it("only confirms what the server confirms", () => {
    expect(isVerified({ success: true, data: { status: "PAID" } })).toBe(true);
    expect(isVerified({ success: false })).toBe(false);
    expect(isVerified({ status: "PENDING" })).toBe(false);
    expect(isPaidStatus({ status: "CAPTURED" })).toBe(true);
    expect(isPaidStatus({ success: true })).toBe(false);
    expect(isPaidStatus({ status: "PENDING" })).toBe(false);
  });
});

describe("documents and billing details", () => {
  it("reads a paged document list", () => {
    expect(
      readDocuments({ data: { content: [{ id: 3, invoiceNumber: "INV-3", amount: 50 }] } }),
    ).toEqual([expect.objectContaining({ id: "3", number: "INV-3", amount: 50 })]);
  });

  it("reads the document fields the backend sends", () => {
    const [doc] = readDocuments([
      {
        id: 18,
        docType: "PAYMENT_REQUEST",
        number: "PR/26-27/00003",
        status: "VOID",
        issuedOn: "2026-12-30",
        periodStart: "2026-12-30",
        periodEnd: "2027-12-06",
        currency: "INR",
        subtotal: 33731.51,
        discountTotal: 8432.51,
        taxableTotal: 25299,
        igst: 4553.82,
        grandTotal: 29852.82,
      },
    ]);
    expect(doc).toMatchObject({
      id: "18",
      number: "PR/26-27/00003",
      kind: "Payment Request",
      status: "Void",
      issuedOn: "2026-12-30",
      periodEnd: "2027-12-06",
      amount: 29852.82,
    });
  });

  it("requires a legal name and a well-formed GSTIN", () => {
    const base = { legalName: "Acme", gstin: "", stateCode: "", address: "", billingEmail: "", mobile: "" };
    expect(validateProfile(base)).toEqual({});
    expect(validateProfile({ ...base, gstin: "33abcde1234f1z5" })).toEqual({});
    expect(Object.keys(validateProfile({ ...base, legalName: " ", gstin: "123" }))).toEqual([
      "legalName",
      "gstin",
    ]);
  });
});
