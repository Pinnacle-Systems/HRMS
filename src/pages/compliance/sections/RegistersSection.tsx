import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useComplianceCtx } from "../ComplianceContext";
import { Card, Empty, ErrorBox, StatusBadge } from "../UI";
import { useToast } from "../Toast";
import type { FormReportType } from "../../../services/api/compliance.types";
import { complianceService } from "../../../services/modules/compliance";

const TYPES: FormReportType[] = [
  "WORKERS_REGISTER",
  "MUSTER_ROLL",
  "WAGE_REGISTER",
];

export default function RegistersSection({
  isAdmin,
}: {
  isAdmin: boolean;
}) {
  const { state } = useComplianceCtx();
  const qc = useQueryClient();
  const { notify } = useToast();

  const [reportType, setReportType] =
    useState<FormReportType>("MUSTER_ROLL");
  const [formNumber, setFormNumber] = useState("");
  const [title, setTitle] = useState("");
  const [columns, setColumns] = useState<{ field: string; heading: string }[]>(
    [],
  );

  const fields = useQuery({
    queryKey: ["form-fields", reportType],
    queryFn: () => complianceService.getFormFields(reportType),
  });

  const layouts = useQuery({
    queryKey: ["forms", state],
    queryFn: () => complianceService.getForms(state),
  });

  const createMut = useMutation({
    mutationFn: () =>
      complianceService.createForm({
        stateCode: state,
        reportType,
        formNumber: formNumber || undefined,
        title,
        columns,
      }),
    onSuccess: () => {
      notify("Layout saved as DRAFT", "success");
      qc.invalidateQueries({ queryKey: ["forms"] });
      setTitle("");
      setColumns([]);
      setFormNumber("");
    },
    onError: (e: any) => notify(e?.message ?? "Failed", "error"),
  });

  const approveMut = useMutation({
    mutationFn: (id: string) =>
      complianceService.approveForm(id, {
        effectiveFrom: new Date().toISOString().slice(0, 10),
      }),
    onSuccess: () => {
      notify("Layout approved", "success");
      qc.invalidateQueries({ queryKey: ["forms"] });
    },
    onError: (e: any) => notify(e?.message ?? "Failed", "error"),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => complianceService.deleteForm(id),
    onSuccess: () => {
      notify("Deleted", "success");
      qc.invalidateQueries({ queryKey: ["forms"] });
    },
    onError: (e: any) => notify(e?.message ?? "Failed", "error"),
  });

  const addField = (f: string) =>
    setColumns((c) =>
      c.some((x) => x.field === f) ? c : [...c, { field: f, heading: f }],
    );

  const move = (i: number, dir: -1 | 1) =>
    setColumns((c) => {
      const n = [...c];
      const j = i + dir;
      if (j < 0 || j >= n.length) return c;
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  return (
    <Card title={`Form layouts — ${state}`} className="!rounded-md">
      {layouts.isLoading ? (
        <Empty>Loading…</Empty>
      ) : layouts.error ? (
        <ErrorBox message={(layouts.error as Error).message} />
      ) : !layouts.data?.length ? (
        <Empty>No layouts defined.</Empty>
      ) : (
        <div className="max-h-40 overflow-auto mb-2">
          <table className="w-full text-[11px]">
            <thead className="text-left text-slate-500 sticky top-0 bg-white">
              <tr>
                <th className="py-1">Type</th>
                <th>Form #</th>
                <th>Title</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {layouts.data.map((l) => (
                <tr key={l.id} className="border-t border-slate-100">
                  <td className="py-1">{l.reportType}</td>
                  <td>{l.formNumber ?? "—"}</td>
                  <td>{l.title}</td>
                  <td>
                    <StatusBadge status={l.status} />
                  </td>
                  <td className="text-right space-x-1.5 whitespace-nowrap">
                    <button
                      disabled={!isAdmin}
                      onClick={() => approveMut.mutate(l.id)}
                      className="text-emerald-600 disabled:opacity-40"
                    >
                      Approve
                    </button>
                    <button
                      disabled={!isAdmin || l.status !== "DRAFT"}
                      onClick={() => deleteMut.mutate(l.id)}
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

      {isAdmin && (
        <div className="border-t border-slate-100 pt-2">
          <div className="text-[11px] font-semibold text-slate-600 mb-1">
            New layout (DRAFT)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-1.5 mb-2">
            <select
              value={reportType}
              onChange={(e) => {
                setReportType(e.target.value as FormReportType);
                setColumns([]);
              }}
              className="border rounded px-2 py-1 text-[11px]"
            >
              {TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <input
              placeholder="Form number"
              value={formNumber}
              onChange={(e) => setFormNumber(e.target.value)}
              className="border rounded px-2 py-1 text-[11px]"
            />
            <input
              placeholder="Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="border rounded px-2 py-1 text-[11px]"
            />
            <button
              disabled={!title || createMut.isPending}
              onClick={() => createMut.mutate()}
              className="px-2 py-1 text-[11px] bg-indigo-600 text-white rounded disabled:opacity-40"
            >
              Save DRAFT
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <div>
              <div className="text-[10px] font-semibold text-slate-600 mb-1">
                Available fields
              </div>
              <div className="flex flex-wrap gap-1">
                {(fields.data ?? []).map((f) => (
                  <button
                    key={f}
                    onClick={() => addField(f)}
                    className="px-1.5 py-0.5 text-[10px] bg-slate-100 rounded hover:bg-slate-200"
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-slate-600 mb-1">
                Columns (order)
              </div>
              <ul className="space-y-1 max-h-32 overflow-auto">
                {columns.map((c, i) => (
                  <li key={i} className="flex items-center gap-1 text-[11px]">
                    <input
                      value={c.heading}
                      onChange={(e) =>
                        setColumns((cols) =>
                          cols.map((x, k) =>
                            k === i ? { ...x, heading: e.target.value } : x,
                          ),
                        )
                      }
                      className="border rounded px-2 py-0.5 flex-1 text-[11px]"
                    />
                    <button
                      onClick={() => move(i, -1)}
                      className="text-[10px] px-1"
                    >
                      ↑
                    </button>
                    <button
                      onClick={() => move(i, 1)}
                      className="text-[10px] px-1"
                    >
                      ↓
                    </button>
                    <button
                      onClick={() =>
                        setColumns((cols) =>
                          cols.filter((_, k) => k !== i),
                        )
                      }
                      className="text-rose-600 text-[10px]"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="text-[10px] text-slate-500 mt-1">
            Field <code>DAYS</code> expands to one column per day (P, A, L, H,
            WO, HD, OD, MP).
          </p>
        </div>
      )}
    </Card>
  );
}