import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, MenuItem, TextField } from "@mui/material";

import type { WagePaymentStatusRow } from "../../../services/api/compliance.types";
import { complianceService } from "../../../services/modules/compliance";
import { useComplianceCtx } from "../ComplianceContext";
import { WAGE_STATUS, periodLabel } from "../logic";
import { useWagePayment } from "../queries";
import { useToast } from "../Toast";
import { Card, Chip, DateField, QueryView, errorText } from "../UI";

function WageStatusChip({ row }: { row: WagePaymentStatusRow }) {
  const s = WAGE_STATUS[row.status] ?? { tone: "muted", label: row.status };
  return (
    <Chip tone={s.tone}>
      {s.label}
      {row.daysLate ? ` · ${row.daysLate} days late` : ""}
    </Chip>
  );
}

export default function WageSection() {
  const { year, month, canManage } = useComplianceCtx();
  const qc = useQueryClient();
  const { notify } = useToast();
  const status = useWagePayment();
  const [paidOn, setPaidOn] = useState("");
  const [reference, setReference] = useState("");
  const [mode, setMode] = useState("BANK");

  const record = useMutation({
    mutationFn: () =>
      complianceService.recordWagePayment(year, month, { paidOn, reference: reference.trim(), mode }),
    onSuccess: () => {
      notify("Wage payment recorded", "success");
      qc.invalidateQueries({ queryKey: ["compliance"] });
      setPaidOn("");
      setReference("");
    },
    onError: (e) => notify(errorText(e), "error"),
  });

  return (
    <Card
      title={`Wage payment, ${periodLabel({ year, month })}`}
      subtitle="Record when wages were actually paid. A completed payroll run is needed."
    >
      <QueryView
        query={status}
        isEmpty={(d) => d.length === 0}
        emptyTitle="No payment status for this month."
        emptyMessage="Complete the payroll run first."
      >
        {(rows) => (
          <ul className="space-y-1.5">
            {rows.map((r, i) => (
              <li key={r.runId ?? i} className="flex flex-wrap items-center gap-3 text-[12px] border border-gray-200 rounded-md px-2.5 py-1.5">
                <WageStatusChip row={r} />
                <span>Paid on: <strong>{r.paidOn ?? "-"}</strong></span>
                <span>Mode: {r.mode ?? "-"}</span>
                <span>Reference: {r.reference ?? "-"}</span>
              </li>
            ))}
          </ul>
        )}
      </QueryView>

      {canManage && (
        <form
          className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-start border-t border-gray-100 !pt-6 mt-3"
          onSubmit={(e) => {
            e.preventDefault();
            record.mutate();
          }}
        >
          <DateField label="Paid on" value={paidOn} onChange={setPaidOn} />
          <TextField select label="Mode" value={mode} onChange={(e) => setMode(e.target.value)}>
            <MenuItem value="BANK">Bank</MenuItem>
            <MenuItem value="CHEQUE">Cheque</MenuItem>
            <MenuItem value="CASH">Cash</MenuItem>
          </TextField>
          <TextField label="Reference" value={reference} onChange={(e) => setReference(e.target.value)} />
          <Button type="submit" variant="contained" className="!bg-primary" disabled={!paidOn || !reference.trim() || record.isPending}>
            Record payment
          </Button>
        </form>
      )}
    </Card>
  );
}
