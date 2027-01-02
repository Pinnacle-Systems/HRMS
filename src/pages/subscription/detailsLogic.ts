/**
 * Readers for /subscription/details and /subscription/extra-employees, matching
 * real responses. The shape of one entry in `addons` or `employees` has not been
 * seen yet (both were empty), so those field names are assumptions.
 */
import { asRecord, list, num, text, titleCase, unwrap } from "./billingLogic";

type Json = Record<string, unknown>;

const payload = (value: unknown) => asRecord(unwrap(value));

/** Plain values of a response, for showing it when no field name is recognised. */
export const plainRows = (value: unknown) =>
  Object.entries(payload(value) ?? {}).flatMap(([key, item]) =>
    ["string", "number", "boolean"].includes(typeof item)
      ? [{ label: titleCase(key), value: String(item) }]
      : [],
  );

export type UsedLimit = {
  name: string;
  used: number | null;
  limit: number | null;
  bought: number;
};
export type AddOn = { name: string; quantity: number | null; price: number | null };

const readLimitRows = (source: unknown): UsedLimit[] => {
  const entries: [string, unknown][] = Array.isArray(source)
    ? source.map((item) => [text(asRecord(item), "key", "code"), item])
    : Object.entries(asRecord(source) ?? {});
  return entries.flatMap(([key, item]) => {
    const record = asRecord(item);
    const name = text(record, "name", "label") || titleCase(key);
    if (!name) return [];
    const limit = record ? num(record, "totalAllowed", "limit", "max") : num({ item }, "item");
    return [
      {
        name,
        used: num(record, "used", "current", "usage"),
        bought: num(record, "boughtExtra") ?? 0,
        limit: limit !== null && limit < 0 ? null : limit,
      },
    ];
  });
};

const readAddOns = (source: unknown): AddOn[] =>
  list(source).flatMap((item) => {
    const name = text(item, "name", "label", "description") || titleCase(text(item, "type", "code"));
    return name
      ? [
          {
            name,
            quantity: num(item, "quantity", "qty", "count"),
            price: num(item, "price", "amount", "monthlyPrice"),
          },
        ]
      : [];
  });

/** Changes waiting for the next renewal, as /subscription/details reports them. */
export const readScheduledChanges = (value: unknown) => {
  const changes = asRecord(payload(value)?.scheduledChanges);
  return {
    planCode: text(changes, "planCode"),
    billingCycle: text(changes, "billingCycle").toUpperCase(),
  };
};

export const readDetails = (value: unknown) => {
  const record = payload(value);
  const plan = asRecord(record?.subscription) ?? asRecord(record?.plan) ?? record;
  const period = asRecord(record?.period) ?? plan;
  return {
    planName:
      text(plan, "planName", "name", "planCode") || (typeof record?.plan === "string" ? record.plan : ""),
    monthlyPrice: num(plan, "monthlyPrice", "pricePerMonth"),
    price: num(plan, "price", "planPrice", "amount"),
    currency: text(plan, "currency") || text(record, "currency") || "INR",
    billingCycle: text(record, "billingCycle") || text(plan, "billingCycle"),
    periodStart: text(period, "periodStart", "start", "startDate"),
    periodEnd: text(period, "periodEnd", "end", "endDate"),
    discountPct: num(plan, "cycleDiscountPct"),
    autoRenew: typeof plan?.autoRenew === "boolean" ? plan.autoRenew : null,
    limits: readLimitRows(record?.limits ?? record?.usage ?? plan?.limits),
    addOns: readAddOns(record?.addOns ?? record?.addons),
  };
};

export type ExtraState = "Free" | "Paid" | "Unpaid" | "";

export type ExtraEmployee = { name: string; code: string; joined: string; state: ExtraState };

const employeeRows = (record: Json | null): Json[] => {
  for (const key of ["employees", "extraEmployeeList", "members", "extraEmployees"]) {
    if (Array.isArray(record?.[key])) return list(record[key]);
  }
  return [];
};

export const readExtraEmployees = (value: unknown, includeAll = false) => {
  const record = payload(value);
  const rows = employeeRows(record);
  const free = num(record, "freeEmployees", "freeLimit", "free");
  const paid = num(record, "paidExtraEmployees", "paidExtra", "paid");
  const extra =
    num(record, "extraEmployees", "extraCount", "billableExtras", "extraBillable") ??
    (!includeAll && Array.isArray(record?.extraEmployees) ? rows.length : null);
  const payNow = asRecord(record?.payNow)?.required === true;
  const unpaid =
    num(record, "unpaidExtraEmployees", "unpaidExtra", "unpaid") ??
    (extra !== null && paid !== null ? Math.max(extra - paid, 0) : null);

  const stateOf = (row: Json, index: number): ExtraState => {
    const named = text(row, "paymentStatus", "billingStatus").toUpperCase();
    if (named === "FREE" || row.free === true) return "Free";
    if (named === "PAID" || row.paid === true) return "Paid";
    if (named === "UNPAID" || row.paid === false) return "Unpaid";
    // Documented order: oldest joiner first, the free ones, then the paid extras.
    if (includeAll && free === null) return "";
    const position = includeAll ? index - free! : index;
    if (position < 0) return "Free";
    return paid === null ? "" : position < paid ? "Paid" : "Unpaid";
  };

  const employees: ExtraEmployee[] = rows.map((row, index) => ({
    name:
      text(row, "name", "employeeName", "fullName") ||
      [text(row, "firstName"), text(row, "lastName")].filter(Boolean).join(" ") ||
      `Employee ${index + 1}`,
    code: text(row, "employeeCode", "employeeId", "code"),
    joined: text(row, "joiningDate", "joinedOn", "dateOfJoining"),
    state: stateOf(row, index),
  }));

  return {
    total: num(record, "totalEmployees", "activeEmployees", "employeeCount"),
    free,
    extra,
    paid,
    unpaid,
    payNow,
    price: num(record, "pricePerEmployeePerMonth"),
    extraPerMonth: num(record, "extraAmountPerMonth"),
    nextRenewalExtra: num(record, "nextRenewalExtraBeforeTax"),
    validTill: text(record, "validTill"),
    currency: text(record, "currency") || "INR",
    employees,
  };
};
