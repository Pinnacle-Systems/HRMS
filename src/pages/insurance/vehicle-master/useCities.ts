import { useCallback, useRef, useState } from "react";
import { masterService } from "../../../services/modules/masters";

/** An entry of a location master: a country, state or city. */
export interface PlaceOption {
  id: string;
  name: string;
  /** Set on a state. */
  countryId?: string;
  /** Set on a city. */
  stateId?: string;
}

const PAGE_SIZE = 500;

type Request = (params: Record<string, unknown>) => Promise<unknown>;

/** Reads every page when the endpoint is paged; a plain list comes back in one call. */
export async function fetchPlaces(request: Request): Promise<PlaceOption[]> {
  const places = new Map<string, PlaceOption>();
  for (let page = 0; ; page++) {
    const response: any = await request({ page, size: PAGE_SIZE });
    if (response?.success === false) throw new Error(response.message || "The server rejected the request");
    const paged: any[] | undefined = response?.data?.content;
    const content: any[] = paged || response?.data || response || [];
    const before = places.size;
    content.forEach((c) => {
      if (!c.id || !c.name) return;
      places.set(String(c.id), {
        id: String(c.id),
        name: c.name,
        countryId: c.countryId ?? c.country?.id,
        stateId: c.stateId ?? c.state?.id,
      });
    });
    const total: number | undefined = response?.data?.totalElements ?? response?.data?.total;
    const done = total === undefined ? content.length < PAGE_SIZE : places.size >= total;
    if (!paged || done || places.size === before) break;
  }
  return [...places.values()].sort((a, b) => a.name.localeCompare(b.name));
}

interface PlaceList {
  options: PlaceOption[];
  loading: boolean;
  error: string;
}

const EMPTY_LIST: PlaceList = { options: [], loading: false, error: "" };

/**
 * One list per `key`: the parent's id, or a fixed name for a list without a parent.
 * With no key there is nothing to read. Each list is requested once; `load` retries a failed one.
 */
function usePlaces(key: string, request: (key: string) => Request) {
  const [lists, setLists] = useState<Record<string, PlaceList>>({});
  const started = useRef(new Set<string>());

  const load = useCallback(() => {
    if (!key || started.current.has(key)) return;
    started.current.add(key);
    // Lists are kept apart by key, so a late reply cannot show up under another parent.
    const store = (list: PlaceList) => setLists((prev) => ({ ...prev, [key]: list }));
    store({ ...EMPTY_LIST, loading: true });
    fetchPlaces(request(key)).then(
      (options) => store({ ...EMPTY_LIST, options }),
      (err) => {
        started.current.delete(key);
        store({ ...EMPTY_LIST, error: err?.response?.data?.message || err?.message || "Request failed" });
      },
    );
  }, [key, request]);

  return { ...(lists[key] ?? EMPTY_LIST), load };
}

const countryRequest = (): Request => (params) => masterService.getCountries(params);
const stateRequest = (countryId: string): Request => () => masterService.getStatesByCountry(countryId);
const cityRequest = (stateId: string): Request => () => masterService.getCitiesByState(stateId);

const allStatesRequest = (): Request => (params) => masterService.getStates(params);
const allCitiesRequest = (): Request => (params) => masterService.getCities(params);

/** The whole master, read once `wanted`; the caller keeps the entries under the chosen parent. */
export const useAllStates = (wanted: boolean) => usePlaces(wanted ? "all-states" : "", allStatesRequest);
export const useAllCities = (wanted: boolean) => usePlaces(wanted ? "all-cities" : "", allCitiesRequest);

export const useCountries = () => usePlaces("countries", countryRequest);
export const useStates = (countryId: string) => usePlaces(countryId, stateRequest);
export const useCities = (stateId: string) => usePlaces(stateId, cityRequest);
