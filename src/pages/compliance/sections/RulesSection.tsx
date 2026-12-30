import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Drawer,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
} from "@mui/material";
import CheckCircleOutlined from "@mui/icons-material/CheckCircleOutlined";
import Close from "@mui/icons-material/Close";
import Edit from "@mui/icons-material/Edit";
import History from "@mui/icons-material/History";

import type { Rule } from "../../../services/api/compliance.types";
import { complianceService } from "../../../services/modules/compliance";
import { getRowColor } from "../../const";
import ApproveDialog from "../ApproveDialog";
import { useComplianceCtx } from "../ComplianceContext";
import { countDrafts, humanize } from "../logic";
import { useRules } from "../queries";
import { useToast } from "../Toast";
import { Card, FormDialog, QueryView, StatusBadge, errorText } from "../UI";

export default function RulesSection() {
  const { canManage } = useComplianceCtx();
  const rules = useRules();
  const [editing, setEditing] = useState<Rule | null>(null);
  const [approving, setApproving] = useState<Rule | null>(null);
  const [historyFor, setHistoryFor] = useState<Rule | null>(null);
  const drafts = countDrafts(rules.data ?? []);

  return (
    <Card
      title="Statutory rules"
      subtitle="Working hours, overtime, wage and contribution limits. Editing a rule returns it to draft until it is approved again."
      right={drafts > 0 ? <span className="text-[11px] font-semibold text-amber-700">{drafts} awaiting approval</span> : null}
    >
      <QueryView
        query={rules}
        isEmpty={(d) => d.length === 0}
        emptyTitle="No rules for this state and establishment type."
      >
        {(rows) => (
          <TableContainer className="border border-gray-200 rounded-md h-[calc(100vh-250px)]">
            <Table size="small">
              <TableHead>
                <TableRow>
                  {["S No","Rule", "Value", "Status", "Effective from", "Legal reference", ""].map((h) => (
                    <TableCell key={h} className="!text-[11px] !font-semibold !text-gray-600">
                      {h}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r, i) => (
                  <TableRow key={r.id} sx={getRowColor(i)}>
                    <TableCell>{i+1}</TableCell>
                    <TableCell className="!py-1.5">
                      <div className="text-[12px] font-medium text-gray-800">{humanize(r.ruleKey)}</div>
                      {r.description && <div className="text-[10px] text-gray-500 max-w-[360px]">{r.description}</div>}
                    </TableCell>
                    <TableCell className="!text-[12px] !font-semibold tabular-nums whitespace-nowrap">
                      {r.value} <span className="text-[10px] font-normal text-gray-500">{r.unit}</span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                    <TableCell className="!text-[11px]">{r.effectiveFrom ?? "-"}</TableCell>
                    <TableCell className="!text-[11px] !text-gray-600">{r.legalReference ?? "-"}</TableCell>
                    <TableCell align="right" className="whitespace-nowrap">
                      {canManage && (
                        <>
                          <Tooltip title="Edit value">
                            <IconButton size="small" aria-label={`Edit ${r.ruleKey}`} onClick={() => setEditing(r)}>
                              <Edit className="!w-3.5 !h-4 !text-blue-600" />
                            </IconButton>
                          </Tooltip>
                          {r.status === "DRAFT" && (
                            <Tooltip title="Approve">
                              <IconButton size="small" aria-label={`Approve ${r.ruleKey}`} onClick={() => setApproving(r)}>
                                <CheckCircleOutlined className="!w-4 !h-4 !text-emerald-600" />
                              </IconButton>
                            </Tooltip>
                          )}
                        </>
                      )}
                      <Tooltip title="Change history">
                        <IconButton size="small" aria-label={`History of ${r.ruleKey}`} onClick={() => setHistoryFor(r)}>
                          <History className="!w-4 !h-4 text-primary" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </QueryView>

      {editing && <EditRuleDialog rule={editing} onClose={() => setEditing(null)} />}
      {approving && (
        <ApproveDialog
          title={`Approve ${humanize(approving.ruleKey)}`}
          summary={
            <>
              Value <strong>{approving.value} {approving.unit}</strong>
              {approving.legalReference ? ` (${approving.legalReference})` : ""}
            </>
          }
          approve={(payload) => complianceService.approveRule(approving.id, payload)}
          onClose={() => setApproving(null)}
        />
      )}
      {historyFor && <HistoryDrawer rule={historyFor} onClose={() => setHistoryFor(null)} />}
    </Card>
  );
}

function EditRuleDialog({ rule, onClose }: { rule: Rule; onClose: () => void }) {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [value, setValue] = useState(String(rule.value));
  const [note, setNote] = useState("");

  const save = useMutation({
    mutationFn: () => complianceService.updateRule(rule.id, { value: Number(value), note: note.trim() || undefined }),
    onSuccess: () => {
      notify("Saved as draft. It needs approval.", "success");
      qc.invalidateQueries({ queryKey: ["compliance"] });
      onClose();
    },
    onError: (e) => notify(errorText(e), "error"),
  });

  return (
    <FormDialog
      title={`Edit ${humanize(rule.ruleKey)}`}
      onClose={onClose}
      onSubmit={() => save.mutate()}
      submitLabel="Save as draft"
      disabled={value.trim() === "" || !Number.isFinite(Number(value)) || save.isPending}
    >
      <TextField
        label={rule.unit ? `Value (${rule.unit})` : "Value"}
        type="number"
        size="small"
        fullWidth
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <TextField label="Why is it changing?" size="small" fullWidth value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}

function HistoryDrawer({ rule, onClose }: { rule: Rule; onClose: () => void }) {
  const history = useQuery({
    queryKey: ["compliance", "rule-history", rule.id],
    queryFn: () => complianceService.getRuleHistory(rule.id),
  });

  return (
    <Drawer anchor="right" open onClose={onClose}>
      <div className="w-[340px] max-w-full p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[13px] font-semibold">History: {humanize(rule.ruleKey)}</h3>
          <IconButton size="small" aria-label="Close" onClick={onClose}>
            <Close className="!w-4 !h-4" />
          </IconButton>
        </div>
        <QueryView query={history} isEmpty={(d) => d.length === 0} emptyTitle="No changes recorded.">
          {(entries) => (
            <ol className="space-y-3">
              {entries.map((h) => (
                <li key={h.id} className="border-l-2 border-gray-200 pl-3 text-[12px]">
                  <div className="text-[10px] text-gray-500">
                    {h.changedAt ? new Date(h.changedAt).toLocaleString("en-IN") : "-"} · {h.changedBy ?? "-"}
                  </div>
                  <div>
                    {h.action ? `${humanize(h.action)}: ` : ""}
                    {h.oldValue ?? "-"} → <strong>{h.newValue ?? "-"}</strong>
                  </div>
                  <div className="text-[10px] text-gray-500">
                    {h.oldStatus ?? "-"} → {h.newStatus ?? "-"}
                    {h.note ? ` · ${h.note}` : ""}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </QueryView>
      </div>
    </Drawer>
  );
}
