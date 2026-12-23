import { useQuery } from "@tanstack/react-query";
import { useComplianceCtx } from "../ComplianceContext";
import { Card, Empty, ErrorBox } from "../UI";
import { complianceService } from "../../../services/modules/compliance";

export default function DashboardStrip() {
  const { year, state } = useComplianceCtx();
  const q = useQuery({
    queryKey: ["compliance-dashboard", year, state],
    queryFn: () => complianceService.getDashboard(year, state),
  });

  const months = q.data?.breachesByMonth ?? [];
  const depts = q.data?.breachesByDepartment ?? [];
  const max = Math.max(1, ...months.map((b) => b.count));
  const total = months.reduce((a, b) => a + b.count, 0);

  return (
    <Card
      className="!text-gray-800 !rounded-md"
      title="Compliance overview"
      right={
        <span className="text-[12px] text-gray-500">
          {year} · {state}
        </span>
      }
    >
      {q.isLoading ? (
        <Empty>Loading…</Empty>
      ) : q.error ? (
        <ErrorBox message={(q.error as Error).message} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div>
            <div className="text-[12px] text-gray-500 mb-1">
              Breaches by month · total {total}
            </div>
            <div className="flex items-end gap-1 h-24">
              {months.length === 0 ? (
                <Empty>No data</Empty>
              ) : (
                months.map((b) => (
                  <div
                    key={b.month}
                    className="flex-1 flex flex-col items-center gap-0.5"
                    title={`${b.count} breaches`}
                  >
                    <div
                      className="w-full bg-rose-500 rounded-t"
                      style={{
                        height: `${Math.max(4, (b.count / max) * 80)}px`,
                      }}
                    />
                    <span className="text-[9px] text-gray-500">
                      {new Date(2025, b.month - 1, 1).toLocaleString("en", {
                        month: "short",
                      })}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div>
            <div className="text-[12px] text-gray-500 mb-1">
              Breaches by department
            </div>
            {depts.length === 0 ? (
              <Empty>No breaches</Empty>
            ) : (
              <ul className="text-[12px] space-y-1 max-h-24 overflow-auto">
                {depts.map((d, i) => (
                  <li
                    key={d.departmentId ?? i}
                    className="flex justify-between border-b border-gray-200 pb-0.5"
                  >
                    <span className="truncate">{d.department}</span>
                    <span className="font-medium text-rose-700">
                      {d.count}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <div className="text-[12px] text-gray-500 mb-1">KPIs</div>
            {!q.data?.kpis || Object.keys(q.data.kpis).length === 0 ? (
              <Empty>No KPIs</Empty>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                {Object.entries(q.data.kpis).map(([k, v]) => (
                  <div
                    key={k}
                    className="rounded border border-gray-200 px-2 py-1"
                  >
                    <div className="text-[10px] text-gray-500 truncate">
                      {k}
                    </div>
                    <div className="text-sm font-semibold">{v}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}