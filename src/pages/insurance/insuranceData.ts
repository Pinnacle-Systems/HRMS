import dayjs from "dayjs";
import { getInitials } from "../visitor-management/visitorData";

export { getInitials };

// ─── Types ──────────────────────────────────────────────────────────────────

export type InsuranceItem = "Vehicle" | "Machine" | "Company";
export type InsuranceStatus = "Active" | "Inactive" | "Pending";

export interface SavedField {
  /** Field Key from Coverage Page Config. */
  key: string;
  label: string;
  type: string;
  value: string;
}

export interface InsuranceRecord {
  /** Internal unique key */
  id: string;
  /** Coverage name from Coverage Master */
  item: string;
  coverageCategoryId?: string;
  coverageCategory?: string;
  /** Foreign key: `id` of a Vehicle Master record */
  vehicleMasterId?: string;
  /** Number at the time of saving, shown if the vehicle is later deleted */
  vehicleNumber?: string;
  /** Values of the fields configured for the coverage and category */
  fields?: SavedField[];
  /** Policy status */
  status: InsuranceStatus;
  /** ISO timestamps */
  createdAt: string;
  updatedAt: string;
  // Entered by the earlier form. Kept so those records lose nothing; blank on new ones.
  proposerName: string;
  policyNo: string;
  startDate: string;
  endDate: string;
  claimNo: string;
}

export interface InsuranceFormValues {
  item: string;
  coverageCategoryId: string;
  coverageCategory: string;
  vehicleMasterId: string;
  vehicleNumber: string;
  fields: SavedField[];
  status: InsuranceStatus;
}

/** Keyed by form property, or by Field Key for a configured field. */
export type InsuranceFormErrors = Record<string, string | undefined>;

// ─── Constants ──────────────────────────────────────────────────────────────

export const INSURANCE_ITEMS: InsuranceItem[] = ["Vehicle", "Machine", "Company"];

export const INSURANCE_STATUSES: InsuranceStatus[] = ["Active", "Inactive", "Pending"];

export const EMPTY_INSURANCE_FORM: InsuranceFormValues = {
  item: "",
  coverageCategoryId: "",
  coverageCategory: "",
  vehicleMasterId: "",
  vehicleNumber: "",
  fields: [],
  status: "Active",
};

/** Status badge colors matching the Visitor Management StatusChip palette. */
export const INSURANCE_STATUS_STYLES: Record<InsuranceStatus, { bg: string; fg: string }> = {
  Active: { bg: "#dcfce7", fg: "#166534" },
  Inactive: { bg: "#f1f5f9", fg: "#475569" },
  Pending: { bg: "#fef3c7", fg: "#92400e" },
};

export const INSURANCE_STORAGE_KEY = "hrms-insurance-v1";

/** The date a policy is reported under: its start date, or when it was created if it has none. */
export const policyDate = (record: InsuranceRecord) => record.startDate || record.createdAt;

// ─── IDs & Formatting ───────────────────────────────────────────────────────

export function newInsuranceKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `ins-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** Converts "YYYY-MM-DD" (or ISO string) to "DD-MM-YYYY". Returns "—" when empty/invalid. */
export function formatInsuranceDate(dateStr?: string): string {
  if (!dateStr) return "—";
  const parsed = dayjs(dateStr);
  if (!parsed.isValid()) return "—";
  return parsed.format("DD-MM-YYYY");
}

/** Formats period as "DD-MM-YYYY to DD-MM-YYYY", matching e.g. "12-11-2021 to 12-11-2022". */
export function formatInsurancePeriod(startDate?: string, endDate?: string): string {
  const start = startDate && dayjs(startDate).isValid() ? dayjs(startDate).format("DD-MM-YYYY") : "";
  const end = endDate && dayjs(endDate).isValid() ? dayjs(endDate).format("DD-MM-YYYY") : "";
  if (start && end) return `${start} to ${end}`;
  if (start) return `From ${start}`;
  if (end) return `Until ${end}`;
  return "—";
}

const IST = "Asia/Kolkata";

export function formatIstDateTime(iso?: string): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const day = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: IST,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
  return `${day}, ${time}`;
}

// ─── Validation & Mapping ───────────────────────────────────────────────────

export function validateInsuranceForm(values: InsuranceFormValues): InsuranceFormErrors {
  const errors: InsuranceFormErrors = {};

  if (!values.item) errors.item = "Select a coverage";
  if (!values.coverageCategoryId) errors.coverageCategoryId = "Select a coverage category";
  if (!values.vehicleMasterId) errors.vehicleMasterId = "Select a vehicle";
  // Coverage Page Config marks no field as required, so only the formats are checked.
  values.fields.forEach(({ key, type, value }) => {
    if (!value) return;
    if (type === "number" && Number.isNaN(Number(value))) errors[key] = "Enter a valid number";
    if (type === "date" && !dayjs(value).isValid()) errors[key] = "Enter a valid date";
    if (type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
      errors[key] = "Enter a valid email address";
    }
  });
  if (!values.status) errors.status = "Select a status";

  return errors;
}

export function recordToForm(record: InsuranceRecord): InsuranceFormValues {
  return {
    item: record.item,
    coverageCategoryId: record.coverageCategoryId ?? "",
    coverageCategory: record.coverageCategory ?? "",
    vehicleMasterId: record.vehicleMasterId ?? "",
    vehicleNumber: record.vehicleNumber ?? "",
    fields: record.fields ?? [],
    status: record.status,
  };
}

/** "Label: value" of every filled field, for one-line summaries. Old records show their old details. */
export function recordSummary(r: InsuranceRecord): string {
  const parts = r.fields?.length
    ? r.fields.filter((f) => f.value).map((f) => `${f.label}: ${fieldText(f)}`)
    : [r.proposerName, r.policyNo && `Policy ${r.policyNo}`, r.claimNo && `Claim ${r.claimNo}`];
  return parts.filter(Boolean).join(" · ");
}

export const fieldText = (f: SavedField) =>
  !f.value ? "—" : f.type === "date" ? formatInsuranceDate(f.value) : f.value;
