import type { ReactNode } from "react";
import DirectionsCarFilledOutlinedIcon from "@mui/icons-material/DirectionsCarFilledOutlined";
import PrecisionManufacturingOutlinedIcon from "@mui/icons-material/PrecisionManufacturingOutlined";
import ApartmentOutlinedIcon from "@mui/icons-material/ApartmentOutlined";
import {
  INSURANCE_STATUS_STYLES,
  type ExpiryReminder,
  type InsuranceStatus,
} from "./insuranceData";

export const NAVY = "#0f172a";

/** Colored pill badge matching StatusChip in Visitor Management. */
export function StatusChip({ status }: { status: InsuranceStatus }) {
  const style = INSURANCE_STATUS_STYLES[status] ?? INSURANCE_STATUS_STYLES.Pending;
  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase whitespace-nowrap"
      style={{ background: style.bg, color: style.fg }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: style.fg }} />
      {status}
    </span>
  );
}

const REMINDER_STYLES: Record<ExpiryReminder["tone"], { bg: string; fg: string }> = {
  soon: { bg: "#dcfce7", fg: "#166534" },
  today: { bg: "#ffedd5", fg: "#9a3412" },
  expired: { bg: "#fee2e2", fg: "#b91c1c" },
};

export function ReminderBadge({ reminder }: { reminder: ExpiryReminder }) {
  const style = REMINDER_STYLES[reminder.tone];
  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold"
      style={{ background: style.bg, color: style.fg }}
    >
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: style.fg }} />
      {reminder.text}
    </span>
  );
}

/** Uppercase section divider matching SectionTitle in NewVisitorDialog. */
export function SectionTitle({
  children,
  right,
}: {
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-gray-800 uppercase tracking-wide border-b border-gray-200 pb-1">
      <span>{children}</span>
      {right}
    </div>
  );
}

/** Label / value row matching InfoRow in Visitor Management dialogs. */
export function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 text-[12px]">
      <span className="text-gray-500 whitespace-nowrap">{label}</span>
      <span className="font-semibold text-right break-words min-w-0" style={{ color: NAVY }}>
        {value}
      </span>
    </div>
  );
}

/** Small icon label for a coverage; names other than Vehicle and Machine get the building icon. */
export function ItemLabel({ item, detail }: { item: string; detail?: string }) {
  const icon =
    item === "Vehicle" ? (
      <DirectionsCarFilledOutlinedIcon sx={{ fontSize: 13 }} className="text-gray-500" />
    ) : item === "Machine" ? (
      <PrecisionManufacturingOutlinedIcon sx={{ fontSize: 13 }} className="text-gray-500" />
    ) : (
      <ApartmentOutlinedIcon sx={{ fontSize: 13 }} className="text-gray-500" />
    );

  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-gray-700 whitespace-nowrap">
      {icon}
      <span>{detail ? `${item} (${detail})` : item}</span>
    </span>
  );
}
