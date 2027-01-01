import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField } from "@mui/material";

import type { FormField, FormLayout, FormReportType } from "../../../services/api/compliance.types";
import { complianceService } from "../../../services/modules/compliance";
import ApproveDialog from "../ApproveDialog";
import { useComplianceCtx } from "../ComplianceContext";
import { REGISTER_TYPES, registerLabel, registersWithoutApprovedLayout } from "../logic";
import { useLayouts } from "../queries";
import { useToast } from "../Toast";
import { Card, FormDialog, QueryView, StatusBadge, errorText } from "../UI";

export default function RegistersSection() {
  const { canManage } = useComplianceCtx();
  const qc = useQueryClient();
  const { notify } = useToast();
  const layouts = useLayouts();
  const [editing, setEditing] = useState<FormLayout | "new" | null>(null);
  const [approving, setApproving] = useState<FormLayout | null>(null);
  const [deleting, setDeleting] = useState<FormLayout | null>(null);

  const remove = useMutation({
    mutationFn: (id: string) => complianceService.deleteForm(id),
    onSuccess: () => {
      notify("Draft layout deleted", "success");
      qc.invalidateQueries({ queryKey: ["compliance"] });
      setDeleting(null);
    },
    onError: (e) => notify(errorText(e), "error"),
  });

  const missing = layouts.data ? registersWithoutApprovedLayout(layouts.data) : [];

  return (
    <Card
      title="Register layouts"
      subtitle="Form number, title and column order as prescribed by the state."
      right={
        canManage && (
          <Button size="small" variant="outlined" className="!text-primary !border-primary" onClick={() => setEditing("new")}>
            New layout
          </Button>
        )
      }
    >
      {missing.length > 0 && (
        <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1 mb-2">
          No approved layout: {missing.map((m) => m.label).join(", ")}.
        </p>
      )}
      <QueryView query={layouts} isEmpty={(d) => d.length === 0} emptyTitle="No layouts defined for this state.">
        {(rows) => (
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead className="text-left text-gray-500">
                <tr>
                  <th className="py-1">Register</th>
                  <th>Form no.</th>
                  <th>Title</th>
                  <th>Columns</th>
                  <th>Status</th>
                  <th>Effective from</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id} className="border-t border-gray-100">
                    <td className="py-1.5">{registerLabel(l.reportType)}</td>
                    <td>{l.formNumber ?? "-"}</td>
                    <td className="font-medium">{l.title}</td>
                    <td>{l.columns.length}</td>
                    <td><StatusBadge status={l.status} /></td>
                    <td>{l.effectiveFrom ?? "-"}</td>
                    <td className="text-right whitespace-nowrap">
                      {canManage && (
                        <>
                          <Button size="small" onClick={() => setEditing(l)}>Edit</Button>
                          {l.status === "DRAFT" && (
                            <>
                              <Button size="small" color="success" onClick={() => setApproving(l)}>Approve</Button>
                              <Button size="small" color="error" onClick={() => setDeleting(l)}>Delete</Button>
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

      {editing && <LayoutDialog layout={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {approving && (
        <ApproveDialog
          title={`Approve ${approving.title}`}
          summary={`${registerLabel(approving.reportType)}: ${approving.columns.map((c) => c.heading).join(", ")}. Preview it under Registers & returns before approving.`}
          approve={(payload) => complianceService.approveForm(approving.id, payload)}
          onClose={() => setApproving(null)}
        />
      )}
      {deleting && (
        <FormDialog
          title="Delete draft layout"
          onClose={() => setDeleting(null)}
          onSubmit={() => remove.mutate(deleting.id)}
          submitLabel="Delete"
          submitColor="error"
          disabled={remove.isPending}
        >
          <p className="text-[12px]">Delete the draft layout "{deleting.title}"?</p>
        </FormDialog>
      )}
    </Card>
  );
}

function LayoutDialog({ layout, onClose }: { layout: FormLayout | null; onClose: () => void }) {
  const { state } = useComplianceCtx();
  const qc = useQueryClient();
  const { notify } = useToast();
  const [reportType, setReportType] = useState<FormReportType>(layout?.reportType ?? "MUSTER_ROLL");
  const [formNumber, setFormNumber] = useState(layout?.formNumber ?? "");
  const [title, setTitle] = useState(layout?.title ?? "");
  const [columns, setColumns] = useState<FormField[]>(layout?.columns ?? []);

  const catalog = useQuery({
    queryKey: ["compliance", "form-fields"],
    queryFn: () => complianceService.getFormFields(),
  });

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        stateCode: state,
        reportType,
        formNumber: formNumber.trim() || undefined,
        title: title.trim(),
        columns,
      };
      return layout ? complianceService.updateForm(layout.id, payload) : complianceService.createForm(payload);
    },
    onSuccess: () => {
      notify("Layout saved as draft. It needs approval.", "success");
      qc.invalidateQueries({ queryKey: ["compliance"] });
      onClose();
    },
    onError: (e) => notify(errorText(e), "error"),
  });

  const move = (i: number, dir: -1 | 1) =>
    setColumns((cols) => {
      const j = i + dir;
      if (j < 0 || j >= cols.length) return cols;
      const next = [...cols];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle className="!text-[12px] !font-semibold !border-b !border-gray-200">
        {layout ? "Edit layout" : "New layout"} ({state})
      </DialogTitle>
      <DialogContent className="!pt-6">
        {layout?.status === "APPROVED" && (
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1 mb-3">
            Saving returns this approved layout to draft until it is approved again.
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
          <TextField
            select
            label="Register"
            value={reportType}
            disabled={!!layout}
            onChange={(e) => {
              setReportType(e.target.value as FormReportType);
              setColumns([]);
            }}
          >
            {REGISTER_TYPES.map((t) => (
              <MenuItem key={t.type} value={t.type}>{t.label}</MenuItem>
            ))}
          </TextField>
          <TextField label="Form number" value={formNumber} onChange={(e) => setFormNumber(e.target.value)} />
          <TextField label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <h4 className="text-[11px] font-semibold text-gray-600 mb-1">Available fields</h4>
            <QueryView query={catalog} isEmpty={(d) => !d[reportType]} emptyTitle="No fields for this register.">
              {(data) => (
                <div className="flex flex-wrap gap-1">
                  {Object.entries(data[reportType]).map(([field, label]) => (
                    <button
                      key={field}
                      type="button"
                      disabled={columns.some((c) => c.field === field)}
                      onClick={() => setColumns((cols) => [...cols, { field, heading: label }])}
                      className="px-2 py-0.5 text-[11px] rounded border border-gray-200 bg-gray-50 hover:bg-gray-100 disabled:opacity-40"
                    >
                      + {label}
                    </button>
                  ))}
                </div>
              )}
            </QueryView>
            <p className="text-[10px] text-gray-500 mt-2">
              On the muster roll, the days field prints as one column per day.
            </p>
          </div>
          <div>
            <h4 className="text-[11px] font-semibold text-gray-600 mb-1">Columns in print order</h4>
            {columns.length === 0 && <p className="text-[11px] text-gray-500">Add fields from the left.</p>}
            <ol className="space-y-1">
              {columns.map((c, i) => (
                <li key={c.field} className="flex items-center gap-1">
                  <span className="text-[10px] text-gray-400 w-4">{i + 1}</span>
                  <input
                    aria-label={`Heading for ${c.field}`}
                    value={c.heading}
                    onChange={(e) =>
                      setColumns((cols) => cols.map((x, k) => (k === i ? { ...x, heading: e.target.value } : x)))
                    }
                    className="border border-gray-200 bg-white rounded px-2 py-0.5 flex-1 text-[11px]"
                  />
                  <button type="button" aria-label={`Move ${c.field} up`} onClick={() => move(i, -1)} className="px-1 text-[12px]">↑</button>
                  <button type="button" aria-label={`Move ${c.field} down`} onClick={() => move(i, 1)} className="px-1 text-[12px]">↓</button>
                  <button type="button" aria-label={`Remove ${c.field}`} onClick={() => setColumns((cols) => cols.filter((_, k) => k !== i))} className="px-1 text-rose-600">×</button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </DialogContent>
      <DialogActions className="!border-t !border-gray-200">
        <Button size="small" onClick={onClose} variant="outlined" className="!text-gray-800 !border-gray-200">Cancel</Button>
        <Button
          size="small"
          variant="contained"
          onClick={() => save.mutate()}
          className="!bg-primary"
          disabled={!title.trim() || columns.length === 0 || columns.some((c) => !c.heading.trim()) || save.isPending}
        >
          Save as draft
        </Button>
      </DialogActions>
    </Dialog>
  );
}
