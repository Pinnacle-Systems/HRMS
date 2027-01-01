/**
 * A vehicle's supporting documents are kept as Machine Master keeps its own: in this browser,
 * with the files in IndexedDB (see attachmentStore.ts) and their references in localStorage.
 * The server stores only one vehicle image.
 */
import { deleteAttachment, saveAttachment } from "../attachmentStore";
import type { InsuranceAttachment } from "../insuranceData";

const STORAGE_KEY = "vehicleAttachments";

export interface VehicleDocuments {
  attachments: InsuranceAttachment[];
  /** The attachment last sent to the server as the vehicle image, or "". */
  imageId: string;
}

/** By the vehicle's database key: two companies can both have a VEH-0001. */
const readAll = (): Record<string, VehicleDocuments> =>
  JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");

export function loadVehicleDocuments(recordId?: string): VehicleDocuments {
  try {
    return (recordId && readAll()[recordId]) || { attachments: [], imageId: "" };
  } catch {
    return { attachments: [], imageId: "" };
  }
}

/** New files are stored first; files taken off the vehicle are removed afterwards. */
export async function saveVehicleDocuments(recordId: string, { attachments, imageId }: VehicleDocuments) {
  for (const { id, file } of attachments) {
    if (file) await saveAttachment(id, file);
  }
  const all = readAll();
  const before = all[recordId]?.attachments ?? [];
  all[recordId] = { attachments: attachments.map(({ id, name, type, size }) => ({ id, name, type, size })), imageId };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  before
    .filter((old) => !attachments.some((a) => a.id === old.id))
    .forEach((old) => void deleteAttachment(old.id));
}

export function deleteVehicleDocuments(recordId: string) {
  const { attachments } = loadVehicleDocuments(recordId);
  if (!attachments.length) return;
  const all = readAll();
  delete all[recordId];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  attachments.forEach((a) => void deleteAttachment(a.id));
}
