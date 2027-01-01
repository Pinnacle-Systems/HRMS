import { apiService } from "../../../services/api/api.config";
import { API_ENDPOINTS } from "../../../services/api/endpoints";
import { masterService, normalizeMasterData } from "../../../services/modules/masters";
import { fetchPlaces } from "./useCities";
import { emptyVehicleForm, type VehicleFormValues, type VehicleRecord } from "./vehicleData";

/** The properties `POST /insurance/vehicles` takes. */
const PAYLOAD_KEYS = [
  "vehicleNumber", "vehicleTypeId", "vehicleType", "vehicleCategoryId", "vehicleCategory",
  "make", "model", "variant", "manufacturingYear", "fuelTypeId", "fuelType", "colour", "status",
  "registrationDate", "rto", "registrationState", "rcNumber", "chassisNumber", "engineNumber",
  "ownershipTypeId", "ownershipType", "ownerTypeId", "ownerType", "ownerName", "mobile", "email",
  "address", "city", "state", "pincode", "insuranceCompany", "policyNumber", "insuranceTypeId",
  "insuranceType", "policyStartDate", "policyExpiryDate", "idv", "premium", "previousInsurer",
  "previousPolicyNumber",
  "engineCapacity", "seatingCapacity", "vehicleWeight", "grossVehicleWeight", "numberOfWheels",
  // Ids from the location masters. `city` and `state` above carry the same ids, see below.
  "countryId", "stateId", "cityId",
  "country",
] as const;

export type VehiclePayload = Record<(typeof PAYLOAD_KEYS)[number], string> & {
  /** Column `vehicle_image_url`, also in camel case like the other properties. */
  vehicle_image_url?: string;
  vehicleImageUrl?: string;
};

/**
 * Unfilled fields are sent as "". Dates are already "YYYY-MM-DD" in the form.
 * With no `imageUrl` the image properties are left out, so a stored picture is not cleared;
 * "" removes it.
 */
export function toVehiclePayload(form: VehicleFormValues, imageUrl?: string): VehiclePayload {
  const values = form as Partial<Record<string, string>>;
  const payload = Object.fromEntries(
    PAYLOAD_KEYS.map((key) => [key, (values[key] ?? "").trim()]),
  ) as VehiclePayload;
  payload.vehicleNumber = payload.vehicleNumber.toUpperCase();
  // The server saves `state` and `city`, so the ids go there. A name that matches no master
  // entry has no id, and is sent back as it was rather than erased.
  payload.state = payload.stateId || payload.state;
  payload.city = payload.cityId || payload.city;
  // Never the country's name.
  payload.country = payload.countryId;
  return imageUrl === undefined ? payload : withImageUrl(payload, imageUrl);
}

export function withImageUrl(payload: VehiclePayload, url: string): VehiclePayload {
  return { ...payload, vehicle_image_url: url, vehicleImageUrl: url };
}

const UUID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/** A server row in the shape the list, view and export use. */
function toRecord(row: Record<string, unknown>): VehicleRecord {
  const record = emptyVehicleForm() as unknown as Record<string, string>;
  Object.entries(row).forEach(([key, value]) => {
    // Column names such as vehicle_number are read as vehicleNumber.
    const name = key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
    if (value !== null && value !== undefined && typeof value !== "object") record[name] = String(value);
  });
  // A location column holds the master's id; the name is filled in by `withPlaceNames`.
  (["country", "state", "city"] as const).forEach((key) => {
    if (!UUID.test(record[key] ?? "")) return;
    record[`${key}Id`] = record[key];
    record[key] = "";
  });
  // A date may arrive with a time.
  (["registrationDate", "policyStartDate", "policyExpiryDate"] as const).forEach((key) => {
    record[key] = (record[key] ?? "").slice(0, 10);
  });
  record.id = record.id ?? record.vehicleNumber;
  record.vehicleId = record.vehicleId ?? record.vehicleCode ?? "";
  record.createdAt = record.createdAt ?? "";
  record.updatedAt = record.updatedAt ?? record.createdAt;
  return record as unknown as VehicleRecord;
}

function ensureSuccess(response: any) {
  if (response?.success === false) throw new Error(response.message || "The server rejected the request");
  return response;
}

/** The server's own message where it sent one. */
export function apiErrorMessage(err: unknown): string {
  const e = err as { response?: { data?: { message?: string } }; message?: string };
  return e?.response?.data?.message || e?.message || "Request failed";
}

/** A path such as "/uploads/a.png" is on the API's host, not on this page's. */
export function vehicleImageSrc(url: string): string {
  if (!url) return "";
  try {
    return new URL(url, import.meta.env.VITE_API_URL).href;
  } catch {
    return url;
  }
}

/** Stores the picture and returns its address. `vehicleId` is the readable one, such as VEH-0001. */
export async function uploadVehicleImage(vehicleId: string, file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("vehicleId", vehicleId);
  const response: any = ensureSuccess(await apiService.post(API_ENDPOINTS.INSURANCE.VEHICLE_IMAGE, formData));
  const data = response?.data;
  const url =
    typeof data === "string" ? data : (data?.vehicleImageUrl ?? data?.vehicle_image_url ?? data?.imageUrl ?? data?.url);
  if (!url) throw new Error("The server did not return the image address");
  return String(url);
}

type NamedRow = { id: string; name: string };

/**
 * Fills in country, state and city names for records that carry only the ids.
 * A master that cannot be read leaves its names blank; the vehicles are still shown.
 */
async function withPlaceNames(records: VehicleRecord[]): Promise<VehicleRecord[]> {
  const names = new Map<string, string>();
  const read = async (request: () => Promise<unknown>) => {
    try {
      normalizeMasterData<NamedRow>(await request()).forEach((row) => names.set(String(row.id), row.name));
    } catch {
      // Left blank.
    }
  };
  // A state knows its country, for a record that comes back without one.
  if (records.some((r) => r.stateId && !r.countryId)) {
    try {
      const states = new Map((await fetchPlaces((params) => masterService.getStates(params))).map((s) => [s.id, s]));
      records = records.map((r) => ({
        ...r,
        countryId: r.countryId || (states.get(r.stateId)?.countryId ?? ""),
        state: r.state || (states.get(r.stateId)?.name ?? ""),
      }));
    } catch {
      // Left blank.
    }
  }

  /** The parents whose children still need a name, each listed once. */
  const parents = (parent: "countryId" | "stateId", id: "stateId" | "cityId", name: "state" | "city") =>
    [...new Set(records.filter((r) => r[parent] && r[id] && !r[name]).map((r) => r[parent]))];

  await Promise.all([
    ...(records.some((r) => r.countryId && !r.country) ? [read(() => masterService.getCountries())] : []),
    ...parents("countryId", "stateId", "state").map((id) => read(() => masterService.getStatesByCountry(id))),
    ...parents("stateId", "cityId", "city").map((id) => read(() => masterService.getCitiesByState(id))),
  ]);
  return records.map((r) => ({
    ...r,
    country: r.country || (names.get(r.countryId) ?? ""),
    state: r.state || (names.get(r.stateId) ?? ""),
    city: r.city || (names.get(r.cityId) ?? ""),
  }));
}

export async function createVehicle(payload: VehiclePayload): Promise<VehicleRecord> {
  const response: any = ensureSuccess(await apiService.post(API_ENDPOINTS.INSURANCE.VEHICLES, payload));
  const now = new Date().toISOString();
  // If the reply carries no record, show what was sent until the list is read again.
  const [record] = await withPlaceNames([toRecord({ ...payload, ...response?.data })]);
  return { ...record, createdAt: record.createdAt || now, updatedAt: record.updatedAt || now };
}

/** `vehicleId` is the readable one, such as VEH-0001, not the database key. */
export async function getVehicle(vehicleId: string): Promise<VehicleRecord> {
  const response: any = ensureSuccess(
    await apiService.get(API_ENDPOINTS.INSURANCE.VEHICLE_BY_ID(encodeURIComponent(vehicleId))),
  );
  const row = response?.data ?? response;
  console.log("vehicle edit data", row);
  if (!row || !(row.id ?? row.vehicleId ?? row.vehicle_id)) throw new Error("Vehicle not found");
  const [record] = await withPlaceNames([toRecord(row)]);
  return record;
}

/** Which vehicle an edit is for. A value the server never gave is left out. */
function identity({ id, vehicleId, vehicleNumber, createdAt, updatedAt }: VehicleRecord) {
  // `toRecord` puts the number in place of a missing database key.
  const known = { id: id === vehicleNumber ? "" : id, vehicleId, createdAt, updatedAt };
  return Object.fromEntries(Object.entries(known).filter(([, value]) => value));
}

/** Sends every field of the form, the same as for a new vehicle, and the record's identity. */
export async function updateVehicle(record: VehicleRecord, payload: VehiclePayload): Promise<VehicleRecord> {
  const response: any = ensureSuccess(
    await apiService.put(API_ENDPOINTS.INSURANCE.VEHICLE_BY_ID(encodeURIComponent(record.vehicleId)), {
      ...payload,
      ...identity(record),
    }),
  );
  const [saved] = await withPlaceNames([toRecord({ ...record, ...payload, ...response?.data })]);
  return { ...saved, id: record.id };
}

/** `id` is the database key, not the readable Vehicle ID. */
export async function removeVehicle(id: string): Promise<void> {
  ensureSuccess(await apiService.delete(API_ENDPOINTS.INSURANCE.VEHICLE_BY_ID(encodeURIComponent(id))));
}

export async function listVehicles(): Promise<VehicleRecord[]> {
  const rows = new Map<string, VehicleRecord>();
  for (let page = 0; ; page++) {
    const response: any = ensureSuccess(
      await apiService.get(API_ENDPOINTS.INSURANCE.VEHICLES, { params: { page, size: 500 } }),
    );
    const paged = response?.data?.content;
    const content = paged ?? response?.data ?? response;
    if (!Array.isArray(content)) throw new Error("Unexpected response while loading vehicles");
    const before = rows.size;
    content.map(toRecord).forEach((r) => rows.set(r.id, r));
    const total: number | undefined = response?.data?.totalElements ?? response?.data?.total;
    if (!paged || total === undefined || rows.size >= total || rows.size === before) break;
  }
  return withPlaceNames([...rows.values()]);
}
