/* eslint-disable react-refresh/only-export-components */
import type { ReactNode } from "react";

/**
 * Colours for MUI controls that don't follow the app's light/dark variables on
 * their own. Apply to the page wrapper and to dialog and drawer paper.
 */
export const themedSx = {
  color: "var(--text-primary)",
  "& .MuiTableCell-root": {
    color: "var(--text-primary)",
    borderColor: "var(--border-color)",
    fontSize: 12,
  },
  "& .MuiTableCell-head": {
    backgroundColor: "var(--bg-secondary)",
    fontWeight: 600,
    fontSize: 12,
  },
  "& .MuiInputBase-root, & .MuiInputBase-input": { color: "var(--text-primary)" },
  "& .MuiInputBase-root": { fontSize: 12 },
  "& .MuiInputLabel-root, & .MuiFormHelperText-root, & .MuiSelect-icon": {
    color: "var(--text-secondary)",
  },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "var(--border-color)" },
} as const;

export const dialogSlotProps = {
  paper: { sx: { ...themedSx, backgroundColor: "var(--bg-primary)" } },
} as const;

/** Side panel above the app header (drawer + 1) but below dialogs (1300). */
export const drawerProps = {
  anchor: "right" as const,
  sx: { zIndex: (theme: { zIndex: { drawer: number } }) => theme.zIndex.drawer + 50 },
  slotProps: {
    paper: {
      sx: {
        ...themedSx,
        backgroundColor: "var(--bg-primary)",
        width: { xs: "100%", sm: 520 },
      },
    },
  },
};

export const cardClass =
  "rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)]";
export const mutedClass = "text-[var(--text-secondary)]";

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}

/** A small set of pill buttons for switching view or filtering. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-full border px-3 py-1 text-xs ${
            value === o.value
              ? "border-primary bg-primary text-white"
              : "border-[var(--border-color)] bg-[var(--bg-primary)]"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** One line saying what the section is for, with its controls on the right. */
export function Toolbar({ hint, children }: { hint: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className={`max-w-xl text-xs ${mutedClass}`}>{hint}</p>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
