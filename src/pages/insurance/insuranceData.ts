import dayjs from "dayjs";
import { getInitials } from "../visitor-management/visitorData";

export { getInitials };

// ─── Types ──────────────────────────────────────────────────────────────────

export type InsuranceItem = "Vehicle" | "Machine" | "Company";
export type InsuranceStatus = "Active" | "Inactive" | "Pending";

export interface InsuranceRecord {
  /** Internal unique key */
  id: string;
  /** Proposer's (Owner's) Full Name */
  proposerName: string;
  /** Insured item category */
  item: InsuranceItem;
  /** Policy number */
  policyNo: string;
  /** Period start date stored as ISO date string "YYYY-MM-DD" */
  startDate: string;
  /** Period end date stored as ISO date string "YYYY-MM-DD" */
  endDate: string;
  /** Claim number */
  claimNo: string;
  /** Policy status */
  status: InsuranceStatus;
  /** ISO timestamps */
  createdAt: string;
  updatedAt: string;
}

export interface InsuranceFormValues {
  proposerName: string;
  item: InsuranceItem | "";
  policyNo: string;
  startDate: string; // "YYYY-MM-DD" or ""
  endDate: string; // "YYYY-MM-DD" or ""
  claimNo: string;
  status: InsuranceStatus;
}

export type InsuranceFormErrors = Partial<Record<keyof InsuranceFormValues, string>>;

// ─── Constants ──────────────────────────────────────────────────────────────

export const INSURANCE_ITEMS: InsuranceItem[] = ["Vehicle", "Machine", "Company"];

export const INSURANCE_STATUSES: InsuranceStatus[] = ["Active", "Inactive", "Pending"];

export const EMPTY_INSURANCE_FORM: InsuranceFormValues = {
  proposerName: "",
  item: "",
  policyNo: "",
  startDate: "",
  endDate: "",
  claimNo: "",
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

  if (!values.proposerName.trim()) {
    errors.proposerName = "Proposer's full name is required";
  }

  if (!values.item) {
    errors.item = "Select an item";
  }

  if (values.startDate && !dayjs(values.startDate).isValid()) {
    errors.startDate = "Enter a valid start date";
  }

  if (values.endDate && !dayjs(values.endDate).isValid()) {
    errors.endDate = "Enter a valid end date";
  }

  if (
    values.startDate &&
    values.endDate &&
    dayjs(values.startDate).isValid() &&
    dayjs(values.endDate).isValid() &&
    dayjs(values.endDate).isBefore(dayjs(values.startDate), "day")
  ) {
    errors.endDate = "End date cannot be earlier than start date";
  }

  if (!values.status) {
    errors.status = "Select a status";
  }

  return errors;
}

export function recordToForm(record: InsuranceRecord): InsuranceFormValues {
  return {
    proposerName: record.proposerName,
    item: record.item,
    policyNo: record.policyNo,
    startDate: record.startDate,
    endDate: record.endDate,
    claimNo: record.claimNo,
    status: record.status,
  };
}
