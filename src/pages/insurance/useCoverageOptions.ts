import { SAMPLE_COVERAGE_CATEGORIES, SAMPLE_COVERAGES } from "./sampleData";
import { useCoverageCategories, useCoverages } from "./useCoverageMasters";

const key = (name: string) => name.trim().toLowerCase();

/**
 * Dependent Coverage -> Coverage Category choices, taken from the two coverage masters and the
 * sample records listed on them. A real category replaces a sample one of the same name.
 */
export function useCoverageOptions() {
  const coverages = useCoverages();
  const categories = useCoverageCategories();
  const realIds = new Map(categories.rows.map((c) => [key(c.name), c.id]));
  /** Sample category id -> the real category that replaces it. */
  const replaced = new Map(
    SAMPLE_COVERAGE_CATEGORIES.flatMap((c) => {
      const id = realIds.get(key(c.name));
      return id ? [[c.id, id] as const] : [];
    }),
  );
  const coverageRows = [
    ...coverages.rows,
    ...SAMPLE_COVERAGES.map((c) => ({ ...c, categoryId: replaced.get(c.categoryId ?? "") ?? c.categoryId })),
  ];
  // Replaced samples stay findable by id, for records that already saved one.
  const categoryRows = [...categories.rows, ...SAMPLE_COVERAGE_CATEGORIES];

  // Active coverages by name; several records may share one name.
  const linked = new Map<string, { name: string; categoryIds: Set<string> }>();
  coverageRows
    .filter((c) => c.status === "Active")
    .forEach((c) => {
      const name = c.name.trim();
      const entry = linked.get(name.toLowerCase()) ?? { name, categoryIds: new Set<string>() };
      if (c.categoryId) entry.categoryIds.add(c.categoryId);
      linked.set(name.toLowerCase(), entry);
    });

  return {
    loading: coverages.loading || categories.loading,
    error: coverages.error || categories.error,
    retry: () => {
      coverages.retry();
      categories.retry();
    },
    coverageNames: [...linked.values()].map((c) => c.name),
    categoriesFor: (coverage: string) => {
      const ids = linked.get(coverage.toLowerCase())?.categoryIds;
      return categoryRows.filter((c) => c.status === "Active" && ids?.has(c.id) && !replaced.has(c.id));
    },
    categoryName: (id: string) => categoryRows.find((c) => c.id === id)?.name,
  };
}
