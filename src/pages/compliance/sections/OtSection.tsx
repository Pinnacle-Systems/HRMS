import { useQuery } from "@tanstack/react-query";
import { useComplianceCtx } from "../ComplianceContext";
import { Card, Empty, ErrorBox } from "../UI";
import { complianceService } from "../../../services/modules/compliance";

export default function OtSection() {
  const { year, month, state, departmentId } = useComplianceCtx();

  const headroom = useQuery({
    queryKey: ["headroom", year, month, departmentId, state],
    queryFn: () =>
      complianceService.getOtHeadroom({
        year,
        month,
        departmentId,
        state,
      }),
  });

  const policy = useQuery({
    queryKey: ["ot-policy", state],
    queryFn: () => complianceService.getOtPolicyCheck({ state }),
  });

  return (
    <Card
      title="OT & working hours"
      right={
        <span className="text-[11px] text-slate-500">
          {month}/{year} · limit 16 h/month
        </span>
      }
      className="!rounded-md"
    >
      <div className="space-y-2">
        {headroom.isLoading ? (
          <Empty>Loading headroom…</Empty>
        ) : headroom.error ? (
          <ErrorBox message={(headroom.error as Error).message} />
        ) : !headroom.data?.length ? (
          <Empty>No OT records.</Empty>
        ) : (
          <div className="max-h-40 overflow-auto">
            <table className="w-full text-[11px]">
              <thead className="text-left text-slate-500 sticky top-0 bg-white">
                <tr>
                  <th className="py-1">Employee</th>
                  <th>Dept</th>
                  <th className="text-right">Used</th>
                  <th className="text-right">Limit</th>
                  <th className="text-right">Remaining</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {headroom.data.map((r) => (
                  <tr key={r.employeeId} className="border-t border-slate-100">
                    <td className="py-1">{r.employeeName}</td>
                    <td>{r.department ?? "—"}</td>
                    <td className="text-right">{r.otHoursUsed}</td>
                    <td className="text-right">{r.limitHours}</td>
                    <td className="text-right">{r.remainingHours}</td>
                    <td>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] ${
                          r.status === "EXCEEDED"
                            ? "bg-rose-100 text-rose-800"
                            : r.status === "NEAR_LIMIT"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-slate-100 pt-2">
          <div className="text-[11px] font-semibold text-slate-600 mb-1">
            OT policy check
          </div>
          {policy.isLoading ? (
            <Empty>Loading…</Empty>
          ) : !policy.data?.length ? (
            <Empty>No OVERTIME policies found.</Empty>
          ) : (
            <div className="max-h-32 overflow-auto">
              <table className="w-full text-[11px]">
                <thead className="text-left text-slate-500 sticky top-0 bg-white">
                  <tr>
                    <th className="py-1">Policy</th>
                    <th className="text-right">Employees</th>
                    <th>Findings</th>
                  </tr>
                </thead>
                <tbody>
                  {policy.data.map((p, i) => (
                    <tr
                      key={`${p.policyName}-${i}`}
                      className="border-t border-slate-100 align-top"
                    >
                      <td className="py-1">{p.policyName}</td>
                      <td className="text-right">{p.employees}</td>
                      <td className="text-[10px]">
                        {p.findings.length === 0 ? (
                          <span className="text-emerald-700">OK</span>
                        ) : (
                          p.findings.map((f, k) => (
                            <div key={k} className="text-rose-700">
                              {f}
                            </div>
                          ))
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}