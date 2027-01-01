import dayjs from "dayjs";
import { getInitials } from "../visitor-management/visitorData";

export { getInitials };

// ─── Types ──────────────────────────────────────────────────────────────────

export type InsuranceItem = "Vehicle" | "Machine" | "Property";
export type InsuranceStatus = "Active" | "Inactive" | "Pending";

export interface SavedField {
  /** Field Key from Coverage Page Config. */
  key: string;
  label: string;
  type: string;
  value: string;
}

export interface InsuranceAttachment {
  /** Key of the stored file */
  id: string;
  name: string;
  type: string;
  size: number;
  /** A newly chosen file that has not been saved yet; never part of a record */
  file?: File;
  /** Where the server holds the file, for one that is not kept in this browser */
  url?: string;
}

export interface InsuranceRecord {
  /** Internal unique key */
  id: string;
  /** Document ID shown to users; set once, absent on records saved before it existed */
  docId?: string;
  /** "YYYY-MM-DD" */
  docDate?: string;
  /** Coverage name from Coverage Master */
  item: string;
  coverageCategoryId?: string;
  coverageCategory?: string;
  /** Foreign key: `id` of a Vehicle Master record */
  vehicleMasterId?: string;
  /** Number at the time of saving, shown if the vehicle is later deleted */
  vehicleNumber?: string;
  /** Foreign key: `machineId` of a Machine Master record; blank or absent when no machine is chosen */
  machineMasterId?: string;
  /** Machine Number at the time of saving, shown if the machine is later deleted */
  machineNumber?: string;
  /** Foreign key: `propertyId` of a Property Master record; absent on documents saved before the field existed */
  propertyMasterId?: string;
  /** Property Name at the time of saving, shown if the property is later deleted */
  propertyName?: string;
  /** Values of the fields configured for the coverage and category */
  fields?: SavedField[];
  /** Coverage period as "YYYY-MM-DD"; blank on records saved without it */
  startDate: string;
  endDate: string;
  /** Days before `endDate` when the reminder starts; absent or null when not set */
  reminderStartDays?: number | null;
  // Policy details, all optional. Records saved before these existed do not have them.
  insuranceCompany?: string;
  /** Foreign key: `id` of an Insurance Type Master item */
  insuranceTypeId?: string;
  /** Name at the time of saving, shown if the master item is later removed */
  insuranceType?: string;
  idv?: number | null;
  premium?: number | null;
  previousInsurer?: string;
  previousPolicyNumber?: string;
  /** One of RENEWAL_FREQUENCIES; blank or absent when not set */
  renewalFrequency?: string;
  /** The number entered with the renewal frequency */
  renewalValue?: number | null;
  attachment?: InsuranceAttachment | null;
  /** Optional free text; may have several lines */
  remarks?: string;
  /** Policy status */
  status: InsuranceStatus;
  /** ISO timestamps */
  createdAt: string;
  updatedAt: string;
  /** Insurance Policy Number */
  policyNo: string;
  // Entered by the earlier form. Kept so those records lose nothing; blank on new ones.
  proposerName: string;
  claimNo: string;
}

export interface InsuranceFormValues {
  docId: string;
  docDate: string;
  item: string;
  coverageCategoryId: string;
  coverageCategory: string;
  vehicleMasterId: string;
  vehicleNumber: string;
  machineMasterId: string;
  machineNumber: string;
  propertyMasterId: string;
  propertyName: string;
  insuranceCompany: string;
  policyNo: string;
  insuranceTypeId: string;
  insuranceType: string;
  /** Amounts are kept as typed; saved as numbers */
  idv: string;
  premium: string;
  previousInsurer: string;
  previousPolicyNumber: string;
  renewalFrequency: string;
  /** Kept as typed; saved as a number */
  renewalValue: string;
  startDate: string;
  endDate: string;
  /** Kept as typed; saved as a number */
  reminderStartDays: string;
  fields: SavedField[];
  attachment: InsuranceAttachment | null;
  remarks: string;
  status: InsuranceStatus;
}

/** Keyed by form property, or by Field Key for a configured field. */
export type InsuranceFormErrors = Record<string, string | undefined>;

export const RENEWAL_FREQUENCIES = ["Day", "Weekly", "Monthly", "Yearly"];

const RENEWAL_UNITS = { Day: "day", Weekly: "week", Monthly: "month", Yearly: "year" } as const;

/**
 * The last day of the period, the day before it renews: 01-04-2026 for 1 year ends 31-03-2027.
 * Blank until all three are filled in.
 */
export function expiryDate(startDate: string, frequency: string, value: string): string {
  const unit = RENEWAL_UNITS[frequency as keyof typeof RENEWAL_UNITS];
  const start = dayjs(startDate);
  if (!unit || !startDate || !start.isValid() || !Number(value)) return "";
  const renewal = start.add(Number(value), unit);
  // A shorter month has no matching date (31-01 plus 1 month), so its last day already ends the period.
  const shortened = (unit === "month" || unit === "year") && renewal.date() < start.date();
  return (shortened ? renewal : renewal.subtract(1, "day")).format("YYYY-MM-DD");
}

/** A money amount as typed: digits, with at most two decimal places. */
export const AMOUNT_INPUT = /^\d{0,12}(\.\d{0,2})?$/;

// ─── Constants ──────────────────────────────────────────────────────────────

export const INSURANCE_ITEMS: InsuranceItem[] = ["Vehicle", "Machine", "Property"];

export const INSURANCE_STATUSES: InsuranceStatus[] = ["Active", "Inactive", "Pending"];

export const EMPTY_INSURANCE_FORM: InsuranceFormValues = {
  docId: "",
  docDate: "",
  item: "",
  coverageCategoryId: "",
  coverageCategory: "",
  vehicleMasterId: "",
  vehicleNumber: "",
  machineMasterId: "",
  machineNumber: "",
  propertyMasterId: "",
  propertyName: "",
  insuranceCompany: "",
  policyNo: "",
  insuranceTypeId: "",
  insuranceType: "",
  idv: "",
  premium: "",
  previousInsurer: "",
  previousPolicyNumber: "",
  renewalFrequency: "",
  renewalValue: "",
  startDate: "",
  endDate: "",
  reminderStartDays: "",
  fields: [],
  attachment: null,
  remarks: "",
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

/**
 * "26-27/DM-" for dates from 1 April 2026 to 31 March 2027: the financial year, then DM for
 * Document Management. A serial number that restarts each year follows it.
 */
export function docIdPrefix(date: dayjs.Dayjs = dayjs()): string {
  const start = date.month() >= 3 ? date.year() : date.year() - 1;
  const twoDigits = (year: number) => String(year % 100).padStart(2, "0");
  return `${twoDigits(start)}-${twoDigits(start + 1)}/DM-`;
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

// ─── Expiry Reminder ────────────────────────────────────────────────────────

export interface ExpiryReminder {
  tone: "soon" | "today" | "expired";
  text: string;
}

/**
 * The alert for a record on `today` ("YYYY-MM-DD"), or null when none is due. The reminder starts
 * `reminderStartDays` before the expire date; the day itself and afterwards are always reported.
 * Whole calendar dates are compared, so the time of day and time zone offsets play no part.
 */
export function expiryReminder(
  { status, endDate, reminderStartDays }: Pick<InsuranceRecord, "status" | "endDate" | "reminderStartDays">,
  today: string,
): ExpiryReminder | null {
  if (status === "Inactive" || !endDate) return null;
  const date = endDate.slice(0, 10);
  const end = dayjs(date);
  // dayjs rolls an impossible date such as 31-02 into the next month, so it must read back the same.
  if (!end.isValid() || end.format("YYYY-MM-DD") !== date) return null;

  const days = end.diff(dayjs(today), "day");
  const on = end.format("DD-MM-YYYY");
  if (days < 0) return { tone: "expired", text: `Expired on ${on}` };
  if (days === 0) return { tone: "today", text: `Expires on ${on} (Today)` };
  if (reminderStartDays == null || days > reminderStartDays) return null;
  return { tone: "soon", text: `Expires on ${on} (${days} ${days === 1 ? "Day" : "Days"} Remaining)` };
}

// ─── Insured Subject ────────────────────────────────────────────────────────

export type CoverageSubject = "vehicle" | "machine" | "property";

/** The master record a coverage insures, going by its name; null for any other coverage. */
export function coverageSubject(item: string): CoverageSubject | null {
  const name = item.trim().toLowerCase();
  return name === "vehicle" || name === "machine" || name === "property" ? name : null;
}

/** The Vehicle, Machine and Property selections, all empty. */
export const NO_SUBJECT = {
  vehicleMasterId: "",
  vehicleNumber: "",
  machineMasterId: "",
  machineNumber: "",
  propertyMasterId: "",
  propertyName: "",
};

/** Keeps only the selection that belongs to the coverage. Other coverages are left as they are. */
export function onlySubjectValues<T extends typeof NO_SUBJECT & { item: string }>(values: T): T {
  const subject = coverageSubject(values.item);
  if (!subject) return values;
  return {
    ...values,
    ...(subject === "vehicle" ? {} : { vehicleMasterId: "", vehicleNumber: "" }),
    ...(subject === "machine" ? {} : { machineMasterId: "", machineNumber: "" }),
    ...(subject === "property" ? {} : { propertyMasterId: "", propertyName: "" }),
  };
}

// ─── Validation & Mapping ───────────────────────────────────────────────────

export function validateInsuranceForm(values: InsuranceFormValues): InsuranceFormErrors {
  const errors: InsuranceFormErrors = {};

  if (!values.item) errors.item = "Select a coverage";
  if (!values.coverageCategoryId) errors.coverageCategoryId = "Select a coverage category";
  const subject = coverageSubject(values.item);
  if (subject === "vehicle" && !values.vehicleMasterId) errors.vehicleMasterId = "Select a vehicle";
  if (subject === "property" && !values.propertyMasterId) errors.propertyMasterId = "Select a property";
  (["idv", "premium"] as const).forEach((key) => {
    const amount = values[key];
    if (amount && (!AMOUNT_INPUT.test(amount) || Number.isNaN(Number(amount)))) {
      errors[key] = "Enter a valid amount";
    }
  });
  // Expire Date is calculated from these. A record that already has one may leave both blank.
  const needsRenewal = !values.endDate;
  if (values.renewalValue && !/^[1-9]\d*$/.test(values.renewalValue)) {
    errors.renewalValue = "Enter a whole number greater than 0";
  } else if (!values.renewalValue && (needsRenewal || values.renewalFrequency)) {
    errors.renewalValue = "Enter a value for the renewal frequency";
  }
  if (!values.renewalFrequency && (needsRenewal || values.renewalValue)) {
    errors.renewalFrequency = "Select a renewal frequency";
  }
  // The date pickers accept the years 1900 to 2099.
  const isDate = (value: string) => dayjs(value).isValid() && /^(19|20)\d\d-/.test(value);
  if (!values.docDate) errors.docDate = "Select a document date";
  else if (!isDate(values.docDate)) errors.docDate = "Enter a valid date";
  if (!values.startDate) errors.startDate = "Select a start date";
  else if (!isDate(values.startDate)) errors.startDate = "Enter a valid date";
  if (!values.endDate) errors.endDate = "Fill in Start Date and renewal details";
  else if (!isDate(values.endDate)) errors.endDate = "Expire date is out of range";
  else if (!errors.startDate && values.endDate < values.startDate) {
    errors.endDate = "Expire date cannot be before start date";
  }
  if (!/^\d*$/.test(values.reminderStartDays)) {
    errors.reminderStartDays = "Enter a whole number, 0 or greater";
  }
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
    docId: record.docId ?? "",
    docDate: record.docDate ?? "",
    item: record.item,
    coverageCategoryId: record.coverageCategoryId ?? "",
    coverageCategory: record.coverageCategory ?? "",
    vehicleMasterId: record.vehicleMasterId ?? "",
    vehicleNumber: record.vehicleNumber ?? "",
    machineMasterId: record.machineMasterId ?? "",
    machineNumber: record.machineNumber ?? "",
    propertyMasterId: record.propertyMasterId ?? "",
    propertyName: record.propertyName ?? "",
    insuranceCompany: record.insuranceCompany ?? "",
    policyNo: record.policyNo ?? "",
    insuranceTypeId: record.insuranceTypeId ?? "",
    insuranceType: record.insuranceType ?? "",
    idv: String(record.idv ?? ""),
    premium: String(record.premium ?? ""),
    previousInsurer: record.previousInsurer ?? "",
    previousPolicyNumber: record.previousPolicyNumber ?? "",
    renewalFrequency: record.renewalFrequency ?? "",
    renewalValue: String(record.renewalValue ?? ""),
    startDate: record.startDate ?? "",
    endDate: record.endDate ?? "",
    reminderStartDays: String(record.reminderStartDays ?? ""),
    fields: record.fields ?? [],
    attachment: record.attachment ?? null,
    remarks: record.remarks ?? "",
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
