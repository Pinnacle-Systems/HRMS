import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert, Autocomplete, Avatar, Box, Button, CircularProgress,
  Dialog, DialogActions, DialogContent, DialogTitle, Divider,
  FormControl, FormControlLabel, IconButton, InputAdornment, InputLabel,
  MenuItem, Paper, Radio, RadioGroup, Select, Stack, Table,
  TableBody, TableCell, TableContainer, TableHead, TableRow, TextField,
  Tooltip, Typography,
} from "@mui/material";

import AddIcon from "@mui/icons-material/Add";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import CloseIcon from "@mui/icons-material/Close";
import {
  bonusService, type BonusEntry, type BonusType,
  type CreateBonusRequest, type SkippedBonusEntry, type UpdateBonusRequest,
} from "../../../services/modules/payroll-services/bonus";
import { departmentService } from "../../../services/modules/department";
import { employeeService } from "../../../services/modules/employees";
import { useAuth } from "../../../auth/authContext";
import { Delete, Edit } from "@mui/icons-material";
import { getRowColor } from "../../const";
import { useUI } from "../../../context/Snackbar";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const STATUS_OPTIONS = [
  { value: "", label: "All" },
  { value: "DRAFT", label: "Draft" },
  { value: "APPROVED", label: "Approved" },
  { value: "PAID", label: "Paid" },
];

const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  DRAFT: { bg: "#fef3c7", fg: "#92400e" },
  APPROVED: { bg: "#e0f2fe", fg: "#075985" },
  PAID: { bg: "#dcfce7", fg: "#166534" },
};

const fmt = (v: number | null | undefined) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 0,
  }).format(Number(v ?? 0));

const now = new Date();
const DEFAULT_YEAR = now.getFullYear();
const DEFAULT_MONTH = now.getMonth() + 1;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface LookupOption { id: string; label: string; code?: string; }

interface CreateFormState {
  year: number; month: number; bonusTypeId: string;
  targetMode: "employees" | "department" | "all";
  employeeIds: string[]; departmentId: string;
  mode: string; value: number; remarks: string;
}

const emptyCreateForm = (): CreateFormState => ({
  year: DEFAULT_YEAR, month: DEFAULT_MONTH, bonusTypeId: "",
  targetMode: "employees", employeeIds: [], departmentId: "",
  mode: "FLAT", value: 0, remarks: "",
});

interface EditFormState {
  amount: number; tdsAmount: number; pfAmount: number; remarks: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function BonusEntryPage() {
  const { session } = useAuth();
  const { showSnackbar, showConfirmDialog, showSpinner, hideSpinner } = useUI();

  const [year, setYear] = useState(DEFAULT_YEAR);
  const [month, setMonth] = useState(DEFAULT_MONTH);
  const [statusFilter, setStatusFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");

  const [entries, setEntries] = useState<BonusEntry[]>([]);
  const [count, setCount] = useState(0);
  const [totalAmount, setTotalAmount] = useState(0);
  const [totalTds, setTotalTds] = useState(0);
  const [bonusTypes, setBonusTypes] = useState<BonusType[]>([]);
  // const [loading, setLoading] = useState(false);
  const [typesLoading, setTypesLoading] = useState(false);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<CreateFormState>(emptyCreateForm);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [skippedResult, setSkippedResult] = useState<SkippedBonusEntry[]>([]);

  const [editOpen, setEditOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<BonusEntry | null>(null);
  const [editForm, setEditForm] = useState<EditFormState>({
    amount: 0, tdsAmount: 0, pfAmount: 0, remarks: "",
  });
  const [editSubmitting, setEditSubmitting] = useState(false);

  const [approveSubmitting, setApproveSubmitting] = useState(false);
  const [deleteSubmitting, setDeleteSubmitting] = useState<string | null>(null);

  const [departments, setDepartments] = useState<LookupOption[]>([]);
  const [employees, setEmployees] = useState<LookupOption[]>([]);

  useEffect(() => {
    Promise.all([
      departmentService.getActiveDepartments(),
      employeeService.getEmployees({
        includeActive: true,
        branch: session?.branchId || undefined,
      }),
    ])
      .then(([depRes, empRes]: any[]) => {
        const depList = depRes?.data?.content || depRes?.data || [];
        const empList = empRes?.data?.content || empRes?.data || empRes || [];
        setDepartments(
          Array.isArray(depList)
            ? depList.map((d: any) => ({
              id: d.id,
              label: d.name ?? d.departmentName ?? d.label ?? "Department",
              code: d.code,
            }))
            : [],
        );
        setEmployees(
          Array.isArray(empList)
            ? empList.map((e: any) => ({
              id: e.id,
              label:
                e.fullName ??
                `${e.firstName ?? ""} ${e.lastName ?? ""}`.trim() ??
                e.name ?? "Employee",
              code: e.employeeCode ?? e.code,
            }))
            : [],
        );
      })
      .catch(() => { });
  }, [session?.branchId]);


  const fetchBonuses = useCallback(async () => {
    try {
      showSpinner();
      const res: any = await bonusService.getBonuses({
        year, month,
        status: statusFilter || undefined,
        departmentId: departmentFilter || undefined,
      });
      const payload = res?.data ?? res;
      setEntries(payload?.entries ?? []);
      setCount(payload?.count ?? 0);
      setTotalAmount(payload?.totalAmount ?? 0);
      setTotalTds(payload?.totalTds ?? 0);
      setSelectedIds(new Set());
    } catch (err: any) {
      (err?.message || "Failed to load bonus entries", "error");
    } finally {
      hideSpinner();
    }
  }, [year, month, statusFilter, departmentFilter]);

  const fetchBonusTypes = useCallback(async () => {
    try {
      setTypesLoading(true);
      const res: any = await bonusService.getBonusTypes();
      const payload = res?.data ?? res;
      setBonusTypes(Array.isArray(payload) ? payload : []);
    } catch (err: any) {
      showSnackbar(err?.message || "Failed to load bonus types", "error");
    } finally {
      setTypesLoading(false);
    }
  }, []);

  useEffect(() => { fetchBonuses(); }, [fetchBonuses]);
  useEffect(() => { fetchBonusTypes(); }, [fetchBonusTypes]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelectedIds((prev) =>
      prev.size === entries.length
        ? new Set()
        : new Set(entries.map((e) => e.id)),
    );
  };

  const selectedEntries = useMemo(
    () => entries.filter((e) => selectedIds.has(e.id)),
    [entries, selectedIds],
  );
  const allSelectedAreDraft =
    selectedEntries.length > 0 &&
    selectedEntries.every((e) => e.status === "DRAFT");

  const openCreateDialog = () => {
    setCreateForm(emptyCreateForm());
    setSkippedResult([]);
    setCreateOpen(true);
  };

  const updateCreateForm = <K extends keyof CreateFormState>(
    key: K,
    value: CreateFormState[K],
  ) => setCreateForm((prev) => ({ ...prev, [key]: value }));

  const handleCreateSubmit = async () => {
    if (!createForm.bonusTypeId) return showSnackbar("Select a bonus type", "warning");
    if (createForm.targetMode === "employees" && createForm.employeeIds.length === 0)
      return showSnackbar("Select at least one employee", "warning");
    if (createForm.targetMode === "department" && !createForm.departmentId)
      return showSnackbar("Select a department", "warning");
    if (!createForm.value || createForm.value <= 0)
      return showSnackbar("Enter a value greater than 0", "warning");

    const payload: CreateBonusRequest = {
      year: createForm.year,
      month: createForm.month,
      bonusTypeId: createForm.bonusTypeId,
      mode: createForm.mode,
      value: createForm.value,
      remarks: createForm.remarks || undefined,
      employeeIds: createForm.targetMode === "employees" ? createForm.employeeIds : undefined,
      departmentId: createForm.targetMode === "department" ? createForm.departmentId : undefined,
      allEmployees: createForm.targetMode === "all",
    };

    try {
      setCreateSubmitting(true);
      const res: any = await bonusService.createBonus(payload);
      const payloadRes = res?.data ?? res;
      const doneCount = payloadRes?.done?.length ?? 0;
      const skipped: SkippedBonusEntry[] = payloadRes?.skipped ?? [];
      setSkippedResult(skipped);
      showSnackbar(
        `${doneCount} created${skipped.length ? `, ${skipped.length} skipped` : ""}`,
        skipped.length ? "warning" : "success",
      );
      if (skipped.length === 0) setCreateOpen(false);
      await fetchBonuses();
    } catch (err: any) {
      showSnackbar(err?.message || "Failed to create bonus entries", "error");
    } finally {
      setCreateSubmitting(false);
    }
  };

  const openEditDialog = (entry: BonusEntry) => {
    setEditTarget(entry);
    setEditForm({
      amount: entry.amount,
      tdsAmount: entry.tdsAmount,
      pfAmount: 0,
      remarks: entry.remarks ?? "",
    });
    setEditOpen(true);
  };

  const handleEditSubmit = async () => {
    if (!editTarget) return;
    const payload: UpdateBonusRequest = {
      amount: editForm.amount,
      tdsAmount: editForm.tdsAmount,
      pfAmount: editForm.pfAmount,
      remarks: editForm.remarks,
    };
    try {
      setEditSubmitting(true);
      await bonusService.updateBonus(editTarget.id, payload);
      showSnackbar("Bonus entry updated", "success");
      setEditOpen(false);
      setEditTarget(null);
      await fetchBonuses();
    } catch (err: any) {
      showSnackbar(err?.message || "Failed to update bonus entry", "error");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleApproveSelected = async () => {
    if (selectedIds.size === 0) return showSnackbar("Select at least one draft", "warning");
    if (!allSelectedAreDraft) return showSnackbar("Only DRAFT entries can be approved", "warning");
    try {
      setApproveSubmitting(true);
      const res: any = await bonusService.approveBonuses({
        ids: Array.from(selectedIds),
      });
      const payloadRes = res?.data ?? res;
      const doneCount = payloadRes?.done?.length ?? 0;
      const skipped: SkippedBonusEntry[] = payloadRes?.skipped ?? [];
      if (skipped.length > 0) {
        setSkippedResult(skipped);
        showSnackbar(`${doneCount} approved, ${skipped.length} skipped`, "warning");
      } else {
        showSnackbar(`${doneCount} approved`, "success");
      }
      await fetchBonuses();
    } catch (err: any) {
      showSnackbar(err?.message || "Failed to approve", "error");
    } finally {
      setApproveSubmitting(false);
    }
  };

  const handleDelete = async (entry: BonusEntry) => {
    if (entry.status === "PAID") return showSnackbar("Paid entries cannot be cancelled", "warning");
    // if (!window.confirm(`Cancel bonus entry for ${entry.employeeName}?`)) return;
    showConfirmDialog({
      title: "Delete Bonus",
      message: `Remove bonus entry for ${entry.employeeName}?`,
      confirmText: "Delete",
      cancelText: "Cancel",
      variant: "danger",
      onConfirm: async () => {
        showSpinner();
        try {
          setDeleteSubmitting(entry.id);
          await bonusService.deleteBonus(entry.id);
          showSnackbar("Bonus entry cancelled", "success");
          await fetchBonuses();
        } catch (err: any) {
          showSnackbar(err?.message || "Failed to cancel", "error");
        } finally {
          setDeleteSubmitting(null);
          hideSpinner();
        }
      },
    });
  };

  const yearOptions = useMemo(() => {
    const b = DEFAULT_YEAR;
    return [b - 2, b - 1, b, b + 1];
  }, []);

  const avatarInitial = (name?: string) =>
    (name?.trim()?.charAt(0) || "?").toUpperCase();

  return (
    <Box>
      {/* Title */}
      <div className="mb-4">
        <div className="!font-bold !text-gray-800 !mr-2 text-[12px]">Bonus Entry</div>
        <div className="text-gray-500 text-[12px]">Create, approve and track one-off bonuses that are paid through the monthly payroll run.</div>
      </div>
      {/* ── Toolbar (filters + stats + actions all in one strip) ── */}
      <Paper
        variant="outlined"
        className="!rounded-md mb-1.5 px-2 py-1.5 border border-gray-200 grid gap-1.5 !bg-white"
      >
        <div className="flex items-center gap-3">
          {/* Filters */}
          <FormControl size="small" sx={{ minWidth: 76 }}>
            <Select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="!text-[12px] !h-7"
              sx={{ "& .MuiSelect-select": { py: "3px !important" } }}
            >
              {yearOptions.map((y) => (
                <MenuItem key={y} value={y} className="!text-[12px]">{y}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 78 }}>
            <Select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="!text-[12px] !h-7"
              sx={{ "& .MuiSelect-select": { py: "3px !important" } }}
            >
              {MONTHS.map((m, idx) => (
                <MenuItem key={m} value={idx + 1} className="!text-[12px]">{m}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 90 }}>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="!text-[12px] !h-7"
              displayEmpty
              sx={{ "& .MuiSelect-select": { py: "3px !important" } }}
            >
              {STATUS_OPTIONS.map((s) => (
                <MenuItem key={s.value} value={s.value} className="!text-[12px]">
                  {s.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 130 }}>
            <Select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="!text-[12px] !h-7"
              displayEmpty
              sx={{ "& .MuiSelect-select": { py: "3px !important" } }}
            >
              <MenuItem value="" className="!text-[12px]">All Depts</MenuItem>
              {departments.map((d) => (
                <MenuItem key={d.id} value={d.id} className="!text-[12px]">{d.label}</MenuItem>
              ))}
            </Select>
          </FormControl>

        </div>
        {/* <Box className="flex-1" /> */}

        <div className="flex items-center justify-between">
          {/* Inline stats */}
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <MiniStat label="Entries" value={String(count)} />
            <MiniStat label="Total" value={fmt(totalAmount)} tone="green" />
            <MiniStat label="TDS" value={fmt(totalTds)} tone="amber" />
          </Stack>

          <Divider orientation="vertical" flexItem className="!mx-1" />

          {/* Actions */}
          <div className="flex items-center gap-2">
            {/* <Tooltip title="Refresh">
            <span>
              <IconButton
                size="small"
                onClick={fetchBonuses}
                disabled={loading}
                className="!p-1"
              >
                <RefreshOutlinedIcon fontSize="small" className="text-blue-500"/>
              </IconButton>
            </span>
          </Tooltip> */}
            <Button
              variant="contained"
              size="small"
              startIcon={<AddIcon fontSize="small" />}
              onClick={openCreateDialog}
              className="!text-[12px] !h-7 !min-w-0 !px-2 !bg-primary"
            >
              Add
            </Button>
          </div>
        </div>
      </Paper>

      {/* ── Bulk strip ── */}
      {selectedIds.size > 0 && (
        <Box className="mb-1.5 flex items-center justify-between rounded-md bg-blue-50 border border-gray-200 px-2 py-1">
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Typography className="!text-[12px] !font-semibold !text-blue-700">
              {selectedIds.size} selected
            </Typography>
            {!allSelectedAreDraft && (
              <Typography className="!text-[10px] !text-amber-700">
                (non-draft included)
              </Typography>
            )}
          </Stack>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
            <Button
              size="small"
              variant="contained"
              color="success"
              startIcon={<CheckCircleOutlinedIcon fontSize="small" className="!w-4" />}
              disabled={approveSubmitting || !allSelectedAreDraft}
              onClick={handleApproveSelected}
              className="!text-[12px] !h-6 !px-2"
            >
              {approveSubmitting ? "..." : "Approve"}
            </Button>
            <Button
              size="small"
              variant="contained"
              color="error"
              startIcon={<CloseIcon fontSize="small" className="!w-4" />}
              onClick={() => setSelectedIds(new Set())}
              className="!text-[12px] !h-6 !px-2"
            >
              Clear
            </Button>
          </Stack>
        </Box>
      )}

      {/* ── Table ── */}
      <TableContainer
        className="!rounded-md border border-gray-200"
        sx={{ maxHeight: "calc(100vh - 130px)" }}
      >
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox" sx={{ width: 32 }}>
                <input
                  type="checkbox"
                  aria-label="Select all"
                  checked={entries.length > 0 && selectedIds.size === entries.length}
                  onChange={toggleSelectAll}
                />
              </TableCell>
              <TableCell>Employee</TableCell>
              <TableCell>Dept</TableCell>
              <TableCell>Type</TableCell>
              <TableCell align="right">Amount</TableCell>
              <TableCell align="right">TDS</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right" sx={{ width: 64 }} />
            </TableRow>
          </TableHead>

          <TableBody>
            { entries.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} align="center" className="!py-8">
                  <Typography className="!text-[12px] !text-gray-500 !py-6">
                    No bonus entries for {MONTHS[month - 1]} {year}
                  </Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<AddIcon fontSize="small" />}
                    onClick={openCreateDialog}
                    className="!text-[12px] !mb-4 !text-primary !border-primary"
                  >
                    Add bonus
                  </Button>
                </TableCell>
              </TableRow>
            ) : (
              entries.map((entry, j) => {
                const isSelected = selectedIds.has(entry.id);
                const isDraft = entry.status === "DRAFT";
                const st = STATUS_STYLE[entry.status];
                return (
                  <TableRow
                    key={entry.id}
                    selected={isSelected}
                    sx={getRowColor(j)}
                  >
                    <TableCell padding="checkbox" className="!px-2 !py-0.5">
                      <input
                        type="checkbox"
                        aria-label={`Select ${entry.employeeName}`}
                        checked={isSelected}
                        onChange={() => toggleSelect(entry.id)}
                      />
                    </TableCell>

                    {/* Employee: compact avatar + name/code */}
                    <TableCell >
                      <Box className="flex items-center gap-1.5 min-w-0">
                        <Avatar className="!w-6 !h-6 !text-[10px] !bg-blue-100 !text-blue-700 !font-semibold">
                          {avatarInitial(entry.employeeName)}
                        </Avatar>
                        <Box className="min-w-0 leading-tight">
                          <div className="text-[12px] font-medium text-gray-800 truncate max-w-[140px]">
                            {entry.employeeName}
                          </div>
                          <div className="text-[9px] text-primary truncate max-w-[140px]">
                            {entry.employeeCode}
                          </div>
                        </Box>
                      </Box>
                    </TableCell>

                    <TableCell>
                      {entry.department || "—"}
                    </TableCell>

                    <TableCell>
                      {entry.bonusType}
                    </TableCell>

                    <TableCell
                      align="right"
                      className={`!text-[12px] !font-semibold !text-gray-800 tabular-nums`}
                    >
                      {fmt(entry.amount)}
                    </TableCell>

                    <TableCell
                      align="right"
                      className={`!text-[12px] !text-amber-700 tabular-nums`}
                    >
                      {fmt(entry.tdsAmount)}
                    </TableCell>

                    <TableCell >
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wide"
                        style={{ background: st?.bg ?? "#f3f4f6", color: st?.fg ?? "#374151" }}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ background: st?.fg ?? "#9ca3af" }}
                        />
                        {entry.status}
                      </span>
                    </TableCell>

                    <TableCell align="right" className={`!pr-1.5`}>
                      <Box className="flex items-center justify-end gap-2">
                        <Tooltip title={isDraft ? "Edit" : ""}>
                          <span>
                            <IconButton
                              size="small"
                              disabled={!isDraft}
                              onClick={() => openEditDialog(entry)}
                              className="!p-0.5"
                              sx={{ "& svg": { fontSize: 15 } }}
                            >
                              <Edit className="!w-3.5 !text-blue-500" />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title={entry.status === "PAID" ? "Locked" : "Cancel"}>
                          <span>
                            <IconButton
                              size="small"
                              color="error"
                              disabled={entry.status === "PAID" || deleteSubmitting === entry.id}
                              onClick={() => handleDelete(entry)}
                              className="!p-0.5"
                              sx={{ "& svg": { fontSize: 15 } }}
                            >
                              <Delete className="!w-4" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* ── Create Dialog ── */}
      <Dialog
        open={createOpen}
        onClose={() => !createSubmitting && setCreateOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle className="!py-2 !px-3 border-b border-gray-200">
          <Box className="flex items-center justify-between">
            <div className="text-[12px] text-gray-800">Add Bonus (Draft)</div>
            <IconButton
              size="small"
              onClick={() => !createSubmitting && setCreateOpen(false)}
              className="!p-0.5"
            >
              <CloseIcon fontSize="small" className="text-gray-800 !w-4" />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent className="!px-4 !py-6">
          <Stack spacing={3}>
            {/* Period row */}
            <Stack direction="row" spacing={1}>
              <FormControl size="small" fullWidth>
                <InputLabel className="!text-[12px]">Year</InputLabel>
                <Select
                  label="Year"
                  value={createForm.year}
                  onChange={(e) => updateCreateForm("year", Number(e.target.value))}
                  className="!text-[12px]"
                // sx={{ "& .MuiSelect-select": { py: "5px !important" } }}
                >
                  {yearOptions.map((y) => (
                    <MenuItem key={y} value={y} className="!text-[12px]">{y}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" fullWidth>
                <InputLabel className="!text-[12px]">Month</InputLabel>
                <Select
                  label="Month"
                  value={createForm.month}
                  onChange={(e) => updateCreateForm("month", Number(e.target.value))}
                  className="!text-[12px]"
                // sx={{ "& .MuiSelect-select": { py: "5px !important" } }}
                >
                  {MONTHS.map((m, idx) => (
                    <MenuItem key={m} value={idx + 1} className="!text-[12px]">{m}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>

            {/* Bonus type */}
            <FormControl fullWidth>
              <InputLabel className="!text-[12px]">Bonus Type</InputLabel>
              <Select
                label="Bonus Type"
                value={createForm.bonusTypeId}
                onChange={(e) => updateCreateForm("bonusTypeId", e.target.value)}
                disabled={typesLoading}
                className="!text-[12px]"
              // sx={{ "& .MuiSelect-select": { py: "5px !important" } }}
              >
                {typesLoading ? (
                  <MenuItem value="" className="!text-[12px]">
                    <CircularProgress size={12} />
                  </MenuItem>
                ) : (
                  bonusTypes.map((t) => (
                    <MenuItem key={t.id} value={t.id} className="!text-[12px]">{t.name}</MenuItem>
                  ))
                )}
              </Select>
            </FormControl>

            {/* Apply to */}
            <Box>
              <Typography className="!text-[12px] !text-gray-500">
                Apply to
              </Typography>
              <RadioGroup
                row
                value={createForm.targetMode}
                onChange={(e) => updateCreateForm("targetMode", e.target.value as any)}
                sx={{ "& .MuiFormControlLabel-root": { mr: 1.5 } }}
              >
                <FormControlLabel
                  value="employees"
                  control={<Radio size="small" className="text-gray-800" sx={{ "& .MuiSvgIcon-root": { fontSize: 16 } }} />}
                  label={<span className="text-[12px]">Employees</span>}
                  sx={{ "& .MuiTypography-root": { fontSize: 11 } }}
                />
                <FormControlLabel
                  value="department"
                  control={<Radio size="small" className="text-gray-800" sx={{ "& .MuiSvgIcon-root": { fontSize: 16 } }} />}
                  label={<span className="text-[12px]">Dept</span>}
                />
                <FormControlLabel
                  value="all"
                  control={<Radio size="small" className="text-gray-800" sx={{ "& .MuiSvgIcon-root": { fontSize: 16 } }} />}
                  label={<span className="text-[12px]">All</span>}
                />
              </RadioGroup>
            </Box>

            {createForm.targetMode === "employees" && (
              <Autocomplete
                multiple
                // size="small"
                options={employees}
                getOptionLabel={(o) => o.label}
                value={employees.filter((e) => createForm.employeeIds.includes(e.id))}
                onChange={(_, vals) => updateCreateForm("employeeIds", vals.map((v) => v.id))}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Employees"
                    placeholder="Select"
                    className="!text-[12px]"
                    sx={{
                      "& .MuiInputBase-root": { py: "2px !important" },
                      "& .MuiChip-root": { height: 20, fontSize: 10 },
                    }}
                  />
                )}
              />
            )}
            {createForm.targetMode === "department" && (
              <FormControl fullWidth>
                <InputLabel className="!text-[12px]">Department</InputLabel>
                <Select
                  label="Department"
                  value={createForm.departmentId}
                  onChange={(e) => updateCreateForm("departmentId", e.target.value)}
                  className="!text-[12px]"
                // sx={{ "& .MuiSelect-select": { py: "5px !important" } }}
                >
                  {departments.map((d) => (
                    <MenuItem key={d.id} value={d.id} className="!text-[12px]">{d.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}

            {/* Mode + value */}
            <Stack direction="row" spacing={1}>
              <FormControl size="small" sx={{ minWidth: 110 }}>
                <InputLabel className="!text-[12px]">Mode</InputLabel>
                <Select
                  label="Mode"
                  value={createForm.mode}
                  onChange={(e) => updateCreateForm("mode", e.target.value)}
                  className="!text-[12px]"
                // sx={{ "& .MuiSelect-select": { py: "5px !important" } }}
                >
                  <MenuItem value="FLAT" className="!text-[12px]">Fixed</MenuItem>
                  <MenuItem value="PERCENT_BASIC" className="!text-[12px]">%</MenuItem>
                </Select>
              </FormControl>
              <TextField
                size="small"
                fullWidth
                label={createForm.mode === "PERCENTAGE" ? "Value (%)" : "Value"}
                type="number"
                value={createForm.value}
                onChange={(e) => updateCreateForm("value", Number(e.target.value))}
                sx={{ "& .MuiInputBase-root": { px: "4px !important" } }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <span className="text-[12px] !ml-4">
                          {createForm.mode === "PERCENTAGE" ? "%" : "₹"}
                        </span>
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </Stack>

            <TextField
              // size="small"
              fullWidth
              label="Remarks"
              multiline
              minRows={2}
              value={createForm.remarks}
              onChange={(e) => updateCreateForm("remarks", e.target.value)}
              className="!text-[12px]"
            />

            {skippedResult.length > 0 && (
              <Alert severity="warning" className="!py-1 !px-2 !mt-2">
                <Typography className="!text-[10px] !font-semibold">
                  {skippedResult.length} skipped:
                </Typography>
                <ul className="list-disc pl-4 mt-0.5 text-[10px]">
                  {skippedResult.map((s) => (
                    <li key={s.id}>{s.employee}: {s.reason}</li>
                  ))}
                </ul>
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions className="!pt-2 !border-t !border-gray-200">
          <Button
            size="small"
            variant="outlined"
            onClick={() => setCreateOpen(false)}
            disabled={createSubmitting}
            className="!text-[11px] !min-w-0 !text-gray-800 !border-gray-200"
          >
            Close
          </Button>
          <Button
            size="small"
            variant="contained"
            onClick={handleCreateSubmit}
            disabled={createSubmitting}
            className="!text-[12px] !min-w-0 !bg-primary"
          >
            {createSubmitting ? "Creating..." : "Create Draft"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Edit Dialog ── */}
      <Dialog
        open={editOpen}
        onClose={() => !editSubmitting && setEditOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle className="!py-2 !px-3 border-b border-gray-200">
          <Box className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-gray-800">
              Edit Bonus
              {editTarget?.employeeName ? ` — ${editTarget.employeeName}` : ""}
            </span>
            <IconButton
              size="small"
              onClick={() => !editSubmitting && setEditOpen(false)}
              className="!p-0.5"
            >
              <CloseIcon fontSize="small" className="text-gray-800 !w-4" />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent className="!px-4 !py-6">
          <Stack spacing={3}>
            <Stack direction="row" spacing={1}>
              <TextField
                // size="small"
                label="Amount"
                type="number"
                fullWidth
                value={editForm.amount}
                onChange={(e) => setEditForm((p) => ({ ...p, amount: Number(e.target.value) }))}
                // sx={{ "& .MuiInputBase-root": { py: "4px !important" } }}
                slotProps={{
                  input: {
                    startAdornment: <InputAdornment position="start" className="ml-4"><div className="!text-gray-800">₹</div></InputAdornment>,
                  },
                }}
              />
              <TextField
                size="small"
                label="TDS"
                type="number"
                fullWidth
                value={editForm.tdsAmount}
                onChange={(e) => setEditForm((p) => ({ ...p, tdsAmount: Number(e.target.value) }))}
                // sx={{ "& .MuiInputBase-root": { py: "4px !important" } }}
                slotProps={{
                  input: {
                    startAdornment: <InputAdornment position="start" className="ml-4"><div className="!text-gray-800">₹</div></InputAdornment>,
                  },
                }}
              />
            </Stack>
            <TextField
              size="small"
              label="PF Amount"
              type="number"
              fullWidth
              value={editForm.pfAmount}
              onChange={(e) => setEditForm((p) => ({ ...p, pfAmount: Number(e.target.value) }))}
              // sx={{ "& .MuiInputBase-root": { py: "4px !important" } }}
              slotProps={{
                input: {
                  startAdornment: <InputAdornment position="start" className="ml-4"><div className="!text-gray-800">₹</div></InputAdornment>,
                },
              }}
            />
            <TextField
              // size="small"
              label="Remarks"
              multiline
              minRows={2}
              value={editForm.remarks}
              onChange={(e) => setEditForm((p) => ({ ...p, remarks: e.target.value }))}
              className="!text-[12px]"
            />
          </Stack>
        </DialogContent>
        <DialogActions className="!border-t !border-gray-200">
          <Button
            size="small"
            onClick={() => setEditOpen(false)}
            disabled={editSubmitting}
            className="!text-[11px] !text-gray-800 !border-gray-200"
            variant="outlined"
          >
            Cancel
          </Button>
          <Button
            size="small"
            variant="contained"
            onClick={handleEditSubmit}
            disabled={editSubmitting}
            className="!text-[11px] !bg-primary"
          >
            {editSubmitting ? "Saving..." : "Save"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function MiniStat({
  label,
  value,
  tone = "gray",
}: {
  label: string;
  value: string;
  tone?: "gray" | "green" | "amber";
}) {
  const toneMap = {
    gray: "text-gray-600",
    green: "text-green-700",
    amber: "text-amber-700",
  } as const;
  return (
    <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-gray-50 border border-gray-200">
      <span className="text-[10px] uppercase text-gray-500 font-semibold">
        {label}
      </span>
      <span className={`text-[12px] font-semibold tabular-nums ${toneMap[tone]}`}>
        {value}
      </span>
    </div>
  );
}