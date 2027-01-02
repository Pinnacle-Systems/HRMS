import CodeMasterPage from "./CodeMasterPage";
import { useCoverageCategories, useCoverages } from "./useCoverageMasters";

export default function CoverageCategoryMasterPage() {
  const { rows, loading, error, retry, load, save, remove } = useCoverageCategories();
  const coverages = useCoverages();

  return (
    <CodeMasterPage
      noun="Coverage Category"
      plural="coverage categories"
      cardNoun="Categories"
      description="Manage the coverage categories and their codes."
      rows={rows}
      loading={loading}
      error={error}
      onRetry={retry}
      onLoad={load}
      onSave={save}
      onDelete={remove}
      coverages={coverages}
    />
  );
}
