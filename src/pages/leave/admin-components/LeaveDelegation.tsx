import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Autocomplete, Box, Button, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, IconButton,
  Paper, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import { Delete } from "@mui/icons-material";
import dayjs from "dayjs";

import {
  leaveDelegationService,
  type LeaveDelegation,
} from "../../../services/modules/leaveDelegation";
import { employeeService } from "../../../services/modules/employees";
import { useAuth } from "../../../auth/authContext";
import { useUI } from "../../../context/Snackbar";
import { getRowColor } from "../../const";
import { formatDate } from "../../leave/leaveFormatters";
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { useAccess } from "../../../hooks/useAccess";

interface Option { id: string; label: string; code?: string; }

const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  ACTIVE: { bg: "#dcfce7", fg: "#166534" },
  EXPIRED: { bg: "#f3f4f6", fg: "#374151" },
  REVOKED: { bg: "#fee2e2", fg: "#991b1b" },
};

export default function LeaveDelegationPage() {
  const { can } = useAccess();
  const { session } = useAuth();
  const { showSnackbar } = useUI();

  const [rows, setRows] = useState<LeaveDelegation[]>([]);
  const [loading, setLoading] = useState(false);

  const [employees, setEmployees] = useState<Option[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    delegatorEmployeeId: "",
    delegateEmployeeId: "",
    fromDate: dayjs().format("YYYY-MM-DD"),
    toDate: dayjs().add(7, "day").format("YYYY-MM-DD"),
    reason: "",
  });

  const [revokeId, setRevokeId] = useState<string | null>(null);

  useEffect(() => {
    employeeService
      .getEmployees({ includeActive: true, branch: session?.branchId || undefined })
      .then((res: any) => {
        const list = res?.data?.content || res?.data || res || [];
        setEmployees(
          Array.isArray(list)
            ? list.map((e: any) => ({ id: e.id, label: e.name, code: e.employeeId }))
            : [],
        );
      })
      .catch(() => { });
  }, [session?.branchId]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res: any = await leaveDelegationService.getAll();
      const payload = res?.data ?? res;
      const list = Array.isArray(payload) ? payload : payload?.data ?? [];
      setRows(list);
    } catch (err: any) {
      showSnackbar(err?.message || "Failed to load delegations", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleCreate = async () => {
    if (!form.delegatorEmployeeId)
      return showSnackbar("Select delegator", "warning");
    if (!form.delegateEmployeeId)
      return showSnackbar("Select delegate", "warning");
    if (!form.fromDate || !form.toDate)
      return showSnackbar("Select date range", "warning");
    if (dayjs(form.toDate).isBefore(dayjs(form.fromDate)))
      return showSnackbar("To date must be after from date", "warning");
    if (!form.reason.trim())
      return showSnackbar("Reason is required", "warning");

    try {
      setSubmitting(true);
      await leaveDelegationService.create(form);
      showSnackbar("Delegation created", "success");
      setCreateOpen(false);
      await fetchData();
    } catch (err: any) {
      showSnackbar(err?.message || "Failed to create delegation", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (id: string) => {
    if (!window.confirm("Revoke this delegation?")) return;
    try {
      setRevokeId(id);
      await leaveDelegationService.revoke(id);
      showSnackbar("Delegation revoked", "success");
      await fetchData();
    } catch (err: any) {
      showSnackbar(err?.message || "Failed to revoke delegation", "error");
    } finally {
      setRevokeId(null);
    }
  };

  const stats = useMemo(() => {
    const active = rows.filter((r) => r.status === "ACTIVE").length;
    return { total: rows.length, active };
  }, [rows]);

  return (
    <Box className="p-1.5">
      <div className="mb-4">
        <div className="!font-bold !text-gray-800 text-[12px]">Leave Delegation</div>
        <div className="text-gray-500 text-[12px]">
          Let another employee approve leave on your behalf for a date range.
        </div>
      </div>

      <Paper variant="outlined" className="!rounded-md mb-1.5 px-2 py-1.5 !bg-white">
        <div className="flex items-center justify-between">
          <Stack direction="row" spacing={0.5}>
            <MiniStat label="Total" value={String(stats.total)} />
            <MiniStat label="Active" value={String(stats.active)} tone="green" />
          </Stack>
          {can("leave-delegation", "NEW") && (
            <Button
              variant="contained"
              size="small"
              startIcon={<AddIcon fontSize="small" />}
              onClick={() => setCreateOpen(true)}
              className="!text-[11px] !h-7 !min-w-0 !px-2 !bg-primary"
            >
              New Delegation
            </Button>
          )}
        </div>
      </Paper>

      <TableContainer
        className="!rounded-md !border !border-gray-200"
        sx={{ maxHeight: "calc(100vh - 160px)" }}
      >
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell className="!font-bold">Delegator</TableCell>
              <TableCell className="!font-bold">Delegate</TableCell>
              <TableCell className="!font-bold">From</TableCell>
              <TableCell className="!font-bold">To</TableCell>
              <TableCell className="!font-bold">Reason</TableCell>
              <TableCell className="!font-bold">Status</TableCell>
              <TableCell align="right" sx={{ width: 64 }} />
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} align="center" className="!py-8">
                  <CircularProgress size={18} />
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center" className="!py-8">
                  <Typography className="!text-[12px] !text-gray-500 py-6">
                    No delegations found
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              rows.map((r, i) => {
                const st = STATUS_STYLE[r.status] ?? { bg: "#f3f4f6", fg: "#374151" };
                return (
                  <TableRow key={r.id} sx={getRowColor(i)}>
                    <TableCell className="!text-[11px] !text-gray-800 font-medium">
                      {r.delegatorName}
                    </TableCell>
                    <TableCell className="!text-[11px] !text-gray-800 font-medium">
                      {r.delegateName}
                    </TableCell>
                    <TableCell className="!text-[11px] !text-gray-600">
                      {formatDate(r.fromDate)}
                    </TableCell>
                    <TableCell className="!text-[11px] !text-gray-600">
                      {formatDate(r.toDate)}
                    </TableCell>
                    <TableCell className="!text-[11px] !text-gray-600 max-w-[220px] truncate">
                      {r.reason || "—"}
                    </TableCell>
                    <TableCell>
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase"
                        style={{ background: st.bg, color: st.fg }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: st.fg }} />
                        {r.status}
                      </span>
                    </TableCell>
                    <TableCell align="right">
                      {can("leave-delegation", "DELETE") && (
                        <Tooltip title="Revoke">
                          <span>
                            <IconButton
                              size="small"
                              color="error"
                              disabled={revokeId === r.id}
                              onClick={() => handleRevoke(r.id)}
                              className="!p-0.5"
                              sx={{ "& svg": { fontSize: 15 } }}
                            >
                              <Delete className="!w-3.5" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Create Dialog */}
      <Dialog open={createOpen} onClose={() => !submitting && setCreateOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle className="!py-2 !px-3 !border-b border-gray-200">
          <Box className="flex items-center justify-between">
            <span className="text-[12px] text-gray-800">New Leave Delegation</span>
            <IconButton size="small" onClick={() => !submitting && setCreateOpen(false)}>
              <CloseIcon fontSize="small" className="text-gray-800 !w-4" />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent className="!px-2 !py-4">
          <Stack spacing={2.5}>
            <Autocomplete
              options={employees}
              getOptionLabel={(o) => o.label}
              value={employees.find((e) => e.id === form.delegatorEmployeeId) ?? null}
              onChange={(_, v) => setForm((p) => ({ ...p, delegatorEmployeeId: v?.id ?? "" }))}
              renderInput={(p) => <TextField {...p} label="Delegator (you)" placeholder="Select" />}
            />
            <Autocomplete
              options={employees.filter((e) => e.id !== form.delegatorEmployeeId)}
              getOptionLabel={(o) => o.label}
              value={employees.find((e) => e.id === form.delegateEmployeeId) ?? null}
              onChange={(_, v) => setForm((p) => ({ ...p, delegateEmployeeId: v?.id ?? "" }))}
              renderInput={(p) => <TextField {...p} label="Delegate (approver)" placeholder="Select" />}
            />
            <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
              <Stack direction="row" spacing={1}>
                <DatePicker
                  label="From"
                  format="DD/MM/YYYY"
                  value={form.fromDate ? dayjs(form.fromDate) : null}
                  onChange={(value) =>
                    setForm((p) => ({
                      ...p,
                      fromDate: value ? dayjs(value).format("YYYY-MM-DD") : "",
                    }))
                  }
                  slotProps={{ textField: { fullWidth: true } }}
                />
                <DatePicker
                  label="To"
                  format="DD/MM/YYYY"
                  value={form.toDate ? dayjs(form.toDate) : null}
                  minDate={form.fromDate ? dayjs(form.fromDate) : undefined}
                  onChange={(value) =>
                    setForm((p) => ({
                      ...p,
                      toDate: value ? dayjs(value).format("YYYY-MM-DD") : "",
                    }))
                  }
                  slotProps={{ textField: { fullWidth: true } }}
                />
              </Stack>
            </LocalizationProvider>
            <TextField
              label="Reason"
              multiline
              minRows={2}
              value={form.reason}
              onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions className="!border-t !border-gray-200">
          <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200" onClick={() => setCreateOpen(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button size="small" variant="contained" onClick={handleCreate} disabled={submitting} className="!bg-primary">
            {submitting ? "Creating..." : "Create"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function MiniStat({ label, value, tone = "gray" }: { label: string; value: string; tone?: "gray" | "green" }) {
  const map = { gray: "text-gray-600", green: "text-green-700" } as const;
  return (
    <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-gray-50 border border-gray-200">
      <span className="text-[10px] uppercase text-gray-400 font-semibold">{label}</span>
      <span className={`text-[12px] font-semibold tabular-nums ${map[tone]}`}>{value}</span>
    </div>
  );
}