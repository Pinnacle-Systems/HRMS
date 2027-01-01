import { useState } from "react";

import { useComplianceCtx } from "../ComplianceContext";
import { headroomText, periodLabel, sortHeadroom, summarizeHeadroom } from "../logic";
import { useDepartments, useHeadroom } from "../queries";
import { Card, Chip, QueryView } from "../UI";
import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from "@mui/material";
import { getRowColor } from "../../const";

const STATUS = {
  EXCEEDED: { tone: "bad", label: "Over limit" },
  NEAR_LIMIT: { tone: "warn", label: "Near limit" },
  OK: { tone: "good", label: "Within limit" },
} as const;

export default function HeadroomSection() {
  const { year, month } = useComplianceCtx();
  const [departmentId, setDepartmentId] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const departments = useDepartments();
  const headroom = useHeadroom(departmentId);

  return (
    <Card
      title={`Overtime hours, ${periodLabel({ year, month })}`}
      subtitle="Actual hours worked, including any above the limit."
      right={
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={flaggedOnly} onChange={(e) => setFlaggedOnly(e.target.checked)} />
            Only near or over limit
          </label>
          <select
            aria-label="Department"
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            className="border border-gray-200 bg-white rounded px-2 py-1"
          >
            <option value="">All departments</option>
            {(departments.data ?? []).map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>
      }
    >
      <QueryView query={headroom} isEmpty={(d) => d.length === 0} emptyTitle="No overtime recorded for this month.">
        {(data) => {
          const summary = summarizeHeadroom(data);
          const rows = sortHeadroom(data).filter((r) => !flaggedOnly || r.status !== "OK");
          return (
            <>
              <div className="flex flex-wrap gap-2 mb-2">
                <Chip tone="bad">{summary.exceeded} over limit</Chip>
                <Chip tone="warn">{summary.near} near limit</Chip>
                <Chip tone="good">{summary.ok} within limit</Chip>
                <Chip tone="muted">{summary.totalHours} h in total</Chip>
              </div>
              <div className="overflow-auto max-h-[420px]">
                <TableContainer className="w-full text-[11px]">
                  <Table >
                    <TableHead className="text-left text-gray-500 sticky top-0 bg-white">
                      <TableRow>
                        <TableCell className="py-1">Employee</TableCell>
                        <TableCell>Department</TableCell>
                        <TableCell className="text-right">Hours worked</TableCell>
                        <TableCell className="text-right">Limit</TableCell>
                        <TableCell className="text-right">Balance</TableCell>
                        <TableCell className="pl-3">Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rows.map((r,i) => (
                        <TableRow key={r.employeeId} className="border-t border-gray-200" sx={getRowColor(i)}>
                          <TableCell className="py-1.5 font-medium">
                            {r.employeeName}
                            {r.employeeCode && <span className="text-gray-500 font-normal"> · {r.employeeCode}</span>}
                          </TableCell>
                          <TableCell>{r.department ?? "-"}</TableCell>
                          <TableCell className="text-right tabular-nums font-semibold">{r.otHoursUsed}</TableCell>
                          <TableCell className="text-right tabular-nums">{r.limitHours}</TableCell>
                          <TableCell className="text-right tabular-nums">{headroomText(r)}</TableCell>
                          <TableCell className="pl-3">
                            <Chip tone={STATUS[r.status]?.tone ?? "muted"}>{STATUS[r.status]?.label ?? r.status}</Chip>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </div>
            </>
          );
        }}
      </QueryView>
    </Card>
  );
}
