import { useCallback, useEffect, useState } from "react";

import { categoryService } from "../../services/modules/category";
import { masterService } from "../../services/modules/masters";
import type { CodeRecord, CodeValues } from "./CodeMasterPage";

/**
 * Coverages are items of an "Other Category" (Settings > Employee > Other Category). Coverage
 * Categories belong to a coverage, and have their own API under it.
 */
const COVERAGES = { name: "Coverage", pattern: /^coverage$/i };
const PAGE_SIZE = 100;

interface Category {
  id: string;
  categoryName?: string;
  categoryKey?: string;
}

interface Item {
  id: string;
  name: string;
  code?: string;
  active?: boolean;
  /** A coverage's Coverage Category, if the backend keeps it. */
  coverageCategoryId?: string;
}

const ensureSuccess = (response: any) => {
  if (response?.success === false) throw new Error(response.message || "The server rejected the request");
  return response;
};

/** IDs differ per company, so the category is looked up by name. */
async function findCategoryId(): Promise<string | undefined> {
  const response: any = ensureSuccess(await categoryService.getCategories());
  const list: Category[] = response?.data?.content || response?.data || [];
  return list.find((c) =>
    [c.categoryKey, c.categoryName].some((value) => COVERAGES.pattern.test((value ?? "").trim())),
  )?.id;
}

/** Reads every page, so the counts and the unique-code check cover all records. */
async function fetchAll<T extends { id: string }>(request: (params: { page: number; size: number }) => Promise<unknown>) {
  const items = new Map<string, T>();
  for (let page = 0; ; page++) {
    const response: any = ensureSuccess(await request({ page, size: PAGE_SIZE }));
    const data = response?.data ?? response;
    const paged = Array.isArray(data?.content);
    const content: T[] = paged ? data.content : data;
    if (!Array.isArray(content)) throw new Error("Unexpected response from the server");
    const before = items.size;
    content.forEach((item) => items.set(item.id, item));
    const total: number | undefined = data?.totalElements ?? data?.total;
    const done = total === undefined ? content.length < PAGE_SIZE : items.size >= total;
    if (!paged || done || items.size === before) break;
  }
  return [...items.values()];
}

async function fetchCoverages(): Promise<CodeRecord[]> {
  const categoryId = await findCategoryId();
  if (!categoryId) return [];
  const items = await fetchAll<Item>((params) => categoryService.getCategoryItems(categoryId, params));
  return items.map((item) => ({
    id: item.id,
    name: item.name,
    code: item.code ?? "",
    status: item.active ? "Active" : "Inactive",
    categoryId: item.coverageCategoryId,
  }));
}

interface CoverageCategoryItem {
  id: string;
  name: string;
  code?: string;
  active?: boolean;
  isActive?: boolean;
  status?: string;
  coverageId?: string;
}

const toStatus = (item: CoverageCategoryItem) =>
  (item.active ?? item.isActive ?? item.status?.toLowerCase() === "active") ? "Active" : "Inactive";

/** The API lists one coverage at a time. Each record keeps the ID it is listed under. */
async function fetchCoverageCategories(): Promise<CodeRecord[]> {
  const lists = await Promise.all(
    (await fetchCoverages()).map(async (coverage) => {
      const items = await fetchAll<CoverageCategoryItem>((params) =>
        masterService.getCoverageCategories(coverage.id, params),
      );
      return items.map((item): CodeRecord => ({
        id: item.id,
        name: item.name,
        code: item.code ?? "",
        status: toStatus(item),
        coverageId: coverage.id,
      }));
    }),
  );
  const rows = new Map(lists.flat().map((row) => [row.id, row]));
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function useRows(fetchRows: () => Promise<CodeRecord[]>, plural: string) {
  const [state, setState] = useState<{ rows: CodeRecord[]; loading: boolean; error: string }>({
    rows: [],
    loading: true,
    error: "",
  });

  /** Resolves with the latest records; a failure is shown through `error`. */
  const reload = useCallback(
    () =>
      fetchRows().then(
        (rows) => {
          setState({ rows, loading: false, error: "" });
          return rows;
        },
        (err: unknown) => {
          const error = (err as Error)?.message || `Failed to load ${plural}`;
          setState({ rows: [], loading: false, error });
          return [] as CodeRecord[];
        },
      ),
    [fetchRows, plural],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  const retry = () => {
    setState({ rows: [], loading: true, error: "" });
    void reload();
  };

  return { ...state, retry, reload };
}

export function useCoverageCategories() {
  const { rows, loading, error, retry, reload } = useRows(fetchCoverageCategories, "coverage categories");

  const find = (id: string) => {
    const row = rows.find((r) => r.id === id);
    if (!row?.coverageId) throw new Error("This coverage category is no longer listed. Reload the page.");
    return { ...row, coverageId: row.coverageId };
  };

  /** The latest details of one record, for the edit form. */
  const load = async (id: string): Promise<CodeValues> => {
    const { coverageId } = find(id);
    const response: any = ensureSuccess(await masterService.getCoverageCategory(coverageId, id));
    const item: CoverageCategoryItem | undefined = response?.data ?? response;
    if (!item?.name) throw new Error("Unexpected response from the server");
    return {
      name: item.name,
      code: item.code ?? "",
      status: toStatus(item),
      coverageId: item.coverageId || coverageId,
    };
  };

  const save = async (values: CodeValues, id?: string) => {
    const current = id ? find(id) : undefined;
    const wanted = (values.coverageId ?? "").trim().toLowerCase();
    const coverages = (await fetchCoverages()).filter((c) => c.name.trim().toLowerCase() === wanted);
    // Several coverages may share a name, so an unchanged one keeps its ID.
    const coverageId = (
      coverages.find((c) => c.id === current?.coverageId) ?? coverages.find((c) => c.status === "Active")
    )?.id;
    if (!coverageId) throw new Error("The selected coverage is no longer active. Choose another.");
    const payload = { name: values.name, code: values.code, active: values.status === "Active", coverageId };
    ensureSuccess(
      current
        ? await masterService.updateCoverageCategory(current.coverageId, current.id, { id: current.id, ...payload })
        : await masterService.createCoverageCategory(coverageId, payload),
    );
    return reload();
  };

  const remove = async (id: string) => {
    ensureSuccess(await masterService.deleteCoverageCategory(find(id).coverageId, id));
    await reload();
  };

  return { rows, loading, error, retry, load, save, remove };
}

export function useCoverages() {
  const { rows, loading, error, retry, reload } = useRows(fetchCoverages, "coverages");

  const save = async ({ name, code, status, categoryId: link }: CodeValues, id?: string) => {
    let categoryId = await findCategoryId();
    if (!categoryId) {
      // First record for this company: create the category that holds them.
      ensureSuccess(await categoryService.createCategory({ categoryName: COVERAGES.name, enabled: true }));
      categoryId = await findCategoryId();
      if (!categoryId) throw new Error(`Could not create the "${COVERAGES.name}" category`);
    }
    const payload = { name, code, active: status === "Active", ...(link && { coverageCategoryId: link }) };
    ensureSuccess(
      id
        ? await categoryService.updateCategoryItem(id, categoryId, payload)
        : await categoryService.createCategoryItem(categoryId, payload),
    );
    return reload();
  };

  const remove = async (id: string) => {
    const categoryId = await findCategoryId();
    if (!categoryId) throw new Error(`The "${COVERAGES.name}" category no longer exists`);
    ensureSuccess(await categoryService.deleteCategoryItem(id, categoryId));
    await reload();
  };

  return { rows, loading, error, retry, save, remove };
}
