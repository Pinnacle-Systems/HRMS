import { useCallback, useEffect, useState } from "react";

import { categoryService } from "../../services/modules/category";
import type { CodeRecord, CodeValues } from "./CodeMasterPage";

/**
 * Both coverage masters are items of an "Other Category" (Settings > Employee > Other Category),
 * which the backend stores with a name, code and active flag.
 */
interface Master {
  /** Name of the Other Category that holds the records. */
  name: string;
  pattern: RegExp;
  plural: string;
}

const COVERAGE_CATEGORIES: Master = {
  name: "Coverage Category",
  pattern: /^coverage[\s_-]*(category|group)$/i,
  plural: "coverage categories",
};
const COVERAGES: Master = { name: "Coverage", pattern: /^coverage$/i, plural: "coverages" };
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
  /** A coverage's Coverage Category. Sent with each save; kept only if the backend supports it. */
  coverageCategoryId?: string;
}

/**
 * Mock save of each coverage's category, for a backend that does not keep `coverageCategoryId`.
 * It stays in this browser only; a value returned by the server takes priority.
 */
const LINKS_KEY = "hrms-coverage-category-links-v1";

function readLinks(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(LINKS_KEY) || "{}") ?? {};
  } catch {
    return {};
  }
}

/** Removes the link when `categoryId` is not given. */
function writeLink(coverageId: string, categoryId?: string) {
  const links = readLinks();
  if (categoryId) links[coverageId] = categoryId;
  else delete links[coverageId];
  localStorage.setItem(LINKS_KEY, JSON.stringify(links));
}

const ensureSuccess = (response: any) => {
  if (response?.success === false) throw new Error(response.message || "The server rejected the request");
  return response;
};

/** IDs differ per company, so the category is looked up by name. */
async function findCategoryId({ pattern }: Master): Promise<string | undefined> {
  const response: any = ensureSuccess(await categoryService.getCategories());
  const list: Category[] = response?.data?.content || response?.data || [];
  return list.find((c) =>
    [c.categoryKey, c.categoryName].some((value) => pattern.test((value ?? "").trim())),
  )?.id;
}

/** Reads every page, so the counts and the unique-code check cover all records. */
async function fetchRows(master: Master): Promise<CodeRecord[]> {
  const categoryId = await findCategoryId(master);
  if (!categoryId) return [];

  const items = new Map<string, Item>();
  for (let page = 0; ; page++) {
    const response: any = ensureSuccess(
      await categoryService.getCategoryItems(categoryId, { page, size: PAGE_SIZE }),
    );
    const paged: Item[] | undefined = response?.data?.content;
    const content: Item[] = paged || response?.data || [];
    const before = items.size;
    content.forEach((item) => items.set(item.id, item));
    const total: number | undefined = response?.data?.totalElements ?? response?.data?.total;
    const done = total === undefined ? content.length < PAGE_SIZE : items.size >= total;
    if (!paged || done || items.size === before) break;
  }

  const links = readLinks();
  return [...items.values()].map(({ id, name, code, active, coverageCategoryId }) => ({
    id,
    name,
    code: code ?? "",
    status: active ? "Active" : "Inactive",
    categoryId: coverageCategoryId ?? links[id],
  }));
}

function useMaster(master: Master) {
  const [state, setState] = useState<{ rows: CodeRecord[]; loading: boolean; error: string }>({
    rows: [],
    loading: true,
    error: "",
  });

  /** Resolves with the latest records; a failure is shown through `error`. */
  const reload = useCallback(
    () =>
      fetchRows(master).then(
        (rows) => {
          setState({ rows, loading: false, error: "" });
          return rows;
        },
        (err: unknown) => {
          const error = (err as Error)?.message || `Failed to load ${master.plural}`;
          setState({ rows: [], loading: false, error });
          return [] as CodeRecord[];
        },
      ),
    [master],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  const retry = () => {
    setState({ rows: [], loading: true, error: "" });
    void reload();
  };

  const save = async ({ name, code, status, categoryId: link }: CodeValues, id?: string) => {
    let categoryId = await findCategoryId(master);
    if (!categoryId) {
      // First record for this company: create the category that holds them.
      ensureSuccess(await categoryService.createCategory({ categoryName: master.name, enabled: true }));
      categoryId = await findCategoryId(master);
      if (!categoryId) throw new Error(`Could not create the "${master.name}" category`);
    }
    const payload = { name, code, active: status === "Active", ...(link && { coverageCategoryId: link }) };
    ensureSuccess(
      id
        ? await categoryService.updateCategoryItem(id, categoryId, payload)
        : await categoryService.createCategoryItem(categoryId, payload),
    );
    if (id && link) writeLink(id, link);
    const rows = await reload();
    // A new record's id is only known after reading it back; its code is unique.
    const created = !id && link ? rows.find((r) => r.code === code) : undefined;
    if (!created) return rows;
    writeLink(created.id, link);
    const linked = rows.map((r) => (r.id === created.id ? { ...r, categoryId: r.categoryId ?? link } : r));
    setState({ rows: linked, loading: false, error: "" });
    return linked;
  };

  const remove = async (id: string) => {
    const categoryId = await findCategoryId(master);
    if (!categoryId) throw new Error(`The "${master.name}" category no longer exists`);
    ensureSuccess(await categoryService.deleteCategoryItem(id, categoryId));
    writeLink(id);
    await reload();
  };

  return { ...state, retry, save, remove };
}

export const useCoverageCategories = () => useMaster(COVERAGE_CATEGORIES);
export const useCoverages = () => useMaster(COVERAGES);
