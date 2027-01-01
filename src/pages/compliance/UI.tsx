/* eslint-disable react-refresh/only-export-components */
import React from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import Close from "@mui/icons-material/Close";
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";

import DataState from "../../components/DataState";
import type { RuleStatus } from "../../services/api/compliance.types";

const STATUS: Record<RuleStatus, { cls: string; label: string }> = {
  APPROVED: { cls: "bg-emerald-100 text-emerald-800 border-emerald-300", label: "Approved" },
  DRAFT: { cls: "bg-amber-100 text-amber-800 border-amber-300", label: "Draft - not approved" },
  EXPIRED: { cls: "bg-gray-100 text-gray-600 border-gray-300", label: "Expired" },
};

export function StatusBadge({ status }: { status: RuleStatus }) {
  const s = STATUS[status] ?? { cls: STATUS.EXPIRED.cls, label: status };
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${s.cls}`}
    >
      {s.label}
    </span>
  );
}

export function Chip({
  tone,
  children,
}: {
  tone: "good" | "warn" | "bad" | "muted";
  children: React.ReactNode;
}) {
  const cls = {
    good: "bg-emerald-100 text-emerald-800",
    warn: "bg-amber-100 text-amber-800",
    bad: "bg-rose-100 text-rose-800",
    muted: "bg-gray-100 text-gray-600",
  }[tone];
  return (
    <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${cls}`}>
      {children}
    </span>
  );
}

export function Card({
  title,
  subtitle,
  right,
  children,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  right?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className="bg-white rounded-md border border-gray-200 shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-gray-200">
        <div>
          <h2 className="text-[12px] font-semibold text-gray-800">{title}</h2>
          {subtitle && <p className="text-[10px] text-gray-500">{subtitle}</p>}
        </div>
        {right}
      </header>
      <div className="p-3">{children}</div>
    </section>
  );
}

export const errorText = (e: unknown) =>
  (e as { message?: string } | null)?.message ?? "Request failed";

/** Loading, error (with retry) and empty states for one query. */
export function QueryView<T>({
  query,
  isEmpty,
  emptyTitle,
  emptyMessage,
  children,
}: {
  query: {
    data: T | undefined;
    isLoading: boolean;
    error: unknown;
    refetch: () => unknown;
  };
  isEmpty?: (data: T) => boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  children: (data: T) => React.ReactNode;
}) {
  if (query.isLoading) return <DataState type="loading" compact />;
  if (query.error || query.data === undefined) {
    return (
      <DataState
        type="error"
        compact
        title="Could not load this."
        message={errorText(query.error)}
        action={
          <Button size="small" variant="outlined" onClick={() => query.refetch()}>
            Try again
          </Button>
        }
      />
    );
  }
  if (isEmpty?.(query.data)) {
    return <DataState type="empty" compact title={emptyTitle} message={emptyMessage} />;
  }
  return <>{children(query.data)}</>;
}

export function DateField({
  label,
  value,
  onChange,
  required,
}: {
  label: string;
  /** yyyy-MM-dd or "" */
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
      <DatePicker
        label={label}
        format="DD/MM/YYYY"
        value={value ? dayjs(value) : null}
        onChange={(v) => onChange(v && dayjs(v).isValid() ? dayjs(v).format("YYYY-MM-DD") : "")}
        slotProps={{ textField: { fullWidth: true, required } }}
      />
    </LocalizationProvider>
  );
}

export function FormDialog({
  title,
  children,
  onClose,
  onSubmit,
  submitLabel,
  submitColor = "primary",
  disabled,
}: {
  title: React.ReactNode;
  children: React.ReactNode;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel: string;
  submitColor?: "primary" | "success" | "error";
  disabled?: boolean;
}) {
  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle className="!text-[13px] !font-semibold flex items-center justify-between !py-2 !px-3 !border-b !border-gray-200">
        <span>{title}</span>
        <IconButton size="small" aria-label="Close" onClick={onClose}>
          <Close className="!w-4 !h-4 text-gray-800" />
        </IconButton>
      </DialogTitle>
      <DialogContent className="!pt-4 !space-y-3">{children}</DialogContent>
      <DialogActions className="!border-t !border-gray-200">
        <Button size="small" onClick={onClose} className="!text-gray-800 !border-gray-200" variant="outlined">
          Cancel
        </Button>
        <Button size="small" variant="contained" className="!bg-primary" color={submitColor} onClick={onSubmit} disabled={disabled}>
          {submitLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
