import { cellClass, inputClass, selectClass } from "./coverageConfigStyles";

/** `value` is what is saved; "Select" is what earlier configurations call a dropdown. */
const INPUT_TYPES = [
  { value: "Text", label: "Text" },
  { value: "Number", label: "Number" },
  { value: "Date", label: "Date" },
  { value: "Email", label: "Email" },
  { value: "Select", label: "Dropdown" },
  { value: "File", label: "File" },
  { value: "Checkbox", label: "Checkbox" },
];

export interface Field {
  id: number;
  label: string;
  key: string;
  inputType: string;
}

interface Props {
  field: Field;
  /** Names the row for screen readers. */
  rowName: string;
  onChange: (patch: Partial<Field>) => void;
  onDelete: () => void;
}

/** Field Label, Field Key, Input Type and Action cells of one field. */
export default function CoverageFieldCells({ field, rowName, onChange, onDelete }: Props) {
  return (
    <>
      <td className={cellClass}>
        <input
          aria-label={`Field label, ${rowName}`}  
          className={inputClass}
          placeholder="Enter field label (e.g Warranty No)"
          value={field.label}
          onChange={(e) => onChange({ label: e.target.value })}
        />
      </td>
      <td className={cellClass}>
        <input
          aria-label={`Field key, ${rowName}`}
          className={inputClass}
          placeholder="Enter field key (e.g warranty_no)"
          value={field.key}
          onChange={(e) => onChange({ key: e.target.value })}
        />
      </td>
      <td className={cellClass}>
        <select
          aria-label={`Input type, ${rowName}`}
          className={selectClass}
          value={field.inputType}
          onChange={(e) => onChange({ inputType: e.target.value })}
        >
          <option value="" disabled>Select type</option>
          {INPUT_TYPES.map((type) => (
            <option key={type.value} value={type.value}>{type.label}</option>
          ))}
        </select>
      </td>
      <td className={cellClass}>
        <button
          type="button"
          aria-label={`Delete ${rowName}`}
          className="ml-1 h-8 w-8 text-[14px] text-[#c62828] rounded hover:bg-red-50 [.dark_&]:hover:bg-[var(--head)]"
          onClick={onDelete}
        >
          ✕
        </button>
      </td>
    </>
  );
}
