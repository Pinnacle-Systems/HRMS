/** Class names shared by the Coverage Page Config table. */
const controlClass =
  "block w-full h-8 rounded-[5px] border border-[#cbd5e1] bg-[var(--bg-primary)] text-[13.5px] " +
  "text-[var(--text-primary)] outline-none focus:border-[#1d63d8] focus:ring-1 focus:ring-[#1d63d8] " +
  "[.dark_&]:border-[var(--border-color)]";
export const inputClass = `${controlClass} px-2.5 placeholder:text-gray-500`;
export const selectClass = `${controlClass} px-2`;

export const lineClass = "border-[#e2e8f0] [.dark_&]:border-[var(--border-color)]";
export const cellClass = `px-3 py-[9px] align-top border-b ${lineClass}`;
export const mergedCellClass = `${cellClass} border-r`;
