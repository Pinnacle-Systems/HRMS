import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Autocomplete, Avatar, Box, Button, CircularProgress,
    Dialog, DialogActions, DialogContent, DialogTitle, Divider,
    FormControl, IconButton, InputAdornment, InputLabel, MenuItem,
    Paper, Select, Stack, Table, TableBody, TableCell,
    TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";

import AddIcon from "@mui/icons-material/Add";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import CloseIcon from "@mui/icons-material/Close";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import {
    arrearsService,
    type ArrearEntry,
    type PendingArrear,
    type SkippedArrearEntry,
} from "../../../services/modules/payroll-services/arrears";
import { departmentService } from "../../../services/modules/department";
import { employeeService } from "../../../services/modules/employees";
import { useAuth } from "../../../auth/authContext";
import { Delete, Edit } from "@mui/icons-material";
import { useUI } from "../../../context/Snackbar";
import { getRowColor } from "../../const";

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
    { value: "PENDING", label: "Pending" },
    { value: "APPROVED", label: "Approved" },
    { value: "PAID", label: "Paid" },
];

const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
    DRAFT: { bg: "#fef3c7", fg: "#92400e" },
    PENDING: { bg: "#ede9fe", fg: "#5b21b6" },
    APPROVED: { bg: "#e0f2fe", fg: "#075985" },
    PAID: { bg: "#dcfce7", fg: "#166534" },
};

const SOURCE_STYLE: Record<string, { bg: string; fg: string; label: string }> = {
    REVISION: { bg: "#e0f2fe", fg: "#075985", label: "Revision" },
    MANUAL: { bg: "#f3f4f6", fg: "#374151", label: "Manual" },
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

interface ManualFormState {
    year: number; month: number; employeeId: string;
    amount: number; pfAmount: number; tdsAmount: number; reason: string;
}

const emptyManualForm = (): ManualFormState => ({
    year: DEFAULT_YEAR, month: DEFAULT_MONTH, employeeId: "",
    amount: 0, pfAmount: 0, tdsAmount: 0, reason: "",
});

interface EditFormState {
    amount: number; tdsAmount: number; pfAmount: number; remarks: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function ArrearsEntryPage() {
    const { session } = useAuth();
    const { showSnackbar,showConfirmDialog,showSpinner,hideSpinner } = useUI();

    // Filters
    const [year, setYear] = useState(DEFAULT_YEAR);
    const [month, setMonth] = useState(DEFAULT_MONTH);
    const [statusFilter, setStatusFilter] = useState("");
    const [departmentFilter, setDepartmentFilter] = useState("");

    // Data
    const [entries, setEntries] = useState<ArrearEntry[]>([]);
    const [count, setCount] = useState(0);
    const [totalAmount, setTotalAmount] = useState(0);
    const [totalTds, setTotalTds] = useState(0);
    const [pending, setPending] = useState<PendingArrear[]>([]);
    const [pendingLoading, setPendingLoading] = useState(false);

    // Selection
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

    // Manual dialog
    const [manualOpen, setManualOpen] = useState(false);
    const [manualForm, setManualForm] = useState<ManualFormState>(emptyManualForm);
    const [manualSubmitting, setManualSubmitting] = useState(false);

    // Pending / calculate dialog
    const [pendingOpen, setPendingOpen] = useState(false);
    const [pendingSelected, setPendingSelected] = useState<Set<string>>(new Set());
    const [calcSubmitting, setCalcSubmitting] = useState(false);

    // Edit dialog
    const [editOpen, setEditOpen] = useState(false);
    const [editTarget, setEditTarget] = useState<ArrearEntry | null>(null);
    const [editForm, setEditForm] = useState<EditFormState>({
        amount: 0, tdsAmount: 0, pfAmount: 0, remarks: "",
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
                            label: e.name,
                            code: e.employeeId,
                        }))
                        : [],
                );
            })
            .catch(() => { });
    }, [session?.branchId]);

    // -------------------------------------------------------------------------
    // Data loading
    // -------------------------------------------------------------------------

    const fetchArrears = useCallback(async () => {
        try {
            showSpinner();
            const res: any = await arrearsService.getArrears({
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
            showSnackbar(err?.message || "Failed to load arrear entries", "error");
        } finally {
            hideSpinner();
        }
    }, [year, month, statusFilter, departmentFilter]);

    const fetchPending = useCallback(async () => {
        try {
            setPendingLoading(true);
            const res: any = await arrearsService.getPending();
            const payload = res?.data ?? res;
            setPending(Array.isArray(payload) ? payload : []);
        } catch (err: any) {
            showSnackbar(err?.message || "Failed to load pending revisions", "error");
        } finally {
            setPendingLoading(false);
        }
    }, []);

    useEffect(() => { fetchArrears(); }, [fetchArrears]);

    // -------------------------------------------------------------------------
    // Selection
    // -------------------------------------------------------------------------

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

    // -------------------------------------------------------------------------
    // Manual create
    // -------------------------------------------------------------------------

    const openManualDialog = () => {
        setManualForm(emptyManualForm());
        setManualOpen(true);
    };

    const updateManual = <K extends keyof ManualFormState>(
        key: K, value: ManualFormState[K],
    ) => setManualForm((p) => ({ ...p, [key]: value }));

    const handleManualSubmit = async () => {
        if (!manualForm.employeeId) return showSnackbar("Select an employee", "warning");
        if (!manualForm.amount || manualForm.amount <= 0)
            return showSnackbar("Enter an amount greater than 0", "warning");
        if (!manualForm.reason.trim()) return showSnackbar("Reason is required", "warning");

        try {
            setManualSubmitting(true);
            await arrearsService.createManual({
                year: manualForm.year,
                month: manualForm.month,
                employeeId: manualForm.employeeId,
                amount: manualForm.amount,
                pfAmount: manualForm.pfAmount,
                tdsAmount: manualForm.tdsAmount,
                reason: manualForm.reason,
            });
            showSnackbar("Manual arrear created as DRAFT", "success");
            setManualOpen(false);
            await fetchArrears();
        } catch (err: any) {
            showSnackbar(err?.message || "Failed to create manual arrear", "error");
        } finally {
            setManualSubmitting(false);
        }
    };

    // -------------------------------------------------------------------------
    // Pending → calculate
    // -------------------------------------------------------------------------

    const openPendingDialog = async () => {
        setPendingSelected(new Set());
        setPendingOpen(true);
        await fetchPending();
    };

    const togglePending = (queueId: string) => {
        setPendingSelected((prev) => {
            const next = new Set(prev);
            next.has(queueId) ? next.delete(queueId) : next.add(queueId);
            return next;
        });
    };

    const handleCalculate = async () => {
        if (pendingSelected.size === 0)
            return showSnackbar("Select at least one pending revision", "warning");
        try {
            setCalcSubmitting(true);
            const res: any = await arrearsService.calculate({
                year, month,
                queueIds: Array.from(pendingSelected),
            });
            const payloadRes = res?.data ?? res;
            const doneCount = payloadRes?.done?.length ?? 0;
            const skipped: SkippedArrearEntry[] = payloadRes?.skipped ?? [];
            showSnackbar(
                `${doneCount} arrear entr${doneCount === 1 ? "y" : "ies"} created as DRAFT${skipped.length ? `, ${skipped.length} skipped` : ""
                }`,
                skipped.length ? "warning" : "success",
            );
            setPendingOpen(false);
            await fetchArrears();
        } catch (err: any) {
            showSnackbar(err?.message || "Failed to calculate arrears", "error");
        } finally {
            setCalcSubmitting(false);
        }
    };

    // -------------------------------------------------------------------------
    // Edit
    // -------------------------------------------------------------------------

    const openEditDialog = (entry: ArrearEntry) => {
        setEditTarget(entry);
        setEditForm({
            amount: entry.amount,
            tdsAmount: entry.tdsAmount,
            pfAmount: entry.pfAmount ?? 0,
            remarks: entry.remarks ?? "",
        });
        setEditOpen(true);
    };

    const handleEditSubmit = async () => {
        if (!editTarget) return;
        try {
            setEditSubmitting(true);
            await arrearsService.update(editTarget.id, {
                amount: editForm.amount,
                tdsAmount: editForm.tdsAmount,
                pfAmount: editForm.pfAmount,
                remarks: editForm.remarks,
            });
            showSnackbar("Arrear entry updated", "success");
            setEditOpen(false);
            setEditTarget(null);
            await fetchArrears();
        } catch (err: any) {
            showSnackbar(err?.message || "Failed to update arrear entry", "error");
        } finally {
            setEditSubmitting(false);
        }
    };

    // -------------------------------------------------------------------------
    // Approve
    // -------------------------------------------------------------------------

    const handleApproveSelected = async () => {
        if (selectedIds.size === 0) return showSnackbar("Select at least one draft", "warning");
        if (!allSelectedAreDraft) return showSnackbar("Only DRAFT entries can be approved", "warning");
        try {
            setApproveSubmitting(true);
            const res: any = await arrearsService.approve({
                ids: Array.from(selectedIds),
            });
            const payloadRes = res?.data ?? res;
            const doneCount = payloadRes?.done?.length ?? 0;
            const skipped: SkippedArrearEntry[] = payloadRes?.skipped ?? [];
            if (skipped.length > 0) {
                showSnackbar(`${doneCount} approved, ${skipped.length} skipped`, "warning");
            } else {
                showSnackbar(`${doneCount} approved`, "success");
            }
            await fetchArrears();
        } catch (err: any) {
            showSnackbar(err?.message || "Failed to approve", "error");
        } finally {
            setApproveSubmitting(false);
        }
    };

    // -------------------------------------------------------------------------
    // Delete / cancel
    // -------------------------------------------------------------------------

    const handleDelete = async (entry: ArrearEntry) => {
        if (entry.status === "PAID")
            return showSnackbar("Paid entries cannot be cancelled", "warning");
        showConfirmDialog({
            title: "Delete Arrear",
            message: `Remove arrear entry for ${entry.employeeName}?`,
            confirmText: "Delete",
            cancelText: "Cancel",
            variant: "danger",
            onConfirm: async () => {
                showSpinner();
                try {
                    setDeleteSubmitting(entry.id);
                    await arrearsService.delete(entry.id);
                    showSnackbar("Arrear entry cancelled", "success");
                    await fetchArrears();
                } catch (err: any) {
                    showSnackbar(err?.message || "Failed to cancel", "error");
                } finally {
                    setDeleteSubmitting(null);
                    hideSpinner();
                }
            },
        });
    };

    // -------------------------------------------------------------------------
    // Render
    // -------------------------------------------------------------------------

    const yearOptions = useMemo(() => {
        const b = DEFAULT_YEAR;
        return [b - 2, b - 1, b, b + 1];
    }, []);

    const avatarInitial = (name?: string) =>
        (name?.trim()?.charAt(0) || "?").toUpperCase();

    return (
        <Box>
            {/* ── Toolbar ── */}
            <div className="mb-4">
                <div className="!font-bold !text-gray-800 !mr-2 text-[12px]">Arrears</div>
                <div className="text-gray-500 text-[12px]">Arrears from back-dated salary revisions and manual entries. Draft, approve, or cancel before payout.</div>
            </div>

            <Paper
                variant="outlined"
                className="!rounded-md mb-1.5 px-2 py-1.5 grid gap-1.5 !bg-white"
            >
                <div className="flex items-center gap-3">
                    <FormControl size="small" sx={{ minWidth: 76 }}>
                        <Select
                            value={year}
                            onChange={(e) => setYear(Number(e.target.value))}
                            className="!text-[11px] !h-7"
                            sx={{ "& .MuiSelect-select": { py: "3px !important" } }}
                        >
                            {yearOptions.map((y) => (
                                <MenuItem key={y} value={y} className="!text-[11px]">{y}</MenuItem>
                            ))}
                        </Select>
                    </FormControl>

                    <FormControl size="small" sx={{ minWidth: 78 }}>
                        <Select
                            value={month}
                            onChange={(e) => setMonth(Number(e.target.value))}
                            className="!text-[11px] !h-7"
                            sx={{ "& .MuiSelect-select": { py: "3px !important" } }}
                        >
                            {MONTHS.map((m, idx) => (
                                <MenuItem key={m} value={idx + 1} className="!text-[11px]">{m}</MenuItem>
                            ))}
                        </Select>
                    </FormControl>

                    <FormControl size="small" sx={{ minWidth: 90 }}>
                        <Select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="!text-[11px] !h-7"
                            displayEmpty
                            sx={{ "& .MuiSelect-select": { py: "3px !important" } }}
                        >
                            {STATUS_OPTIONS.map((s) => (
                                <MenuItem key={s.value} value={s.value} className="!text-[11px]">
                                    {s.label}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>

                    <FormControl size="small" sx={{ minWidth: 130 }}>
                        <Select
                            value={departmentFilter}
                            onChange={(e) => setDepartmentFilter(e.target.value)}
                            className="!text-[11px] !h-7"
                            displayEmpty
                            sx={{ "& .MuiSelect-select": { py: "3px !important" } }}
                        >
                            <MenuItem value="" className="!text-[11px]">All Depts</MenuItem>
                            {departments.map((d) => (
                                <MenuItem key={d.id} value={d.id} className="!text-[11px]">{d.label}</MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </div>


                <div className="flex items-center justify-between">
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                        <MiniStat label="Entries" value={String(count)} />
                        <MiniStat label="Total" value={fmt(totalAmount)} tone="green" />
                        <MiniStat label="TDS" value={fmt(totalTds)} tone="amber" />
                    </Stack>


                    {/* <Tooltip title="Refresh">
                        <span>
                            <IconButton size="small" onClick={fetchArrears} disabled={loading} className="!p-1">
                                <RefreshOutlinedIcon fontSize="small" />
                            </IconButton>
                        </span>
                    </Tooltip> */}
                    <div className="flex items-center gap-3">
                        <Tooltip title="Pull pending revisions into this month">
                            <Button
                                variant="outlined"
                                size="small"
                                color="info"
                                startIcon={<AutorenewIcon fontSize="small" />}
                                onClick={openPendingDialog}
                                className="!text-[11px] !h-7 !min-w-0 !px-2"
                            >
                                Pending
                            </Button>
                        </Tooltip>
                        <Button
                            variant="contained"
                            size="small"
                            startIcon={<AddIcon fontSize="small" />}
                            onClick={openManualDialog}
                            className="!text-[11px] !h-7 !min-w-0 !px-2 !bg-primary"
                        >
                            Manual
                        </Button>
                    </div>
                </div>
            </Paper>

            {/* ── Bulk strip ── */}
            {selectedIds.size > 0 && (
                <Box className="mb-1.5 flex items-center justify-between rounded-md bg-blue-50 border border-blue-200 px-2 py-1">
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <Typography className="!text-[11px] !font-semibold !text-blue-700">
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
                            startIcon={<CheckCircleOutlinedIcon fontSize="small" />}
                            disabled={approveSubmitting || !allSelectedAreDraft}
                            onClick={handleApproveSelected}
                            className="!text-[11px] !h-6 !px-2"
                        >
                            {approveSubmitting ? "..." : "Approve"}
                        </Button>
                        <Button
                            size="small"
                            variant="contained"
                            color="error"
                            startIcon={<CloseIcon fontSize="small" />}
                            onClick={() => setSelectedIds(new Set())}
                            className="!text-[11px] !h-6 !px-2"
                        >
                            Clear
                        </Button>
                    </Stack>
                </Box>
            )}

            {/* ── Table ── */}
            <TableContainer
                className="!rounded-md !border !border-gray-200"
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
                            <TableCell className="!font-bold">Employee</TableCell>
                            <TableCell className="!font-bold">Dept</TableCell>
                            <TableCell className="!font-bold">Source / Label</TableCell>
                            <TableCell align="right" className="!font-bold">Amount</TableCell>
                            <TableCell align="right" className="!font-bold">PF</TableCell>
                            <TableCell align="right" className="!font-bold">TDS</TableCell>
                            <TableCell className="!font-bold">Status</TableCell>
                            <TableCell align="right" sx={{ width: 64 }} />
                        </TableRow>
                    </TableHead>

                    <TableBody>
                        {entries.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={9} align="center" className="!py-8">
                                    <Typography className="!text-[12px] !text-gray-500 py-6">
                                        No arrear entries for {MONTHS[month - 1]} {year}
                                    </Typography>
                                    <Stack direction="row" spacing={1} sx={{ justifyContent: "center" }} className="!my-3">
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            startIcon={<AutorenewIcon fontSize="small" />}
                                            onClick={openPendingDialog}
                                            className="!text-[11px]"
                                        >
                                            Pull pending
                                        </Button>
                                        <Button
                                            size="small"
                                            variant="contained"
                                            startIcon={<AddIcon fontSize="small" />}
                                            onClick={openManualDialog}
                                            className="!text-[11px] !bg-primary"
                                        >
                                            Manual arrear
                                        </Button>
                                    </Stack>
                                </TableCell>
                            </TableRow>
                        ) : (
                            entries.map((entry, i) => {
                                const isSelected = selectedIds.has(entry.id);
                                const isDraft = entry.status === "DRAFT";
                                const st = STATUS_STYLE[entry.status];
                                const src = SOURCE_STYLE[entry.source] ?? {
                                    bg: "#f3f4f6", fg: "#374151", label: entry.source || "—",
                                };
                                return (
                                    <TableRow
                                        key={entry.id}
                                        selected={isSelected}
                                        sx={getRowColor(i)}
                                    >
                                        <TableCell padding="checkbox" className="!px-2 !py-0.5">
                                            <input
                                                type="checkbox"
                                                aria-label={`Select ${entry.employeeName}`}
                                                checked={isSelected}
                                                onChange={() => toggleSelect(entry.id)}
                                            />
                                        </TableCell>

                                        <TableCell>
                                            <Box className="flex items-center gap-1.5 min-w-0">
                                                <Avatar className="!w-6 !h-6 !text-[10px] !bg-blue-100 !text-blue-700 !font-semibold">
                                                    {avatarInitial(entry.employeeName)}
                                                </Avatar>
                                                <Box className="min-w-0 leading-tight">
                                                    <div className="text-[11px] font-medium text-gray-800 truncate max-w-[140px]">
                                                        {entry.employeeName}
                                                    </div>
                                                    <div className="text-[9px] text-primary truncate max-w-[140px]">
                                                        {entry.employeeCode}
                                                    </div>
                                                </Box>
                                            </Box>
                                        </TableCell>

                                        <TableCell className={`!text-[11px] !text-gray-600`}>
                                            {entry.department || "—"}
                                        </TableCell>

                                        <TableCell>
                                            <Box className="flex items-center gap-1 min-w-0">
                                                <span
                                                    className="inline-block px-1 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wide shrink-0"
                                                    style={{ background: src.bg, color: src.fg }}
                                                >
                                                    {src.label}
                                                </span>
                                                <span className="text-[11px] text-gray-700 truncate max-w-[120px]">
                                                    {entry.label || entry.revisionId || "—"}
                                                </span>
                                            </Box>
                                        </TableCell>

                                        <TableCell
                                            align="right"
                                            className={`!text-[11px] !font-semibold !text-gray-800 tabular-nums`}
                                        >
                                            {fmt(entry.amount)}
                                        </TableCell>

                                        <TableCell
                                            align="right"
                                            className={`!text-[11px] !text-gray-600 tabular-nums`}
                                        >
                                            {fmt(entry.pfAmount)}
                                        </TableCell>

                                        <TableCell
                                            align="right"
                                            className={`!text-[11px] !text-amber-700 tabular-nums`}
                                        >
                                            {fmt(entry.tdsAmount)}
                                        </TableCell>

                                        <TableCell>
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
                                            <Box className="flex items-center justify-end gap-0.5">
                                                <Tooltip title={isDraft ? "Edit" : ""}>
                                                    <span>
                                                        <IconButton
                                                            size="small"
                                                            disabled={!isDraft}
                                                            onClick={() => openEditDialog(entry)}
                                                            className="!p-0.5"
                                                            sx={{ "& svg": { fontSize: 15 } }}
                                                        >
                                                            <Edit className="text-blue-500 !w-3.5" />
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
                                                            <Delete className="!w-3.5" />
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

            {/* ── Manual Arrear Dialog ── */}
            <Dialog
                open={manualOpen}
                onClose={() => !manualSubmitting && setManualOpen(false)}
                maxWidth="xs"
                fullWidth
            >
                <DialogTitle className="!py-2 !px-3 !border-b border-gray-200">
                    <Box className="flex items-center justify-between">
                        <span className="text-[12px] text-gray-800">Add Manual Arrear (Draft)</span>
                        <IconButton
                            size="small"
                            onClick={() => !manualSubmitting && setManualOpen(false)}
                        >
                            <CloseIcon fontSize="small" className="text-gray-800 !w-4" />
                        </IconButton>
                    </Box>
                </DialogTitle>
                <DialogContent className="!px-2 !py-4 !mt-2">
                    <Stack spacing={3}>
                        <Stack direction="row" spacing={1}>
                            <FormControl size="small" fullWidth>
                                <InputLabel className="!text-[11px]">Year</InputLabel>
                                <Select
                                    label="Year"
                                    value={manualForm.year}
                                    onChange={(e) => updateManual("year", Number(e.target.value))}
                                    className="!text-[11px]"
                                // sx={{ "& .MuiSelect-select": { py: "5px !important" } }}
                                >
                                    {yearOptions.map((y) => (
                                        <MenuItem key={y} value={y} className="!text-[11px]">{y}</MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                            <FormControl size="small" fullWidth>
                                <InputLabel className="!text-[11px]">Month</InputLabel>
                                <Select
                                    label="Month"
                                    value={manualForm.month}
                                    onChange={(e) => updateManual("month", Number(e.target.value))}
                                    className="!text-[11px]"
                                // sx={{ "& .MuiSelect-select": { py: "5px !important" } }}
                                >
                                    {MONTHS.map((m, idx) => (
                                        <MenuItem key={m} value={idx + 1} className="!text-[11px]">{m}</MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </Stack>

                        <Autocomplete
                            options={employees}
                            getOptionLabel={(o) => o.label}
                            value={employees.find((e) => e.id === manualForm.employeeId) ?? null}
                            onChange={(_, v) => updateManual("employeeId", v?.id ?? "")}
                            renderInput={(params) => (
                                <TextField
                                    {...params}
                                    label="Employee"
                                    placeholder="Select employee"
                                    className="!text-[11px]"
                                    sx={{ "& .MuiInputBase-root": { py: "2px !important" } }}
                                />
                            )}
                        />

                        <Stack direction="row" spacing={1}>
                            <TextField
                                size="small"
                                label="Amount"
                                type="number"
                                fullWidth
                                value={manualForm.amount}
                                onChange={(e) => updateManual("amount", Number(e.target.value))}
                                // sx={{ "& .MuiInputBase-root": { py: "4px !important" } }}
                                slotProps={{
                                    input: {
                                        startAdornment: <InputAdornment position="start"><span className="text-gray-800 ml-4">₹</span></InputAdornment>,
                                    },
                                }}
                            />
                            <TextField
                                size="small"
                                label="PF"
                                type="number"
                                fullWidth
                                value={manualForm.pfAmount}
                                onChange={(e) => updateManual("pfAmount", Number(e.target.value))}
                                // sx={{ "& .MuiInputBase-root": { py: "4px !important" } }}
                                slotProps={{
                                    input: {
                                        startAdornment: <InputAdornment position="start"><span className="text-gray-800 ml-4">₹</span></InputAdornment>,
                                    },
                                }}
                            />
                        </Stack>

                        <TextField
                            size="small"
                            label="TDS"
                            type="number"
                            fullWidth
                            value={manualForm.tdsAmount}
                            onChange={(e) => updateManual("tdsAmount", Number(e.target.value))}
                            // sx={{ "& .MuiInputBase-root": { py: "4px !important" } }}
                            slotProps={{
                                input: {
                                    startAdornment: <InputAdornment position="start"><span className="text-gray-800 ml-4">₹</span></InputAdornment>,
                                },
                            }}
                        />

                        <TextField
                            fullWidth
                            label="Reason"
                            multiline
                            minRows={2}
                            value={manualForm.reason}
                            onChange={(e) => updateManual("reason", e.target.value)}
                            className="!text-[12px]"
                        />
                    </Stack>
                </DialogContent>
                <DialogActions className="!border-t !border-gray-200">
                    <Button
                        size="small"
                        onClick={() => setManualOpen(false)}
                        disabled={manualSubmitting}
                        className="!text-[11px] !border-gray-200 !text-gray-800 !min-w-0"
                        variant="outlined"
                    >
                        Close
                    </Button>
                    <Button
                        size="small"
                        variant="contained"
                        onClick={handleManualSubmit}
                        disabled={manualSubmitting}
                        className="!text-[11px] !min-w-0 !bg-primary"
                    >
                        {manualSubmitting ? "Creating..." : "Create Draft"}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ── Pending Revisions Dialog ── */}
            <Dialog
                open={pendingOpen}
                onClose={() => !calcSubmitting && setPendingOpen(false)}
                maxWidth="md"
                fullWidth
            >
                <DialogTitle className="!py-2 !px-3 border-b border-gray-200">
                    <Box className="flex items-center justify-between">
                        <span className="text-[12px] text-gray-800">
                            Pending Revisions - pull into {MONTHS[month - 1]} {year}
                        </span>
                        <IconButton
                            size="small"
                            onClick={() => !calcSubmitting && setPendingOpen(false)}
                            className="!p-0.5"
                        >
                            <CloseIcon fontSize="small" className="text-gray-800" />
                        </IconButton>
                    </Box>
                </DialogTitle>
                <DialogContent className="!py-2 !px-3">
                    {pendingLoading ? (
                        <Box className="py-8 flex justify-center">
                            <CircularProgress size={18} />
                        </Box>
                    ) : pending.length === 0 ? (
                        <Typography className="!text-[12px] !text-gray-500 !py-4 text-center">
                            No pending back-dated revisions.
                        </Typography>
                    ) : (
                        <TableContainer className="max-h-[340px] overflow-auto !border !border-gary-200">
                            <Table size="small" stickyHeader>
                                <TableHead>
                                    <TableRow>
                                        <TableCell padding="checkbox" sx={{ width: 32 }}>
                                            <input
                                                type="checkbox"
                                                checked={pending.length > 0 && pendingSelected.size === pending.length}
                                                onChange={(e) =>
                                                    setPendingSelected(
                                                        e.target.checked
                                                            ? new Set(pending.map((p) => p.queueId))
                                                            : new Set(),
                                                    )
                                                }
                                            />
                                        </TableCell>
                                        <TableCell className="!font-bold">Employee</TableCell>
                                        <TableCell className="!font-bold">Revision</TableCell>
                                        <TableCell className="!font-bold">Effective</TableCell>
                                        <TableCell className="!font-bold" align="right" >Amount</TableCell>
                                        <TableCell className="!font-bold" align="right" >PF</TableCell>
                                        <TableCell className="!font-bold">Note</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {pending.map((p, i) => (
                                        <TableRow key={p.queueId} sx={getRowColor(i)}>
                                            <TableCell padding="checkbox" className="!px-2 !py-0.5">
                                                <input
                                                    type="checkbox"
                                                    checked={pendingSelected.has(p.queueId)}
                                                    onChange={() => togglePending(p.queueId)}
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <div className="text-[11px] font-medium text-gray-800">
                                                    {p.employeeName}
                                                </div>
                                                <div className="text-[9px] text-gray-400">{p.employeeCode}</div>
                                            </TableCell>
                                            <TableCell className={`!text-[11px] !text-gray-700`}>
                                                {p.revisionCode}
                                            </TableCell>
                                            <TableCell className={`!text-[11px] !text-gray-600`}>
                                                {p.effectiveFrom}
                                            </TableCell>
                                            <TableCell align="right" className={`!text-[11px] !font-semibold tabular-nums`}>
                                                {fmt(p.amount)}
                                            </TableCell>
                                            <TableCell align="right" className={`!text-[11px] tabular-nums`}>
                                                {fmt(p.pfAmount)}
                                            </TableCell>
                                            <TableCell className={`!text-[10px] !text-gray-500 max-w-[140px] truncate`}>
                                                {p.note || "—"}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    )}
                </DialogContent>
                <DialogActions className="!px-3 !pb-2.5 !border-t !border-gray-200">
                    <Button
                        size="small"
                        onClick={() => setPendingOpen(false)}
                        disabled={calcSubmitting}
                        className="!text-[11px] !min-w-0 !text-gray-800 !border-gray-200"
                        variant="outlined"
                    >
                        Close
                    </Button>
                    <Button
                        size="small"
                        variant="contained"
                        onClick={handleCalculate}
                        disabled={calcSubmitting || pendingSelected.size === 0}
                        className="!text-[11px] !min-w-0 !bg-primary"
                    >
                        {calcSubmitting
                            ? "Calculating..."
                            : `Create ${pendingSelected.size || ""} Draft${pendingSelected.size === 1 ? "" : "s"}`}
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
                <DialogTitle className="!py-2 !px-3 !border-b !border-gray-200">
                    <Box className="flex items-center justify-between">
                        <span className="text-[12px] text-gray-800">
                            Edit Arrear
                            {editTarget?.employeeName ? ` — ${editTarget.employeeName}` : ""}
                        </span>
                        <IconButton
                            size="small"
                            onClick={() => !editSubmitting && setEditOpen(false)}
                            className="!p-0.5"
                        >
                            <CloseIcon fontSize="small" className="!w-4 text-gray-800" />
                        </IconButton>
                    </Box>
                </DialogTitle>
                <Divider />
                <DialogContent className="!py-4 !px-3 !mt-2">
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
                                        startAdornment: <InputAdornment position="start"><span className="text-gray-800 ml-4">₹</span></InputAdornment>,
                                    },
                                }}
                            />
                            <TextField
                                // size="small"
                                label="TDS"
                                type="number"
                                fullWidth
                                value={editForm.tdsAmount}
                                onChange={(e) => setEditForm((p) => ({ ...p, tdsAmount: Number(e.target.value) }))}
                                // sx={{ "& .MuiInputBase-root": { py: "4px !important" } }}
                                slotProps={{
                                    input: {
                                        startAdornment: <InputAdornment position="start"><span className="text-gray-800 ml-4">₹</span></InputAdornment>,
                                    },
                                }}
                            />
                        </Stack>
                        <TextField
                            label="PF Amount"
                            type="number"
                            fullWidth
                            value={editForm.pfAmount}
                            onChange={(e) => setEditForm((p) => ({ ...p, pfAmount: Number(e.target.value) }))}
                            // sx={{ "& .MuiInputBase-root": { py: "4px !important" } }}
                            slotProps={{
                                input: {
                                    startAdornment: <InputAdornment position="start"><span className="text-gray-800 ml-4">₹</span></InputAdornment>,
                                },
                            }}
                        />
                        <TextField
                            label="Remarks"
                            multiline
                            minRows={2}
                            value={editForm.remarks}
                            onChange={(e) => setEditForm((p) => ({ ...p, remarks: e.target.value }))}
                            className="!text-[11px]"
                        />
                    </Stack>
                </DialogContent>
                <DialogActions className="!px-3 !pb-2.5 !border-t !border-gray-200">
                    <Button
                        size="small"
                        onClick={() => setEditOpen(false)}
                        disabled={editSubmitting}
                        className="!text-[11px] !min-w-0 !text-gray-800 !border-gray-200"
                        variant="outlined"
                    >
                        Cancel
                    </Button>
                    <Button
                        size="small"
                        variant="contained"
                        onClick={handleEditSubmit}
                        disabled={editSubmitting}
                        className="!text-[11px] !min-w-0 !bg-primary"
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
            <span className="text-[10px] uppercase text-gray-400 font-semibold">
                {label}
            </span>
            <span className={`text-[12px] font-semibold tabular-nums ${toneMap[tone]}`}>
                {value}
            </span>
        </div>
    );
}