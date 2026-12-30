import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, TextField } from "@mui/material";

import type {
  CreateStateRatePayload,
  StateRate,
  StateRateKind,
} from "../../../services/api/compliance.types";
import { complianceService } from "../../../services/modules/compliance";
import ApproveDialog from "../ApproveDialog";
import { useComplianceCtx } from "../ComplianceContext";
import { RATE_KINDS, countDrafts, type RateField } from "../logic";
import { useStateRates } from "../queries";
import { useToast } from "../Toast";
import { Card, DateField, FormDialog, QueryView, StatusBadge, errorText } from "../UI";

const NUMERIC: RateField[] = ["fromAmount", "toAmount", "amount", "amount2"];

type Approving = { row: StateRate } | { all: StateRateKind };

export default function StateTablesSection() {
  const { state, canManage } = useComplianceCtx();
  const qc = useQueryClient();
  const { notify } = useToast();
  const rates = useStateRates();
  const [kind, setKind] = useState<StateRateKind>("PT_SLAB");
  const [editing, setEditing] = useState<StateRate | "new" | null>(null);
  const [approving, setApproving] = useState<Approving | null>(null);
  const [deleting, setDeleting] = useState<StateRate | null>(null);

  const def = RATE_KINDS.find((k) => k.kind === kind)!;

  const remove = useMutation({
    mutationFn: (id: string) => complianceService.deleteStateRate(id),
    onSuccess: () => {
      notify("Draft row deleted", "success");
      qc.invalidateQueries({ queryKey: ["compliance"] });
      setDeleting(null);
    },
    onError: (e) => notify(errorText(e), "error"),
  });

  const rows = (rates.data ?? []).filter((r) => r.kind === kind);
  const drafts = countDrafts(rows);

  return (
    <Card
      title="State tables"
      subtitle="Professional tax, welfare fund, holidays and minimum wages for the selected state."
      right={
        canManage && (
          <div className="flex gap-2">
            <Button size="small" variant="outlined" className="!text-primary !border-primary" onClick={() => setEditing("new")}>
              Add row
            </Button>
            <Button size="small" variant="contained" color="success" disabled={drafts === 0} onClick={() => setApproving({ all: kind })}>
              Approve whole table
            </Button>
          </div>
        )
      }
    >
      <div className="flex flex-wrap gap-1.5 mb-3" role="group" aria-label="Table">
        {RATE_KINDS.map((k) => {
          const pending = countDrafts((rates.data ?? []).filter((r) => r.kind === k.kind));
          return (
            <button
              key={k.kind}
              type="button"
              aria-pressed={kind === k.kind}
              onClick={() => setKind(k.kind)}
              className={`px-2.5 py-1 text-[11px] rounded border ${
                kind === k.kind ? "bg-indigo-600 border-indigo-600 text-white" : "bg-white border-gray-200 text-gray-700"
              }`}
            >
              {k.label}
              {pending > 0 ? ` (${pending} draft)` : ""}
            </button>
          );
        })}
      </div>

      {kind === "PT_SLAB" && drafts > 0 && (
        <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1 mb-2">
          A professional tax slab table is approved as a whole. It is not in force while any slab is a draft.
        </p>
      )}

      <QueryView
        query={rates}
        isEmpty={() => rows.length === 0}
        emptyTitle={`No ${def.label.toLowerCase()} entered.`}
        emptyMessage="Add the rows from the state notification, then approve them."
      >
        {() => (
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead className="text-left text-gray-500">
                <tr>
                  <th className="py-1">{def.labelHint}</th>
                  {def.fields.map((f) => (
                    <th key={f.key}>{f.label}</th>
                  ))}
                  <th>Status</th>
                  <th>Effective from</th>
                  <th>Reference</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-gray-200">
                    <td className="py-1.5 font-medium">{r.label ?? "-"}</td>
                    {def.fields.map((f) => (
                      <td key={f.key} className="tabular-nums">{r[f.key] ?? "-"}</td>
                    ))}
                    <td><StatusBadge status={r.status} /></td>
                    <td>{r.effectiveFrom ?? "-"}</td>
                    <td className="text-gray-600">{r.legalReference ?? "-"}</td>
                    <td className="text-right whitespace-nowrap">
                      {canManage && (
                        <>
                          <Button size="small" onClick={() => setEditing(r)}>Edit</Button>
                          {r.status === "DRAFT" && (
                            <>
                              {kind !== "PT_SLAB" && (
                                <Button size="small" color="success" onClick={() => setApproving({ row: r })}>Approve</Button>
                              )}
                              <Button size="small" color="error" onClick={() => setDeleting(r)}>Delete</Button>
                            </>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </QueryView>

      {editing && (
        <RateDialog kind={kind} row={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}

      {approving && (
        <ApproveDialog
          title={"all" in approving ? `Approve ${def.label.toLowerCase()} (${state})` : `Approve ${approving.row.label ?? def.label}`}
          summary={"all" in approving ? `${rows.length} rows, ${drafts} of them drafts.` : "This row will be in force from the date below."}
          approve={(payload) =>
            "all" in approving
              ? complianceService.approveAllStateRates(state, approving.all, payload)
              : complianceService.approveStateRate(approving.row.id, payload)
          }
          onClose={() => setApproving(null)}
        />
      )}

      {deleting && (
        <FormDialog
          title="Delete draft row"
          onClose={() => setDeleting(null)}
          onSubmit={() => remove.mutate(deleting.id)}
          submitLabel="Delete"
          submitColor="error"
          disabled={remove.isPending}
        >
          <p className="text-[12px]">Delete the draft row "{deleting.label}"?</p>
        </FormDialog>
      )}
    </Card>
  );
}

function RateDialog({ kind, row, onClose }: { kind: StateRateKind; row: StateRate | null; onClose: () => void }) {
  const { state } = useComplianceCtx();
  const qc = useQueryClient();
  const { notify } = useToast();
  const def = RATE_KINDS.find((k) => k.kind === kind)!;

  const [values, setValues] = useState<Record<string, string>>(() => ({
    label: row?.label ?? "",
    legalReference: row?.legalReference ?? "",
    note: row?.note ?? "",
    ...Object.fromEntries(def.fields.map((f) => [f.key, String(row?.[f.key] ?? "")])),
  }));
  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value }));

  const save = useMutation({
    mutationFn: () => {
      const entered = Object.fromEntries(
        def.fields.map((f) => {
          const raw = values[f.key].trim();
          return [f.key, raw === "" ? undefined : NUMERIC.includes(f.key) ? Number(raw) : raw];
        }),
      );
      // Fields this form does not show are carried over so an edit never blanks them.
      const payload: CreateStateRatePayload = {
        fromAmount: row?.fromAmount,
        toAmount: row?.toAmount,
        amount: row?.amount,
        amount2: row?.amount2,
        frequency: row?.frequency,
        months: row?.months,
        dateValue: row?.dateValue,
        ...entered,
        stateCode: state,
        kind,
        label: values.label.trim(),
        legalReference: values.legalReference.trim() || undefined,
        note: values.note.trim() || undefined,
      };
      return row
        ? complianceService.updateStateRate(row.id, payload)
        : complianceService.createStateRate(payload);
    },
    onSuccess: () => {
      notify("Saved as draft. It needs approval.", "success");
      qc.invalidateQueries({ queryKey: ["compliance"] });
      onClose();
    },
    onError: (e) => notify(errorText(e), "error"),
  });

  return (
    <FormDialog
      title={`${row ? "Edit" : "Add"}: ${def.label} (${state})`}
      onClose={onClose}
      onSubmit={() => save.mutate()}
      submitLabel="Save as draft"
      disabled={!values.label.trim() || (kind === "HOLIDAY" && !values.dateValue) || save.isPending}
    >
      <TextField label={def.labelHint} fullWidth required value={values.label} onChange={(e) => set("label", e.target.value)} />
      {def.fields.map((f) =>
        f.key === "dateValue" ? (
          <DateField key={f.key} label={f.label} value={values[f.key]} onChange={(v) => set(f.key, v)} required />
        ) : (
          <TextField
            key={f.key}
            label={f.label}
            fullWidth
            type={NUMERIC.includes(f.key) ? "number" : "text"}
            value={values[f.key]}
            onChange={(e) => set(f.key, e.target.value)}
          />
        ),
      )}
      <TextField label="Legal reference" fullWidth value={values.legalReference} onChange={(e) => set("legalReference", e.target.value)} />
      <TextField label="Note" fullWidth value={values.note} onChange={(e) => set("note", e.target.value)} />
    </FormDialog>
  );
}
