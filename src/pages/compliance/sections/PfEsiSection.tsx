import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, MenuItem, TextField } from "@mui/material";

import EmployeeAsyncCombobox from "../../../components/employees/EmployeeAsyncCombobox";
import type { PfEsiDecision } from "../../../services/api/compliance.types";
import { complianceService } from "../../../services/modules/compliance";
import { useComplianceCtx } from "../ComplianceContext";
import { reasonError } from "../logic";
import { useToast } from "../Toast";
import { Card, DateField, FormDialog, QueryView, errorText } from "../UI";

export default function PfEsiSection() {
  const { canManage } = useComplianceCtx();
  const qc = useQueryClient();
  const { notify } = useToast();
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<PfEsiDecision | null>(null);
  const [search, setSearch] = useState("");

  const decisions = useQuery({
    queryKey: ["compliance", "pfesi"],
    queryFn: () => complianceService.getPfEsiDecisions(),
  });

  const remove = useMutation({
    mutationFn: (id: string) => complianceService.deletePfEsiDecision(id),
    onSuccess: () => {
      notify("Decision deleted", "success");
      qc.invalidateQueries({ queryKey: ["compliance"] });
      setDeleting(null);
    },
    onError: (e) => notify(errorText(e), "error"),
  });

  const term = search.trim().toLowerCase();

  return (
    <Card
      title="PF / ESI coverage decisions"
      subtitle="Why an employee is or is not covered. Kept on record for inspection."
      right={
        <div className="flex gap-2 items-center">
          <input
            aria-label="Search decisions"
            placeholder="Search employee"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border border-gray-200 bg-white rounded px-2 py-1 text-[12px]"
          />
          {canManage && (
            <Button size="small" variant="outlined" className="!text-primary !border-primary" onClick={() => setAdding(true)}>
              Record decision
            </Button>
          )}
        </div>
      }
    >
      <QueryView query={decisions} isEmpty={(d) => d.length === 0} emptyTitle="No decisions recorded.">
        {(rows) => (
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead className="text-left text-gray-500">
                <tr>
                  <th className="py-1">Employee</th>
                  <th>Scheme</th>
                  <th>Coverage</th>
                  <th>Reason</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Recorded by</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows
                  .filter((d) => !term || `${d.employeeName} ${d.employeeCode}`.toLowerCase().includes(term))
                  .map((d) => (
                    <tr key={d.id} className="border-t border-gray-100">
                      <td className="py-1.5 font-medium">
                        {d.employeeName ?? d.employeeId}
                        {d.employeeCode && <span className="text-gray-500 font-normal"> · {d.employeeCode}</span>}
                      </td>
                      <td>{d.scheme}</td>
                      <td>{d.covered ? "Covered" : "Not covered"}</td>
                      <td>{d.reason}</td>
                      <td>{d.fromDate ?? "-"}</td>
                      <td>{d.toDate ?? "-"}</td>
                      <td>{d.recordedBy ?? "-"}</td>
                      <td className="text-right">
                        {canManage && (
                          <Button size="small" color="error" onClick={() => setDeleting(d)}>Delete</Button>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </QueryView>

      {adding && <DecisionDialog onClose={() => setAdding(false)} />}
      {deleting && (
        <FormDialog
          title="Delete coverage decision"
          onClose={() => setDeleting(null)}
          onSubmit={() => remove.mutate(deleting.id)}
          submitLabel="Delete"
          submitColor="error"
          disabled={remove.isPending}
        >
          <p className="text-[12px]">
            Delete the {deleting.scheme} decision for {deleting.employeeName ?? deleting.employeeId}? This cannot be undone.
          </p>
        </FormDialog>
      )}
    </Card>
  );
}

function DecisionDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [scheme, setScheme] = useState<"PF" | "ESI">("PF");
  const [covered, setCovered] = useState("yes");
  const [reason, setReason] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const problem = reasonError(reason);
  const datesWrong = Boolean(fromDate && toDate && toDate < fromDate);

  const create = useMutation({
    mutationFn: () =>
      complianceService.createPfEsiDecision({
        employeeId: employeeId!,
        scheme,
        covered: covered === "yes",
        reason: reason.trim(),
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      }),
    onSuccess: () => {
      notify("Decision recorded", "success");
      qc.invalidateQueries({ queryKey: ["compliance"] });
      onClose();
    },
    onError: (e) => notify(errorText(e), "error"),
  });

  return (
    <FormDialog
      title="Record coverage decision"
      onClose={onClose}
      onSubmit={() => create.mutate()}
      submitLabel="Record"
      disabled={!employeeId || Boolean(problem) || datesWrong || create.isPending}
    >
      <EmployeeAsyncCombobox value={employeeId} onChange={(id) => setEmployeeId(id)} label="Employee" required />
      <div className="grid grid-cols-2 gap-2 !pt-4">
        <TextField select label="Scheme" value={scheme} onChange={(e) => setScheme(e.target.value as "PF" | "ESI")}>
          <MenuItem value="PF">PF</MenuItem>
          <MenuItem value="ESI">ESI</MenuItem>
        </TextField>
        <TextField select label="Coverage" value={covered} onChange={(e) => setCovered(e.target.value)}>
          <MenuItem value="yes">Covered</MenuItem>
          <MenuItem value="no">Not covered</MenuItem>
        </TextField>
      </div>
      <TextField
        label="Reason"
        fullWidth
        multiline
        minRows={2}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        error={reason !== "" && Boolean(problem)}
        helperText={reason !== "" && problem ? problem : "For example: wages above the ceiling, not opted in."}
      />
      <DateField label="From" value={fromDate} onChange={setFromDate} />
      <DateField label="To" value={toDate} onChange={setToDate} />
      {datesWrong && <p className="text-[11px] text-rose-600">"To" is before "From".</p>}
    </FormDialog>
  );
}
