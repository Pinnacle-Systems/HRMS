
import type { VisitorRecord } from "../../pages/visitor-management/visitorData";
import { apiService } from "../api/api.config";
import { API_ENDPOINTS } from "../api/endpoints";
import { employeeService, normalizeEmployee } from "./employees";

/** Body of POST /visitors — one row of the `visitors` table. */
export type CreateVisitorPayload = {
  id: string;
  visitorId: string;
  mobile: string;
  name: string;
  company: string;
  idProofType: string;
  idNumber: string;
  employeeId: string;
  employeeName: string;
  department: string;
  purpose: string;
  hasVehicle: boolean;
  vehicleNumber: string;
  hasExtraMembers: boolean;
  extraMembers: number;
  badgeNo: string;
  remarks: string;
  photoUrl: string;
  checkedInAt: string;
  checkedOutAt: string | null;
  staffStatus: string;
  gateStatus: string;
  staffRemarks: string | null;
  gateRemarks: string | null;
};

type ApiEnvelope<T> = { success: boolean; message?: string; data?: T };

/** Status values the backend expects for a newly registered visitor. */
const INITIAL_STAFF_STATUS = "PENDING";
const INITIAL_GATE_STATUS = "CHECKED_IN";

/** ISO instant → IST wall-clock "YYYY-MM-DDTHH:mm:ss" (the time shown on the access pass). */
export function toIstLocalDateTime(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const p = (t: string) => parts.find((x) => x.type === t)?.value ?? "00";
  return `${p("year")}-${p("month")}-${p("day")}T${p("hour")}:${p("minute")}:${p("second")}`;
}

/** Maps the stored check-in record to the API body. Nothing is hardcoded. */
export function toCreateVisitorPayload(r: VisitorRecord): CreateVisitorPayload {
  return {
    id: r.id,
    visitorId: r.visitorId,
    mobile: r.mobile,
    name: r.name,
    company: r.company,
    idProofType: r.idProofType,
    idNumber: r.idNumber,
    employeeId: r.employeeId,
    employeeName: r.employeeName,
    department: r.department,
    purpose: r.purpose,
    hasVehicle: r.hasVehicle,
    vehicleNumber: r.hasVehicle ? r.vehicleNumber : "",
    hasExtraMembers: r.hasExtraMembers,
    extraMembers: r.hasExtraMembers ? Number(r.extraMembers) || 0 : 0,
    badgeNo: r.badgeNo,
    remarks: r.remarks,
    // The captured photo is only held as a local data URL; no upload endpoint exists yet,
    // so base64 is deliberately not sent in photoUrl.
    photoUrl: "",
    checkedInAt: toIstLocalDateTime(r.checkedInAt),
    checkedOutAt: null,
    staffStatus: INITIAL_STAFF_STATUS,
    gateStatus: INITIAL_GATE_STATUS,
    staffRemarks: null,
    gateRemarks: null,
  };
}

type RawVisitor = Record<string, unknown>;

const str = (v: unknown): string => (v === null || v === undefined ? "" : String(v));

/** Timestamps are stored as IST wall-clock; add the offset when the API omits one. */
const toInstant = (v: unknown): string => {
  const raw = str(v).trim();
  if (!raw) return "";
  return /(Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : `${raw}+05:30`;
};

const statusLabel = (v: unknown): string => str(v).replace(/_/g, " ") || "PENDING";

type Host = { employeeId: string; name: string; department: string };

const asObj = (v: unknown): RawVisitor | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as RawVisitor) : null;

const firstText = (...vals: unknown[]): string => {
  for (const v of vals) {
    const t = str(v).trim();
    if (t) return t;
  }
  return "";
};

/** Person-to-meet fields the list API may send, flat or nested under employee/host. */
function readHost(r: RawVisitor): Host {
  const nested = asObj(r.employee) ?? asObj(r.host) ?? asObj(r.personToMeet);
  const nestedName = nested
    ? firstText(
        nested.name,
        nested.fullName,
        nested.employeeName,
        [nested.firstName, nested.middleName, nested.lastName].filter(Boolean).join(" "),
      )
    : "";
  const dept = nested ? asObj(nested.department) : null;
  return {
    employeeId: firstText(r.employeeId, r.employee_id, nested?.id, nested?.employeeId),
    name: firstText(
      r.employeeName, r.employee_name, r.personToMeetName, r.person_to_meet_name,
      r.hostName, r.hostEmployeeName, nestedName,
    ),
    department: firstText(
      r.department, r.departmentName, r.department_name,
      nested?.departmentName, dept?.departmentName, dept?.name,
      typeof nested?.department === "string" ? nested.department : "",
    ),
  };
}

/** Maps one `visitors` table row from the API to the shape the page renders. */
export function fromApiVisitor(r: RawVisitor): VisitorRecord {
  const extra = Number(r.extraMembers) || 0;
  const checkedOutAt = toInstant(r.checkedOutAt);
  const host = readHost(r);
  return {
    id: str(r.id) || str(r.visitorId),
    visitorId: str(r.visitorId),
    mobile: str(r.mobile),
    name: str(r.name),
    company: str(r.company),
    idProofType: str(r.idProofType),
    idNumber: str(r.idNumber),
    employeeId: host.employeeId,
    employeeName: host.name,
    department: host.department,
    purpose: str(r.purpose),
    hasVehicle: Boolean(r.hasVehicle),
    vehicleNumber: str(r.vehicleNumber),
    hasExtraMembers: Boolean(r.hasExtraMembers),
    extraMembers: extra > 0 ? String(extra) : "",
    badgeNo: str(r.badgeNo),
    remarks: str(r.remarks),
    photo: str(r.photoUrl) || undefined,
    checkedInAt: toInstant(r.checkedInAt),
    checkedOutAt: checkedOutAt || undefined,
    staffStatus: statusLabel(r.staffStatus),
    gateStatus: statusLabel(r.gateStatus),
  };
}

/** Accepts a bare array, `{data: []}`, a Spring page (`content`) or `{data: {content: []}}`. */
function extractRows(body: unknown): RawVisitor[] {
  const pick = (v: unknown): RawVisitor[] | null => {
    if (Array.isArray(v)) return v as RawVisitor[];
    if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      for (const key of ["content", "items", "data", "visitors"]) {
        const found = pick(o[key]);
        if (found) return found;
      }
    }
    return null;
  };
  const rows = pick(body);
  if (!rows) throw new Error("Unexpected response while loading visitors.");
  return rows;
}

/**
 * The `visitors` table stores only employee_id, so when the list response carries no name the
 * person to meet is looked up from the employee record (once per distinct employee).
 * A failed lookup leaves that row's name empty; it never fails the visitor list.
 */
async function fillHostNames(rows: VisitorRecord[]): Promise<VisitorRecord[]> {
  const ids = [...new Set(rows.filter((r) => !r.employeeName && r.employeeId).map((r) => r.employeeId))];
  if (ids.length === 0) return rows;
  const found = new Map<string, { name: string; department: string }>();
  await Promise.all(
    ids.map(async (id) => {
      try {
        const res: unknown = await employeeService.getEmployeeById(id);
        const raw = (asObj(res)?.data ?? res) as RawVisitor;
        const emp = normalizeEmployee(raw) as unknown as RawVisitor;
        const host = readHost({ employeeName: emp.name === id ? "" : emp.name, department: emp.department ?? emp.departmentName });
        if (host.name) found.set(id, { name: host.name, department: host.department });
      } catch {
        /* leave blank */
      }
    }),
  );
  return rows.map((r) => {
    const hit = found.get(r.employeeId);
    return hit && !r.employeeName
      ? { ...r, employeeName: hit.name, department: r.department || hit.department }
      : r;
  });
}

const digitsOf = (v: string): string => v.replace(/\D/g, "");

/** Same number regardless of a +91 / 0 prefix or spacing. */
export const sameMobile = (a: string, b: string): boolean => {
  const x = digitsOf(a).slice(-10);
  return x.length === 10 && x === digitsOf(b).slice(-10);
};

export interface MobileLookup {
  /** Every visit by this number, newest first. */
  visits: VisitorRecord[];
  /** Most recent visit (source of the previous details), if the number is known. */
  last?: VisitorRecord;
  /** A visit that has not been checked out yet, if any. */
  active?: VisitorRecord;
}

/** Pure: groups the stored visits for one mobile number. */
export function lookupMobile(rows: VisitorRecord[], mobile: string): MobileLookup {
  const visits = rows
    .filter((r) => sameMobile(r.mobile, mobile))
    .sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt));
  return { visits, last: visits[0], active: visits.find((v) => !v.checkedOutAt) };
}

export const visitorService = {
  /** All visitors from the backend. Never falls back to browser storage. */
  async list(): Promise<VisitorRecord[]> {
    const res = await apiService.get<ApiEnvelope<unknown>>(API_ENDPOINTS.VISITORS.BASE);
    if (res && (res as ApiEnvelope<unknown>).success === false) {
      throw new Error(res.message || "Could not load visitors.");
    }
    return fillHostNames(extractRows(res).map(fromApiVisitor));
  },

  /** Looks the number up in the backend's visit history (no browser storage, no mock data). */
  async lookupByMobile(mobile: string): Promise<MobileLookup> {
    return lookupMobile(await visitorService.list(), mobile);
  },

  async create(record: VisitorRecord): Promise<unknown> {
    const res = await apiService.post<ApiEnvelope<unknown>>(
      API_ENDPOINTS.VISITORS.BASE,
      toCreateVisitorPayload(record),
    );
    if (res && res.success === false) {
      throw new Error(res.message || "Could not save the visitor.");
    }
    return res?.data;
  },
};
