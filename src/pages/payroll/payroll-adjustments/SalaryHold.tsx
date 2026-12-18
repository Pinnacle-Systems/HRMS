import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Autocomplete, Avatar, Box, Button, CircularProgress,
    Dialog, DialogActions, DialogContent, DialogTitle, Divider,
    FormControl, IconButton, InputAdornment, InputLabel, MenuItem,
    Paper, Select, Stack, Table, TableBody, TableCell,
    TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";

import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import EventBusyOutlinedIcon from "@mui/icons-material/EventBusyOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import ReleaseIcon from "@mui/icons-material/LockOpenOutlined";
import { Delete } from "@mui/icons-material";

import {
    salaryHoldService,
    type SalaryHold,
    type ProbationEndingRow,
    type ReleaseSkipped,
} from "../../../services/modules/payroll-services/salaryHold";
import { employeeService } from "../../../services/modules/employees";
import { useAuth } from "../../../auth/authContext";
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
    { value: "ACTIVE", label: "Active" },
    { value: "RELEASED", label: "Released" },
    { value: "CANCELLED", label: "Cancelled" },
];

const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
    ACTIVE: { bg: "#fef3c7", fg: "#92400e" },
    RELEASED: { bg: "#dcfce7", fg: "#166534" },
    CANCELLED: { bg: "#fee2e2", fg: "#991b1b" },
};

const MODE_OPTIONS = [
    { value: "PERCENT", label: "Percent (%)" },
    { value: "AMOUNT", label: "Amount (₹)" },
];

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

interface HoldFormState {
    employeeId: string;
    mode: string;
    value: number;
    months: number;
    startYear: number;
    startMonth: number;
    remarks: string;
}

const emptyHoldForm = (): HoldFormState => ({
    employeeId: "",
    mode: "PERCENT",
    value: 0,
    months: 6,
    startYear: DEFAULT_YEAR,
    startMonth: DEFAULT_MONTH,
    remarks: "",
});

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function SalaryHold() {
    const { session } = useAuth();
    const { showSnackbar, showSpinner, hideSpinner,showConfirmDialog } = useUI();

    // Filters
    const [statusFilter, setStatusFilter] = useState("");

    // Data
    const [holds, setHolds] = useState<SalaryHold[]>([]);

    // Selection
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

    // Create dialog
    const [createOpen, setCreateOpen] = useState(false);
    const [holdForm, setHoldForm] = useState<HoldFormState>(emptyHoldForm);
    const [createSubmitting, setCreateSubmitting] = useState(false);

    // Probation-ending dialog
    const [probationOpen, setProbationOpen] = useState(false);
    const [probationRows, setProbationRows] = useState<ProbationEndingRow[]>([]);
    const [probationLoading, setProbationLoading] = useState(false);

    // Release dialog
    const [releaseOpen, setReleaseOpen] = useState(false);
    const [releaseYear, setReleaseYear] = useState(DEFAULT_YEAR);
    const [releaseMonth, setReleaseMonth] = useState(DEFAULT_MONTH);
    const [releaseUseSelection, setReleaseUseSelection] = useState(true);
    const [releaseSubmitting, setReleaseSubmitting] = useState(false);

    // Delete state
    const [deleteSubmitting, setDeleteSubmitting] = useState<string | null>(null);

    // Lookups
    const [employees, setEmployees] = useState<LookupOption[]>([]);
    const [probationDays, setProbationDays] = useState(30);

    useEffect(() => {
        employeeService
            .getEmployees({
                includeActive: true,
                branch: session?.branchId || undefined,
            })
            .then((empRes: any) => {
                const empList = empRes?.data?.content || empRes?.data || empRes || [];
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

    const fetchHolds = useCallback(async () => {
        try {
            showSpinner();
            const res: any = await salaryHoldService.getHolds(
                statusFilter || undefined,
            );
            const payload = res?.data ?? res;
            const list: SalaryHold[] = Array.isArray(payload)
                ? payload
                : payload?.data ?? [];
            setHolds(list);
            setSelectedIds(new Set());
        } catch (err: any) {
            showSnackbar(err?.message || "Failed to load salary holds", "error");
        } finally {
            hideSpinner();
        }
    }, [statusFilter]);

    useEffect(() => { fetchHolds(); }, [fetchHolds]);

    // -------------------------------------------------------------------------
    // Derived stats
    // -------------------------------------------------------------------------

    const stats = useMemo(() => {
        const active = holds.filter((h) => h.status === "ACTIVE");
        const due = active.filter((h) => h.due);
        const totalHeld = active.reduce((s, h) => s + (h.heldSoFar || 0), 0);
        return {
            count: holds.length,
            activeCount: active.length,
            dueCount: due.length,
            totalHeld,
        };
    }, [holds]);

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
            prev.size === holds.length
                ? new Set()
                : new Set(holds.map((h) => h.id)),
        );
    };

    const selectedHolds = useMemo(
        () => holds.filter((h) => selectedIds.has(h.id)),
        [holds, selectedIds],
    );
    const releasableSelected = selectedHolds.filter(
        (h) => h.status === "ACTIVE",
    );

    // -------------------------------------------------------------------------
    // Create hold
    // -------------------------------------------------------------------------

    const openCreateDialog = () => {
        setHoldForm(emptyHoldForm());
        setCreateOpen(true);
    };

    const updateHold = <K extends keyof HoldFormState>(
        key: K, value: HoldFormState[K],
    ) => setHoldForm((p) => ({ ...p, [key]: value }));

    const handleCreateSubmit = async () => {
        if (!holdForm.employeeId)
            return showSnackbar("Select an employee", "warning");
        if (!holdForm.value || holdForm.value <= 0)
            return showSnackbar("Enter a value greater than 0", "warning");
        if (!holdForm.months || holdForm.months <= 0)
            return showSnackbar("Enter months greater than 0", "warning");

        try {
            setCreateSubmitting(true);
            await salaryHoldService.createHold({
                employeeId: holdForm.employeeId,
                mode: holdForm.mode,
                value: holdForm.value,
                months: holdForm.months,
                startYear: holdForm.startYear,
                startMonth: holdForm.startMonth,
                remarks: holdForm.remarks,
            });
            showSnackbar("Salary hold created", "success");
            setCreateOpen(false);
            await fetchHolds();
        } catch (err: any) {
            showSnackbar(err?.message || "Failed to create salary hold", "error");
        } finally {
            setCreateSubmitting(false);
        }
    };

    // -------------------------------------------------------------------------
    // Probation ending
    // -------------------------------------------------------------------------
    const fetchProbationEnding = useCallback(async (days: number) => {
        setProbationLoading(true);
        try {
            const res: any = await salaryHoldService.getProbationEnding(days);
            const payload = res?.data ?? res;
            setProbationRows(Array.isArray(payload) ? payload : []);
        } catch (err: any) {
            showSnackbar(err?.message || "Failed to load probation data", "error");
        } finally {
            setProbationLoading(false);
        }
    }, []);

    const openProbationDialog = (days: number = probationDays) => {
        setProbationDays(days);
        setProbationOpen(true);
        fetchProbationEnding(days);
    };

    const handleHoldFromProbation = (row: ProbationEndingRow) => {
        setHoldForm({
            employeeId: row.employeeId,
            mode: "PERCENT",
            value: 0,
            months: 6,
            startYear: DEFAULT_YEAR,
            startMonth: DEFAULT_MONTH,
            remarks: `Probation hold (${row.probationMonths}m probation)`,
        });
        setProbationOpen(false);
        setCreateOpen(true);
    };

    // -------------------------------------------------------------------------
    // Release
    // -------------------------------------------------------------------------

    const openReleaseDialog = (ids?: string[]) => {
        if (ids && ids.length > 0) {
            setSelectedIds(new Set(ids));
            setReleaseUseSelection(true);
        } else {
            setReleaseUseSelection(selectedIds.size > 0);
        }
        setReleaseYear(DEFAULT_YEAR);
        setReleaseMonth(DEFAULT_MONTH);
        setReleaseOpen(true);
    };

    const handleReleaseSubmit = async () => {
        try {
            setReleaseSubmitting(true);
            const queueIds = releaseUseSelection
                ? Array.from(selectedIds)
                : undefined;
            const res: any = await salaryHoldService.release({
                year: releaseYear,
                month: releaseMonth,
                queueIds,
            });
            const payloadRes = res?.data ?? res;
            const doneCount = payloadRes?.done?.length ?? 0;
            const skipped: ReleaseSkipped[] = payloadRes?.skipped ?? [];
            showSnackbar(
                `${doneCount} release draft${doneCount === 1 ? "" : "s"} created on Arrears${skipped.length ? `, ${skipped.length} skipped` : ""}`,
                skipped.length ? "warning" : "success",
            );
            setReleaseOpen(false);
            await fetchHolds();
        } catch (err: any) {
            showSnackbar(err?.message || "Failed to release holds", "error");
        } finally {
            setReleaseSubmitting(false);
        }
    };

    // -------------------------------------------------------------------------
    // Cancel / Delete
    // -------------------------------------------------------------------------

    const handleDelete = async (hold: SalaryHold) => {
        if ((hold.heldSoFar ?? 0) > 0)
            return showSnackbar("Cannot cancel — some amount is already held", "warning");
        // if (!window.confirm(`Cancel salary hold for ${hold.employeeName}?`)) return;
        showConfirmDialog({
            title: "Delete Bonus",
            message: `Remove salary hold for ${hold.employeeName}?`,
            confirmText: "Delete",
            cancelText: "Cancel",
            variant: "danger",
            onConfirm: async () => {
                showSpinner();
                try {
                    setDeleteSubmitting(hold.id);
                    await salaryHoldService.cancelHold(hold.id);
                    showSnackbar("Salary hold cancelled", "success");
                    await fetchHolds();
                } catch (err: any) {
                    showSnackbar(err?.message || "Failed to cancel hold", "error");
                } finally {
                    setDeleteSubmitting(null);
                    hideSpinner();
                }
            },
        });
    };

    // -------------------------------------------------------------------------
    // Render helpers
    // -------------------------------------------------------------------------

    const yearOptions = useMemo(() => {
        const b = DEFAULT_YEAR;
        return [b - 2, b - 1, b, b + 1];
    }, []);

    const avatarInitial = (name?: string) =>
        (name?.trim()?.charAt(0) || "?").toUpperCase();

    const formatPeriod = (h: SalaryHold) =>
        `${MONTHS[(h.startMonth ?? 1) - 1]} ${h.startYear} → ${MONTHS[(h.endMonth ?? 1) - 1]} ${h.endYear}`;

    const formatModeValue = (h: SalaryHold) =>
        h.mode?.toUpperCase() === "PERCENT"
            ? `${h.value}%`
            : fmt(h.value);

    return (
        <Box>
            {/* ── Header ── */}
            <div className="mb-4">
                <div className="!font-bold !text-gray-800 !mr-2 text-[12px]">
                    Salary Holds
                </div>
                <div className="text-gray-500 text-[12px]">
                    Pay kept back during probation and released later. Release creates DRAFT entries on the Arrears screen.
                </div>
            </div>

            <Paper
                variant="outlined"
                className="!rounded-md mb-1.5 px-2 py-1.5 grid gap-1.5 !bg-white"
            >
                <div className="flex items-center gap-3">
                    <FormControl size="small" sx={{ minWidth: 100 }}>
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
                </div>

                <div className="flex items-center justify-between">
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                        <MiniStat label="Holds" value={String(stats.count)} />
                        <MiniStat label="Active" value={String(stats.activeCount)} tone="amber" />
                        <MiniStat label="Due" value={String(stats.dueCount)} tone="green" />
                        <MiniStat label="Held So Far" value={fmt(stats.totalHeld)} tone="green" />
                    </Stack>

                    <div className="flex items-center gap-2">
                        <Tooltip title="Employees whose probation is ending">
                            <Button
                                variant="outlined"
                                size="small"
                                color="info"
                                startIcon={<EventBusyOutlinedIcon fontSize="small" />}
                                onClick={() => openProbationDialog(probationDays)}
                                className="!text-[11px] !h-7 !min-w-0 !px-2"
                            >
                                Probation
                            </Button>
                        </Tooltip>
                        <Tooltip title="Create DRAFT release entries on Arrears">
                            <span>
                                <Button
                                    variant="outlined"
                                    size="small"
                                    color="success"
                                    startIcon={<ReleaseIcon fontSize="small" />}
                                    onClick={() => openReleaseDialog()}
                                    disabled={holds.filter((h) => h.status === "ACTIVE").length === 0}
                                    className="!text-[11px] !h-7 !min-w-0 !px-2"
                                >
                                    Release
                                </Button>
                            </span>
                        </Tooltip>
                        <Button
                            variant="contained"
                            size="small"
                            startIcon={<AddIcon fontSize="small" />}
                            onClick={openCreateDialog}
                            className="!text-[11px] !h-7 !min-w-0 !px-2 !bg-primary"
                        >
                            New Hold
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
                        {releasableSelected.length !== selectedIds.size && (
                            <Typography className="!text-[10px] !text-amber-700">
                                ({selectedIds.size - releasableSelected.length} non-active)
                            </Typography>
                        )}
                    </Stack>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                        <Button
                            size="small"
                            variant="contained"
                            color="success"
                            startIcon={<ReleaseIcon fontSize="small" />}
                            disabled={releaseSubmitting || releasableSelected.length === 0}
                            onClick={() =>
                                openReleaseDialog(releasableSelected.map((h) => h.id))
                            }
                            className="!text-[11px] !h-6 !px-2"
                        >
                            Release selected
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
                                    checked={holds.length > 0 && selectedIds.size === holds.length}
                                    onChange={toggleSelectAll}
                                />
                            </TableCell>
                            <TableCell className="!font-bold">Employee</TableCell>
                            <TableCell className="!font-bold">Mode / Value</TableCell>
                            <TableCell className="!font-bold">Period</TableCell>
                            <TableCell align="right" className="!font-bold">Months Held</TableCell>
                            <TableCell align="right" className="!font-bold">Held So Far</TableCell>
                            <TableCell className="!font-bold">Status</TableCell>
                            <TableCell className="!font-bold">Due</TableCell>
                            <TableCell align="right" sx={{ width: 64 }} />
                        </TableRow>
                    </TableHead>

                    <TableBody>
                        {holds.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={9} align="center" className="!py-8">
                                    <Typography className="!text-[12px] !text-gray-500 py-6">
                                        No salary holds found
                                    </Typography>
                                    <Stack
                                        direction="row"
                                        spacing={1}
                                        sx={{ justifyContent: "center" }}
                                        className="!my-3"
                                    >
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            startIcon={<EventBusyOutlinedIcon fontSize="small" />}
                                            onClick={() => openProbationDialog(probationDays)}
                                            className="!text-[11px]"
                                        >
                                            Probation ending
                                        </Button>
                                        <Button
                                            size="small"
                                            variant="contained"
                                            startIcon={<AddIcon fontSize="small" />}
                                            onClick={openCreateDialog}
                                            className="!text-[11px] !bg-primary"
                                        >
                                            New hold
                                        </Button>
                                    </Stack>
                                </TableCell>
                            </TableRow>
                        ) : (
                            holds.map((hold, i) => {
                                const isSelected = selectedIds.has(hold.id);
                                const st = STATUS_STYLE[hold.status] ?? {
                                    bg: "#f3f4f6",
                                    fg: "#374151",
                                };
                                const canCancel =
                                    hold.status === "ACTIVE" &&
                                    (hold.heldSoFar ?? 0) === 0;

                                return (
                                    <TableRow
                                        key={hold.id}
                                        selected={isSelected}
                                        sx={getRowColor(i)}
                                    >
                                        <TableCell padding="checkbox" className="!px-2 !py-0.5">
                                            <input
                                                type="checkbox"
                                                aria-label={`Select ${hold.employeeName}`}
                                                checked={isSelected}
                                                onChange={() => toggleSelect(hold.id)}
                                            />
                                        </TableCell>

                                        <TableCell>
                                            <Box className="flex items-center gap-1.5 min-w-0">
                                                <Avatar className="!w-6 !h-6 !text-[10px] !bg-blue-100 !text-blue-700 !font-semibold">
                                                    {avatarInitial(hold.employeeName)}
                                                </Avatar>
                                                <Box className="min-w-0 leading-tight">
                                                    <div className="text-[11px] font-medium text-gray-800 truncate max-w-[140px]">
                                                        {hold.employeeName}
                                                    </div>
                                                    <div className="text-[9px] text-primary truncate max-w-[140px]">
                                                        {hold.employeeCode}
                                                    </div>
                                                </Box>
                                            </Box>
                                        </TableCell>

                                        <TableCell className="!text-[11px] !text-gray-700">
                                            <div className="font-medium">
                                                {formatModeValue(hold)}
                                            </div>
                                            <div className="text-[9px] text-gray-500 uppercase">
                                                {hold.mode}
                                            </div>
                                        </TableCell>

                                        <TableCell className="!text-[11px] !text-gray-600">
                                            {formatPeriod(hold)}
                                        </TableCell>

                                        <TableCell
                                            align="right"
                                            className="!text-[11px] !text-gray-700 tabular-nums"
                                        >
                                            {hold.monthsHeld ?? 0}
                                        </TableCell>

                                        <TableCell
                                            align="right"
                                            className="!text-[11px] !font-semibold !text-gray-800 tabular-nums"
                                        >
                                            {fmt(hold.heldSoFar)}
                                        </TableCell>

                                        <TableCell>
                                            <span
                                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wide"
                                                style={{ background: st.bg, color: st.fg }}
                                            >
                                                <span
                                                    className="w-1.5 h-1.5 rounded-full"
                                                    style={{ background: st.fg }}
                                                />
                                                {hold.status}
                                            </span>
                                        </TableCell>

                                        <TableCell>
                                            {hold.due ? (
                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wide bg-green-100 text-green-700">
                                                    Yes
                                                </span>
                                            ) : (
                                                <span className="text-[10px] text-gray-500">—</span>
                                            )}
                                        </TableCell>

                                        <TableCell align="right" className="!pr-1.5">
                                            <Box className="flex items-center justify-end gap-0.5">
                                                {hold.status === "ACTIVE" && (
                                                    <Tooltip title="Release this hold">
                                                        <span>
                                                            <IconButton
                                                                size="small"
                                                                disabled={releaseSubmitting}
                                                                onClick={() => openReleaseDialog([hold.id])}
                                                                className="!p-0.5"
                                                                sx={{ "& svg": { fontSize: 15 } }}
                                                            >
                                                                <ReleaseIcon className="text-green-800 !w-3.5" />
                                                            </IconButton>
                                                        </span>
                                                    </Tooltip>
                                                )}
                                                <Tooltip
                                                    title={
                                                        canCancel
                                                            ? "Cancel hold"
                                                            : (hold.heldSoFar ?? 0) > 0
                                                                ? "Cannot cancel — amount already held"
                                                                : "Only active holds can be cancelled"
                                                    }
                                                >
                                                    <span>
                                                        <IconButton
                                                            size="small"
                                                            color="error"
                                                            disabled={
                                                                !canCancel ||
                                                                deleteSubmitting === hold.id
                                                            }
                                                            onClick={() => handleDelete(hold)}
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

            {/* ── Create Hold Dialog ── */}
            <Dialog
                open={createOpen}
                onClose={() => !createSubmitting && setCreateOpen(false)}
                maxWidth="xs"
                fullWidth
            >
                <DialogTitle className="!py-2 !px-3 !border-b border-gray-200">
                    <Box className="flex items-center justify-between">
                        <span className="text-[12px] text-gray-800">New Salary Hold</span>
                        <IconButton
                            size="small"
                            onClick={() => !createSubmitting && setCreateOpen(false)}
                        >
                            <CloseIcon fontSize="small" className="text-gray-800 !w-4" />
                        </IconButton>
                    </Box>
                </DialogTitle>
                <DialogContent className="!px-2 !py-4">
                    <Stack spacing={3}>
                        <Autocomplete
                            options={employees}
                            getOptionLabel={(o) => o.label}
                            value={employees.find((e) => e.id === holdForm.employeeId) ?? null}
                            onChange={(_, v) => updateHold("employeeId", v?.id ?? "")}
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
                            <FormControl size="small" fullWidth>
                                <InputLabel className="!text-[11px]">Mode</InputLabel>
                                <Select
                                    label="Mode"
                                    value={holdForm.mode}
                                    onChange={(e) => updateHold("mode", e.target.value)}
                                    className="!text-[11px]"
                                >
                                    {MODE_OPTIONS.map((m) => (
                                        <MenuItem key={m.value} value={m.value} className="!text-[11px]">
                                            {m.label}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                            <TextField
                                size="small"
                                label={holdForm.mode === "PERCENT" ? "Value (%)" : "Value (₹)"}
                                type="number"
                                fullWidth
                                value={holdForm.value}
                                onChange={(e) => updateHold("value", Number(e.target.value))}
                                slotProps={{
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <span className="text-gray-800 ml-4">
                                                    {holdForm.mode === "PERCENT" ? "%" : "₹"}
                                                </span>
                                            </InputAdornment>
                                        ),
                                    },
                                }}
                            />
                        </Stack>

                        <TextField
                            size="small"
                            label="Months"
                            type="number"
                            fullWidth
                            value={holdForm.months}
                            onChange={(e) => updateHold("months", Number(e.target.value))}
                        />

                        <Stack direction="row" spacing={1}>
                            <FormControl size="small" fullWidth>
                                <InputLabel className="!text-[11px]">Start Year</InputLabel>
                                <Select
                                    label="Start Year"
                                    value={holdForm.startYear}
                                    onChange={(e) => updateHold("startYear", Number(e.target.value))}
                                    className="!text-[11px]"
                                >
                                    {yearOptions.map((y) => (
                                        <MenuItem key={y} value={y} className="!text-[11px]">
                                            {y}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                            <FormControl size="small" fullWidth>
                                <InputLabel className="!text-[11px]">Start Month</InputLabel>
                                <Select
                                    label="Start Month"
                                    value={holdForm.startMonth}
                                    onChange={(e) => updateHold("startMonth", Number(e.target.value))}
                                    className="!text-[11px]"
                                >
                                    {MONTHS.map((m, idx) => (
                                        <MenuItem key={m} value={idx + 1} className="!text-[11px]">
                                            {m}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </Stack>

                        <TextField
                            fullWidth
                            label="Remarks"
                            multiline
                            minRows={2}
                            value={holdForm.remarks}
                            onChange={(e) => updateHold("remarks", e.target.value)}
                            className="!text-[12px]"
                        />
                    </Stack>
                </DialogContent>
                <DialogActions className="!border-t !border-gray-200">
                    <Button
                        size="small"
                        onClick={() => setCreateOpen(false)}
                        disabled={createSubmitting}
                        className="!text-[11px] !border-gray-200 !text-gray-800 !min-w-0"
                        variant="outlined"
                    >
                        Close
                    </Button>
                    <Button
                        size="small"
                        variant="contained"
                        onClick={handleCreateSubmit}
                        disabled={createSubmitting}
                        className="!text-[11px] !min-w-0 !bg-primary"
                    >
                        {createSubmitting ? "Creating..." : "Create Hold"}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ── Probation Ending Dialog ── */}
            <Dialog
                open={probationOpen}
                onClose={() => setProbationOpen(false)}
                maxWidth="md"
                fullWidth
            >
                <DialogTitle className="!py-2 !px-3 border-b border-gray-200">
                    <Box className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="text-[12px] !whitespace-nowrap text-gray-800">
                                Probation Ending (next {probationDays} days / last 60 days)
                            </div>
                            <FormControl size="small" sx={{ minWidth: 90 }}>
                                <Select
                                    value={probationDays}
                                    onChange={(e) => {
                                        const d = Number(e.target.value);
                                        setProbationDays(d);
                                        fetchProbationEnding(d);
                                    }}
                                    className="!text-[11px] !h-7"
                                    sx={{ "& .MuiSelect-select": { py: "3px !important" } }}
                                >
                                    {[15, 30, 45, 60, 90].map((d) => (
                                        <MenuItem key={d} value={d} className="!text-[11px]">
                                            {d} days
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </div>
                        <IconButton
                            size="small"
                            onClick={() => setProbationOpen(false)}
                            className="!p-0.5"
                        >
                            <CloseIcon fontSize="small" className="text-gray-800" />
                        </IconButton>
                    </Box>
                </DialogTitle>
                <DialogContent className="!py-2 !px-3">
                    {probationLoading ? (
                        <Box className="py-8 flex justify-center">
                            <CircularProgress size={18} />
                        </Box>
                    ) : probationRows.length === 0 ? (
                        <Typography className="!text-[12px] !text-gray-500 !py-4 text-center">
                            No probation-ending employees found.
                        </Typography>
                    ) : (
                        <TableContainer className="max-h-[360px] overflow-auto !border !border-gray-200">
                            <Table size="small" stickyHeader>
                                <TableHead>
                                    <TableRow>
                                        <TableCell className="!font-bold">Employee</TableCell>
                                        <TableCell className="!font-bold">Joining</TableCell>
                                        <TableCell className="!font-bold">Probation Ends</TableCell>
                                        <TableCell className="!font-bold">Confirmation</TableCell>
                                        <TableCell align="right" className="!font-bold">Held So Far</TableCell>
                                        <TableCell align="right" className="!font-bold" />
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {probationRows.map((row, i) => (
                                        <TableRow key={row.employeeId} sx={getRowColor(i)}>
                                            <TableCell>
                                                <div className="text-[11px] font-medium text-gray-800">
                                                    {row.employeeName}
                                                </div>
                                                <div className="text-[9px] text-gray-500">
                                                    {row.employeeCode}
                                                </div>
                                            </TableCell>
                                            <TableCell className="!text-[11px] !text-gray-600">
                                                {row.joiningDate || "—"}
                                            </TableCell>
                                            <TableCell className="!text-[11px] !text-gray-600">
                                                {row.probationEnds || "—"}
                                            </TableCell>
                                            <TableCell className="!text-[11px] !text-gray-600">
                                                {row.confirmationDate || "—"}
                                            </TableCell>
                                            <TableCell
                                                align="right"
                                                className="!text-[11px] !font-semibold tabular-nums"
                                            >
                                                {fmt(row.heldSoFar)}
                                            </TableCell>
                                            <TableCell align="right">
                                                {row.holdId ? (
                                                    <span className="text-[10px] text-green-700 font-semibold">
                                                        Hold exists
                                                    </span>
                                                ) : (
                                                    <Tooltip title="Create hold for this employee">
                                                        <Button
                                                            size="small"
                                                            variant="outlined"
                                                            startIcon={<LockOutlinedIcon fontSize="small" />}
                                                            onClick={() => handleHoldFromProbation(row)}
                                                            className="!text-[10px] !h-6 !min-w-0 !px-2"
                                                        >
                                                            Hold
                                                        </Button>
                                                    </Tooltip>
                                                )}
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
                        onClick={() => setProbationOpen(false)}
                        className="!text-[11px] !min-w-0 !text-gray-800 !border-gray-200"
                        variant="outlined"
                    >
                        Close
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ── Release Dialog ── */}
            <Dialog
                open={releaseOpen}
                onClose={() => !releaseSubmitting && setReleaseOpen(false)}
                maxWidth="xs"
                fullWidth
            >
                <DialogTitle className="!py-2 !px-3 !border-b !border-gray-200">
                    <Box className="flex items-center justify-between">
                        <span className="text-[12px] text-gray-800">
                            Release Salary Holds
                        </span>
                        <IconButton
                            size="small"
                            onClick={() => !releaseSubmitting && setReleaseOpen(false)}
                            className="!p-0.5"
                        >
                            <CloseIcon fontSize="small" className="!w-4 text-gray-800" />
                        </IconButton>
                    </Box>
                </DialogTitle>
                <Divider />
                <DialogContent className="!py-4 !px-3 !mt-2">
                    <Stack spacing={3}>
                        <Typography className="!text-[11px] !text-gray-600">
                            Release creates <b>DRAFT</b> entries on the Arrears screen.
                            Approve them there before payout.
                        </Typography>

                        <Stack direction="row" spacing={1}>
                            <FormControl size="small" fullWidth>
                                <InputLabel className="!text-[11px]">Year</InputLabel>
                                <Select
                                    label="Year"
                                    value={releaseYear}
                                    onChange={(e) => setReleaseYear(Number(e.target.value))}
                                    className="!text-[11px]"
                                >
                                    {yearOptions.map((y) => (
                                        <MenuItem key={y} value={y} className="!text-[11px]">
                                            {y}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                            <FormControl size="small" fullWidth>
                                <InputLabel className="!text-[11px]">Month</InputLabel>
                                <Select
                                    label="Month"
                                    value={releaseMonth}
                                    onChange={(e) => setReleaseMonth(Number(e.target.value))}
                                    className="!text-[11px]"
                                >
                                    {MONTHS.map((m, idx) => (
                                        <MenuItem key={m} value={idx + 1} className="!text-[11px]">
                                            {m}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </Stack>

                        <FormControl size="small" fullWidth>
                            <InputLabel className="!text-[11px]">Which holds</InputLabel>
                            <Select
                                label="Which holds"
                                value={releaseUseSelection ? "selected" : "due"}
                                onChange={(e) =>
                                    setReleaseUseSelection(e.target.value === "selected")
                                }
                                className="!text-[11px]"
                            >
                                <MenuItem
                                    value="selected"
                                    disabled={selectedIds.size === 0}
                                    className="!text-[11px]"
                                >
                                    Selected ({selectedIds.size})
                                </MenuItem>
                                <MenuItem value="due" className="!text-[11px]">
                                    All due holds
                                </MenuItem>
                            </Select>
                        </FormControl>
                    </Stack>
                </DialogContent>
                <DialogActions className="!px-3 !pb-2.5 !border-t !border-gray-200">
                    <Button
                        size="small"
                        onClick={() => setReleaseOpen(false)}
                        disabled={releaseSubmitting}
                        className="!text-[11px] !min-w-0 !text-gray-800 !border-gray-200"
                        variant="outlined"
                    >
                        Cancel
                    </Button>
                    <Button
                        size="small"
                        variant="contained"
                        onClick={handleReleaseSubmit}
                        disabled={releaseSubmitting}
                        className="!text-[11px] !min-w-0 !bg-primary"
                    >
                        {releaseSubmitting ? "Releasing..." : "Release"}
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