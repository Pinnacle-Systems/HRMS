import CodeMasterPage from "./CodeMasterPage";
import { SAMPLE_COVERAGE_CATEGORIES, SAMPLE_COVERAGES } from "./sampleData";
import { useCoverageCategories, useCoverages } from "./useCoverageMasters";

export default function CoverageMasterPage() {
  const { rows, loading, error, retry, save, remove } = useCoverages();
  const categories = useCoverageCategories();

  return (
    <CodeMasterPage
      noun="Coverage"
      plural="coverages"
      description="Manage the coverages and their codes."
      cardNoun="Coverages"
      rows={rows}
      sampleRows={SAMPLE_COVERAGES}
      sampleCategories={SAMPLE_COVERAGE_CATEGORIES}
      loading={loading}
      error={error}
      onRetry={retry}
      onSave={save}
      onDelete={remove}
      categories={categories}
    />
  );
}
