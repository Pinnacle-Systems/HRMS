import React from "react";

import { useToast } from "./Toast";
import type { ReportFormat, RuleStatus } from "../../services/api/compliance.types";
import { complianceService } from "../../services/modules/compliance";

export function StatusBadge({ status }: { status: RuleStatus }) {
  const cls =
    status === "APPROVED"
      ? "bg-emerald-100 text-emerald-800 border-emerald-300"
      : status === "DRAFT"
      ? "bg-amber-100 text-amber-800 border-amber-300"
      : "bg-gray-100 text-gray-600 border-gray-300";
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-medium ${cls}`}
    >
      {status}
    </span>
  );
}

export function PlanRibbon() {
  return (
    <span className="ml-2 inline-block px-2 py-0.5 text-[10px] font-bold tracking-wide rounded bg-amber-200 text-amber-900 border border-amber-400">
      PLAN
    </span>
  );
}

export function Card({
  title,
  right,
  children,
  className = "",
}: {
  title: React.ReactNode;
  right?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`bg-white rounded-xl border border-gray-200 shadow-sm ${className}`}
    >
      <header className="flex items-center justify-between gap-2 px-3 py-2 border-b border-gray-200">
        <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
        {right}
      </header>
      <div className="p-3">{children}</div>
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-sm text-gray-500 py-6 text-center">{children}</div>
  );
}

export function ErrorBox({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded px-3 py-2">
      {message}
    </div>
  );
}

export function ReportButtons({
  endpoint,
  params,
  baseName,
}: {
  endpoint: string;
  params: Record<string, any>;
  baseName: string;
}) {
  const { notify } = useToast();
  const [busy, setBusy] = React.useState<ReportFormat | null>(null);

  const run = async (format: ReportFormat) => {
    try {
      setBusy(format);
      const env = await complianceService.generateReport(endpoint, {
        ...params,
        format,
      });
      const ext = format === "excel" ? "xlsx" : "pdf";
      await complianceService.downloadFromEnvelope(
        env,
        `${baseName}.${ext}`,
      );
      notify(`Generated ${format.toUpperCase()}`, "success");
    } catch (e: any) {
      notify(e?.message ?? "Export failed", "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex gap-1.5">
      <button
        disabled={!!busy}
        onClick={() => run("excel")}
        className="px-2.5 py-1 text-xs rounded bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        {busy === "excel" ? "…" : "Excel"}
      </button>
      <button
        disabled={!!busy}
        onClick={() => run("pdf")}
        className="px-2.5 py-1 text-xs rounded bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
      >
        {busy === "pdf" ? "…" : "PDF"}
      </button>
    </div>
  );
}

export function Modal({
  children,
  onClose,
}: {
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-40"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl p-5 w-full max-w-md space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}