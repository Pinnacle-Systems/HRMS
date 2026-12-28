import CodeMasterPage from "./CodeMasterPage";
import { SAMPLE_COVERAGE_CATEGORIES } from "./sampleData";
import { useCoverageCategories } from "./useCoverageMasters";

export default function CoverageCategoryMasterPage() {
  const { rows, loading, error, retry, save, remove } = useCoverageCategories();

  return (
    <CodeMasterPage
      noun="Coverage Category"
      plural="coverage categories"
      cardNoun="Categories"
      description="Manage the coverage categories and their codes."
      rows={rows}
      sampleRows={SAMPLE_COVERAGE_CATEGORIES}
      loading={loading}
      error={error}
      onRetry={retry}
      onSave={save}
      onDelete={remove}
    />
  );
}
