/**
 * Readers for the billing responses. Swagger does not describe their shapes, so
 * each reader accepts the likely field names and returns null / [] otherwise.
 * Money is only ever read from the server, never calculated here.
 */
import type { BillingProfile } from "../../services/modules/subscriptionBilling";

type Json = Record<string, unknown>;

export const asRecord = (value: unknown): Json | null =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Json)
    : null;

/** Drops the `{ success, data }` envelope when there is one. */
export const unwrap = (value: unknown): unknown => {
  const record = asRecord(value);
  return record && "data" in record ? record.data : value;
};

const payload = (value: unknown) => asRecord(unwrap(value));

export const text = (record: Json | null, ...keys: string[]) => {
  for (const key of keys) {
    const value = record?.[key];
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }
  return "";
};

export const num = (record: Json | null, ...keys: string[]) => {
  for (const key of keys) {
    const value = record?.[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value)))
      return Number(value);
  }
  return null;
};

export const list = (value: unknown): Json[] => {
  if (Array.isArray(value)) return value.map(asRecord).filter((r): r is Json => r !== null);
  const record = asRecord(value);
  for (const key of ["content", "items", "documents", "results", "data"]) {
    const nested = record?.[key];
    if (Array.isArray(nested) || asRecord(nested)) return list(nested);
  }
  return [];
};

export const titleCase = (value: string) =>
  value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[._-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export const formatMoney = (value: number | null, currency = "INR") => {
  if (value === null) return "—";
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(value);
  } catch {
    return `${currency} ${value}`;
  }
};

export const errorMessage = (error: unknown, fallback: string) => {
  const message = asRecord(error)?.message ?? (error instanceof Error ? error.message : "");
  return typeof message === "string" && message ? message : fallback;
};

/* ---------------------------------------------------------------- status */

export type StatusView = {
  state: string;
  tone: "success" | "warning" | "error";
  label: string;
  planName: string;
  billingCycle: string;
  periodStart: string;
  periodEnd: string;
  daysLeft: number | null;
  expired: boolean;
  blocking: boolean;
  canPay: boolean;
};

export const readStatus = (value: unknown, now = Date.now()): StatusView => {
  const record = payload(value);
  const state = text(record, "status", "state").toUpperCase() || "UNKNOWN";
  const periodEnd = text(record, "periodEnd", "currentPeriodEnd", "endDate");
  let daysLeft = num(record, "daysLeft", "daysRemaining");
  if (daysLeft === null && periodEnd) {
    const end = new Date(periodEnd).getTime();
    if (!Number.isNaN(end)) daysLeft = Math.ceil((end - now) / 86_400_000);
  }
  const blocking = record?.blocking === true || record?.blocked === true;
  const expired =
    /EXPIRED|LAPSED|SUSPENDED|CANCELLED/.test(state) || (daysLeft !== null && daysLeft < 0);
  const tone =
    blocking || expired
      ? "error"
      : (daysLeft !== null && daysLeft <= 7) || /DUE|GRACE|PENDING/.test(state)
        ? "warning"
        : "success";

  return {
    state,
    tone,
    label: blocking ? "Access blocked" : titleCase(state),
    planName: text(record, "planName", "planCode") || "Subscription",
    billingCycle: text(record, "billingCycle"),
    periodStart: text(record, "periodStart", "currentPeriodStart", "startDate"),
    periodEnd,
    daysLeft,
    expired,
    blocking,
    canPay: record?.canPay !== false,
  };
};

/* ------------------------------------------------------------- breakdown */

export type Line = { label: string; detail: string; amount: number | null };

export type Breakdown = {
  lines: Line[];
  summary: { label: string; amount: number }[];
  total: number | null;
  currency: string;
};

const SUMMARY: [string, string[]][] = [
  ["Difference for the days left", ["proratedDifference", "proratedAmount", "difference"]],
  ["Subtotal", ["subtotal", "subTotal", "taxableTotal", "taxableAmount"]],
  ["Discount", ["discountTotal", "discount", "discountAmount", "cycleDiscount", "cycleDiscountAmount"]],
  ["CGST", ["cgst", "cgstAmount"]],
  ["SGST", ["sgst", "sgstAmount"]],
  ["IGST", ["igst", "igstAmount"]],
  ["Tax", ["tax", "taxAmount", "gstAmount", "gst"]],
];

export const readBreakdown = (record: Json | null): Breakdown => {
  const rawLines = record?.lines ?? record?.lineItems ?? record?.items ?? record?.breakdown;
  return {
    lines: list(rawLines).map((line, index) => {
      const quantity = text(line, "quantity", "qty");
      return {
        label: text(line, "description", "label", "name", "code") || `Item ${index + 1}`,
        detail: quantity ? `Qty ${quantity}` : "",
        amount: num(line, "amount", "total", "lineTotal", "amountDue"),
      };
    }),
    summary: SUMMARY.flatMap(([label, keys]) => {
      const amount = num(record, ...keys);
      return amount ? [{ label, amount }] : [];
    }),
    total: num(record, "amountDue", "totalAmount", "total", "grandTotal", "payableAmount", "amount"),
    currency: text(record, "currency") || "INR",
  };
};

export type DueView = Breakdown & { id: string; reference: string; dueDate: string };

export const readDue = (value: unknown): DueView | null => {
  const record = payload(value);
  if (!record || record.open === false) return null;
  const request = "paymentRequest" in record ? asRecord(record.paymentRequest) : record;
  if (!request) return null;
  const breakdown = readBreakdown(request);
  const id = text(request, "id", "paymentRequestId");
  if (record.open !== true && !id && breakdown.total === null) return null;
  return {
    ...breakdown,
    id,
    reference: text(request, "requestNumber", "documentNumber", "number", "reference"),
    dueDate: text(request, "dueDate", "dueBy", "expiresAt"),
  };
};

/* ------------------------------------------------------ usage and limits */

export type UsageView = {
  staff: { used: number; limit: number | null } | null;
  ess: {
    used: number;
    free: number | null;
    billable: number;
    rate: number | null;
    expectedCharge: number | null;
  } | null;
};

export const readUsage = (value: unknown): UsageView => {
  const record = payload(value);
  const staff = asRecord(record?.staffSeats);
  const ess = asRecord(record?.essPool);
  const chargeKeys = [
    "expectedCharge",
    "estimatedCharge",
    "expectedAmount",
    "expectedEssCharge",
    "nextRenewalCharge",
    "meteredAmount",
  ];
  return {
    staff: staff && {
      used: num(staff, "seatsUsed", "used") ?? 0,
      limit: num(staff, "seatLimit", "limit"),
    },
    ess: ess && {
      used: num(ess, "used", "seatsUsed") ?? 0,
      free: num(ess, "free", "freeLimit"),
      billable: num(ess, "extraBillable", "billable") ?? 0,
      rate: num(ess, "pricePerUserPerMonth"),
      expectedCharge: num(ess, ...chargeKeys) ?? num(record, ...chargeKeys),
    },
  };
};

export type Limit = { key: string; name: string; limit: number | null; unit: string };

export const readLimits = (value: unknown): Limit[] =>
  list(payload(value)?.features)
    .filter((feature) => text(feature, "type").toUpperCase() === "LIMIT")
    .map((feature) => ({
      key: text(feature, "key", "code"),
      name: text(feature, "name") || titleCase(text(feature, "key", "code")),
      limit: num(feature, "limit", "value"),
      unit: text(feature, "unit"),
    }));

/** Number of records in a paged list response, when it can be told. */
export const readTotal = (value: unknown): number | null => {
  const body = unwrap(value);
  const total = num(asRecord(body), "totalElements", "total", "totalItems");
  if (total !== null) return total;
  const content = Array.isArray(body) ? body : asRecord(body)?.content;
  return Array.isArray(content) ? content.length : null;
};

/* ------------------------------------------------------------- documents */

export type BillingDocument = {
  id: string;
  number: string;
  kind: string;
  issuedOn: string;
  periodStart: string;
  periodEnd: string;
  amount: number | null;
  currency: string;
  status: string;
};

export const readDocuments = (value: unknown): BillingDocument[] =>
  list(value).map((record, index) => ({
    id: text(record, "id", "documentId"),
    number:
      text(record, "documentNumber", "invoiceNumber", "requestNumber", "number") ||
      `Document ${index + 1}`,
    kind: titleCase(text(record, "docType", "type", "documentType", "kind")),
    issuedOn: text(record, "issuedOn", "date", "issuedAt", "invoiceDate", "createdAt"),
    periodStart: text(record, "periodStart"),
    periodEnd: text(record, "periodEnd"),
    amount: num(record, "grandTotal", "totalAmount", "amount", "total", "amountDue"),
    currency: text(record, "currency") || "INR",
    status: titleCase(text(record, "status")),
  }));

/* -------------------------------------------------------------- payments */

export type CheckoutOrder = {
  orderId: string;
  keyId: string;
  /** In the smallest currency unit, exactly as the server sent it. */
  amount: number | null;
  currency: string;
  merchantName: string;
  /** Id for the "Already paid?" check, when the order response carries one. */
  statusId: string;
};

export const readOrder = (value: unknown): CheckoutOrder => {
  const record = payload(value);
  const orderId = text(record, "orderId", "razorpayOrderId", "id");
  const keyId = text(record, "keyId", "razorpayKeyId", "key");
  if (!orderId || !keyId) {
    throw new Error("The server did not return the payment checkout details.");
  }
  const numericId = (key: string) => {
    const id = text(record, key);
    return /^\d+$/.test(id) ? id : "";
  };
  return {
    orderId,
    keyId,
    amount: num(record, "amountInPaise", "amount"),
    currency: text(record, "currency") || "INR",
    merchantName: text(record, "merchantName", "name") || "HRMS",
    statusId: numericId("paymentId") || numericId("paymentRequestId"),
  };
};

const PAID = ["PAID", "CAPTURED", "SUCCESS", "COMPLETED"];

export const paymentState = (value: unknown) => {
  const record = payload(value);
  return text(record, "status", "paymentStatus").toUpperCase();
};

/** A 2xx from verify confirms the payment unless the body says otherwise. */
export const isVerified = (value: unknown) => {
  const outer = asRecord(value);
  const record = payload(value);
  if (outer?.success === false || record?.verified === false || record?.success === false) {
    return false;
  }
  const state = paymentState(value);
  return !state || PAID.includes(state);
};

/** The status check confirms a payment only when it says so. */
export const isPaidStatus = (value: unknown) =>
  payload(value)?.paid === true || PAID.includes(paymentState(value));

/* ------------------------------------------------------- billing details */

export const readProfile = (value: unknown): BillingProfile => {
  const record = payload(value);
  return {
    legalName: text(record, "legalName"),
    gstin: text(record, "gstin"),
    stateCode: text(record, "stateCode"),
    address: text(record, "address"),
    billingEmail: text(record, "billingEmail"),
    mobile: text(record, "mobile"),
  };
};

const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export const validateProfile = (profile: BillingProfile) => {
  const errors: Partial<Record<keyof BillingProfile, string>> = {};
  if (!profile.legalName.trim()) errors.legalName = "Enter the company's legal name";
  if (profile.gstin.trim() && !GSTIN.test(profile.gstin.trim().toUpperCase())) {
    errors.gstin = "GSTIN is 15 characters, e.g. 33ABCDE1234F1Z5";
  }
  if (profile.billingEmail.trim() && !/^\S+@\S+\.\S+$/.test(profile.billingEmail.trim())) {
    errors.billingEmail = "Enter a valid email address";
  }
  if (profile.mobile.trim() && !/^\+?[\d\s-]{10,15}$/.test(profile.mobile.trim())) {
    errors.mobile = "Enter a valid mobile number";
  }
  return errors;
};
