import dayjs from "dayjs";

/** Vehicle Master is frontend only: every record lives in this browser's localStorage. */
export const STORAGE_KEY = "vehicleMasterData";
const SEQUENCE_KEY = "vehicleMasterSequence";

export const VEHICLE_STATUSES = ["Active", "Inactive"];

export type FieldType = "text" | "select" | "date" | "number" | "multiline";

export interface VehicleField {
  key: VehicleFieldKey;
  label: string;
  type: FieldType;
  options?: string[];
  required?: boolean;
}

export type VehicleFieldKey =
  | "vehicleNumber" | "vehicleType" | "vehicleCategory" | "make" | "model" | "variant"
  | "manufacturingYear" | "fuelType" | "colour" | "status"
  | "registrationDate" | "rto" | "registrationState" | "rcNumber" | "ownershipType"
  | "ownerType" | "ownerName" | "mobile" | "email" | "address" | "country" | "city" | "state" | "pincode"
  | "chassisNumber" | "engineNumber"
  | "insuranceCompany" | "policyNumber" | "insuranceType" | "policyStartDate" | "policyExpiryDate"
  | "idv" | "premium" | "previousInsurer" | "previousPolicyNumber"
  | "engineCapacity" | "seatingCapacity" | "vehicleWeight" | "grossVehicleWeight" | "numberOfWheels";

/** Master-backed fields keep the name for display; the `...Id` fields reference their masters. */
export type VehicleFormValues = Record<VehicleFieldKey, string> & {
  vehicleTypeId: string;
  vehicleCategoryId: string;
  fuelTypeId: string;
  ownershipTypeId: string;
  ownerTypeId: string;
  insuranceTypeId: string;
  /** Ids from the location masters; `country`, `state` and `city` keep the names. */
  countryId: string;
  stateId: string;
  cityId: string;
};
export type VehicleFormErrors = Partial<Record<VehicleFieldKey, string>>;

export interface VehicleRecord extends VehicleFormValues {
  id: string;
  vehicleId: string;
  createdAt: string;
  updatedAt: string;
  /** Where the server keeps the vehicle's picture. */
  vehicleImageUrl?: string;
}

export interface VehicleSection {
  title: string;
  fields: VehicleField[];
}

const text = (key: VehicleFieldKey, label: string, required = false): VehicleField =>
  ({ key, label, type: "text", required });
const select = (key: VehicleFieldKey, label: string, options: string[], required = false): VehicleField =>
  ({ key, label, type: "select", options, required });
const date = (key: VehicleFieldKey, label: string, required = false): VehicleField =>
  ({ key, label, type: "date", required });
const number = (key: VehicleFieldKey, label: string, required = false): VehicleField =>
  ({ key, label, type: "number", required });

export const BASIC_SECTION: VehicleSection = {
  title: "Vehicle Basic Details",
  fields: [
    text("vehicleNumber", "Vehicle Number", true),
    // Fields with empty options here are filled from their masters, see vehicleMasters.ts.
    select("vehicleType", "Vehicle Type", [], true),
    select("vehicleCategory", "Vehicle Category", [], true),
    text("make", "Make / Manufacturer", true),
    text("model", "Model", true),
    text("variant", "Variant"),
    number("manufacturingYear", "Manufacturing Year", true),
    select("fuelType", "Fuel Type", [], true),
    text("colour", "Colour"),
    select("status", "Vehicle Status", VEHICLE_STATUSES, true),
  ],
};

export const REGISTRATION_SECTION: VehicleSection = {
  title: "Vehicle Registration Details",
  fields: [
    date("registrationDate", "Registration Date", true),
    text("rto", "Registration Authority (RTO)"),
    text("registrationState", "Registration State"),
    text("rcNumber", "RC Number"),
    text("chassisNumber", "Chassis Number", true),
    text("engineNumber", "Engine Number", true),
  ],
};

export const OWNER_SECTION: VehicleSection = {
  title: "Owner Details",
  fields: [
    select("ownerType", "Owner Type", []),
    text("ownerName", "Owner Name", true),
    text("mobile", "Mobile Number"),
    text("email", "Email Address"),
    { key: "address", label: "Address", type: "multiline" },
    text("country", "Country"),
    text("state", "State"),
    text("city", "City"),
    text("pincode", "Pincode"),
  ],
};

export const TECHNICAL_SECTION: VehicleSection = {
  title: "Technical Details",
  fields: [
    number("engineCapacity", "Engine Capacity (CC)"),
    number("seatingCapacity", "Seating Capacity"),
    number("vehicleWeight", "Vehicle Weight"),
    number("grossVehicleWeight", "Gross Vehicle Weight"),
    number("numberOfWheels", "Number of Wheels"),
    // text("insuranceCompany", "Insurance Company"),
    // text("policyNumber", "Insurance Policy Number"),
    // select("insuranceType", "Insurance Type", []),
    // // date("policyStartDate", "Policy Start Date"),
    // // date("policyExpiryDate", "Policy Expiry Date"),
    // number("idv", "IDV (Insured Declared Value)"),
    // number("premium", "Premium Amount"),
    // text("previousInsurer", "Previous Insurance Company"),
    // text("previousPolicyNumber", "Previous Policy Number"),
  ],
};

export const ALL_SECTIONS = [
  BASIC_SECTION, REGISTRATION_SECTION, OWNER_SECTION, TECHNICAL_SECTION,
];
const ALL_FIELDS = ALL_SECTIONS.flatMap((section) => section.fields);

const DECIMAL = /^\d*\.?\d*$/;
const WHOLE = /^\d*$/;
/** What may be typed into the technical fields: counts are whole, measures may have decimals. */
export const NUMERIC_INPUT: Partial<Record<VehicleFieldKey, RegExp>> = {
  engineCapacity: DECIMAL,
  seatingCapacity: WHOLE,
  vehicleWeight: DECIMAL,
  grossVehicleWeight: DECIMAL,
  numberOfWheels: WHOLE,
};

export const emptyVehicleForm = (): VehicleFormValues => ({
  ...(Object.fromEntries(ALL_FIELDS.map((f) => [f.key, ""])) as VehicleFormValues),
  status: "Active",
  vehicleTypeId: "",
  vehicleCategoryId: "",
  fuelTypeId: "",
  ownershipTypeId: "",
  ownerTypeId: "",
  insuranceTypeId: "",
  cityId: "",
  countryId: "",
  stateId: "",
});

export const recordToForm = (record: VehicleRecord): VehicleFormValues => {
  const form = emptyVehicleForm();
  ALL_FIELDS.forEach(({ key }) => {
    form[key] = record[key] ?? form[key];
  });
  form.vehicleTypeId = record.vehicleTypeId ?? "";
  form.vehicleCategoryId = record.vehicleCategoryId ?? "";
  form.fuelTypeId = record.fuelTypeId ?? "";
  form.ownershipTypeId = record.ownershipTypeId ?? "";
  form.ownerTypeId = record.ownerTypeId ?? "";
  form.insuranceTypeId = record.insuranceTypeId ?? "";
  form.cityId = record.cityId ?? "";
  form.countryId = record.countryId ?? "";
  form.stateId = record.stateId ?? "";
  return form;
};

export const formatDate = (value: string) => (value ? dayjs(value).format("DD-MM-YYYY") : "—");

const today = () => dayjs().format("YYYY-MM-DD");

export const isInsuranceExpired = (r: VehicleRecord) =>
  Boolean(r.policyExpiryDate) && r.policyExpiryDate < today();

/** Has a policy number and an expiry date that has not passed. */
export const isInsured = (r: VehicleRecord) =>
  Boolean(r.policyNumber && r.policyExpiryDate) && !isInsuranceExpired(r);

/** "TN 39 AB-1234" and "tn39ab1234" are the same vehicle. */
const numberKey = (value: string) => value.replace(/[^a-z0-9]/gi, "").toUpperCase();

export function validateVehicle(
  form: VehicleFormValues,
  records: VehicleRecord[],
  editingId?: string,
): VehicleFormErrors {
  const errors: VehicleFormErrors = {};
  // A field taken off the form, such as a commented-out one, has no value at all.
  const value = (key: VehicleFieldKey) => (form[key] ?? "").trim();

  ALL_FIELDS.forEach((f) => {
    if (f.required && !value(f.key)) errors[f.key] = `${f.label} is required`;
  });

  const plate = numberKey(form.vehicleNumber);
  if (value("vehicleNumber") && !plate) {
    errors.vehicleNumber = "Enter a valid vehicle number";
  } else if (plate && records.some((r) => r.id !== editingId && numberKey(r.vehicleNumber) === plate)) {
    errors.vehicleNumber = "This vehicle number already exists";
  }

  const year = value("manufacturingYear");
  const maxYear = dayjs().year() + 1;
  if (year && (!/^\d{4}$/.test(year) || Number(year) < 1900 || Number(year) > maxYear)) {
    errors.manufacturingYear = `Enter a year between 1900 and ${maxYear}`;
  }
  if (value("mobile") && !/^[6-9]\d{9}$/.test(value("mobile"))) {
    errors.mobile = "Enter a valid 10-digit mobile number";
  }
  if (value("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value("email"))) {
    errors.email = "Enter a valid email address";
  }
  if (value("pincode") && !/^\d{6}$/.test(value("pincode"))) {
    errors.pincode = "Pincode must contain exactly 6 digits.";
  }
  (["idv", "premium"] as const).forEach((key) => {
    if (value(key) && !(Number(value(key)) >= 0)) errors[key] = "Enter a valid amount";
  });
  // Also covers values that were not typed here, such as ones read from the server.
  ALL_FIELDS.forEach(({ key }) => {
    const pattern = NUMERIC_INPUT[key];
    if (!pattern || !value(key) || (pattern.test(value(key)) && Number(value(key)) >= 0)) return;
    errors[key] = pattern === WHOLE ? "Enter a whole number" : "Enter a valid number";
  });
  ALL_FIELDS.filter((f) => f.type === "date").forEach((f) => {
    if (value(f.key) && !dayjs(value(f.key)).isValid()) errors[f.key] = "Enter a valid date";
  });
  if (form.policyStartDate && form.policyExpiryDate && form.policyExpiryDate < form.policyStartDate) {
    errors.policyExpiryDate = "Expiry date cannot be earlier than the start date";
  }
  return errors;
}

/** Throws on unreadable data, so a save can never overwrite it with an empty list. */
export function loadVehicles(): VehicleRecord[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error("Saved vehicle data is not readable");
  return parsed as VehicleRecord[];
}

const store = (records: VehicleRecord[]) =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));

/** IDs are never reused, even after a delete. */
export function nextVehicleId(records: VehicleRecord[]): string {
  const highest = records.reduce(
    (max, r) => Math.max(max, Number(r.vehicleId.replace(/\D/g, "")) || 0),
    Number(localStorage.getItem(SEQUENCE_KEY)) || 0,
  );
  return `VEH-${String(highest + 1).padStart(4, "0")}`;
}

/** Creates a record, or updates the one with `editingId`. */
export function saveVehicle(form: VehicleFormValues, editingId?: string): VehicleRecord {
  const records = loadVehicles();
  const values = Object.fromEntries(
    ALL_FIELDS.map(({ key }) => [key, form[key].trim()]),
  ) as VehicleFormValues;
  values.vehicleNumber = values.vehicleNumber.toUpperCase();
  values.vehicleTypeId = form.vehicleTypeId;
  values.vehicleCategoryId = form.vehicleCategoryId;
  values.fuelTypeId = form.fuelTypeId;
  values.ownershipTypeId = form.ownershipTypeId;
  values.ownerTypeId = form.ownerTypeId;
  values.insuranceTypeId = form.insuranceTypeId;
  values.cityId = form.cityId;
  values.countryId = form.countryId;
  values.stateId = form.stateId;
  const now = new Date().toISOString();

  if (editingId) {
    const existing = records.find((r) => r.id === editingId);
    if (!existing) throw new Error("Vehicle record no longer exists");
    const updated = { ...existing, ...values, updatedAt: now };
    store(records.map((r) => (r.id === editingId ? updated : r)));
    return updated;
  }

  const vehicleId = nextVehicleId(records);
  // crypto.randomUUID is unavailable over plain http, so the sequential ID is the key.
  const created = { ...values, id: vehicleId, vehicleId, createdAt: now, updatedAt: now };
  store([...records, created]);
  localStorage.setItem(SEQUENCE_KEY, String(Number(vehicleId.replace(/\D/g, ""))));
  return created;
}

export function deleteVehicle(id: string) {
  store(loadVehicles().filter((r) => r.id !== id));
}
