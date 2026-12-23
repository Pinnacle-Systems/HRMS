import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useComplianceCtx } from "../ComplianceContext";
import { Card, Empty, ErrorBox, StatusBadge } from "../UI";
import { useToast } from "../Toast";
import type { StateRateKind } from "../../../services/api/compliance.types";
import { complianceService } from "../../../services/modules/compliance";

const KINDS: StateRateKind[] = ["PT_SLAB", "LWF", "HOLIDAY", "MIN_WAGE"];

export default function StateTablesSection({
  isAdmin,
}: {
  isAdmin: boolean;
}) {
  const { state } = useComplianceCtx();
  const [kind, setKind] = useState<StateRateKind>("PT_SLAB");
  const qc = useQueryClient();
  const { notify } = useToast();

  const rates = useQuery({
    queryKey: ["state-rates", state, kind],
    queryFn: () => complianceService.getStateRates({ state, kind }),
  });

  const approveAll = useMutation({
    mutationFn: () =>
      complianceService.approveAllStateRates(state, kind, {}),
    onSuccess: () => {
      notify("All approved", "success");
      qc.invalidateQueries({ queryKey: ["state-rates"] });
    },
    onError: (e: any) => notify(e?.message ?? "Failed", "error"),
  });

  const approveOne = useMutation({
    mutationFn: (id: string) =>
      complianceService.approveStateRate(id, {}),
    onSuccess: () => {
      notify("Approved", "success");
      qc.invalidateQueries({ queryKey: ["state-rates"] });
    },
    onError: (e: any) => notify(e?.message ?? "Failed", "error"),
  });

  const deleteOne = useMutation({
    mutationFn: (id: string) => complianceService.deleteStateRate(id),
    onSuccess: () => {
      notify("Deleted", "success");
      qc.invalidateQueries({ queryKey: ["state-rates"] });
    },
    onError: (e: any) => notify(e?.message ?? "Failed", "error"),
  });

  const approved =
    rates.data?.filter((r) => r.status === "APPROVED").length ?? 0;
  const total = rates.data?.length ?? 0;

  return (
    <Card
      title={`State tables — ${state}`}
      className="!rounded-md"
      right={
        <div className="flex gap-1 items-center flex-wrap">
          {KINDS.map((k) => (
            <button
              key={k}
              onClick={() => setKind(k)}
              className={`px-2 py-0.5 text-[11px] rounded ${
                kind === k
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {k}
            </button>
          ))}
          <button
            disabled={!isAdmin || approveAll.isPending}
            onClick={() => approveAll.mutate()}
            className="px-2.5 py-0.5 text-[11px] rounded bg-emerald-600 text-white disabled:opacity-40"
          >
            Approve all
          </button>
        </div>
      }
    >
      <p className="text-[11px] text-slate-500 mb-2">
        Approved: {approved}/{total}. State PT is used in payroll only when the
        slab table is fully APPROVED and effective.
      </p>

      {rates.isLoading ? (
        <Empty>Loading…</Empty>
      ) : rates.error ? (
        <ErrorBox message={(rates.error as Error).message} />
      ) : !rates.data?.length ? (
        <Empty>No rows for {kind}.</Empty>
      ) : (
        <div className="max-h-64 overflow-auto">
          <table className="w-full text-[11px]">
            <thead className="text-left text-slate-500 sticky top-0 bg-white">
              <tr>
                <th className="py-1">Label</th>
                <th>From</th>
                <th>To</th>
                <th>Amount</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rates.data.map((r) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="py-1">{r.label ?? r.kind}</td>
                  <td>{r.fromAmount ?? "—"}</td>
                  <td>{r.toAmount ?? "—"}</td>
                  <td>
                    {r.amount ?? "—"}
                    {r.amount2 != null ? ` / ${r.amount2}` : ""}
                  </td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="text-right space-x-1.5 whitespace-nowrap">
                    <button
                      disabled={!isAdmin}
                      onClick={() => approveOne.mutate(r.id)}
                      className="text-emerald-600 disabled:opacity-40"
                    >
                      Approve
                    </button>
                    <button
                      disabled={!isAdmin || r.status !== "DRAFT"}
                      onClick={() => deleteOne.mutate(r.id)}
                      className="text-rose-600 disabled:opacity-40"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}