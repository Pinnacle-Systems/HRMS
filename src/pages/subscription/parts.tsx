import type { ReactNode } from "react";
import { Button } from "@mui/material";
import DataState from "../../components/DataState";
import { errorMessage, formatMoney, type Breakdown } from "./billingLogic";

export function Panel({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <h2 className="text-[12px] font-semibold text-gray-900">{title}</h2>
          {subtitle && <p className="text-[10px] text-gray-500 mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

type QueryLike = {
  isPending: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
};

/** Loading and error states of one section; renders the children once loaded. */
export function Loaded({ query, children }: { query: QueryLike; children: ReactNode }) {
  if (query.isPending) return <DataState type="loading" compact />;
  if (query.isError) {
    return (
      <DataState
        type="error"
        compact
        title="Couldn't load this section."
        message={errorMessage(query.error, "Please try again.")}
        action={
          <Button size="small" variant="outlined" onClick={() => void query.refetch()}>
            Try again
          </Button>
        }
      />
    );
  }
  return <>{children}</>;
}

export function BreakdownTable({ value }: { value: Breakdown }) {
  if (!value.lines.length && !value.summary.length) return null;
  return (
    <dl className="text-[12px] divide-y divide-gray-200 border-b border-gray-200">
      {value.lines.map((line, index) => (
        <div key={index} className="flex justify-between gap-3 py-1.5">
          <dt className="text-gray-700">
            {line.label}
            {line.detail && <span className="text-gray-400 ml-1.5">{line.detail}</span>}
          </dt>
          <dd className="font-medium text-gray-900 whitespace-nowrap">
            {formatMoney(line.amount, value.currency)}
          </dd>
        </div>
      ))}
      {value.summary.map((row) => (
        <div key={row.label} className="flex justify-between gap-3 py-1.5 text-gray-500">
          <dt>{row.label}</dt>
          <dd className="whitespace-nowrap">{formatMoney(row.amount, value.currency)}</dd>
        </div>
      ))}
    </dl>
  );
}
