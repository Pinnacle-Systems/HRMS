import { Button } from "@mui/material";
import { Link } from "react-router-dom";

import { useComplianceCtx } from "../ComplianceContext";
import {
  WAGE_STATUS,
  countDrafts,
  kindsWithoutApproval,
  periodLabel,
  registersWithoutApprovedLayout,
  summarizeHeadroom,
} from "../logic";
import { useHeadroom, useLayouts, usePolicyCheck, useRules, useStateRates, useWagePayment } from "../queries";
import BreachesSection from "../sections/BreachesSection";
import { Chip } from "../UI";

type Tone = "good" | "warn" | "bad" | "muted";
interface Line {
  label: string;
  tone: Tone;
  text: string;
}

interface Query<T> {
  data?: T;
  isLoading: boolean;
  error: unknown;
}

/** A line is only ever green once its data has actually loaded. */
function line<T>(label: string, query: Query<T>, read: (data: T) => [Tone, string]): Line {
  if (query.isLoading) return { label, tone: "muted", text: "Checking..." };
  if (query.error || query.data === undefined) return { label, tone: "bad", text: "Could not check" };
  const [tone, text] = read(query.data);
  return { label, tone, text };
}

function Step({
  n,
  title,
  lines,
  to,
  action,
}: {
  n: number;
  title: string;
  lines: Line[];
  to: string;
  action: string;
}) {
  return (
    <li className="bg-white border border-gray-200 rounded-md shadow-sm p-3 flex flex-col gap-2">
      <div className="text-[12px] font-semibold text-gray-800">
        <span className="inline-flex w-5 h-5 mr-1.5 items-center justify-center rounded-full bg-indigo-600 text-white text-[11px]">{n}</span>
        {title}
      </div>
      <ul className="space-y-1 flex-1">
        {lines.map((l) => (
          <li key={l.label} className="flex items-center justify-between gap-2 text-[11px] text-gray-700">
            <span>{l.label}</span>
            <Chip tone={l.tone}>{l.text}</Chip>
          </li>
        ))}
      </ul>
      <Button size="small" variant="outlined" className="!text-primary !border-primary" component={Link} to="/compliance" state={{ tab: to }}>
        {action}
      </Button>
    </li>
  );
}

export default function OverviewTab() {
  const { year, month } = useComplianceCtx();
  const rules = useRules();
  const rates = useStateRates();
  const layouts = useLayouts();
  const headroom = useHeadroom();
  const policy = usePolicyCheck();
  const wages = useWagePayment();

  const setup = [
    line("Statutory rules", rules, (d) => {
      if (d.length === 0) return ["warn", "None set up"];
      const drafts = countDrafts(d);
      return drafts ? ["warn", `${drafts} draft`] : ["good", "No drafts"];
    }),
    line("State tables", rates, (d) => {
      const drafts = countDrafts(d);
      if (drafts) return ["warn", `${drafts} draft`];
      const missing = kindsWithoutApproval(d).length;
      return missing ? ["warn", `${missing} without approved rows`] : ["good", "Approved"];
    }),
    line("Register layouts", layouts, (d) => {
      const missing = registersWithoutApprovedLayout(d).length;
      return missing ? ["warn", `${missing} not approved`] : ["good", "Approved"];
    }),
  ];

  const checks = [
    line("Overtime limit", headroom, (d) => {
      const s = summarizeHeadroom(d);
      if (s.exceeded) return ["bad", `${s.exceeded} over limit`];
      return s.near ? ["warn", `${s.near} near limit`] : ["good", "None near limit"];
    }),
    line("Overtime policy", policy, (d) => {
      if (d.length === 0) return ["muted", "No policy"];
      const n = d.reduce((sum, p) => sum + p.findings.length, 0);
      return n ? ["bad", `${n} ${n === 1 ? "finding" : "findings"}`] : ["good", "No findings"];
    }),
  ];

  const payment = [
    line("Wages for this month", wages, (d) => {
      if (d.length === 0) return ["muted", "No payroll status"];
      const worst = d.find((r) => r.status === "OVERDUE") ?? d.find((r) => r.status !== "OK") ?? d[0];
      const s = WAGE_STATUS[worst.status];
      return [s?.tone ?? "muted", s?.label ?? worst.status];
    }),
  ];

  return (
    <div className="space-y-3">
      <p className="text-[12px] text-gray-600">
        Compliance for <strong>{periodLabel({ year, month })}</strong>, in the order a factory works through it.
      </p>
      <ol className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        <Step n={1} title="Set up and approve" lines={setup} to="setup" action="Open setup" />
        <Step n={2} title="Check the month" lines={checks} to="monitor" action="Open checks" />
        <Step n={3} title="Run payroll and pay" lines={payment} to="payroll" action="Record payment" />
        <Step
          n={4}
          title="Registers and returns"
          lines={[{ label: "Monthly, statutory and annual", tone: "muted", text: "Download" }]}
          to="reports"
          action="Open reports"
        />
      </ol>
      <BreachesSection />
    </div>
  );
}
