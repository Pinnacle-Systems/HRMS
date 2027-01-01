import { SAMPLE_COVERAGE_CATEGORIES } from "./sampleData";
import { useCoverageCategories, useCoverages } from "./useCoverageMasters";

const key = (name: string) => name.trim().toLowerCase();

/**
 * Dependent Coverage -> Coverage Category choices. Coverages come from Coverage Master; each
 * category names its coverage in Coverage Category Master.
 */
export function useCoverageOptions() {
  const coverages = useCoverages();
  const categories = useCoverageCategories();

  // Active coverages by name; several records may share one name.
  const names = new Map(
    coverages.rows.filter((c) => c.status === "Active").map((c) => [key(c.name), c.name.trim()]),
  );
  /** Coverage id -> name; each category is listed under a coverage id. */
  const nameById = new Map(coverages.rows.map((c) => [c.id, key(c.name)]));

  return {
    loading: coverages.loading || categories.loading,
    error: coverages.error || categories.error,
    retry: () => {
      coverages.retry();
      categories.retry();
    },
    coverageNames: [...names.values()],
    coverageName: (id: string) => coverages.rows.find((c) => c.id === id)?.name.trim(),
    categoriesFor: (coverage: string) =>
      names.has(key(coverage))
        ? categories.rows.filter(
            (c) =>
              c.status === "Active" &&
              nameById.get(c.coverageId ?? "") === key(coverage),
          )
        : [],
    // Samples are still named, for records that saved one.
    categoryName: (id: string) =>
      [...categories.rows, ...SAMPLE_COVERAGE_CATEGORIES].find((c) => c.id === id)?.name,
  };
}
