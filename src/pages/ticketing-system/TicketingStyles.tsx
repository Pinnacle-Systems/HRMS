import { Chip } from "@mui/material";
import {
  BugReportOutlined,
  FiberNewOutlined,
} from "@mui/icons-material";

/* ── Design tokens ── */
export const T = {
  border: "#E5E7EB",
  borderSoft: "#F1F3F5",
  headerBg: "#F8FAFC",
  rowHover: "#F8FAFC",
  text: "#1F2937",
  textMuted: "#6B7280",
  textFaint: "#9CA3AF",
  primary: "#2563EB",
};

// export const cellSx = {
//   py: "6px !important",
//   px: "10px !important",
//   fontSize: "12px",
//   borderBottom: `1px solid ${T.borderSoft}`,
// };

// export const headCellSx = {
//   py: "7px !important",
//   px: "10px !important",
//   fontSize: "11px",
//   fontWeight: 600,
//   color: T.textMuted,
//   textTransform: "uppercase" as const,
//   letterSpacing: "0.03em",
//   backgroundColor: T.headerBg,
//   borderBottom: `1px solid ${T.border}`,
//   whiteSpace: "nowrap" as const,
// };

export const compactSelectSx = {
  "& .MuiInputBase-root": {
    height: 32,
    fontSize: "12px",
    backgroundColor: "#fff",
  },
  "& .MuiInputLabel-root": { fontSize: "12px" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: T.border },
  "& .MuiSelect-select": { py: "4px !important", px: "8px !important" },
};

export const compactInputSx = {
  "& .MuiInputBase-root": { height: 32, fontSize: "12px", backgroundColor: "#fff" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: T.border },
  "& input": { py: "4px !important", px: "8px !important" },
};

/* ── Chip palettes (soft tint, corporate) ── */
const PRIORITY_STYLE: Record<string, { bg: string; fg: string; bd: string }> = {
  Urgent: { bg: "#FEF2F2", fg: "#B91C1C", bd: "#FECACA" },
  High:   { bg: "#FFF7ED", fg: "#C2410C", bd: "#FED7AA" },
  Medium: { bg: "#EFF6FF", fg: "#1D4ED8", bd: "#BFDBFE" },
  Low:    { bg: "#F0FDF4", fg: "#15803D", bd: "#BBF7D0" },
};

const STATUS_STYLE: Record<string, { bg: string; fg: string; bd: string }> = {
  Open:        { bg: "#EFF6FF", fg: "#1D4ED8", bd: "#BFDBFE" },
  "In Progress": { bg: "#FFF7ED", fg: "#C2410C", bd: "#FED7AA" },
  Resolved:    { bg: "#F0FDF4", fg: "#15803D", bd: "#BBF7D0" },
  Completed:   { bg: "#ECFDF5", fg: "#047857", bd: "#A7F3D0" },
  Closed:      { bg: "#F3F4F6", fg: "#4B5563", bd: "#E5E7EB" },
};

const CATEGORY_STYLE: Record<string, { bg: string; fg: string; bd: string }> = {
  Bug: { bg: "#FEF2F2", fg: "#B91C1C", bd: "#FECACA" },
  New: { bg: "#F0FDF4", fg: "#15803D", bd: "#BBF7D0" },
};

const fallback = { bg: "#F3F4F6", fg: "#4B5563", bd: "#E5E7EB" };

function SoftChip({
  label,
  palette,
  icon,
}: {
  label: string;
  palette: Record<string, { bg: string; fg: string; bd: string }>;
  icon?: React.ReactNode;
}) {
  const s = palette[label] || fallback;
  return (
    <Chip
      size="small"
      label={label}
      icon={icon as any}
      sx={{
        height: 20,
        fontSize: "10.5px",
        fontWeight: 600,
        letterSpacing: "0.01em",
        bgcolor: s.bg,
        color: s.fg,
        border: `1px solid ${s.bd}`,
        "& .MuiChip-icon": { fontSize: 12, color: s.fg, ml: "6px" },
        "& .MuiChip-label": { px: "6px" },
      }}
    />
  );
}

export const PriorityChip = ({ value }: { value: string }) => (
  <SoftChip label={value} palette={PRIORITY_STYLE} />
);

export const StatusChip = ({ value }: { value: string }) => (
  <SoftChip label={value} palette={STATUS_STYLE} />
);

export const CategoryChip = ({ value }: { value?: string }) => {
  if (!value) return <span className="text-gray-400 text-[11px]">—</span>;
  return (
    <SoftChip
      label={value}
      palette={CATEGORY_STYLE}
      icon={value === "Bug" ? <BugReportOutlined /> : <FiberNewOutlined />}
    />
  );
};

/* ── Toolbar primitives ── */
export const Segmented = ({
  options,
  value,
  onChange,
}: {
  options: { key: string; label: string }[];
  value: string;
  onChange: (k: string) => void;
}) => (
  <div
    className="inline-flex items-center rounded-md p-0.5 border border-gray-200"
    // style={{ background: "#F3F4F6", border: `1px solid ${T.border}` }}
  >
    {options.map((o) => {
      const active = value === o.key;
      return (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className="px-2.5 py-1 rounded text-[11.5px] font-medium transition-colors"
          style={{
            background: active ? "var(--color-primary)" : "transparent",
            color:  active ? "white" : "var(--text-primary)",
            boxShadow: active ? "0 1px 2px rgba(0,0,0,0.06)" : "none",
          }}
        >
          {o.label}
        </button>
      );
    })}
  </div>
);

// export const TableShell = ({ children }: { children: React.ReactNode }) => (
//   <div
//     className="bg-white overflow-hidden"
//     style={{ border: `1px solid ${T.border}`, borderRadius: 8 }}
//   >
//     {children}
//   </div>
// );

// export const DenseCell = ({
//   children,
//   ...rest
// }: React.ComponentProps<typeof TableCell>) => (
//   <TableCell sx={cellSx} {...rest}>
//     {children}
//   </TableCell>
// );