import { apiService } from "../api/api.config";
import { API_ENDPOINTS } from "../api/endpoints";
import {
  INSURANCE_STORAGE_KEY,
  newInsuranceKey,
  type InsuranceFormValues,
  type InsuranceItem,
  type InsuranceRecord,
  type InsuranceStatus,
} from "../../pages/insurance/insuranceData";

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

export interface InsurancePayload {
  proposerName: string;
  item: InsuranceItem;
  policyNo: string;
  startDate: string;
  endDate: string;
  claimNo: string;
  status: InsuranceStatus;
}

function toPayload(values: InsuranceFormValues): InsurancePayload {
  return {
    proposerName: values.proposerName.trim(),
    item: values.item as InsuranceItem,
    policyNo: values.policyNo.trim(),
    startDate: values.startDate,
    endDate: values.endDate,
    claimNo: values.claimNo.trim(),
    status: values.status,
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
      createdAt: now,
      updatedAt: now,
    };
    const next = [record, ...readLocalRecords()];
    writeLocalRecords(next);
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
      updatedAt: new Date().toISOString(),
    };
    const next = existing.map((r, i) => (i === idx ? updated : r));
    writeLocalRecords(next);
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
  },
};
