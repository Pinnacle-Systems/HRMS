/**
 * http and https are different origins to the browser, so they do not share localStorage:
 * switching would land on the login page. In development, the "Open the secure (https)
 * address" link hands this app's storage to the dev server, and the https page collects it
 * with a one-time code before the app starts (see httpsOnSamePort in vite.config.ts).
 */
const ENDPOINT = "/__https-handoff";
const PARAM = "__handoff";
const VISITORS_KEY = "hrms-visitors-v1";
const INSURANCE_KEY = "hrms-insurance-v1";
const DOC_SERIAL_KEY = "hrms-insurance-doc-serial-v1";
/** Lists of records that either origin may have added to. */
const MERGED_KEYS = [VISITORS_KEY, INSURANCE_KEY];

/** sessionStorage key: id of the visitor check-in to reopen after the switch. */
export const RESUME_CHECK_IN_KEY = "hrms.resumeCheckIn";
/** sessionStorage key: the coverage popup to reopen, a record id or "new". */
export const RESUME_COVERAGE_KEY = "hrms.resumeCoverage";

type Snapshot = { local: Record<string, string>; session: Record<string, string> };

const dump = (storage: Storage): Record<string, string> =>
  Object.fromEntries(Object.keys(storage).map((key) => [key, storage.getItem(key) ?? ""]));

const post = (url: string, body: unknown) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

/**
 * Navigates to `httpsUrl`, taking the current login and unfinished check-in along.
 * `resume` is added to the https page's sessionStorage only, not to this page's.
 */
export async function openSecurePage(
  httpsUrl: string,
  resumeRecordId?: string,
  resume: Record<string, string> = {},
): Promise<void> {
  const target = new URL(httpsUrl);
  try {
    const session = { ...dump(sessionStorage), ...resume };
    if (resumeRecordId) session[RESUME_CHECK_IN_KEY] = resumeRecordId;
    const res = await post(ENDPOINT, { local: dump(localStorage), session });
    if (res.ok) target.searchParams.set(PARAM, ((await res.json()) as { code: string }).code);
  } catch {
    /* no dev server endpoint: open the https page without the handoff */
  }
  window.location.assign(target.href);
}

/** Records saved by either origin are kept; the incoming copy wins for the same record. */
function mergeRecords(current: string | null, incoming: string): string {
  try {
    const next = JSON.parse(incoming) as Array<{ id: string }>;
    const ids = new Set(next.map((v) => v.id));
    const kept = (JSON.parse(current ?? "[]") as Array<{ id: string }>).filter((v) => !ids.has(v.id));
    return JSON.stringify([...next, ...kept]);
  } catch {
    return incoming;
  }
}

/** Keeps the higher serial of each year, so the other origin's numbers are not handed out again. */
function mergeSerials(current: string | null, incoming: string): string {
  try {
    const merged = JSON.parse(current ?? "{}") as Record<string, number>;
    for (const [year, serial] of Object.entries(JSON.parse(incoming) as Record<string, number>)) {
      merged[year] = Math.max(merged[year] ?? 0, serial);
    }
    return JSON.stringify(merged);
  } catch {
    return incoming;
  }
}

const write = (storage: Storage, key: string, value: string) => {
  try {
    storage.setItem(key, value);
  } catch {
    /* storage full or blocked: skip this key */
  }
};

/** Run before the app renders, so the auth provider finds the session. */
export async function receiveHttpsHandoff(): Promise<void> {
  const url = new URL(window.location.href);
  const code = url.searchParams.get(PARAM);
  if (!code) return;
  url.searchParams.delete(PARAM);
  window.history.replaceState(window.history.state, "", url.href);
  if (window.location.protocol !== "https:" && !import.meta.env.TEST) return;

  try {
    const res = await post(`${ENDPOINT}/redeem`, { code });
    if (!res.ok) return; // expired or already used: the normal login applies
    const { local, session } = (await res.json()) as Snapshot;
    for (const [key, value] of Object.entries(local)) {
      write(
        localStorage,
        key,
        MERGED_KEYS.includes(key)
          ? mergeRecords(localStorage.getItem(key), value)
          : key === DOC_SERIAL_KEY
            ? mergeSerials(localStorage.getItem(key), value)
            : value,
      );
    }
    for (const [key, value] of Object.entries(session)) write(sessionStorage, key, value);
  } catch {
    /* dev server unreachable: the normal login applies */
  }
}
