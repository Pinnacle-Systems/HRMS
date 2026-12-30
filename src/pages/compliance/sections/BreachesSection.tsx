import { useQuery } from "@tanstack/react-query";

import { complianceService } from "../../../services/modules/compliance";
import { useComplianceCtx } from "../ComplianceContext";
import { MONTH_NAMES, humanize } from "../logic";
import { Card, QueryView } from "../UI";
import { TableHead, TableBody, TableContainer, TableRow, TableCell, Table as MuiTable, } from "@mui/material";
import { getRowColor } from "../../const";

/*
 * The dashboard response shape is not documented, so it is rendered from what
 * arrives: single values as tiles, lists and keyed counts as tables.
 */
const cell = (key: string, v: unknown): string => {
  if (v == null) return "-";
  if (/^month$/i.test(key) && typeof v === "number" && v >= 1 && v <= 12) return MONTH_NAMES[v - 1];
  return typeof v === "object" ? JSON.stringify(v) : String(v);
};

function DataTable({ rows }: { rows: Record<string, unknown>[] }) {
  const columns = [
    ...new Set(rows.flatMap((r) => Object.keys(r))),
  ].filter((c) => !/id$/i.test(c));

  return (
    <div className="overflow-auto max-h-64">
      <TableContainer className="w-full text-[12px]">
        <MuiTable size="small" stickyHeader>
          <TableHead className="text-left text-gray-500">
            <TableRow>
              {columns.map((c) => (
                <TableCell key={c} className="py-1">
                  {humanize(c)}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>

          <TableBody>
            {rows.map((r, i) => (
              <TableRow
                key={i}
                className="border-t border-gray-200"
                sx={getRowColor(i)}
              >
                {columns.map((c) => (
                  <TableCell key={c} className="py-1">
                    {cell(c, r[c])}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </MuiTable>
      </TableContainer>
    </div>
  );
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function Dashboard({ data }: { data: Record<string, unknown> }) {
  const entries = Object.entries(data);
  const scalars = entries.filter(([, v]) => v !== null && typeof v !== "object");
  const groups = entries.filter(([, v]) => v !== null && typeof v === "object");

  return (
    <div className="space-y-3">
      {scalars.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {scalars.map(([k, v]) => (
            <div key={k} className="border border-gray-200 rounded-md px-3 py-1.5">
              <div className="text-[12px] text-gray-500">{humanize(k)}</div>
              <div className="text-[12px] font-bold">{String(v)}</div>
            </div>
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {groups.map(([k, v]) => {
          const rows = Array.isArray(v)
            ? v.map((x) => (isObject(x) ? x : { value: x }))
            : Object.entries(v as Record<string, unknown>).map(([name, x]) =>
              isObject(x) ? { name, ...x } : { name, count: x },
            );
          return (
            <div key={k}>
              <h3 className="text-[12px] font-semibold text-gray-700 mb-1">{humanize(k)}</h3>
              {rows.length === 0 ? (
                <p className="text-[11px] text-gray-500">None reported.</p>
              ) : (
                <DataTable rows={rows} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function BreachesSection() {
  const { year, state } = useComplianceCtx();
  const dashboard = useQuery({
    queryKey: ["compliance", "dashboard", year, state],
    queryFn: () => complianceService.getDashboard(year, state),
  });

  return (
    <Card title={`Breaches by month and department, ${year}`}>
      <QueryView
        query={dashboard}
        isEmpty={(d) => !d || Object.keys(d).length === 0}
        emptyTitle="Nothing reported for this year."
      >
        {(data) => <Dashboard data={data as Record<string, unknown>} />}
      </QueryView>
    </Card>
  );
}
