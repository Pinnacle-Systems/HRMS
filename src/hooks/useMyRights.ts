import { useEffect, useState } from "react";
import { accessService, type MyRights } from "../services/modules/access";

let cache: MyRights | null = null;
let inflight: Promise<MyRights | null> | null = null;

const load = (): Promise<MyRights | null> => {
  if (cache) return Promise.resolve(cache);
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const res: any = await accessService.getMyRights();
      cache = res?.data ?? null;
      return cache;
    } catch {
      return null;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
};

/** Call after login/logout to drop the cached rights */
export function clearMyRightsCache() {
  cache = null;
}

export function useMyRights() {
  const [rights, setRights] = useState<MyRights | null>(cache);
  const [loading, setLoading] = useState(!cache);

  useEffect(() => {
    if (cache) return;
    let cancelled = false;
    load().then((r) => {
      if (!cancelled) {
        setRights(r);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** resourceCode is the plain code, e.g. "employees", "aadhaar" */
  const can = (resourceCode: string, action: string): boolean => {
    if (!rights) return false;
    if (rights.admin) return true;
    const list = rights.rights?.[resourceCode];
    return Array.isArray(list) && list.includes(action);
  };

  return { rights, loading, can };
}