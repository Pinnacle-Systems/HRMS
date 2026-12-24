import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, Empty, ErrorBox } from "../UI";
import { useToast } from "../Toast";
import { complianceService } from "../../../services/modules/compliance";

const REASONS = [
  "COVERED",
  "ABOVE_CEILING_NOT_OPTED",
  "EXEMPT",
  "INTERNATIONAL_WORKER",
  "OTHER",
];
const FORBIDDEN = /cash|cheque|payment\s*mode/i;

export default function PfEsiSection({ isAdmin }: { isAdmin: boolean }) {
  const qc = useQueryClient();
  const { notify } = useToast();

  const [employeeId, setEmployeeId] = useState("");
  const [scheme, setScheme] = useState<"PF" | "ESI">("PF");
  const [covered, setCovered] = useState(true);
  const [reason, setReason] = useState("COVERED");
  const [fromDate, setFromDate] = useState("");

  const decisions = useQuery({
    queryKey: ["pfesi-decisions"],
    queryFn: () => complianceService.getPfEsiDecisions(),
  });

  const createMut = useMutation({
    mutationFn: () =>
      complianceService.createPfEsiDecision({
        employeeId,
        scheme,
        covered,
        reason,
        fromDate: fromDate || undefined,
      }),
    onSuccess: () => {
      notify("Decision recorded", "success");
      qc.invalidateQueries({ queryKey: ["pfesi-decisions"] });
      setEmployeeId("");
      setFromDate("");
    },
    onError: (e: any) => notify(e?.message ?? "Failed", "error"),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) =>
      complianceService.deletePfEsiDecision(id),
    onSuccess: () => {
      notify("Deleted", "success");
      qc.invalidateQueries({ queryKey: ["pfesi-decisions"] });
    },
    onError: (e: any) => notify(e?.message ?? "Failed", "error"),
  });

  const reasonInvalid = FORBIDDEN.test(reason);

  return (
    <Card title="PF / ESI coverage decisions" className="!rounded-md">
      {isAdmin && (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-1.5 mb-2">
          <input
            placeholder="Employee UUID"
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            className="border rounded px-2 py-1 text-[11px] col-span-2"
          />
          <select
            value={scheme}
            onChange={(e) => setScheme(e.target.value as "PF" | "ESI")}
            className="border rounded px-2 py-1 text-[11px]"
          >
            <option>PF</option>
            <option>ESI</option>
          </select>
          <select
            value={covered ? "yes" : "no"}
            onChange={(e) => setCovered(e.target.value === "yes")}
            className="border rounded px-2 py-1 text-[11px]"
          >
            <option value="yes">Covered</option>
            <option value="no">Not covered</option>
          </select>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="border rounded px-2 py-1 text-[11px]"
          >
            {REASONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="border rounded px-2 py-1 text-[11px]"
          />
          <button
            disabled={
              !isAdmin ||
              !employeeId ||
              reasonInvalid ||
              createMut.isPending
            }
            onClick={() => createMut.mutate()}
            className="px-2 py-1 text-[11px] bg-indigo-600 text-white rounded disabled:opacity-40 col-span-2 md:col-span-6"
          >
            Record decision
          </button>
          {reasonInvalid && (
            <p className="col-span-full text-[10px] text-rose-600">
              PF/ESI are decided by coverage, never by payment mode. Reason
              rejected.
            </p>
          )}
        </div>
      )}

      {decisions.isLoading ? (
        <Empty>Loading…</Empty>
      ) : decisions.error ? (
        <ErrorBox message={(decisions.error as Error).message} />
      ) : !decisions.data?.length ? (
        <Empty>No decisions recorded.</Empty>
      ) : (
        <div className="max-h-48 overflow-auto">
          <table className="w-full text-[11px]">
            <thead className="text-left text-slate-500 sticky top-0 bg-white">
              <tr>
                <th className="py-1">Employee</th>
                <th>Scheme</th>
                <th>Covered</th>
                <th>Reason</th>
                <th>From</th>
                <th>To</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {decisions.data.map((d) => (
                <tr key={d.id} className="border-t border-slate-100">
                  <td className="py-1">
                    {d.employeeName ?? d.employeeCode ?? d.employeeId}
                  </td>
                  <td>{d.scheme}</td>
                  <td>{d.covered ? "Yes" : "No"}</td>
                  <td>{d.reason}</td>
                  <td className="text-slate-500">{d.fromDate ?? "—"}</td>
                  <td className="text-slate-500">{d.toDate ?? "—"}</td>
                  <td className="text-right">
                    <button
                      disabled={!isAdmin}
                      onClick={() => deleteMut.mutate(d.id)}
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