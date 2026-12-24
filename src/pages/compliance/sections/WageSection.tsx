import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useComplianceCtx } from "../ComplianceContext";
import { Card, Empty, ErrorBox } from "../UI";
import { useToast } from "../Toast";
import { complianceService } from "../../../services/modules/compliance";

export default function WageSection({ isAdmin }: { isAdmin: boolean }) {
  const { year, month, state } = useComplianceCtx();
  const qc = useQueryClient();
  const { notify } = useToast();

  const status = useQuery({
    queryKey: ["wage-payment-status", year, month, state],
    queryFn: () => complianceService.getWagePaymentStatus(year, month, state),
  });

  const [paidOn, setPaidOn] = useState("");
  const [reference, setReference] = useState("");
  const [mode, setMode] = useState("BANK");

  const record = useMutation({
    mutationFn: () =>
      complianceService.recordWagePayment(year, month, {
        paidOn,
        reference,
        mode,
      }),
    onSuccess: () => {
      notify("Payment recorded", "success");
      qc.invalidateQueries({ queryKey: ["wage-payment-status"] });
      setPaidOn("");
      setReference("");
    },
    onError: (e: any) => notify(e?.message ?? "Failed", "error"),
  });

  const chip = (s: string) =>
    s === "OK"
      ? "bg-emerald-100 text-emerald-800"
      : s === "LATE"
      ? "bg-rose-100 text-rose-800"
      : s === "OVERDUE"
      ? "bg-rose-200 text-rose-900"
      : "bg-amber-100 text-amber-800";

  return (
    <Card
      title="Wage payment status"
      className="!rounded-md"
      right={
        <span className="text-[11px] text-slate-500">
          {month}/{year}
        </span>
      }
    >
      {status.isLoading ? (
        <Empty>Loading…</Empty>
      ) : status.error ? (
        <ErrorBox message={(status.error as Error).message} />
      ) : !status.data?.length ? (
        <Empty>No payroll runs.</Empty>
      ) : (
        <div className="max-h-40 overflow-auto mb-2">
          <table className="w-full text-[11px]">
            <thead className="text-left text-slate-500 sticky top-0 bg-white">
              <tr>
                <th className="py-1">Run</th>
                <th>Period</th>
                <th>Paid on</th>
                <th>Reference</th>
                <th>Mode</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {status.data.map((r) => (
                <tr key={r.runId} className="border-t border-slate-100">
                  <td className="py-1 font-mono text-[10px]">
                    {r.runId.slice(0, 8)}…
                  </td>
                  <td>
                    {r.month}/{r.year}
                  </td>
                  <td>{r.paidOn ?? "—"}</td>
                  <td>{r.reference ?? "—"}</td>
                  <td>{r.mode ?? "—"}</td>
                  <td>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] ${chip(
                        r.status,
                      )}`}
                    >
                      {r.status}
                      {r.daysLate != null && r.daysLate > 0
                        ? ` (${r.daysLate}d)`
                        : ""}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 items-end border-t border-slate-100 pt-2">
        <label className="text-[11px]">
          Paid on
          <input
            type="date"
            value={paidOn}
            onChange={(e) => setPaidOn(e.target.value)}
            className="ml-1 border rounded px-2 py-1 text-[11px]"
          />
        </label>
        <label className="text-[11px]">
          Reference
          <input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            className="ml-1 border rounded px-2 py-1 text-[11px] w-32"
          />
        </label>
        <label className="text-[11px]">
          Mode
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="ml-1 border rounded px-2 py-1 text-[11px]"
          >
            <option>BANK</option>
            <option>CHEQUE</option>
            <option>CASH</option>
          </select>
        </label>
        <button
          disabled={!isAdmin || !paidOn || !reference || record.isPending}
          onClick={() => record.mutate()}
          className="px-2.5 py-1 text-[11px] bg-indigo-600 text-white rounded disabled:opacity-40"
        >
          Record payment
        </button>
      </div>
    </Card>
  );
}