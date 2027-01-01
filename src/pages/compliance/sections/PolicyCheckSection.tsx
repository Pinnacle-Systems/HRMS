import { usePolicyCheck } from "../queries";
import { Card, Chip, QueryView } from "../UI";

import type { OtPolicyFinding } from "../../../services/api/compliance.types";

/** Only the figures the backend actually sent. */
const figures = (p: OtPolicyFinding) =>
  [
    `${p.employees} employees`,
    p.weekdayMultiplier != null && `weekday ${p.weekdayMultiplier}x`,
    p.weekOffMultiplier != null && `week off ${p.weekOffMultiplier}x`,
    p.holidayMultiplier != null && `holiday ${p.holidayMultiplier}x`,
    p.maxHoursPerDay != null && `max ${p.maxHoursPerDay} h/day`,
    p.maxHoursPerMonth != null && `max ${p.maxHoursPerMonth} h/month`,
    p.requiresApproval != null && `approval ${p.requiresApproval ? "required" : "not required"}`,
    p.status,
  ]
    .filter(Boolean)
    .join(" · ");

export default function PolicyCheckSection() {
  const policy = usePolicyCheck();

  return (
    <Card title="Overtime policy check" subtitle="Compares the overtime policy with the statutory rules. It changes nothing.">
      <QueryView query={policy} isEmpty={(d) => d.length === 0} emptyTitle="No overtime policy found.">
        {(policies) => (
          <ul className="space-y-3">
            {policies.map((p, i) => (
              <li key={`${p.policyName}-${i}`} className="border border-gray-200 rounded-md p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold">
                    {p.policyName}
                    {p.policyVersion != null && <span className="font-normal text-gray-500"> v{p.policyVersion}</span>}
                  </span>
                  <Chip tone={p.findings.length ? "bad" : "good"}>
                    {p.findings.length ? `${p.findings.length} to review` : "No findings"}
                  </Chip>
                </div>
                <p className="text-[11px] text-gray-600 mt-1">
                  {figures(p)}
                </p>
                {p.findings.length > 0 && (
                  <ul className="list-disc pl-5 mt-1 text-[11px] text-rose-700">
                    {p.findings.map((f, k) => (
                      <li key={k}>{f}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </QueryView>
    </Card>
  );
}
