import dayjs from "dayjs";

import { deleteAttachment, saveAttachment } from "../attachmentStore";
import type { InsuranceAttachment, InsuranceRecord } from "../insuranceData";
import { SAMPLE_MACHINES } from "./machineSamples";

/**
 * Machine Master is frontend only: records live in this browser's localStorage, and the
 * supporting document files in its IndexedDB (see attachmentStore.ts).
 */
export const STORAGE_KEY = "machineMasterData";
const SEQUENCE_KEY = "machineMasterSequence";

export const MACHINE_CATEGORIES = ["Production", "Utility", "Electrical", "Packaging"];
export const MACHINE_TYPES = ["Automatic", "Semi-Automatic", "Manual"];
export const MACHINE_CONDITIONS = ["Excellent", "Good", "Fair", "Poor"];
export const OPERATIONAL_STATUSES = ["Running", "Under Maintenance", "Idle", "Decommissioned"];
export const CAPACITY_UNITS = ["Units/Hour", "KG", "Ton", "Meter", "Litre"];
export const MAINTENANCE_FREQUENCIES = ["Monthly", "Quarterly", "Half-Yearly", "Yearly"];
export const ACTIVE_STATUSES = ["Active", "Inactive"];

export type MachineFieldKey =
  | "machineCode" | "machineName" | "machineCategory" | "machineType" | "machineGroup"
  | "department" | "location" | "manufacturer" | "modelNumber" | "serialNumber"
  | "purchaseDate" | "purchasePrice" | "insurableValue" | "supplier" | "invoiceNumber"
  | "invoiceDate" | "installationDate" | "warrantyExpiryDate"
  | "capacity" | "capacityUnit" | "powerRating" | "voltage" | "dimensions" | "weight"
  | "manufactureYear"
  | "machineCondition" | "operationalStatus" | "maintenanceFrequency" | "lastMaintenanceDate"
  | "nextMaintenanceDate" | "remarks" | "activeStatus";
  
export type MachineFormValues = Record<MachineFieldKey, string> & {
  attachments: InsuranceAttachment[];
};

export type MachineRecord = MachineFormValues & {
  machineId: string;
  createdAt: string;
  updatedAt: string;
};

export type MachineFormErrors = Partial<Record<MachineFieldKey, string>>;

export type FieldType = "text" | "select" | "date" | "number" | "multiline";

export interface MachineField {
  key: MachineFieldKey;
  label: string;
  type: FieldType;
  options?: string[];
  required?: boolean;
}

export interface MachineSection {
  title: string;
  fields: MachineField[];
}

const text = (key: MachineFieldKey, label: string, required = false): MachineField =>
  ({ key, label, type: "text", required });
const select = (key: MachineFieldKey, label: string, options: string[], required = false): MachineField =>
  ({ key, label, type: "select", options, required });
const date = (key: MachineFieldKey, label: string): MachineField => ({ key, label, type: "date" });
const number = (key: MachineFieldKey, label: string): MachineField => ({ key, label, type: "number" });
const multiline = (key: MachineFieldKey, label: string): MachineField => ({ key, label, type: "multiline" });

export const BASIC_SECTION: MachineSection = {
  title: "Machine Basic Details",
  fields: [
    text("machineCode", "Machine Number", true),
    text("machineName", "Machine Name", true),
    select("machineCategory", "Machine Category", MACHINE_CATEGORIES, true),
    select("machineType", "Machine Type", [], true),
    // Fields with empty options are filled from masters, see useMachineMasters.ts.
    select("machineGroup", "Machine Group", []),
    select("department", "Department", []),
    select("location", "Location / Plant", []),
    select("manufacturer", "Manufacturer", [], true),
    text("modelNumber", "Model Number"),
    text("serialNumber", "Serial Number"),
  ],
};

export const PURCHASE_SECTION: MachineSection = {
  title: "Machine Purchase Details",
  fields: [
    date("purchaseDate", "Purchase Date"),
    number("purchasePrice", "Purchase Price"),
    number("insurableValue", "Insurable Value"),
    select("supplier", "Supplier / Vendor", []),
    text("invoiceNumber", "Invoice Number"),
    date("invoiceDate", "Invoice Date"),
    date("installationDate", "Installation Date"),
    date("warrantyExpiryDate", "Warranty Expiry Date"),
  ],
};

export const TECHNICAL_SECTION: MachineSection = {
  title: "Technical Specifications",
  fields: [
    number("capacity", "Capacity"),
    select("capacityUnit", "Capacity Unit", CAPACITY_UNITS),
    number("powerRating", "Power Rating (kW)"),
    number("voltage", "Voltage"),
    text("dimensions", "Machine Dimensions"),
    number("weight", "Weight (kg)"),
    number("manufactureYear", "Year of Manufacture"),
  ],
};

export const ADDITIONAL_SECTION: MachineSection = {
  title: "Additional Details",
  fields: [
    select("machineCondition", "Machine Condition", MACHINE_CONDITIONS),
    select("operationalStatus", "Operational Status", OPERATIONAL_STATUSES),
    select("maintenanceFrequency", "Maintenance Frequency", MAINTENANCE_FREQUENCIES),
    date("lastMaintenanceDate", "Last Maintenance Date"),
    date("nextMaintenanceDate", "Next Maintenance Date"),
    select("activeStatus", "Active / Inactive", ACTIVE_STATUSES),
    multiline("remarks", "Remarks"),
  ],
};

export const ALL_SECTIONS = [BASIC_SECTION, PURCHASE_SECTION, TECHNICAL_SECTION, ADDITIONAL_SECTION];
export const ALL_FIELDS = ALL_SECTIONS.flatMap((section) => section.fields);

export const DECIMAL_INPUT = /^\d*\.?\d*$/;

export const emptyMachineForm = (): MachineFormValues => ({
  ...(Object.fromEntries(ALL_FIELDS.map((f) => [f.key, ""])) as Record<MachineFieldKey, string>),
  activeStatus: "Active",
  attachments: [],
});

export const recordToForm = (record: MachineRecord): MachineFormValues => ({
  ...(Object.fromEntries(ALL_FIELDS.map((f) => [f.key, record[f.key]])) as Record<MachineFieldKey, string>),
  attachments: record.attachments,
});

export const formatDate = (value: string) => (value ? dayjs(value).format("DD-MM-YYYY") : "—");

export const formatAmount = (value: string) =>
  value && Number.isFinite(Number(value))
    ? Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })
    : "";

/** A field as shown in the list, the view popup and the export. */
export const displayValue = (record: MachineRecord, field: MachineField) => {
  const value = record[field.key];
  if (field.type === "date") return formatDate(value);
  if (field.key === "purchasePrice" || field.key === "insurableValue") return formatAmount(value) || "—";
  return value || "—";
};

const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function validateMachine(
  form: MachineFormValues,
  records: MachineRecord[],
  editingId?: string,
): MachineFormErrors {
  const errors: MachineFormErrors = {};
  const value = (key: MachineFieldKey) => form[key].trim();

  ALL_FIELDS.forEach((f) => {
    const v = value(f.key);
    if (!v) {
      if (f.required) errors[f.key] = `${f.label} is required`;
      return;
    }
    if (f.type === "date" && !dayjs(v).isValid()) errors[f.key] = "Enter a valid date";
    if (f.type === "number" && !(DECIMAL_INPUT.test(v) && Number.isFinite(Number(v)))) {
      errors[f.key] = "Enter a valid number";
    }
  });

  const others = records.filter((r) => r.machineId !== editingId);
  if (value("machineCode") && others.some((r) => sameText(r.machineCode, form.machineCode))) {
    errors.machineCode = "This Machine Number already exists";
  }
  if (value("serialNumber") && others.some((r) => sameText(r.serialNumber, form.serialNumber))) {
    errors.serialNumber = "This Serial Number already exists";
  }

  const year = value("manufactureYear");
  const thisYear = dayjs().year();
  if (year && (!/^\d{4}$/.test(year) || Number(year) < 1900 || Number(year) > thisYear)) {
    errors.manufactureYear = `Enter a year between 1900 and ${thisYear}`;
  }

  const notBefore = (later: MachineFieldKey, earlier: MachineFieldKey, message: string) => {
    if (errors[later] || errors[earlier]) return;
    if (form[later] && form[earlier] && form[later] < form[earlier]) errors[later] = message;
  };
  notBefore("warrantyExpiryDate", "purchaseDate", "Warranty cannot expire before the Purchase Date");
  notBefore("nextMaintenanceDate", "lastMaintenanceDate", "Cannot be earlier than the Last Maintenance Date");

  return errors;
}

const store = (records: MachineRecord[]) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    throw new Error("Could not save — browser storage is unavailable or full.");
  }
};

/**
 * Reads the saved machines, writing the sample records on first use only.
 * Throws on unreadable data, so a save can never overwrite it.
 */
export function getMachines(): MachineRecord[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    store(SAMPLE_MACHINES);
    return SAMPLE_MACHINES;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }
  const readable =
    Array.isArray(parsed) &&
    parsed.every((r) => r && typeof r === "object" && typeof (r as MachineRecord).machineId === "string");
  if (!readable) throw new Error(`Saved machine data is not readable (localStorage key "${STORAGE_KEY}")`);

  // Fills anything a record lacks, so the screens can rely on every field being there.
  return (parsed as Partial<MachineRecord>[]).map((r) => {
    const record = { ...emptyMachineForm(), createdAt: "", updatedAt: "", ...r } as MachineRecord;
    ALL_FIELDS.forEach(({ key }) => {
      record[key] = String(record[key] ?? "");
    });
    if (!Array.isArray(record.attachments)) record.attachments = [];
    return record;
  });
}

/** IDs are never reused, even after a delete. */
export function nextMachineId(records: MachineRecord[]): string {
  const highest = records.reduce(
    (max, r) => Math.max(max, Number(r.machineId.replace(/\D/g, "")) || 0),
    Number(localStorage.getItem(SEQUENCE_KEY)) || 0,
  );
  return `MAC-${String(highest + 1).padStart(4, "0")}`;
}

/** Trimmed values, with only the reference of each attachment. */
const clean = (form: MachineFormValues): MachineFormValues => ({
  ...(Object.fromEntries(ALL_FIELDS.map(({ key }) => [key, form[key].trim()])) as Record<MachineFieldKey, string>),
  attachments: form.attachments.map(({ id, name, type, size }) => ({ id, name, type, size })),
});

export function addMachine(form: MachineFormValues): MachineRecord {
  const records = getMachines();
  const now = new Date().toISOString();
  const created = { ...clean(form), machineId: nextMachineId(records), createdAt: now, updatedAt: now };
  store([...records, created]);
  localStorage.setItem(SEQUENCE_KEY, String(Number(created.machineId.replace(/\D/g, ""))));
  return created;
}

export function updateMachine(machineId: string, form: MachineFormValues): MachineRecord {
  const records = getMachines();
  const existing = records.find((r) => r.machineId === machineId);
  if (!existing) throw new Error("This machine no longer exists");
  const updated = { ...existing, ...clean(form), updatedAt: new Date().toISOString() };
  store(records.map((r) => (r.machineId === machineId ? updated : r)));
  return updated;
}

export function deleteMachine(machineId: string) {
  const records = getMachines();
  const existing = records.find((r) => r.machineId === machineId);
  // Remembered before removal, so the ID of the newest machine is not handed out again.
  localStorage.setItem(SEQUENCE_KEY, String(Number(nextMachineId(records).replace(/\D/g, "")) - 1));
  store(records.filter((r) => r.machineId !== machineId));
  existing?.attachments.forEach((a) => void deleteAttachment(a.id));
}

/**
 * Adds, or updates the machine `editing`. New files are stored first, so no saved record
 * points at a file that is missing; files taken off the record are removed afterwards.
 */
export async function saveMachine(form: MachineFormValues, editing?: MachineRecord): Promise<MachineRecord> {
  const stored: string[] = [];
  try {
    for (const { id, file } of form.attachments) {
      if (!file) continue;
      await saveAttachment(id, file);
      stored.push(id);
    }
    const saved = editing ? updateMachine(editing.machineId, form) : addMachine(form);
    editing?.attachments
      .filter((old) => !saved.attachments.some((a) => a.id === old.id))
      .forEach((old) => void deleteAttachment(old.id));
    return saved;
  } catch (err) {
    await Promise.all(stored.map(deleteAttachment));
    throw err;
  }
}

/**
 * A machine counts as insured when an Active, unexpired insurance document has it selected in its
 * Machine field, or is a "Machine" coverage with a field holding its ID, Machine Number or serial
 * number (documents saved before the Machine field existed).
 */
export function insuredMachineIds(machines: MachineRecord[], coverages: InsuranceRecord[]): Set<string> {
  const today = dayjs().format("YYYY-MM-DD");
  const current = coverages.filter(
    (c) =>
      c.status === "Active" &&
      (!c.startDate || c.startDate <= today) &&
      Boolean(c.endDate) &&
      c.endDate >= today,
  );
  const linked = new Set(current.map((c) => c.machineMasterId).filter(Boolean));
  const quoted = new Set(
    current
      .filter((c) => c.item.trim().toLowerCase() === "machine")
      .flatMap((c) => c.fields ?? [])
      .map((f) => f.value.trim().toLowerCase())
      .filter(Boolean),
  );
  return new Set(
    machines
      .filter(
        (m) =>
          linked.has(m.machineId) ||
          [m.machineId, m.machineCode, m.serialNumber].some((v) => v && quoted.has(v.toLowerCase())),
      )
      .map((m) => m.machineId),
  );
}
