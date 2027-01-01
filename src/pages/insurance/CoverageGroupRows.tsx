import CoverageFieldCells, { type Field } from "./CoverageFieldCells";
import { mergedCellClass, selectClass } from "./coverageConfigStyles";

/** One coverage and category with their fields; drawn as merged S.No, Coverage and Category cells. */
export interface Block {
  id: number;
  /** Coverage name from Coverage Master. */
  coverage: string;
  categoryId: string;
  /** Kept to show the choice while loading, or after it leaves the master. */
  categoryName: string;
  fields: Field[];
  /** The Coverage record of a group read from the server. */
  coverageId?: string;
}

interface Props {
  group: Block;
  /** S.No */
  number: number;
  coverageNames: string[];
  categories: { id: string; name: string }[];
  loading: boolean;
  unavailable: boolean;
  isTaken: (categoryId: string) => boolean;
  onCoverageChange: (coverage: string) => void;
  onCategoryChange: (categoryId: string) => void;
  onAddField: () => void;
  onFieldChange: (fieldId: number, patch: Partial<Field>) => void;
  onFieldDelete: (fieldId: number) => void;
}

/** The table rows of one coverage group, one per field. */
export default function CoverageGroupRows({
  group, number, coverageNames, categories, loading, unavailable, isTaken,
  onCoverageChange, onCategoryChange, onAddField, onFieldChange, onFieldDelete,
}: Props) {
  return group.fields.map((f, row) => (
    <tr key={f.id}>
      {row === 0 && (
        <>
          <td
            rowSpan={group.fields.length}
            className={`${mergedCellClass} pt-[14px] text-[13.5px] text-[var(--text-primary)]`}
          >
            {number}
          </td>
          <td rowSpan={group.fields.length} className={mergedCellClass}>
            <select
              aria-label={`Coverage, row ${number}`}
              className={selectClass}
              value={group.coverage}
              disabled={unavailable}
              onChange={(e) => onCoverageChange(e.target.value)}
            >
              <option value="" disabled>
                {loading ? "Loading..." : coverageNames.length ? "Select" : "No coverages"}
              </option>
              {group.coverage && !coverageNames.includes(group.coverage) && (
                <option value={group.coverage}>
                  {group.coverage}
                  {unavailable ? "" : " (unavailable)"}
                </option>
              )}
              {coverageNames.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </td>
          <td rowSpan={group.fields.length} className={mergedCellClass}>
            <select
              aria-label={`Coverage category, row ${number}`}
              className={selectClass}
              value={group.categoryId}
              disabled={!group.coverage || unavailable}
              onChange={(e) => onCategoryChange(e.target.value)}
            >
              <option value="" disabled>
                {!group.coverage
                  ? "Select coverage first"
                  : categories.length
                    ? "Select category"
                    : "No categories"}
              </option>
              {group.categoryId && !categories.some((c) => c.id === group.categoryId) && (
                <option value={group.categoryId}>
                  {group.categoryName}
                  {unavailable ? "" : " (unavailable)"}
                </option>
              )}
              {categories.map((c) => (
                <option key={c.id} value={c.id} disabled={isTaken(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label={`Add field to group ${number}`}
              className="mt-2 text-[12px] font-medium text-primary hover:underline"
              onClick={onAddField}
            >
              + Add Field
            </button>
          </td>
        </>
      )}
      <CoverageFieldCells
        field={f}
        rowName={`${group.categoryName || `coverage ${number}`}, field ${row + 1}`}
        onChange={(patch) => onFieldChange(f.id, patch)}
        onDelete={() => onFieldDelete(f.id)}
      />
    </tr>
  ));
}
