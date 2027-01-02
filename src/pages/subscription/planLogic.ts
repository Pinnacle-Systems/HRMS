/**
 * Readers for the change-plan responses. Swagger does not describe them, so the
 * field names below are assumptions, with common alternatives accepted.
 */
import {
  asRecord,
  list,
  num,
  readBreakdown,
  text,
  titleCase,
  unwrap,
  type Breakdown,
} from "./billingLogic";
import { readScheduledChanges } from "./detailsLogic";

type Json = Record<string, unknown>;

export type Direction = "UPGRADE" | "DOWNGRADE" | "";

export type Plan = {
  code: string;
  name: string;
  monthlyPrice: number | null;
  currency: string;
  direction: Direction;
  current: boolean;
  features: string[];
};

export const CYCLES = [
  { id: "QUARTERLY", label: "Quarterly", discount: "5% discount" },
  { id: "HALF_YEARLY", label: "Half-yearly", discount: "5% discount" },
  { id: "YEARLY", label: "Yearly", discount: "15% discount" },
];

export const cycleLabel = (id: string) =>
  CYCLES.find((cycle) => cycle.id === id.toUpperCase())?.label ?? titleCase(id);

const payload = (value: unknown) => asRecord(unwrap(value));

const readDirection = (record: Json | null): Direction => {
  const value = text(record, "change", "changeType", "direction", "type").toUpperCase();
  return value === "UPGRADE" || value === "DOWNGRADE" ? value : "";
};

const limitText = (name: string, limit: number | null, unit: string) =>
  `${name}: ${limit === null || limit < 0 ? "Unlimited" : limit}${unit ? ` ${unit}` : ""}`;

const readFeatures = (plan: Json) => {
  const entries = [plan.features, plan.limits].flatMap((source): string[] => {
    if (Array.isArray(source)) {
      return source.flatMap((item) => {
        if (typeof item === "string") return [titleCase(item)];
        const feature = asRecord(item);
        if (!feature || feature.enabled === false || feature.included === false) return [];
        const name =
          text(feature, "name", "label") || titleCase(text(feature, "key", "code"));
        if (!name) return [];
        const isLimit =
          text(feature, "type").toUpperCase() === "LIMIT" || "limit" in feature;
        return isLimit
          ? [limitText(name, num(feature, "limit", "value"), text(feature, "unit"))]
          : [name];
      });
    }
    // A plain { "users.max": 10 } map.
    return Object.entries(asRecord(source) ?? {}).map(([key, value]) =>
      limitText(titleCase(key), typeof value === "number" ? value : null, ""),
    );
  });
  return [...new Set(entries)];
};

export const readPlans = (value: unknown, statusValue?: unknown, detailsValue?: unknown) => {
  const body = unwrap(value);
  const record = asRecord(body);
  const status = payload(statusValue);
  const rows = list(record?.plans ?? body);
  const currentCode =
    text(record, "currentPlanCode") || text(status, "planCode", "currentPlanCode");

  const plans: Plan[] = rows.flatMap((row) => {
    const code = text(row, "planCode", "code");
    if (!code) return [];
    const change = text(row, "change", "changeType", "direction").toUpperCase();
    const current =
      row.current === true ||
      row.isCurrent === true ||
      ["CURRENT", "SAME", "NONE"].includes(change) ||
      (!readDirection(row) && code === currentCode);
    return [
      {
        code,
        name: text(row, "name", "planName") || titleCase(code),
        monthlyPrice: num(row, "monthlyPrice", "pricePerMonth", "price"),
        currency: text(row, "currency") || "INR",
        direction: current ? "" : readDirection(row),
        current,
        features: readFeatures(row),
      },
    ];
  });

  const scheduledPlanCode =
    readScheduledChanges(detailsValue).planCode ||
    text(record, "scheduledPlanCode") ||
    text(status, "scheduledPlanCode") ||
    text(rows.find((row) => row.scheduledPlanCode) ?? null, "scheduledPlanCode");

  return { plans, scheduledPlanCode };
};

/** The payment type waiting for the next renewal, or "" when none is. */
export const readScheduledCycle = (
  plansValue: unknown,
  statusValue: unknown,
  detailsValue?: unknown,
) => {
  const status = payload(statusValue);
  const keys = ["scheduledBillingCycle", "pendingBillingCycle", "nextBillingCycle"];
  const scheduled = (
    readScheduledChanges(detailsValue).billingCycle ||
    text(status, ...keys) ||
    text(payload(plansValue), ...keys)
  ).toUpperCase();
  return scheduled === text(status, "billingCycle").toUpperCase() ? "" : scheduled;
};

export type PlanQuote = Breakdown & {
  direction: Direction;
  effectiveFrom: string;
  blockers: string[];
};

const readBlocker = (item: unknown) => {
  if (typeof item === "string") return item;
  const record = asRecord(item);
  const message = text(record, "message", "description", "reason");
  if (message) return message;
  const name =
    text(record, "name", "label") ||
    titleCase(text(record, "key", "resource", "code", "feature")) ||
    "Usage";
  const used = num(record, "used", "current", "usage");
  const limit = num(record, "limit", "allowed", "planLimit");
  return used === null || limit === null
    ? `${name} is above the new plan's limit.`
    : `${name}: you use ${used}, the new plan allows ${limit}.`;
};

export const readPlanQuote = (value: unknown): PlanQuote => {
  const record = payload(value);
  const breakdown = readBreakdown(record);
  return {
    ...breakdown,
    total: num(record, "grandTotal") ?? breakdown.total,
    direction: readDirection(record),
    effectiveFrom: text(record, "effectiveFrom", "effectiveDate"),
    blockers: Array.isArray(record?.blockers) ? record.blockers.map(readBlocker) : [],
  };
};
