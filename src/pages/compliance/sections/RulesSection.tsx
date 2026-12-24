import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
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
  Typography,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import HistoryIcon from "@mui/icons-material/History";

import { useComplianceCtx } from "../ComplianceContext";
import { Card, Empty, ErrorBox } from "../UI";
import { useToast } from "../Toast";
import type { Rule, RuleStatus } from "../../../services/api/compliance.types";
import { complianceService } from "../../../services/modules/compliance";
import { CheckCircleOutlined, Close } from "@mui/icons-material";
import { getRowColor } from "../../const";
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";

/* ------------------------------------------------------------
 * Status chip styling (matches the BonusEntry pattern)
 * ------------------------------------------------------------ */
const STATUS_STYLE: Record<
  RuleStatus,
  { bg: string; fg: string }
> = {
  APPROVED: { bg: "#dcfce7", fg: "#166534" },
  DRAFT: { bg: "#fef3c7", fg: "#92400e" },
  EXPIRED: { bg: "#f1f5f9", fg: "#475569" },
};

export default function RulesSection({ isAdmin }: { isAdmin: boolean }) {
  const { state, establishmentType } = useComplianceCtx();
  const qc = useQueryClient();
  const { notify } = useToast();

  const [editing, setEditing] = useState<Rule | null>(null);
  const [editValue, setEditValue] = useState("");
  const [editNote, setEditNote] = useState("");
  const [approving, setApproving] = useState<Rule | null>(null);
  const [effFrom, setEffFrom] = useState("");
  const [histFor, setHistFor] = useState<Rule | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const rules = useQuery({
    queryKey: ["compliance-rules", state, establishmentType],
    queryFn: () =>
      complianceService.getRules({ state, establishmentType }),
  });

  const rows = rules.data ?? [];

  /* ---------------- selection helpers ---------------- */
  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const toggleSelectAll = () =>
    setSelectedIds((prev) =>
      prev.size === rows.length ? new Set() : new Set(rows.map((r) => r.id)),
    );

  const allSelected = rows.length > 0 && selectedIds.size === rows.length;

  /* ---------------- mutations ---------------- */
  const updateMut = useMutation({
    mutationFn: () =>
      complianceService.updateRule(editing!.id, {
        value: Number(editValue),
        note: editNote,
      }),
    onSuccess: () => {
      notify("Saved as DRAFT — approval required", "success");
      qc.invalidateQueries({ queryKey: ["compliance-rules"] });
      setEditing(null);
    },
    onError: (e: any) => notify(e?.message ?? "Save failed", "error"),
  });

  const approveMut = useMutation({
    mutationFn: () =>
      complianceService.approveRule(approving!.id, {
        effectiveFrom: effFrom,
        note: editNote,
      }),
    onSuccess: () => {
      notify("Rule approved", "success");
      qc.invalidateQueries({ queryKey: ["compliance-rules"] });
      setApproving(null);
      setEffFrom("");
      setEditNote("");
    },
    onError: (e: any) => notify(e?.message ?? "Approve failed", "error"),
  });

  const history = useQuery({
    queryKey: ["rule-history", histFor?.id],
    queryFn: () => complianceService.getRuleHistory(histFor!.id),
    enabled: !!histFor,
  });

  const selectedCount = selectedIds.size;

  return (
    <Card
      title="Rules & sign-off"
      className="!rounded-md"
      right={
        <Box className="flex items-center gap-2">
          {selectedCount > 0 && (
            <Chip
              size="small"
              label={`${selectedCount} selected`}
              className="!text-[10px] !h-5"
              onDelete={() => setSelectedIds(new Set())}
            />
          )}
          <span className="text-[11px] text-slate-500">
            {state} / {establishmentType}
          </span>
        </Box>
      }
    >
      {rules.isLoading ? (
        <Empty>Loading…</Empty>
      ) : rules.error ? (
        <ErrorBox message={(rules.error as Error).message} />
      ) : rows.length === 0 ? (
        <Empty>No rules seeded.</Empty>
      ) : (
        <TableContainer
          className="!rounded-md border border-gray-200"
          sx={{ maxHeight: "calc(100vh - 260px)" }}
        >
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox" sx={{ width: 32 }}>
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                  />
                </TableCell>
                <TableCell className="!text-[11px] !font-semibold !text-gray-600">
                  Rule
                </TableCell>
                <TableCell className="!text-[11px] !font-semibold !text-gray-600">
                  Value
                </TableCell>
                <TableCell className="!text-[11px] !font-semibold !text-gray-600">
                  Status
                </TableCell>
                <TableCell className="!text-[11px] !font-semibold !text-gray-600">
                  Effective
                </TableCell>
                <TableCell align="right" sx={{ width: 110 }} />
              </TableRow>
            </TableHead>

            <TableBody>
              {rows.map((r, i) => {
                const isSelected = selectedIds.has(r.id);
                const st = STATUS_STYLE[r.status] ?? STATUS_STYLE.EXPIRED;
                return (
                  <TableRow
                    key={r.id}
                    selected={isSelected}
                    sx={getRowColor(i)}
                  >
                    <TableCell padding="checkbox" className="!px-2 !py-0.5">
                      <input
                        type="checkbox"
                        aria-label={`Select ${r.ruleKey}`}
                        checked={isSelected}
                        onChange={() => toggleSelect(r.id)}
                      />
                    </TableCell>

                    {/* Rule */}
                    <TableCell className="!py-1">
                      <Box className="min-w-0 leading-tight">
                        <div className="text-[12px] font-medium text-gray-800 truncate max-w-[220px]">
                          {r.ruleKey}
                        </div>
                        {r.description && (
                          <div className="text-[9px] text-gray-500 truncate max-w-[220px]">
                            {r.description}
                          </div>
                        )}
                      </Box>
                    </TableCell>

                    {/* Value */}
                    <TableCell className="!py-1 !text-[12px] !font-semibold !text-gray-800 tabular-nums">
                      {r.value}
                      {r.unit ? (
                        <span className="text-[10px] font-normal text-slate-400">
                          {" "}
                          {r.unit}
                        </span>
                      ) : null}
                    </TableCell>

                    {/* Status */}
                    <TableCell className="!py-1">
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wide"
                        style={{ background: st.bg, color: st.fg }}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ background: st.fg }}
                        />
                        {r.status}
                      </span>
                    </TableCell>

                    {/* Effective */}
                    <TableCell className="!py-1 !text-[11px] !text-gray-600">
                      {r.effectiveFrom ?? "—"}
                    </TableCell>

                    {/* Actions */}
                    <TableCell align="right" className="!py-1 !pr-1.5">
                      <Box className="flex items-center justify-end gap-1">
                        <Tooltip title="Edit">
                          <span>
                            <IconButton
                              size="small"
                              disabled={!isAdmin}
                              onClick={() => {
                                setEditing(r);
                                setEditValue(String(r.value));
                                setEditNote("");
                              }}
                              className="!p-0.5"
                              sx={{ "& svg": { fontSize: 15 } }}
                            >
                              <EditIcon className="!w-3.5 !text-blue-500" />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title="Approve">
                          <span>
                            <IconButton
                              size="small"
                              disabled={!isAdmin}
                              onClick={() => {
                                setApproving(r);
                                setEffFrom("");
                                setEditNote("");
                              }}
                              className="!p-0.5"
                              sx={{ "& svg": { fontSize: 15 } }}
                            >
                              <CheckCircleOutlined className="!w-3.5 !text-emerald-600" />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title="History">
                          <IconButton
                            size="small"
                            onClick={() => setHistFor(r)}
                            className="!p-0.5"
                            sx={{ "& svg": { fontSize: 15 } }}
                          >
                            <HistoryIcon className="!w-3.5 !text-slate-500" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* ---------------- Edit dialog ---------------- */}
      <Dialog
        open={!!editing}
        onClose={() => setEditing(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle className="!text-[12px] flex items-center justify-between !p-2 !font-semibold !border-b !border-gray-200">
          <div>Edit {editing?.ruleKey}</div>
          <IconButton className="!p-2" onClick={() => setEditing(null)}>
            <Close className="!w-4 text-gray-800" />
          </IconButton>
        </DialogTitle>
        <DialogContent className="!pt-4 !mt-2 !space-y-3">
          <TextField
            label="Value"
            type="number"
            fullWidth
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
          // InputProps={{ className: "!text-[12px]" }}
          />
          <TextField
            label="Note"
            fullWidth
            value={editNote}
            onChange={(e) => setEditNote(e.target.value)}
          // InputProps={{ className: "!text-[12px]" }}
          />
        </DialogContent>
        <DialogActions className="!border-t !border-gray-200">
          <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200" onClick={() => setEditing(null)}>
            Cancel
          </Button>
          <Button
            size="small"
            variant="contained"
            className="!bg-primary"
            onClick={() => updateMut.mutate()}
            disabled={updateMut.isPending || editValue === ""}
          >
            Save (→ DRAFT)
          </Button>
        </DialogActions>
      </Dialog>

      {/* ---------------- Approve dialog ---------------- */}
      <Dialog
        open={!!approving}
        onClose={() => setApproving(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle className="!text-[12px] flex items-center justify-between !p-2 !font-semibold !border-b !border-gray-200">
          <div> Approve {approving?.ruleKey} = {approving?.value}</div>
          <IconButton className="!p-2" onClick={() => setApproving(null)}>
            <Close className="!w-4 text-gray-800" />
          </IconButton>
        </DialogTitle>
        <DialogContent className="!pt-2 !space-y-3">
          <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
            <DatePicker
              label="Effective From"
              format="DD/MM/YYYY"
              value={effFrom ? dayjs(effFrom) : null}
              onChange={(v) => setEffFrom(v ? dayjs(v).format('YYYY-MM-DD') : "")}
              slotProps={{ textField: { fullWidth: true, required: true } }}
            />
            {/* <LocalizationProvider dateAdapter={AdapterDayjs}>
            <DatePicker
              label="Effective from"
              value={effFrom ? dayjs(effFrom) : ""}
              onChange={(v) => setEffFrom(v)}
              slotProps={{ textField: { size: "small", fullWidth: true } }} */}
            {/* /> */}
          </LocalizationProvider>
          <TextField
            label="Note"
            size="small"
            fullWidth
            value={editNote}
            onChange={(e) => setEditNote(e.target.value)}
          // InputProps={{ className: "!text-[12px]" }}
          />
        </DialogContent>
        <DialogActions className="!border-t !border-gray-200">
          <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200" onClick={() => setApproving(null)}>
            Cancel
          </Button>
          <Button
            size="small"
            variant="contained"
            color="success"
            onClick={() => approveMut.mutate()}
            disabled={!effFrom || approveMut.isPending}
          >
            Approve
          </Button>
        </DialogActions>
      </Dialog>

      {/* ---------------- History drawer ---------------- */}
      <Drawer
        anchor="right"
        open={!!histFor}
        onClose={() => setHistFor(null)}
      // PaperProps={{ className: "!w-full !max-w-md" }}
      >
        <Box className="p-4 overflow-auto h-full">
          <Typography className="!text-[12px] !font-semibold !mb-3">
            History — {histFor?.ruleKey}
          </Typography>

          {history.isLoading ? (
            <Empty>Loading…</Empty>
          ) : !history.data?.length ? (
            <Empty>No changes.</Empty>
          ) : (
            <ol className="space-y-3">
              {history.data.map((h) => (
                <li
                  key={h.id}
                  className="text-[12px] border-l-2 border-slate-200 pl-3"
                >
                  <div className="text-[10px] text-slate-500">
                    {h.changedAt
                      ? new Date(h.changedAt).toLocaleString()
                      : "—"}{" "}
                    · {h.changedBy ?? "—"}
                  </div>
                  <div className="text-[12px]">
                    {h.oldValue ?? "—"} →{" "}
                    <strong>{h.newValue ?? "—"}</strong>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {h.oldStatus} → {h.newStatus}
                    {h.note ? ` · ${h.note}` : ""}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Box>
      </Drawer>
    </Card>
  );
}