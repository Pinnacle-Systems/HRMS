import dayjs from "dayjs";

import { deleteAttachment, saveAttachment } from "../attachmentStore";
import type { InsuranceAttachment, InsuranceRecord } from "../insuranceData";
import { SAMPLE_PROPERTIES } from "./propertySamples";

/**
 * Property Master is frontend only: records live in this browser's localStorage, and the
 * supporting document files in its IndexedDB (see attachmentStore.ts).
 */
export const STORAGE_KEY = "propertyMasterData";
const SEQUENCE_KEY = "propertyMasterSequence";

export const PROPERTY_TYPES = [
  "Building", "Land", "Residential", "Commercial", "Industrial", "Warehouse", "Office", "Factory",
];
export const PROPERTY_CATEGORIES = ["Owned", "Leased", "Rented", "Jointly Owned"];
export const OWNERSHIP_TYPES = ["Owned", "Leased", "Rented", "Jointly Owned"];
export const PROPERTY_USAGES = ["Manufacturing", "Office", "Storage", "Residential", "Commercial"];
export const PROPERTY_STATUSES = ["Active", "Inactive", "Under Construction", "Under Maintenance", "Sold"];
export const AREA_UNITS = ["Sq. Ft", "Sq. Meter", "Acre", "Cent", "Hectare"];
export const BUILDING_STRUCTURES = ["RCC", "Steel Structure", "Load Bearing", "Pre-Engineered Building"];
export const CONSTRUCTION_TYPES = ["Permanent", "Temporary"];
export const ROOF_TYPES = ["RCC", "Metal Sheet", "Tile", "Asbestos"];
export const BUILDING_CONDITIONS = ["Excellent", "Good", "Average", "Poor"];

export type PropertyFieldKey =
  | "propertyName" | "propertyType" | "propertyCategory" | "propertyUsage" | "propertyStatus"
  | "description"
  | "addressLine1" | "country" | "state" | "city" | "postalCode"
  | "surveyNumber" | "latitude" | "longitude"
  | "ownershipType" | "jointDetails" | "ownerName" | "ownerContact" | "ownerEmail" | "purchaseDate"
  | "purchaseValue" | "marketValue" | "registrationNumber" | "registrationDate" | "leaseStartDate"
  | "leaseEndDate" | "monthlyRent" | "jointOwnerName" | "jointOwnerContact" | "jointOwnerShare"
  | "landArea" | "areaUnit" | "builtUpArea" | "carpetArea" | "openArea" | "floors" | "rooms"
  | "constructionYear" | "buildingStructure" | "constructionType" | "roofType" | "wallType"
  | "foundationType" | "completionDate" | "buildingCondition";

/** Location master ids, kept beside the names in `country`, `state` and `city`. */
export const PLACE_ID_KEYS = ["countryId", "stateId", "cityId"] as const;
export type PlaceIdKey = (typeof PLACE_ID_KEYS)[number];

type PropertyFieldValues = Record<PropertyFieldKey | PlaceIdKey, string>;

export type PropertyFormValues = PropertyFieldValues & {
  attachments: InsuranceAttachment[];
};

export type PropertyRecord = PropertyFormValues & {
  propertyId: string;
  createdAt: string;
  updatedAt: string;
};

export type PropertyFormErrors = Partial<Record<PropertyFieldKey, string>>;

export type FieldType =
  | "text" | "select" | "place" | "date" | "number" | "integer" | "coordinate" | "multiline";

export interface PropertyField {
  key: PropertyFieldKey;
  label: string;
  type: FieldType;
  options?: string[];
  required?: boolean;
  /** Ownership types the field applies to; every type when absent. */
  only?: string[];
}

export interface PropertySection {
  title: string;
  fields: PropertyField[];
}

type Extra = Partial<Pick<PropertyField, "required" | "only" | "options">>;
const field =
  (type: FieldType) =>
  (key: PropertyFieldKey, label: string, extra: Extra = {}): PropertyField => ({ key, label, type, ...extra });

const text = field("text");
const date = field("date");
const number = field("number");
const integer = field("integer");
const coordinate = field("coordinate");
const multiline = field("multiline");
const select = (key: PropertyFieldKey, label: string, options: string[], extra: Extra = {}) =>
  field("select")(key, label, { ...extra, options });
/** Filled from the location masters. */
const place = field("place");

const required = true;
const OWNED = ["Owned"];
const LEASED = ["Leased", "Rented"];
const JOINT = ["Jointly Owned"];

export const BASIC_SECTION: PropertySection = {
  title: "Property Basic Details",
  fields: [
    text("propertyName", "Property Name", { required }),
    select("propertyType", "Property Type", PROPERTY_TYPES, { required }),
    select("propertyCategory", "Property Category", PROPERTY_CATEGORIES, { required }),
    select("propertyUsage", "Property Usage", PROPERTY_USAGES, { required }),
    select("propertyStatus", "Property Status", PROPERTY_STATUSES, { required }),
    multiline("description", "Property Description"),
  ],
};

export const LOCATION_SECTION: PropertySection = {
  title: "Property Location Details",
  fields: [
    text("addressLine1", "Address", { required }),
    place("country", "Country", { required }),
    place("state", "State", { required }),
    place("city", "City", { required }),
    text("postalCode", "Pincode", { required }),
    text("surveyNumber", "Survey Number"),
    coordinate("latitude", "Latitude"),
    coordinate("longitude", "Longitude"),
  ],
};

export const OWNERSHIP_SECTION: PropertySection = {
  title: "Property Ownership Details",
  fields: [
    select("ownershipType", "Owner Type", OWNERSHIP_TYPES, { required }),
    multiline("jointDetails", "Joint Ownership Details", { only: JOINT }),
    text("ownerName", "Owner Name", { required }),
    text("ownerContact", "Owner Contact Number"),
    text("ownerEmail", "Owner Email"),
    date("purchaseDate", "Purchase Date", { only: OWNED }),
    number("purchaseValue", "Purchase Value", { only: OWNED }),
    // Not tied to the ownership type: the list shows it for every property.
    number("marketValue", "Current Market Value"),
    text("registrationNumber", "Registration Number", { only: OWNED }),
    date("registrationDate", "Registration Date", { only: OWNED }),
    date("leaseStartDate", "Lease Start Date", { only: LEASED }),
    date("leaseEndDate", "Lease End Date", { only: LEASED }),
    number("monthlyRent", "Monthly Rent", { only: LEASED }),
    text("jointOwnerName", "Joint Owner Name", { only: JOINT }),
    text("jointOwnerContact", "Joint Owner Contact Number", { only: JOINT }),
    number("jointOwnerShare", "Joint Owner Percentage", { only: JOINT }),
  ],
};

export const AREA_SECTION: PropertySection = {
  title: "Property Area & Measurement Details",
  fields: [
    number("landArea", "Total Land Area", { required }),
    select("areaUnit", "Land Area Unit", AREA_UNITS, { required }),
    number("builtUpArea", "Built-up Area"),
    number("carpetArea", "Carpet Area"),
    number("openArea", "Open Area"),
    integer("floors", "Number of Floors"),
    integer("rooms", "Number of Rooms"),
    integer("constructionYear", "Construction Year"),
    select("buildingStructure", "Building Structure", BUILDING_STRUCTURES),
    select("constructionType", "Construction Type", CONSTRUCTION_TYPES),
    select("roofType", "Roof Type", ROOF_TYPES),
    text("wallType", "Wall Type"),
    text("foundationType", "Foundation Type"),
    date("completionDate", "Construction Completion Date"),
    select("buildingCondition", "Building Condition", BUILDING_CONDITIONS),
  ],
};

export const ALL_SECTIONS = [BASIC_SECTION, LOCATION_SECTION, OWNERSHIP_SECTION, AREA_SECTION];
export const ALL_FIELDS = ALL_SECTIONS.flatMap((section) => section.fields);

export const appliesTo = (f: PropertyField, ownershipType: string) =>
  !f.only || f.only.includes(ownershipType);

/** What may be typed into each kind of numeric field. */
export const INPUT_PATTERNS: Partial<Record<FieldType, RegExp>> = {
  number: /^\d*\.?\d*$/,
  integer: /^\d*$/,
  coordinate: /^-?\d*\.?\d*$/,
};

export const emptyPropertyForm = (): PropertyFormValues => ({
  ...(Object.fromEntries(ALL_FIELDS.map((f) => [f.key, ""])) as PropertyFieldValues),
  countryId: "",
  stateId: "",
  cityId: "",
  propertyStatus: "Active",
  country: "India",
  attachments: [],
});

export const recordToForm = (record: PropertyRecord): PropertyFormValues => ({
  ...(Object.fromEntries(
    [...ALL_FIELDS.map((f) => f.key), ...PLACE_ID_KEYS].map((key) => [key, record[key]]),
  ) as PropertyFieldValues),
  attachments: record.attachments,
});

export const formatDate = (value: string) => (value ? dayjs(value).format("DD-MM-YYYY") : "—");

export const formatAmount = (value: string) =>
  value && Number.isFinite(Number(value))
    ? Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })
    : "";

const AMOUNT_KEYS: PropertyFieldKey[] = ["purchaseValue", "marketValue", "monthlyRent"];

/** A field as shown in the view popup. */
export const displayValue = (record: PropertyRecord, f: PropertyField) => {
  const value = record[f.key];
  if (f.type === "date") return formatDate(value);
  if (AMOUNT_KEYS.includes(f.key)) return formatAmount(value) || "—";
  return value || "—";
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTACT = /^\+?\d{10,15}$/;

export function validateProperty(form: PropertyFormValues): PropertyFormErrors {
  const errors: PropertyFormErrors = {};
  const value = (key: PropertyFieldKey) => form[key].trim();

  ALL_FIELDS.filter((f) => appliesTo(f, form.ownershipType)).forEach((f) => {
    const v = value(f.key);
    if (!v) {
      if (f.required) errors[f.key] = `${f.label} is required`;
      return;
    }
    if (f.type === "date" && !dayjs(v).isValid()) errors[f.key] = "Enter a valid date";
    const pattern = INPUT_PATTERNS[f.type];
    if (pattern && !(pattern.test(v) && Number.isFinite(Number(v)))) errors[f.key] = "Enter a valid number";
  });

  /** A check on a filled field that has no error yet, and that is on screen. */
  const check = (key: PropertyFieldKey, ok: (v: string) => boolean, message: string) => {
    const f = ALL_FIELDS.find((x) => x.key === key)!;
    if (value(key) && !errors[key] && appliesTo(f, form.ownershipType) && !ok(value(key))) errors[key] = message;
  };
  const isContact = (v: string) => CONTACT.test(v.replace(/[\s()-]/g, ""));
  const thisYear = dayjs().year();

  check("landArea", (v) => Number(v) > 0, "Total Land Area must be greater than zero");
  check("ownerEmail", (v) => EMAIL.test(v), "Enter a valid email address");
  check("ownerContact", isContact, "Enter a valid contact number (10 to 15 digits)");
  check("jointOwnerContact", isContact, "Enter a valid contact number (10 to 15 digits)");
  check("jointOwnerShare", (v) => Number(v) > 0 && Number(v) <= 100, "Enter a percentage above 0, up to 100");
  check("postalCode", (v) => /^[A-Za-z0-9][A-Za-z0-9 -]{2,9}$/.test(v), "Enter a valid pincode");
  check("latitude", (v) => Math.abs(Number(v)) <= 90, "Latitude is between -90 and 90");
  check("longitude", (v) => Math.abs(Number(v)) <= 180, "Longitude is between -180 and 180");
  check(
    "constructionYear",
    (v) => v.length === 4 && Number(v) >= 1800 && Number(v) <= thisYear,
    `Enter a year between 1800 and ${thisYear}`,
  );
  check(
    "leaseEndDate",
    (v) => !form.leaseStartDate || v >= form.leaseStartDate,
    "Lease cannot end before the Lease Start Date",
  );

  return errors;
}

/** Writes the whole list. IDs must be unique. */
export function saveProperties(records: PropertyRecord[]) {
  if (new Set(records.map((r) => r.propertyId)).size !== records.length) {
    throw new Error("Duplicate Property ID");
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    throw new Error("Could not save — browser storage is unavailable or full.");
  }
}

/**
 * Reads the saved properties, writing the sample records on first use only.
 * Throws on unreadable data, so a save can never overwrite it.
 */
export function getProperties(): PropertyRecord[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    saveProperties(SAMPLE_PROPERTIES);
    return SAMPLE_PROPERTIES;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }
  const readable =
    Array.isArray(parsed) &&
    parsed.every((r) => r && typeof r === "object" && typeof (r as PropertyRecord).propertyId === "string");
  if (!readable) throw new Error(`Saved property data is not readable (localStorage key "${STORAGE_KEY}")`);

  // Fills anything a record lacks, so the screens can rely on every field being there.
  return (parsed as Partial<PropertyRecord>[]).map((r) => {
    const record = { ...emptyPropertyForm(), createdAt: "", updatedAt: "", ...r } as PropertyRecord;
    [...ALL_FIELDS.map((f) => f.key), ...PLACE_ID_KEYS].forEach((key) => {
      record[key] = String(record[key] ?? "");
    });
    if (!Array.isArray(record.attachments)) record.attachments = [];
    return record;
  });
}

const idNumber = (propertyId: string) => Number(propertyId.replace(/\D/g, "")) || 0;

/** IDs are never reused, even after a delete. */
export function generatePropertyId(records: PropertyRecord[]): string {
  const highest = records.reduce(
    (max, r) => Math.max(max, idNumber(r.propertyId)),
    Number(localStorage.getItem(SEQUENCE_KEY)) || 0,
  );
  return `PROP-${String(highest + 1).padStart(4, "0")}`;
}

/**
 * Trimmed values; fields that do not belong to the ownership type are saved empty.
 * Only the reference of each attachment is kept.
 */
const clean = (form: PropertyFormValues): PropertyFormValues => ({
  ...(Object.fromEntries(
    ALL_FIELDS.map((f) => [f.key, appliesTo(f, form.ownershipType) ? form[f.key].trim() : ""]),
  ) as PropertyFieldValues),
  countryId: form.countryId,
  stateId: form.stateId,
  cityId: form.cityId,
  attachments: form.attachments.map(({ id, name, type, size }) => ({ id, name, type, size })),
});

export function addProperty(form: PropertyFormValues): PropertyRecord {
  const records = getProperties();
  const now = new Date().toISOString();
  const created = { ...clean(form), propertyId: generatePropertyId(records), createdAt: now, updatedAt: now };
  saveProperties([...records, created]);
  localStorage.setItem(SEQUENCE_KEY, String(idNumber(created.propertyId)));
  return created;
}

export function updateProperty(propertyId: string, form: PropertyFormValues): PropertyRecord {
  const records = getProperties();
  const existing = records.find((r) => r.propertyId === propertyId);
  if (!existing) throw new Error("This property no longer exists");
  const updated = { ...existing, ...clean(form), updatedAt: new Date().toISOString() };
  saveProperties(records.map((r) => (r.propertyId === propertyId ? updated : r)));
  return updated;
}

export function deleteProperty(propertyId: string) {
  const records = getProperties();
  const existing = records.find((r) => r.propertyId === propertyId);
  // Remembered before removal, so the ID of the newest property is not handed out again.
  localStorage.setItem(SEQUENCE_KEY, String(idNumber(generatePropertyId(records)) - 1));
  saveProperties(records.filter((r) => r.propertyId !== propertyId));
  existing?.attachments.forEach((a) => void deleteAttachment(a.id));
}

/**
 * Adds, or updates the property `editing`. New files are stored first, so no saved record
 * points at a file that is missing; files taken off the record are removed afterwards.
 */
export async function saveProperty(form: PropertyFormValues, editing?: PropertyRecord): Promise<PropertyRecord> {
  const stored: string[] = [];
  try {
    for (const { id, file } of form.attachments) {
      if (!file) continue;
      await saveAttachment(id, file);
      stored.push(id);
    }
    const saved = editing ? updateProperty(editing.propertyId, form) : addProperty(form);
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
 * A property counts as insured when an Active, unexpired insurance document has it selected in its
 * Property field, or is a "Property" or "Building" coverage with a field holding its ID, name or
 * registration number (documents saved before the Property field existed).
 */
export function insuredPropertyIds(properties: PropertyRecord[], coverages: InsuranceRecord[]): Set<string> {
  const today = dayjs().format("YYYY-MM-DD");
  const current = coverages.filter(
    (c) =>
      c.status === "Active" &&
      (!c.startDate || c.startDate <= today) &&
      Boolean(c.endDate) &&
      c.endDate >= today,
  );
  const linked = new Set(current.map((c) => c.propertyMasterId).filter(Boolean));
  const quoted = new Set(
    current
      .filter((c) => /property|building/i.test(c.item))
      .flatMap((c) => c.fields ?? [])
      .map((f) => f.value.trim().toLowerCase())
      .filter(Boolean),
  );
  return new Set(
    properties
      .filter(
        (p) =>
          linked.has(p.propertyId) ||
          [p.propertyId, p.propertyName, p.registrationNumber].some((v) => v && quoted.has(v.toLowerCase())),
      )
      .map((p) => p.propertyId),
  );
}
