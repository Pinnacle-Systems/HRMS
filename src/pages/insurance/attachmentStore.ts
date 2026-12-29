/**
 * Coverage attachments, kept in this browser's IndexedDB until the backend can store them.
 * The record holds only the reference; `localStorage` is too small for the files themselves.
 */
const DB_NAME = "hrms-insurance-files";
const STORE = "attachments";

function run<T>(mode: IDBTransactionMode, request: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(STORE, mode);
      const made = request(tx.objectStore(STORE));
      // A write counts only once its transaction has committed.
      tx.oncomplete = () => {
        db.close();
        resolve(made.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

export async function saveAttachment(id: string, file: Blob): Promise<void> {
  try {
    await run("readwrite", (store) => store.put(file, id));
  } catch {
    throw new Error("Could not save the attachment — browser storage is unavailable or full.");
  }
}

export const readAttachment = (id: string) =>
  run<Blob | undefined>("readonly", (store) => store.get(id));

/** A file left behind is harmless, so a failed delete is not reported. */
export const deleteAttachment = (id: string) =>
  run("readwrite", (store) => store.delete(id)).then(
    () => {},
    () => {},
  );
