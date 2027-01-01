import { apiService } from "../../../services/api/api.config";
import { API_ENDPOINTS } from "../../../services/api/endpoints";
import type { InsuranceAttachment } from "../insuranceData";
import { ALL_FIELDS, emptyMachineForm, type MachineFieldKey, type MachineFormValues, type MachineRecord } from "./machineData";

/** A new file travels with its content in base64; one the server already holds is named by `id`. */
type AttachmentPayload = { id: string } | { name: string; type: string; size: number; content: string };

/** `machineId` and the timestamps are the server's to give, so they are not sent. */
export type MachinePayload = Record<MachineFieldKey, string> & { attachments?: AttachmentPayload[] };

const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    // What follows the comma of a data address is the content itself.
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });

const toAttachmentPayload = (attachments: InsuranceAttachment[]): Promise<AttachmentPayload[]> =>
  Promise.all(
    attachments.map(async ({ id, name, type, size, file }) =>
      file ? { name, type, size, content: await toBase64(file) } : { id },
    ),
  );

/** Files make a request far larger than usual, so it is given longer than the default. */
const UPLOAD = { timeout: 180000 };

/** Unfilled fields are sent as "". Dates are already "YYYY-MM-DD" in the form. */
const toFields = (form: MachineFormValues) =>
  Object.fromEntries(ALL_FIELDS.map(({ key }) => [key, form[key].trim()])) as Record<MachineFieldKey, string>;

/** The files a row lists, each with the address it is downloaded from. */
function toAttachments(machineId: string, listed: unknown): InsuranceAttachment[] {
  if (!Array.isArray(listed)) return [];
  return listed.map((a: { id: string; file_name?: string; name?: string }) => ({
    id: a.id,
    name: a.file_name ?? a.name ?? "Document",
    type: "",
    size: 0,
    url: API_ENDPOINTS.INSURANCE.MACHINE_ATTACHMENT(encodeURIComponent(machineId), encodeURIComponent(a.id)),
  }));
}

/** A server row in the shape the list, view and export use. */
function toRecord(row: Record<string, unknown>): MachineRecord {
  const values: Record<string, string> = {};
  Object.entries(row).forEach(([key, value]) => {
    // Column names such as machine_code are read as machineCode.
    const name = key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
    if (value !== null && value !== undefined && typeof value !== "object") values[name] = String(value);
  });
  const record = { ...emptyMachineForm(), activeStatus: "", ...values } as unknown as MachineRecord;
  // A date may arrive with a time.
  ALL_FIELDS.filter((f) => f.type === "date").forEach(({ key }) => {
    record[key] = record[key].slice(0, 10);
  });
  record.machineId = values.machineId || values.id || record.machineCode;
  record.createdAt = values.createdAt ?? "";
  record.updatedAt = values.updatedAt ?? record.createdAt;
  record.attachments = toAttachments(record.machineId, row.attachments);
  record.remote = true;
  return record;
}

function ensureSuccess(response: any) {
  if (response?.success === false) {
    // A validation failure names the fields in `errors`.
    const details = Object.values(response.errors ?? {}).join(", ");
    throw new Error([response.message || "The server rejected the request", details].filter(Boolean).join(": "));
  }
  return response;
}

/** The documents are saved by the same request, so the machine and its files succeed or fail together. */
export async function createMachine(form: MachineFormValues): Promise<void> {
  const payload: MachinePayload = { ...toFields(form), attachments: await toAttachmentPayload(form.attachments) };
  ensureSuccess(await apiService.post(API_ENDPOINTS.INSURANCE.MACHINES, payload, UPLOAD));
}

/**
 * The server replaces every field with the value sent. The documents are left out unless they
 * changed, which keeps them as they are.
 */
export async function updateMachine(record: MachineRecord, form: MachineFormValues): Promise<void> {
  const changed =
    form.attachments.length !== record.attachments.length ||
    form.attachments.some((a) => !record.attachments.some((old) => old.id === a.id));
  const payload: MachinePayload = toFields(form);
  if (changed) payload.attachments = await toAttachmentPayload(form.attachments);
  ensureSuccess(await apiService.put(API_ENDPOINTS.INSURANCE.MACHINE_BY_ID(encodeURIComponent(record.machineId)), payload, UPLOAD));
}

/** One machine as the server holds it now, for the edit form. */
export async function getMachine(machineId: string): Promise<MachineRecord> {
  const response: any = ensureSuccess(
    await apiService.get(API_ENDPOINTS.INSURANCE.MACHINE_BY_ID(encodeURIComponent(machineId))),
  );
  const row = response?.data ?? response;
  // An empty or unrelated reply must not open a blank form that could be saved over the machine.
  if (!row || !(row.machineCode ?? row.machine_code)) throw new Error("Machine not found");
  return toRecord({ machineId, ...row });
}

export async function listMachines(): Promise<MachineRecord[]> {
  const rows = new Map<string, MachineRecord>();
  for (let page = 0; ; page++) {
    const response: any = ensureSuccess(
      await apiService.get(API_ENDPOINTS.INSURANCE.MACHINES, { params: { page, size: 500 } }),
    );
    const paged = response?.data?.content;
    const content = paged ?? response?.data ?? response;
    if (!Array.isArray(content)) throw new Error("Unexpected response while loading machines");
    const before = rows.size;
    content.map(toRecord).forEach((r) => rows.set(r.machineId, r));
    const total: number | undefined = response?.data?.totalElements ?? response?.data?.total;
    if (!paged || total === undefined || rows.size >= total || rows.size === before) break;
  }
  return [...rows.values()];
}

export async function removeMachine({ machineId }: MachineRecord): Promise<void> {
  ensureSuccess(await apiService.delete(API_ENDPOINTS.INSURANCE.MACHINE_BY_ID(encodeURIComponent(machineId))));
}
