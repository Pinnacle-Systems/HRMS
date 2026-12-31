import { apiService } from "../api/api.config";
import { API_ENDPOINTS } from "../api/endpoints";
import {
  onlySubjectValues,
  INSURANCE_STORAGE_KEY,
  docIdPrefix,
  newInsuranceKey,
  type InsuranceFormValues,
  type InsuranceRecord,
} from "../../pages/insurance/insuranceData";
import { deleteAttachment, saveAttachment } from "../../pages/insurance/attachmentStore";

/**
 * Insurance Management Service
 *
 * Backend integration points are defined in `API_ENDPOINTS.INSURANCE`:
 *   - GET    /insurance       -> list()
 *   - GET    /insurance/:id   -> getById(id)
 *   - POST   /insurance       -> create(values)
 *   - PUT    /insurance/:id   -> update(id, values)
 *   - DELETE /insurance/:id   -> remove(id)
 *
 * Flip `USE_INSURANCE_API` to `true` once the backend REST endpoints are live.
 * Until then, records are persisted locally in localStorage using the exact
 * same shape expected by the API so all CRUD operations work immediately.
 */
const USE_INSURANCE_API = false;

type ApiEnvelope<T> = { success: boolean; message?: string; data?: T };

export type InsurancePayload = Omit<
  InsuranceFormValues,
  "reminderStartDays" | "idv" | "premium" | "renewalValue"
> & {
  renewalValue: number | null;
  reminderStartDays: number | null;
  idv: number | null;
  premium: number | null;
};

const toNumber = (value: string) => (value ? Number(value) : null);

function toPayload(values: InsuranceFormValues): InsurancePayload {
  return {
    ...onlySubjectValues(values),
    remarks: values.remarks.trim(),
    insuranceCompany: values.insuranceCompany.trim(),
    policyNo: values.policyNo.trim(),
    previousInsurer: values.previousInsurer.trim(),
    previousPolicyNumber: values.previousPolicyNumber.trim(),
    reminderStartDays: toNumber(values.reminderStartDays),
    idv: toNumber(values.idv),
    premium: toNumber(values.premium),
    renewalValue: toNumber(values.renewalValue),
    fields: values.fields.map((f) => ({ ...f, value: f.value.trim() })),
    // Only the reference goes into the record.
    attachment: values.attachment && {
      id: values.attachment.id,
      name: values.attachment.name,
      type: values.attachment.type,
      size: values.attachment.size,
    },
  };
}

// ─── Local Storage Adapter (used until backend API is available) ────────────

const isRecordLike = (value: unknown): value is InsuranceRecord => {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.proposerName === "string" &&
    typeof v.item === "string" &&
    typeof v.status === "string"
  );
};

function readLocalRecords(): InsuranceRecord[] {
  try {
    const raw = localStorage.getItem(INSURANCE_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isRecordLike) : [];
  } catch {
    return [];
  }
}

function writeLocalRecords(records: InsuranceRecord[]): void {
  try {
    localStorage.setItem(INSURANCE_STORAGE_KEY, JSON.stringify(records));
  } catch {
    throw new Error("Could not save insurance record — browser storage is unavailable or full.");
  }
}

/** Stores a newly chosen file first, so no saved record points at a file that is missing. */
async function writeWithAttachment(values: InsuranceFormValues, write: () => void) {
  const { id, file } = values.attachment ?? {};
  if (id && file) await saveAttachment(id, file);
  try {
    write();
  } catch (err) {
    if (id && file) await deleteAttachment(id);
    throw err;
  }
}

// ─── Document ID ────────────────────────────────────────────────────────────
// Numbered per browser until the backend does it: docs/insurance-doc-id-backend.md

/** Highest serial used in each financial year, so a deleted document's number is not reused. */
const DOC_SERIAL_KEY = "hrms-insurance-doc-serial-v1";

function readSerials(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(DOC_SERIAL_KEY) || "{}") ?? {};
  } catch {
    return {};
  }
}

/** The ID the next new document gets. Looking it up does not use up the number. */
function nextDocId(records: InsuranceRecord[]) {
  const prefix = docIdPrefix();
  const serial =
    1 +
    records.reduce(
      (highest, { docId }) =>
        docId?.startsWith(prefix) ? Math.max(highest, Number(docId.slice(prefix.length)) || 0) : highest,
      readSerials()[prefix] ?? 0,
    );
  return { prefix, serial, docId: prefix + String(serial).padStart(6, "0") };
}

// ─── API Response Normalization ─────────────────────────────────────────────

function extractRows(body: unknown): InsuranceRecord[] {
  const pick = (v: unknown): InsuranceRecord[] | null => {
    if (Array.isArray(v)) return v.filter(isRecordLike);
    if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      for (const key of ["content", "items", "data", "insurances", "policies"]) {
        const found = pick(o[key]);
        if (found) return found;
      }
    }
    return null;
  };
  const rows = pick(body);
  if (!rows) throw new Error("Unexpected response while loading insurance records.");
  return rows;
}

// ─── Service Methods ────────────────────────────────────────────────────────

export const insuranceService = {
  async list(): Promise<InsuranceRecord[]> {
    if (USE_INSURANCE_API) {
      const res = await apiService.get<ApiEnvelope<unknown>>(API_ENDPOINTS.INSURANCE.BASE);
      if (res && res.success === false) {
        throw new Error(res.message || "Could not load insurance records.");
      }
      return extractRows(res);
    }
    return readLocalRecords();
  },

  async getById(id: string): Promise<InsuranceRecord | null> {
    if (USE_INSURANCE_API) {
      const res = await apiService.get<ApiEnvelope<InsuranceRecord>>(
        API_ENDPOINTS.INSURANCE.BY_ID(id),
      );
      if (res && res.success === false) {
        throw new Error(res.message || "Could not load insurance record.");
      }
      return res?.data ?? null;
    }
    return readLocalRecords().find((r) => r.id === id) ?? null;
  },

  /** For showing in the Add form; the number is assigned when the document is saved. */
  async previewDocId(): Promise<string> {
    return nextDocId(readLocalRecords()).docId;
  },

  async create(values: InsuranceFormValues): Promise<InsuranceRecord> {
    const payload = toPayload(values);
    if (USE_INSURANCE_API) {
      const res = await apiService.post<ApiEnvelope<InsuranceRecord>>(
        API_ENDPOINTS.INSURANCE.BASE,
        payload,
      );
      if (res && res.success === false) {
        throw new Error(res.message || "Could not save insurance record.");
      }
      if (!res?.data) throw new Error("Insurance record was not returned by the server.");
      return res.data;
    }

    const now = new Date().toISOString();
    const record: InsuranceRecord = {
      id: newInsuranceKey(),
      ...payload,
      // The record shape still carries the earlier form's details.
      proposerName: "",
      claimNo: "",
      createdAt: now,
      updatedAt: now,
    };
    await writeWithAttachment(values, () => {
      const records = readLocalRecords();
      const { prefix, serial, docId } = nextDocId(records);
      record.docId = docId;
      writeLocalRecords([record, ...records]);
      // Reserved only now that the document is saved.
      localStorage.setItem(DOC_SERIAL_KEY, JSON.stringify({ ...readSerials(), [prefix]: serial }));
    });
    return record;
  },

  async update(id: string, values: InsuranceFormValues): Promise<InsuranceRecord> {
    const payload = toPayload(values);
    if (USE_INSURANCE_API) {
      const res = await apiService.put<ApiEnvelope<InsuranceRecord>>(
        API_ENDPOINTS.INSURANCE.BY_ID(id),
        payload,
      );
      if (res && res.success === false) {
        throw new Error(res.message || "Could not update insurance record.");
      }
      if (!res?.data) throw new Error("Updated insurance record was not returned by the server.");
      return res.data;
    }

    const existing = readLocalRecords();
    const idx = existing.findIndex((r) => r.id === id);
    if (idx < 0) throw new Error("Insurance record not found.");
    const updated: InsuranceRecord = {
      ...existing[idx],
      ...payload,
      // Never changed by an edit.
      docId: existing[idx].docId,
      updatedAt: new Date().toISOString(),
    };
    const next = existing.map((r, i) => (i === idx ? updated : r));
    await writeWithAttachment(values, () => writeLocalRecords(next));
    // The file that was replaced or removed is no longer referenced.
    const previous = existing[idx].attachment;
    if (previous && previous.id !== updated.attachment?.id) await deleteAttachment(previous.id);
    return updated;
  },

  async remove(id: string): Promise<void> {
    if (USE_INSURANCE_API) {
      const res = await apiService.delete<ApiEnvelope<unknown>>(
        API_ENDPOINTS.INSURANCE.BY_ID(id),
      );
      if (res && res.success === false) {
        throw new Error(res.message || "Could not delete insurance record.");
      }
      return;
    }

    const existing = readLocalRecords();
    const next = existing.filter((r) => r.id !== id);
    writeLocalRecords(next);
    const attachment = existing.find((r) => r.id === id)?.attachment;
    if (attachment) await deleteAttachment(attachment.id);
  },
};
