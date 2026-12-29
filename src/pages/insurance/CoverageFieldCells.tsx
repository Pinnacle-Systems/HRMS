import { IconButton, Tooltip } from "@mui/material";
import { Delete } from "@mui/icons-material";

import { cellClass, inputClass, selectClass } from "./coverageConfigStyles";

/** `value` is what is saved. */
const INPUT_TYPES = [
  { value: "Text", label: "Text" },
  { value: "Number", label: "Number" },
  { value: "Date", label: "Date" },
  { value: "Email", label: "Email" },
];

/** No longer offered, but still named on fields saved with them. "Select" is a dropdown. */
const REMOVED_TYPES: Record<string, string> = { Select: "Dropdown", File: "File", Checkbox: "Checkbox" };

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
          {REMOVED_TYPES[field.inputType] && (
            <option value={field.inputType} hidden>{REMOVED_TYPES[field.inputType]}</option>
          )}
          {INPUT_TYPES.map((type) => (
            <option key={type.value} value={type.value}>{type.label}</option>
          ))}
        </select>
      </td>
      <td className={cellClass}>
        {/* Same delete icon as the Leave Delegation table. */}
        <Tooltip title="Delete">
          <IconButton
            size="small"
            color="error"
            aria-label={`Delete ${rowName}`}
            onClick={onDelete}
            className="!ml-1 !p-0.5"
            sx={{ "& svg": { fontSize: 15 } }}
          >
            <Delete className="!w-3.5" />
          </IconButton>
        </Tooltip>
      </td>
    </>
  );
}
