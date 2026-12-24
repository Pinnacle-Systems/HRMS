
/**
 * Visitor module — frontend-only data layer.
 * All data (visitors + employees) is mock data persisted in localStorage.
 * No network calls are made from this module.
 */

// ─── Types ──────────────────────────────────────────────────────────────────

/** Backend status text, e.g. "PENDING" or "CHECKED IN". */
export type VisitorStatus = string;

export interface VisitorRecord {
  /** Internal unique key */
  id: string;
  /** Public reference: VIS-YYYYMMDD-XXXX */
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
  extraMembers: string;
  badgeNo: string;
  remarks: string;
  /** Compressed JPEG data URL (optional) */
  photo?: string;
  /** ISO timestamps */
  checkedInAt: string;
  checkedOutAt?: string;
  staffStatus: VisitorStatus;
  gateStatus: VisitorStatus;
}

export interface VisitorFormValues {
  mobile: string;
  name: string;
  company: string;
  idProofType: string;
  idNumber: string;
  employeeId: string;
  purpose: string;
  hasVehicle: "Yes" | "No";
  vehicleNumber: string;
  hasExtraMembers: "Yes" | "No";
  extraMembers: string;
  badgeNo: string;
  remarks: string;
}

export interface MockEmployee {
  id: string;
  name: string;
  department: string;
}

// ─── Mock data ──────────────────────────────────────────────────────────────

export const MOCK_EMPLOYEES: MockEmployee[] = [
  { id: "emp-001", name: "Harishan N", department: "Developer" },
  { id: "emp-002", name: "Karthi", department: "IT" },
  { id: "emp-003", name: "Anu", department: "IT" },
  { id: "emp-004", name: "Wick", department: "SEO" },
  { id: "emp-005", name: "Priya Sharma", department: "HR" },
  { id: "emp-006", name: "Rahul Verma", department: "Finance" },
  { id: "emp-007", name: "Divya Menon", department: "Admin" },
  { id: "emp-008", name: "Suresh Babu", department: "Operations" },
  { id: "emp-009", name: "Meena Iyer", department: "Sales" },
  { id: "emp-010", name: "Arjun Patel", department: "WGT" },
];

export const ID_PROOF_TYPES = [
  "Aadhaar Card",
  "Driving Licence",
  "Voter ID",
  "PAN Card",
  "Passport",
  "Company ID",
  "Other",
];

/** Known returning visitors, used by "Lookup" when no stored record matches. */
export const MOCK_VISITOR_DIRECTORY: Array<
  Pick<VisitorRecord, "mobile" | "name" | "company" | "idProofType" | "idNumber">
> = [
  {
    mobile: "9865325427",
    name: "Roman",
    company: "",
    idProofType: "Aadhaar Card",
    idNumber: "4521 8890 1234",
  },
  {
    mobile: "9994610732",
    name: "Manoj",
    company: "Pinnacle Systems",
    idProofType: "Driving Licence",
    idNumber: "TN0920190012345",
  },
  {
    mobile: "9820112233",
    name: "Siddharth Rao",
    company: "Siemens Energy",
    idProofType: "Company ID",
    idNumber: "SE-20931",
  },
];

export const EMPTY_FORM: VisitorFormValues = {
  mobile: "",
  name: "",
  company: "",
  idProofType: "",
  idNumber: "",
  employeeId: "",
  purpose: "",
  hasVehicle: "No",
  vehicleNumber: "",
  hasExtraMembers: "No",
  extraMembers: "",
  badgeNo: "",
  remarks: "",
};

// ─── localStorage persistence ───────────────────────────────────────────────

export const VISITORS_STORAGE_KEY = "hrms-visitors-v1";

export interface SaveResult {
  ok: boolean;
  /** Number of stored photos that had to be removed to make the data fit */
  photosDropped: number;
  error?: string;
}

const isRecordLike = (value: unknown): value is VisitorRecord => {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.visitorId === "string" &&
    typeof v.name === "string" &&
    typeof v.checkedInAt === "string"
  );
};

/** Reads visitors. Never throws: corrupt or unavailable storage yields []. */
export function loadVisitors(): VisitorRecord[] {
  try {
    const raw = localStorage.getItem(VISITORS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isRecordLike) : [];
  } catch {
    return [];
  }
}

const tryWrite = (records: VisitorRecord[]): string | null => {
  try {
    localStorage.setItem(VISITORS_STORAGE_KEY, JSON.stringify(records));
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : "Storage unavailable";
  }
};

/**
 * Writes visitors. If the browser quota is exceeded (typically because of
 * photos), photos are stripped from the oldest records first until the data
 * fits. The caller receives the records that were actually persisted.
 */
export function saveVisitors(records: VisitorRecord[]): SaveResult & {
  saved: VisitorRecord[];
} {
  let working = records;
  let error = tryWrite(working);
  if (!error) return { ok: true, photosDropped: 0, saved: working };

  // Strip photos oldest-first until it fits.
  const withPhotoOldestFirst = [...records]
    .filter((r) => r.photo)
    .sort((a, b) => a.checkedInAt.localeCompare(b.checkedInAt))
    .map((r) => r.id);

  let dropped = 0;
  const droppedIds = new Set<string>();
  for (const id of withPhotoOldestFirst) {
    droppedIds.add(id);
    dropped += 1;
    working = records.map((r) =>
      droppedIds.has(r.id) ? { ...r, photo: undefined } : r,
    );
    error = tryWrite(working);
    if (!error) return { ok: true, photosDropped: dropped, saved: working };
  }

  return {
    ok: false,
    photosDropped: dropped,
    error: error ?? "Unable to save visitor data",
    saved: records,
  };
}

// ─── IDs & dates ────────────────────────────────────────────────────────────

const IST = "Asia/Kolkata";

const istParts = (date: Date) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { y: pick("year"), m: pick("month"), d: pick("day") };
};

export function generateVisitorId(existing: VisitorRecord[], now = new Date()): string {
  const { y, m, d } = istParts(now);
  const max = existing.reduce((acc, r) => {
    const n = Number(r.visitorId.split("-")[2]);
    return Number.isFinite(n) && n > acc ? n : acc;
  }, 1000);
  return `VIS-${y}${m}${d}-${max + 1}`;
}

export function newRecordKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `v-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function formatIstDateTime(iso: string): string {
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

export function formatIstTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return `${new Intl.DateTimeFormat("en-US", {
    timeZone: IST,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date)} IST`;
}

export function formatIstDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: IST,
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
    .format(date)
    .toUpperCase();
}

/** e.g. "1D 7H 20M", "5H 35M", "12M" */
export function formatElapsed(fromIso: string, toMs: number): string {
  const start = new Date(fromIso).getTime();
  if (Number.isNaN(start)) return "—";
  const totalMinutes = Math.max(0, Math.floor((toMs - start) / 60000));
  const d = Math.floor(totalMinutes / 1440);
  const h = Math.floor((totalMinutes % 1440) / 60);
  const m = totalMinutes % 60;
  if (d > 0) return `${d}D ${h}H ${m}M`;
  if (h > 0) return `${h}H ${m}M`;
  return `${m}M`;
}

export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

// ─── Validation ─────────────────────────────────────────────────────────────

export type VisitorFormErrors = Partial<Record<keyof VisitorFormValues, string>>;

export const MOBILE_RE = /^\d{10}$/;

export function validateVisitorForm(values: VisitorFormValues): VisitorFormErrors {
  const errors: VisitorFormErrors = {};
  if (!values.mobile.trim()) errors.mobile = "Mobile number is required";
  else if (!MOBILE_RE.test(values.mobile.trim()))
    errors.mobile = "Enter a valid 10-digit mobile number";

  if (!values.name.trim()) errors.name = "Visitor name is required";
  if (!values.idProofType) errors.idProofType = "Select an ID proof type";
  if (!values.idNumber.trim()) errors.idNumber = "ID number is required";
  if (!values.employeeId) errors.employeeId = "Select the person to meet";
  if (!values.purpose.trim()) errors.purpose = "Purpose of visit is required";

  if (values.hasVehicle === "Yes" && !values.vehicleNumber.trim())
    errors.vehicleNumber = "Vehicle number is required";

  if (values.hasExtraMembers === "Yes") {
    const n = Number(values.extraMembers);
    if (!values.extraMembers.trim()) errors.extraMembers = "Enter number of extra members";
    else if (!Number.isInteger(n) || n < 1 || n > 50)
      errors.extraMembers = "Enter a whole number between 1 and 50";
  }
  return errors;
}

export function recordToForm(record: VisitorRecord): VisitorFormValues {
  return {
    mobile: record.mobile,
    name: record.name,
    company: record.company,
    idProofType: record.idProofType,
    idNumber: record.idNumber,
    employeeId: record.employeeId,
    purpose: record.purpose,
    hasVehicle: record.hasVehicle ? "Yes" : "No",
    vehicleNumber: record.vehicleNumber,
    hasExtraMembers: record.hasExtraMembers ? "Yes" : "No",
    extraMembers: record.extraMembers,
    badgeNo: record.badgeNo,
    remarks: record.remarks,
  };
}

// ─── Image helpers ──────────────────────────────────────────────────────────

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Downscales to keep localStorage usage small (max 480px edge, JPEG 0.7). */
export function compressImageSource(
  source: CanvasImageSource,
  width: number,
  height: number,
): string {
  const max = 480;
  const scale = Math.min(1, max / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.7);
}

export function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        resolve(compressImageSource(img, img.naturalWidth, img.naturalHeight));
      } catch (e) {
        reject(e);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read the image"));
    };
    img.src = url;
  });
}

// ─── Misc browser helpers ───────────────────────────────────────────────────

export const escapeHtml = (s: string): string =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to legacy path */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
