import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@mui/material";

import EmployeeAsyncCombobox from "../../../components/employees/EmployeeAsyncCombobox";
import { complianceService } from "../../../services/modules/compliance";
import { shiftService } from "../../../services/modules/shifts";
import { useComplianceCtx } from "../ComplianceContext";
import { humanize } from "../logic";
import { Card, errorText } from "../UI";

const emptyEntry = () => ({ date: "", shiftCode: "" });

export default function RosterCheckSection() {
  const { state } = useComplianceCtx();
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [entries, setEntries] = useState([emptyEntry()]);

  const shifts = useQuery({
    queryKey: ["compliance", "shift-codes"],
    queryFn: async () => {
      const res: any = await shiftService.getActiveShifts();
      const list = res?.data?.content ?? res?.data ?? res;
      return (Array.isArray(list) ? list : []).map((s: any) => String(s.shiftCode ?? s.code)).filter(Boolean);
    },
  });

  const check = useMutation({
    mutationFn: () =>
      complianceService.checkRoster(
        { employeeId: employeeId!, entries: entries.filter((e) => e.date && e.shiftCode.trim()) },
        state,
      ),
  });

  const ready = Boolean(employeeId) && entries.some((e) => e.date && e.shiftCode.trim());
  const update = (i: number, patch: Partial<{ date: string; shiftCode: string }>) => {
    check.reset();
    setEntries((list) => list.map((e, k) => (k === i ? { ...e, ...patch } : e)));
  };

  return (
    <Card title="Check a roster before publishing it" subtitle="Tests planned shifts against the rules. Nothing is saved.">
      <div className="max-w-md mb-2">
        <EmployeeAsyncCombobox
          value={employeeId}
          onChange={(id) => {
            check.reset();
            setEmployeeId(id);
          }}
          label="Employee"
        />
      </div>

      <datalist id="compliance-shift-codes">
        {(shifts.data ?? []).map((code) => (
          <option key={code} value={code} />
        ))}
      </datalist>

      <div className="space-y-1.5">
        {entries.map((entry, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <input
              type="date"
              aria-label={`Date ${i + 1}`}
              value={entry.date}
              onChange={(e) => update(i, { date: e.target.value })}
              className="border border-gray-200 rounded px-2 py-1 text-[11px] bg-white"
            />
            <input
              aria-label={`Shift code ${i + 1}`}
              placeholder="Shift code"
              list="compliance-shift-codes"
              value={entry.shiftCode}
              onChange={(e) => update(i, { shiftCode: e.target.value })}
              className="border border-gray-200 rounded px-2 py-1 text-[11px] bg-white w-36"
            />
            {entries.length > 1 && (
              <button type="button" aria-label={`Remove day ${i + 1}`} className="text-rose-600" onClick={() => setEntries((l) => l.filter((_, k) => k !== i))}>
                ×
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="flex gap-2 mt-2">
        <Button size="small" className="!text-primary !border-primary" variant="outlined" onClick={() => setEntries((l) => [...l, emptyEntry()])}>Add day</Button>
        <Button size="small" variant="contained" className="!bg-primary" disabled={!ready || check.isPending} onClick={() => check.mutate()}>
          {check.isPending ? "Checking..." : "Check roster"}
        </Button>
      </div>

      {check.isError && <p className="mt-2 text-[12px] text-rose-700">{errorText(check.error)}</p>}
      {check.data && check.data.length === 0 && (
        <p className="mt-2 text-[12px] text-emerald-700">No breaches found in these planned shifts.</p>
      )}
      {check.data && check.data.length > 0 && (
        <table className="w-full mt-2 text-[11px]">
          <thead className="text-left text-gray-500">
            <tr>
              <th className="py-1">Check</th>
              <th>When</th>
              <th className="text-right">Planned</th>
              <th className="text-right">Limit</th>
            </tr>
          </thead>
          <tbody>
            {check.data.map((r, i) => (
              <tr key={i} className="border-t border-gray-100 text-rose-700">
                <td className="py-1">{humanize(r.check)}</td>
                <td>{r.when ?? "-"}</td>
                <td className="text-right">{r.actual ?? "-"}</td>
                <td className="text-right">{r.limit ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
