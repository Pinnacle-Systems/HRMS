import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Autocomplete,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Select,
  Snackbar,
  Stack,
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

import AddIcon from "@mui/icons-material/Add";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import CloseIcon from "@mui/icons-material/Close";
import {
  bonusService,
  type BonusEntry,
  type BonusType,
  type CreateBonusRequest,
  type SkippedBonusEntry,
  type UpdateBonusRequest,
} from "../../../services/modules/payroll-services/bonus";
import { departmentService } from "../../../services/modules/department";
import { employeeService } from "../../../services/modules/employees";
import { useAuth } from "../../../auth/authContext";
import { DeleteOutlined } from "@mui/icons-material";

// ---------------------------------------------------------------------------
// Helpers & constants
// ---------------------------------------------------------------------------

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const STATUS_OPTIONS = [
  { value: "", label: "All" },
  { value: "DRAFT", label: "Draft" },
  { value: "APPROVED", label: "Approved" },
  { value: "PAID", label: "Paid" },
];

const STATUS_STYLE: Record<
  string,
  { color: "default" | "warning" | "success" | "info"; bg: string; fg: string }
> = {
  DRAFT: { color: "warning", bg: "#fef3c7", fg: "#92400e" },
  APPROVED: { color: "info", bg: "#e0f2fe", fg: "#075985" },
  PAID: { color: "success", bg: "#dcfce7", fg: "#166534" },
};

const formatCurrency = (value: number | null | undefined) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));

const now = new Date();
const DEFAULT_YEAR = now.getFullYear();
const DEFAULT_MONTH = now.getMonth() + 1;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface LookupOption {
  id: string;
  label: string;
  code?: string;
}

interface CreateFormState {
  year: number;
  month: number;
  bonusTypeId: string;
  targetMode: "employees" | "department" | "all";
  employeeIds: string[];
  departmentId: string;
  mode: string;
  value: number;
  remarks: string;
}

const emptyCreateForm = (): CreateFormState => ({
  year: DEFAULT_YEAR,
  month: DEFAULT_MONTH,
  bonusTypeId: "",
  targetMode: "employees",
  employeeIds: [],
  departmentId: "",
  mode: "FIXED",
  value: 0,
  remarks: "",
});

interface EditFormState {
  amount: number;
  tdsAmount: number;
  pfAmount: number;
  remarks: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function BonusEntryPage() {
  const { session } = useAuth();

  // Filters
  const [year, setYear] = useState<number>(DEFAULT_YEAR);
  const [month, setMonth] = useState<number>(DEFAULT_MONTH);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("");

  // Data
  const [entries, setEntries] = useState<BonusEntry[]>([]);
  const [count, setCount] = useState(0);
  const [totalAmount, setTotalAmount] = useState(0);
  const [totalTds, setTotalTds] = useState(0);
  const [bonusTypes, setBonusTypes] = useState<BonusType[]>([]);
  const [loading, setLoading] = useState(false);
  const [typesLoading, setTypesLoading] = useState(false);

  // Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Dialogs
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<CreateFormState>(emptyCreateForm);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [skippedResult, setSkippedResult] = useState<SkippedBonusEntry[]>([]);

  const [editOpen, setEditOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<BonusEntry | null>(null);
  const [editForm, setEditForm] = useState<EditFormState>({
    amount: 0,
    tdsAmount: 0,
    pfAmount: 0,
    remarks: "",
  });
  const [editSubmitting, setEditSubmitting] = useState(false);

  const [approveSubmitting, setApproveSubmitting] = useState(false);
  const [deleteSubmitting, setDeleteSubmitting] = useState<string | null>(null);

  // Lookups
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
                  e.name ??
                  "Employee",
                code: e.employeeCode ?? e.code,
              }))
            : [],
        );
      })
      .catch(() => {});
  }, [session?.branchId]);

  // Toast
  const [toast, setToast] = useState<{
    open: boolean;
    message: string;
    severity: "success" | "error" | "info" | "warning";
  }>({ open: false, message: "", severity: "success" });

  const showToast = (
    message: string,
    severity: "success" | "error" | "info" | "warning" = "success",
  ) => setToast({ open: true, message, severity });

  // -------------------------------------------------------------------------
  // Data loading
  // -------------------------------------------------------------------------

  const fetchBonuses = useCallback(async () => {
    try {
      setLoading(true);
      const res: any = await bonusService.getBonuses({
        year,
        month,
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
      console.error("Failed to load bonuses", err);
      showToast(err?.message || "Failed to load bonus entries", "error");
    } finally {
      setLoading(false);
    }
  }, [year, month, statusFilter, departmentFilter]);

  const fetchBonusTypes = useCallback(async () => {
    try {
      setTypesLoading(true);
      const res: any = await bonusService.getBonusTypes();
      const payload = res?.data ?? res;
      setBonusTypes(Array.isArray(payload) ? payload : []);
    } catch (err: any) {
      console.error("Failed to load bonus types", err);
      showToast(err?.message || "Failed to load bonus types", "error");
    } finally {
      setTypesLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBonuses();
  }, [fetchBonuses]);

  useEffect(() => {
    fetchBonusTypes();
  }, [fetchBonusTypes]);

  // -------------------------------------------------------------------------
  // Selection
  // -------------------------------------------------------------------------

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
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

  // -------------------------------------------------------------------------
  // Create
  // -------------------------------------------------------------------------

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
    if (!createForm.bonusTypeId) {
      showToast("Please select a bonus type", "warning");
      return;
    }
    if (
      createForm.targetMode === "employees" &&
      createForm.employeeIds.length === 0
    ) {
      showToast("Select at least one employee", "warning");
      return;
    }
    if (createForm.targetMode === "department" && !createForm.departmentId) {
      showToast("Select a department", "warning");
      return;
    }
    if (!createForm.value || createForm.value <= 0) {
      showToast("Enter a bonus value greater than 0", "warning");
      return;
    }

    const payload: CreateBonusRequest = {
      year: createForm.year,
      month: createForm.month,
      bonusTypeId: createForm.bonusTypeId,
      mode: createForm.mode,
      value: createForm.value,
      remarks: createForm.remarks || undefined,
      employeeIds:
        createForm.targetMode === "employees"
          ? createForm.employeeIds
          : undefined,
      departmentId:
        createForm.targetMode === "department"
          ? createForm.departmentId
          : undefined,
      allEmployees: createForm.targetMode === "all",
    };

    try {
      setCreateSubmitting(true);
      const res: any = await bonusService.createBonus(payload);
      const payloadRes = res?.data ?? res;
      const doneCount = payloadRes?.done?.length ?? 0;
      const skipped: SkippedBonusEntry[] = payloadRes?.skipped ?? [];

      setSkippedResult(skipped);
      showToast(
        `${doneCount} bonus entr${doneCount === 1 ? "y" : "ies"} created as DRAFT${
          skipped.length ? `, ${skipped.length} skipped` : ""
        }`,
        skipped.length ? "warning" : "success",
      );

      if (skipped.length === 0) setCreateOpen(false);
      await fetchBonuses();
    } catch (err: any) {
      console.error("Create bonus failed", err);
      showToast(err?.message || "Failed to create bonus entries", "error");
    } finally {
      setCreateSubmitting(false);
    }
  };

  // -------------------------------------------------------------------------
  // Edit
  // -------------------------------------------------------------------------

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
      showToast("Bonus entry updated", "success");
      setEditOpen(false);
      setEditTarget(null);
      await fetchBonuses();
    } catch (err: any) {
      console.error("Update bonus failed", err);
      showToast(err?.message || "Failed to update bonus entry", "error");
    } finally {
      setEditSubmitting(false);
    }
  };

  // -------------------------------------------------------------------------
  // Approve
  // -------------------------------------------------------------------------

  const handleApproveSelected = async () => {
    if (selectedIds.size === 0) {
      showToast("Select at least one draft entry", "warning");
      return;
    }
    if (!allSelectedAreDraft) {
      showToast("Only DRAFT entries can be approved", "warning");
      return;
    }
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
        showToast(`${doneCount} approved, ${skipped.length} skipped`, "warning");
      } else {
        showToast(
          `${doneCount} entr${doneCount === 1 ? "y" : "ies"} approved`,
          "success",
        );
      }
      await fetchBonuses();
    } catch (err: any) {
      console.error("Approve failed", err);
      showToast(err?.message || "Failed to approve bonus entries", "error");
    } finally {
      setApproveSubmitting(false);
    }
  };

  // -------------------------------------------------------------------------
  // Delete
  // -------------------------------------------------------------------------

  const handleDelete = async (entry: BonusEntry) => {
    if (entry.status === "PAID") {
      showToast("Paid entries cannot be cancelled", "warning");
      return;
    }
    if (!window.confirm(`Cancel bonus entry for ${entry.employeeName}?`)) return;
    try {
      setDeleteSubmitting(entry.id);
      await bonusService.deleteBonus(entry.id);
      showToast("Bonus entry cancelled", "success");
      await fetchBonuses();
    } catch (err: any) {
      console.error("Delete failed", err);
      showToast(err?.message || "Failed to cancel bonus entry", "error");
    } finally {
      setDeleteSubmitting(null);
    }
  };

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  const yearOptions = useMemo(() => {
    const base = DEFAULT_YEAR;
    return [base - 2, base - 1, base, base + 1];
  }, []);

  const avatarInitial = (name?: string) =>
    (name?.trim()?.charAt(0) || "?").toUpperCase();

  return (
    <Box className="p-1">
      {/* ───────────────────────── Header ───────────────────────── */}
      <Box className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <Box className="flex items-center gap-2">
          <Box>
            <Typography
              variant="subtitle1"
              className="!font-bold !text-gray-800 !leading-tight"
            >
              Bonus Entry
            </Typography>
            <Typography variant="caption" className="!text-gray-500">
              One-off bonuses paid through the monthly payroll run
            </Typography>
          </Box>
        </Box>
        <Stack direction="row" spacing={1} sx={{alignItems: "center"}}>
          <Tooltip title="Refresh">
            <span>
              <IconButton
                size="small"
                onClick={fetchBonuses}
                disabled={loading}
                className="!border !border-gray-200"
              >
                <RefreshOutlinedIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Button
            variant="contained"
            size="small"
            startIcon={<AddIcon />}
            onClick={openCreateDialog}
            className="!text-[12px] !h-8"
          >
            Add Bonus
          </Button>
        </Stack>
      </Box>

      {/* ───────────────────────── Filter + stats bar ───────────────────────── */}
      <Paper
        variant="outlined"
        className="!rounded-lg mb-2 px-3 py-2 flex flex-wrap items-center gap-2"
      >
        {/* Compact filter selects */}
        <FormControl size="small" sx={{ minWidth: 92 }}>
          <InputLabel className="!text-[12px]">Year</InputLabel>
          <Select
            label="Year"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="!text-[12px] !h-8"
          >
            {yearOptions.map((y) => (
              <MenuItem key={y} value={y} className="!text-[12px]">
                {y}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 118 }}>
          <InputLabel className="!text-[12px]">Month</InputLabel>
          <Select
            label="Month"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="!text-[12px] !h-8"
          >
            {MONTHS.map((m, idx) => (
              <MenuItem key={m} value={idx + 1} className="!text-[12px]">
                {m}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 118 }}>
          <InputLabel className="!text-[12px]">Status</InputLabel>
          <Select
            label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="!text-[12px] !h-8"
          >
            {STATUS_OPTIONS.map((s) => (
              <MenuItem key={s.value} value={s.value} className="!text-[12px]">
                {s.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel className="!text-[12px]">Department</InputLabel>
          <Select
            label="Department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="!text-[12px] !h-8"
          >
            <MenuItem value="" className="!text-[12px]">
              All Departments
            </MenuItem>
            {departments.map((d) => (
              <MenuItem key={d.id} value={d.id} className="!text-[12px]">
                {d.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Box className="flex-1" />

        {/* Compact stat pills */}
        <Stack direction="row" spacing={1} sx={{alignItems: "center"}} className="ml-auto">
          <StatPill label="Entries" value={String(count)} tone="gray" />
          <StatPill
            label="Total"
            value={formatCurrency(totalAmount)}
            tone="green"
          />
          <StatPill label="TDS" value={formatCurrency(totalTds)} tone="amber" />
        </Stack>
      </Paper>

      {/* ───────────────────────── Bulk action strip ───────────────────────── */}
      {selectedIds.size > 0 && (
        <Box className="mb-2 flex items-center justify-between rounded-md bg-blue-50 border border-blue-200 px-3 py-1.5">
          <Stack direction="row" spacing={1} sx={{alignItems: "center"}}>
            <Chip
              size="small"
              label={`${selectedIds.size} selected`}
              className="!bg-blue-600 !text-white !h-6 !text-[11px]"
            />
            {!allSelectedAreDraft && (
              <Typography variant="caption" className="!text-amber-700">
                includes non-draft entries
              </Typography>
            )}
          </Stack>
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              variant="contained"
              color="success"
              startIcon={<CheckCircleOutlinedIcon fontSize="small" />}
              disabled={approveSubmitting || !allSelectedAreDraft}
              onClick={handleApproveSelected}
              className="!text-[12px] !h-7"
            >
              {approveSubmitting ? "Approving..." : "Approve"}
            </Button>
            <IconButton
              size="small"
              onClick={() => setSelectedIds(new Set())}
              className="!text-gray-500"
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </Stack>
        </Box>
      )}

      {/* ───────────────────────── Table ───────────────────────── */}
      <TableContainer
        component={Paper}
        variant="outlined"
        className="!rounded-lg"
        sx={{ maxHeight: "calc(100vh - 260px)" }}
      >
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell
                padding="checkbox"
                className="!bg-gray-50 !py-1.5"
                sx={{ width: 36 }}
              >
                <input
                  type="checkbox"
                  aria-label="Select all"
                  checked={
                    entries.length > 0 && selectedIds.size === entries.length
                  }
                  onChange={toggleSelectAll}
                />
              </TableCell>
              <TableCell className="!bg-gray-50 !py-1.5 !text-[11px] !font-semibold !text-gray-600 !uppercase !tracking-wide">
                Employee
              </TableCell>
              <TableCell className="!bg-gray-50 !py-1.5 !text-[11px] !font-semibold !text-gray-600 !uppercase !tracking-wide">
                Department
              </TableCell>
              <TableCell className="!bg-gray-50 !py-1.5 !text-[11px] !font-semibold !text-gray-600 !uppercase !tracking-wide">
                Bonus Type
              </TableCell>
              <TableCell
                align="right"
                className="!bg-gray-50 !py-1.5 !text-[11px] !font-semibold !text-gray-600 !uppercase !tracking-wide"
              >
                Amount
              </TableCell>
              <TableCell
                align="right"
                className="!bg-gray-50 !py-1.5 !text-[11px] !font-semibold !text-gray-600 !uppercase !tracking-wide"
              >
                TDS
              </TableCell>
              <TableCell className="!bg-gray-50 !py-1.5 !text-[11px] !font-semibold !text-gray-600 !uppercase !tracking-wide">
                Status
              </TableCell>
              <TableCell
                align="right"
                className="!bg-gray-50 !py-1.5 !text-[11px] !font-semibold !text-gray-600 !uppercase !tracking-wide"
                sx={{ width: 92 }}
              >
                Actions
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  <Box className="py-10 flex justify-center">
                    <CircularProgress size={22} />
                  </Box>
                </TableCell>
              </TableRow>
            ) : entries.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  <Box className="py-10">
                    <Typography variant="body2" className="!text-gray-500">
                      No bonus entries for {MONTHS[month - 1]} {year}.
                    </Typography>
                    <Button
                      size="small"
                      variant="text"
                      startIcon={<AddIcon />}
                      onClick={openCreateDialog}
                      className="!mt-1 !text-[12px]"
                    >
                      Add the first bonus
                    </Button>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (
              entries.map((entry, idx) => {
                const isSelected = selectedIds.has(entry.id);
                const isDraft = entry.status === "DRAFT";
                const style = STATUS_STYLE[entry.status];
                return (
                  <TableRow
                    key={entry.id}
                    hover
                    selected={isSelected}
                    sx={{
                      "& td": { py: 0.75 },
                      backgroundColor:
                        idx % 2 === 1 ? "rgba(249,250,251,0.6)" : undefined,
                    }}
                  >
                    <TableCell padding="checkbox">
                      <input
                        type="checkbox"
                        aria-label={`Select ${entry.employeeName}`}
                        checked={isSelected}
                        onChange={() => toggleSelect(entry.id)}
                      />
                    </TableCell>

                    {/* Employee: avatar + name + code */}
                    <TableCell>
                      <Box className="flex items-center gap-2 min-w-0">
                        <Avatar
                          className="!w-7 !h-7 !text-[11px] !bg-blue-100 !text-blue-700"
                        >
                          {avatarInitial(entry.employeeName)}
                        </Avatar>
                        <Box className="min-w-0">
                          <div className="text-[12px] font-medium text-gray-800 truncate max-w-[160px]">
                            {entry.employeeName}
                          </div>
                          <div className="text-[10px] text-gray-400 truncate max-w-[160px]">
                            {entry.employeeCode}
                          </div>
                        </Box>
                      </Box>
                    </TableCell>

                    <TableCell className="!text-[12px] !text-gray-600">
                      {entry.department || "—"}
                    </TableCell>

                    <TableCell className="!text-[12px] !text-gray-700">
                      {entry.bonusType}
                    </TableCell>

                    <TableCell
                      align="right"
                      className="!text-[12px] !font-semibold !text-gray-800"
                    >
                      {formatCurrency(entry.amount)}
                    </TableCell>

                    <TableCell
                      align="right"
                      className="!text-[12px] !text-amber-700"
                    >
                      {formatCurrency(entry.tdsAmount)}
                    </TableCell>

                    <TableCell>
                      <span
                        className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide"
                        style={{
                          background: style?.bg ?? "#f3f4f6",
                          color: style?.fg ?? "#374151",
                        }}
                      >
                        {entry.status}
                      </span>
                    </TableCell>

                    <TableCell align="right">
                      <Tooltip
                        title={
                          entry.remarks
                            ? `Remarks: ${entry.remarks}`
                            : isDraft
                              ? "Edit"
                              : ""
                        }
                      >
                        <span>
                          <IconButton
                            size="small"
                            disabled={!isDraft}
                            onClick={() => openEditDialog(entry)}
                            className="!p-1"
                          >
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip
                        title={
                          entry.status === "PAID"
                            ? "Paid entries cannot be cancelled"
                            : "Cancel entry"
                        }
                      >
                        <span>
                          <IconButton
                            size="small"
                            color="error"
                            disabled={
                              entry.status === "PAID" ||
                              deleteSubmitting === entry.id
                            }
                            onClick={() => handleDelete(entry)}
                            className="!p-1"
                          >
                            <DeleteOutlined fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* ───────────────────────── Create Dialog ───────────────────────── */}
      <Dialog
        open={createOpen}
        onClose={() => !createSubmitting && setCreateOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle className="!pb-1">
          <Box className="flex items-center justify-between">
            <span className="text-[15px] font-semibold text-gray-800">
              Add Bonus (Draft)
            </span>
            <IconButton
              size="small"
              onClick={() => !createSubmitting && setCreateOpen(false)}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
        </DialogTitle>
        <Divider />
        <DialogContent className="!pt-3">
          <Stack spacing={1.75}>
            <Stack direction="row" spacing={1.5}>
              <FormControl size="small" fullWidth>
                <InputLabel className="!text-[12px]">Year</InputLabel>
                <Select
                  label="Year"
                  value={createForm.year}
                  onChange={(e) =>
                    updateCreateForm("year", Number(e.target.value))
                  }
                  className="!text-[12px]"
                >
                  {yearOptions.map((y) => (
                    <MenuItem key={y} value={y} className="!text-[12px]">
                      {y}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" fullWidth>
                <InputLabel className="!text-[12px]">Month</InputLabel>
                <Select
                  label="Month"
                  value={createForm.month}
                  onChange={(e) =>
                    updateCreateForm("month", Number(e.target.value))
                  }
                  className="!text-[12px]"
                >
                  {MONTHS.map((m, idx) => (
                    <MenuItem key={m} value={idx + 1} className="!text-[12px]">
                      {m}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>

            <FormControl size="small" fullWidth>
              <InputLabel className="!text-[12px]">Bonus Type</InputLabel>
              <Select
                label="Bonus Type"
                value={createForm.bonusTypeId}
                onChange={(e) =>
                  updateCreateForm("bonusTypeId", e.target.value)
                }
                disabled={typesLoading}
                className="!text-[12px]"
              >
                {typesLoading ? (
                  <MenuItem value="" className="!text-[12px]">
                    <CircularProgress size={14} />
                  </MenuItem>
                ) : (
                  bonusTypes.map((t) => (
                    <MenuItem key={t.id} value={t.id} className="!text-[12px]">
                      {t.name}
                    </MenuItem>
                  ))
                )}
              </Select>
            </FormControl>

            <Box>
              <Typography
                variant="caption"
                className="!font-semibold !text-gray-600 !uppercase !tracking-wide"
              >
                Apply to
              </Typography>
              <RadioGroup
                row
                value={createForm.targetMode}
                onChange={(e) =>
                  updateCreateForm("targetMode", e.target.value as any)
                }
                className="!mt-0.5"
              >
                <FormControlLabel
                  value="employees"
                  control={<Radio size="small" />}
                  label={<span className="text-[12px]">Employees</span>}
                />
                <FormControlLabel
                  value="department"
                  control={<Radio size="small" />}
                  label={<span className="text-[12px]">Department</span>}
                />
                <FormControlLabel
                  value="all"
                  control={<Radio size="small" />}
                  label={<span className="text-[12px]">All Employees</span>}
                />
              </RadioGroup>
            </Box>

            {createForm.targetMode === "employees" && (
              <Autocomplete
                multiple
                size="small"
                options={employees}
                getOptionLabel={(o) => o.label}
                value={employees.filter((e) =>
                  createForm.employeeIds.includes(e.id),
                )}
                onChange={(_, vals) =>
                  updateCreateForm(
                    "employeeIds",
                    vals.map((v) => v.id),
                  )
                }
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Employees"
                    placeholder="Select employees"
                    className="!text-[12px]"
                  />
                )}
              />
            )}

            {createForm.targetMode === "department" && (
              <FormControl size="small" fullWidth>
                <InputLabel className="!text-[12px]">Department</InputLabel>
                <Select
                  label="Department"
                  value={createForm.departmentId}
                  onChange={(e) =>
                    updateCreateForm("departmentId", e.target.value)
                  }
                  className="!text-[12px]"
                >
                  {departments.map((d) => (
                    <MenuItem key={d.id} value={d.id} className="!text-[12px]">
                      {d.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}

            <Stack direction="row" spacing={1.5}>
              <FormControl size="small" sx={{ minWidth: 130 }}>
                <InputLabel className="!text-[12px]">Mode</InputLabel>
                <Select
                  label="Mode"
                  value={createForm.mode}
                  onChange={(e) => updateCreateForm("mode", e.target.value)}
                  className="!text-[12px]"
                >
                  <MenuItem value="FIXED" className="!text-[12px]">
                    Fixed Amount
                  </MenuItem>
                  <MenuItem value="PERCENTAGE" className="!text-[12px]">
                    Percentage
                  </MenuItem>
                </Select>
              </FormControl>
              <TextField
                size="small"
                fullWidth
                label={
                  createForm.mode === "PERCENTAGE" ? "Value (%)" : "Value"
                }
                type="number"
                value={createForm.value}
                onChange={(e) =>
                  updateCreateForm("value", Number(e.target.value))
                }
                className="!text-[12px]"
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <span className="text-[12px]">
                          {createForm.mode === "PERCENTAGE" ? "%" : "₹"}
                        </span>
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </Stack>

            <TextField
              size="small"
              fullWidth
              label="Remarks"
              multiline
              minRows={2}
              value={createForm.remarks}
              onChange={(e) => updateCreateForm("remarks", e.target.value)}
              className="!text-[12px]"
            />

            {skippedResult.length > 0 && (
              <Alert severity="warning" className="!py-1">
                <Typography variant="caption" className="!font-semibold">
                  {skippedResult.length} employee(s) skipped:
                </Typography>
                <ul className="list-disc pl-4 mt-0.5 text-[11px]">
                  {skippedResult.map((s) => (
                    <li key={s.id}>
                      {s.employee}: {s.reason}
                    </li>
                  ))}
                </ul>
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions className="!px-4 !pb-3">
          <Button
            size="small"
            onClick={() => setCreateOpen(false)}
            disabled={createSubmitting}
            className="!text-[12px]"
          >
            Close
          </Button>
          <Button
            size="small"
            variant="contained"
            onClick={handleCreateSubmit}
            disabled={createSubmitting}
            className="!text-[12px]"
          >
            {createSubmitting ? "Creating..." : "Create Draft"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ───────────────────────── Edit Dialog ───────────────────────── */}
      <Dialog
        open={editOpen}
        onClose={() => !editSubmitting && setEditOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle className="!pb-1">
          <Box className="flex items-center justify-between">
            <span className="text-[15px] font-semibold text-gray-800">
              Edit Bonus
              {editTarget?.employeeName ? ` — ${editTarget.employeeName}` : ""}
            </span>
            <IconButton
              size="small"
              onClick={() => !editSubmitting && setEditOpen(false)}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
        </DialogTitle>
        <Divider />
        <DialogContent className="!pt-3">
          <Stack spacing={1.75}>
            <TextField
              size="small"
              label="Amount"
              type="number"
              value={editForm.amount}
              onChange={(e) =>
                setEditForm((p) => ({
                  ...p,
                  amount: Number(e.target.value),
                }))
              }
              className="!text-[12px]"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">₹</InputAdornment>
                  ),
                },
              }}
            />
            <TextField
              size="small"
              label="TDS Amount"
              type="number"
              value={editForm.tdsAmount}
              onChange={(e) =>
                setEditForm((p) => ({
                  ...p,
                  tdsAmount: Number(e.target.value),
                }))
              }
              className="!text-[12px]"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">₹</InputAdornment>
                  ),
                },
              }}
            />
            <TextField
              size="small"
              label="PF Amount"
              type="number"
              value={editForm.pfAmount}
              onChange={(e) =>
                setEditForm((p) => ({
                  ...p,
                  pfAmount: Number(e.target.value),
                }))
              }
              className="!text-[12px]"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">₹</InputAdornment>
                  ),
                },
              }}
            />
            <TextField
              size="small"
              label="Remarks"
              multiline
              minRows={2}
              value={editForm.remarks}
              onChange={(e) =>
                setEditForm((p) => ({ ...p, remarks: e.target.value }))
              }
              className="!text-[12px]"
            />
          </Stack>
        </DialogContent>
        <DialogActions className="!px-4 !pb-3">
          <Button
            size="small"
            onClick={() => setEditOpen(false)}
            disabled={editSubmitting}
            className="!text-[12px]"
          >
            Cancel
          </Button>
          <Button
            size="small"
            variant="contained"
            onClick={handleEditSubmit}
            disabled={editSubmitting}
            className="!text-[12px]"
          >
            {editSubmitting ? "Saving..." : "Save"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ───────────────────────── Toast ───────────────────────── */}
      <Snackbar
        open={toast.open}
        autoHideDuration={4000}
        onClose={() => setToast((p) => ({ ...p, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          severity={toast.severity}
          onClose={() => setToast((p) => ({ ...p, open: false }))}
          variant="filled"
          className="!text-[12px]"
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

// ---------------------------------------------------------------------------
// Small sub-components
// ---------------------------------------------------------------------------

function StatPill({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "gray" | "green" | "amber";
}) {
  const toneMap = {
    gray: "bg-gray-50 border-gray-200 text-gray-800",
    green: "bg-green-50 border-green-200 text-green-700",
    amber: "bg-amber-50 border-amber-200 text-amber-700",
  } as const;
  return (
    <div
      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border ${toneMap[tone]}`}
    >
      <span className="text-[10px] uppercase tracking-wide opacity-70">
        {label}
      </span>
      <span className="text-[12px] font-semibold">{value}</span>
    </div>
  );
}