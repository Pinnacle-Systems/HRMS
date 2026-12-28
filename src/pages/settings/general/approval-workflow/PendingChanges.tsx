import { useEffect, useMemo, useState } from "react";
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    type ChipProps,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    Drawer,
    IconButton,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import UndoIcon from "@mui/icons-material/Undo";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import {
    approvalWorkflowService,
    type ApprovalChange,
    type ApprovalChangeDecision,
    type ApprovalChangeStatus,
} from "../../../../services/modules/approvalWorkflow";
import { useUI } from "../../../../context/Snackbar";
import { formatDateTime } from "../../../../utils/dateFormatter";
import { getRowColor } from "../../../const";
import { getErrorMessage } from "./approvalMatrixShared";
import { Segmented, Toolbar, cardClass, dialogSlotProps, drawerProps, mutedClass } from "./approvalUi";

// ---------- Helpers ----------
const formatDate = (value?: string | null) => {
    if (!value) return "—";
    const d = new Date(value);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleString();
};

const statusColor = (status: string): ChipProps["color"] => {
    switch (status?.toLowerCase()) {
        case "pending_approval":
        case "pending":
            return "warning";
        case "approved":
            return "success";
        case "rejected":
            return "error";
        case "returned":
            return "info";
        default:
            return "default";
    }
};

const statusLabel = (status: string) => {
    switch (status?.toLowerCase()) {
        case "pending_approval":
            return "Waiting";
        case "approved":
            return "Approved";
        case "rejected":
            return "Rejected";
        case "returned":
            return "Returned";
        default:
            return status;
    }
};

/** What a held request does, in everyday words. */
const methodLabel = (method: string) => {
    switch (method?.toUpperCase()) {
        case "POST":
            return "Create";
        case "PUT":
        case "PATCH":
            return "Edit";
        case "DELETE":
            return "Delete";
        default:
            return method;
    }
};

const TABS: Array<{ label: string; value: "" | ApprovalChangeStatus }> = [
    { label: "All", value: "" },
    { label: "Waiting", value: "pending_approval" },
    { label: "Approved", value: "approved" },
    { label: "Rejected", value: "rejected" },
    { label: "Returned", value: "returned" },
];

// ---------- Component ----------
export default function PendingChanges() {
    const { showSnackbar, showSpinner, hideSpinner } = useUI();

    const [changes, setChanges] = useState<ApprovalChange[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [statusTab, setStatusTab] = useState<"" | ApprovalChangeStatus>("");
    const [search, setSearch] = useState("");

    const [selected, setSelected] = useState<ApprovalChange | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);

    // Decision dialog
    const [decisionOpen, setDecisionOpen] = useState(false);
    const [decisionValue, setDecisionValue] =
        useState<ApprovalChangeDecision>("approved");
    const [decisionComments, setDecisionComments] = useState("");
    const [deciding, setDeciding] = useState(false);

    // ---------- Load ----------
    const loadChanges = async (opts?: { silent?: boolean }) => {
        setError(null);
        if (!opts?.silent) {
            setLoading(true);
            showSpinner();
        }
        try {
            const res = await approvalWorkflowService.getApprovalChanges({
                status: statusTab || undefined,
            });
            setChanges(res.data ?? []);
        } catch (err) {
            setError(getErrorMessage(err, "Failed to load pending changes."));
            setChanges([]);
        } finally {
            if (!opts?.silent) {
                setLoading(false);
                hideSpinner();
            }
        }
    };

    useEffect(() => {
        void loadChanges();
         
    }, [statusTab]);

    // ---------- Filtered ----------
    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return changes;
        return changes.filter((c) =>
            [
                c.workflowName,
                c.approval?.moduleName,
                c.path,
                c.requestedBy,
                c.approval?.submittedByName,
                c.status,
            ]
                .filter(Boolean)
                .some((v) => String(v).toLowerCase().includes(q))
        );
    }, [changes, search]);

    // ---------- Detail ----------
    const openDetail = async (change: ApprovalChange) => {
        setSelected(change);
        setDetailLoading(true);
        try {
            const res = await approvalWorkflowService.getApprovalChangeById(change.id);
            if (res?.data) setSelected(res.data);
        } catch {
            // fall back to row data
        } finally {
            setDetailLoading(false);
        }
    };

    // ---------- Decision ----------
    const canDecide = (c: ApprovalChange | null) =>
        !!c && c.status === "pending_approval";

    const openDecision = (initial: ApprovalChangeDecision) => {
        setDecisionValue(initial);
        setDecisionComments("");
        setDecisionOpen(true);
    };

    const submitDecision = async () => {
        if (!selected) return;
        setDeciding(true);
        try {
            const res = await approvalWorkflowService.decideApprovalChange(
                selected.id,
                {
                    decision: decisionValue,
                    comments: decisionComments.trim() || undefined,
                }
            );
            showSnackbar(`Change ${decisionValue}.`, "success");
            setDecisionOpen(false);
            // Refresh drawer + list
            if (res.data) setSelected(res.data);
            await loadChanges({ silent: true });
        } catch (err) {
            showSnackbar(getErrorMessage(err, "Failed to submit decision."), "error");
        } finally {
            setDeciding(false);
        }
    };

    // ---------- Render ----------
    return (
        <div className="space-y-2">
            <Toolbar hint="Changes that were held for approval. Select one to see it and decide.">
                <TextField
                    size="small"
                    placeholder="Search changes"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    sx={{width: "250px"}}
                />
                {/* <Tooltip title="Refresh">
                    <span>
                        <IconButton size="small" aria-label="Refresh" onClick={() => void loadChanges()} disabled={loading} sx={{ color: "inherit" }}>
                            <RefreshIcon fontSize="small" />
                        </IconButton>
                    </span>
                </Tooltip> */}
            </Toolbar>

            <Segmented
                label="Filter by status"
                value={statusTab || "all"}
                onChange={(v) => setStatusTab(v === "all" ? "" : v)}
                options={TABS.map((t) => ({ value: t.value || ("all" as const), label: t.label }))}
            />

            {/* Body */}
            {error ? (
                <Alert
                    severity="error"
                    variant="outlined"
                    action={
                        <Button color="inherit" size="small" onClick={() => void loadChanges()}>
                            Retry
                        </Button>
                    }
                >
                    {error}
                </Alert>
            ) : (
                <TableContainer className={cardClass}>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Change</TableCell>
                                <TableCell>Requested by</TableCell>
                                <TableCell width={110}>Status</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={3} align="center" sx={{ py: 4 }}>
                                        <CircularProgress size={24} />
                                    </TableCell>
                                </TableRow>
                            ) : filtered.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={3} align="center" sx={{ py: 4 }}>
                                        <div className="py-6">No changes{statusTab ? ` with status “${statusLabel(statusTab)}”` : ""}.</div>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filtered.map((c, idx) => (
                                    <TableRow
                                        key={c.id}
                                        sx={getRowColor(idx)}
                                        className="!cursor-pointer"
                                        tabIndex={0}
                                        onClick={() => openDetail(c)}
                                        onKeyDown={(e) => e.key === "Enter" && void openDetail(c)}
                                    >
                                        <TableCell>
                                            <span className="font-medium">
                                                {methodLabel(c.method)} · {c.workflowName}
                                            </span>
                                            <span className={`block break-all text-[11px] ${mutedClass}`}>{c.path}</span>
                                        </TableCell>
                                        <TableCell>
                                            {c.approval?.submittedByName || c.requestedBy || "—"}
                                            <span className={`block text-[11px] ${mutedClass}`}>
                                                {formatDateTime(c.submittedAt)}
                                            </span>
                                        </TableCell>
                                        <TableCell>
                                            <Chip size="small" label={statusLabel(c.status)} color={statusColor(c.status)} />
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            {/* Detail Drawer */}
            <Drawer {...drawerProps} open={!!selected} onClose={() => setSelected(null)}>
                <div className="flex h-full flex-col">
                    <div className="flex items-start justify-between gap-3 p-3 border-b border-gray-200">
                        <div>
                            <Typography variant="h6" className="!font-bold !text-[var(--text-primary)]">
                                Held Change
                            </Typography>
                            {selected && (
                                <Typography variant="caption" className="!text-gray-500">
                                    {selected.workflowName}
                                    {selected.approval?.moduleName
                                        ? ` · ${selected.approval.moduleName}`
                                        : ""}
                                </Typography>
                            )}
                        </div>
                        <IconButton onClick={() => setSelected(null)}>
                            <CloseIcon sx={{ color: "var(--text-primary)" }} />
                        </IconButton>
                    </div>

                    {detailLoading ? (
                        <div className="flex justify-center py-16">
                            <CircularProgress size={28} />
                        </div>
                    ) : selected ? (
                        <div className="flex-1 overflow-y-auto p-4">
                            {/* Meta grid */}
                            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
                                <Info label="Status">
                                    <Chip
                                        size="small"
                                        label={statusLabel(selected.status)}
                                        color={statusColor(selected.status)}
                                    />
                                </Info>
                                <Info label="Submitted At" value={formatDate(selected.submittedAt)} />
                                <Info label="Requested By" value={selected.requestedBy || "—"} />
                                <Info label="Decided At" value={formatDate(selected.decidedAt)} />
                                <Info
                                    label="Current Level"
                                    value={
                                        selected.approval?.levels?.find((l) => l.current)?.levelTitle ||
                                        (selected.approval?.currentLevelSeq
                                            ? String(selected.approval.currentLevelSeq)
                                            : "—")
                                    }
                                />
                                <Info
                                    label="Decision Comments"
                                    value={selected.decisionComments || "—"}
                                />
                            </div>

                            <Divider className="!my-4 !border !border-gray-200" />

                            {/* Held request */}
                            <Typography variant="subtitle1" className="!font-semibold !mb-2 !text-[var(--text-primary)]">
                                What was requested
                            </Typography>
                            <div className="rounded-md border border-gray-200 p-3 space-y-2">
                                <p className="text-sm font-medium">
                                    {methodLabel(selected.method)} · {selected.workflowName}
                                </p>
                                <code className={`block break-all text-[11px] ${mutedClass}`}>
                                    {selected.method} {selected.path}
                                </code>
                                {selected.query && (
                                    <div>
                                        <Typography variant="caption" className="!text-gray-500">
                                            Query
                                        </Typography>
                                        <pre className="mt-0.5 whitespace-pre-wrap break-all rounded bg-[var(--bg-secondary)] p-2 text-[11px]">
                                            {selected.query}
                                        </pre>
                                    </div>
                                )}
                                {selected.body && Object.keys(selected.body).length > 0 && (
                                    <div>
                                        <Typography variant="caption" className="!text-gray-500">
                                            Body
                                        </Typography>
                                        <pre className="mt-0.5 max-h-60 overflow-auto whitespace-pre-wrap break-all rounded bg-[var(--bg-secondary)] p-2 text-[11px]">
                                            {JSON.stringify(selected.body, null, 2)}
                                        </pre>
                                    </div>
                                )}
                            </div>

                            <Divider className="!my-4" />

                            {/* Approval progress */}
                            <Typography variant="subtitle1" className="!font-semibold !mb-2 !text-[var(--text-primary)]">
                                Approval Progress
                            </Typography>
                            <div className="flex flex-col gap-3">
                                {(selected.approval?.levels ?? []).map((lvl) => (
                                    <div
                                        key={lvl.seqNo}
                                        className={`rounded-lg border p-3 ${lvl.current ? "border-blue-400 bg-[color-mix(in_srgb,#3b82f6_10%,transparent)]" : "border-gray-200"
                                            }`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-1">
                                                {lvl.cleared ? (
                                                    <CheckCircleIcon fontSize="small" className="!text-green-600" />
                                                ) : (
                                                    <RadioButtonUncheckedIcon
                                                        fontSize="small"
                                                        className="!text-gray-400"
                                                    />
                                                )}
                                                <Typography className="!font-medium">
                                                    {lvl.levelTitle || `Level ${lvl.seqNo}`}
                                                </Typography>
                                            </div>
                                            {lvl.current && <Chip size="small" color="info" label="Current" />}
                                        </div>

                                        <div className="mt-2">
                                            <Typography variant="caption" className="!text-gray-500">
                                                Approvers
                                            </Typography>
                                            <div className="mt-1 flex flex-wrap gap-1">
                                                {(lvl.approvers ?? []).map((a) => (
                                                    <Chip
                                                        key={a.employeeId}
                                                        size="small"
                                                        variant="outlined"
                                                        label={`${a.employeeName}${a.employeeCode ? ` (${a.employeeCode})` : ""
                                                            }`}
                                                    />
                                                ))}
                                                {(lvl.approverRoles ?? []).map((r) => (
                                                    <Chip
                                                        key={r}
                                                        size="small"
                                                        color="primary"
                                                        variant="outlined"
                                                        label={r}
                                                    />
                                                ))}
                                                {(lvl.approvers ?? []).length === 0 &&
                                                    (lvl.approverRoles ?? []).length === 0 && (
                                                        <Typography variant="body2" className="!text-gray-400">
                                                            No approvers
                                                        </Typography>
                                                    )}
                                            </div>
                                        </div>

                                        <div className="mt-3">
                                            <Typography variant="caption" className="!text-gray-500">
                                                Decisions
                                            </Typography>
                                            <div className="mt-1 flex flex-col gap-2">
                                                {(lvl.decisions ?? []).map((d, i) => (
                                                    <div
                                                        key={i}
                                                        className="rounded-md border border-gray-200 p-2"
                                                    >
                                                        <div className="flex items-center justify-between">
                                                            <Typography variant="body2" className="!font-medium">
                                                                {d.approverName}
                                                            </Typography>
                                                            <Chip
                                                                size="small"
                                                                label={d.decision}
                                                                color={statusColor(d.decision)}
                                                            />
                                                        </div>
                                                        {d.comments && (
                                                            <Typography
                                                                variant="body2"
                                                                className="!text-gray-600 mt-1"
                                                            >
                                                                {d.comments}
                                                            </Typography>
                                                        )}
                                                        <Typography
                                                            variant="caption"
                                                            className="!text-gray-400"
                                                        >
                                                            {formatDate(d.decidedAt)}
                                                        </Typography>
                                                    </div>
                                                ))}
                                                {(lvl.decisions ?? []).length === 0 && (
                                                    <Typography variant="body2" className="!text-gray-400">
                                                        No decisions yet
                                                    </Typography>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {(selected.approval?.levels ?? []).length === 0 && (
                                    <Typography variant="body2" className="!text-gray-400">
                                        No approval levels.
                                    </Typography>
                                )}
                            </div>

                            {/* Applied outcome */}
                            {(selected.appliedHttpStatus != null ||
                                selected.appliedResponse) && (
                                    <>
                                        <Divider className="!my-4" />
                                        <Typography variant="subtitle1" className="!font-semibold !mb-2">
                                            Applied Outcome
                                        </Typography>
                                        <div className="rounded-md border border-gray-200 p-3 space-y-2">
                                            {selected.appliedHttpStatus != null && (
                                                <Box className="flex items-center gap-2">
                                                    <Typography variant="caption" className="!text-gray-500">
                                                        HTTP status
                                                    </Typography>
                                                    <Chip
                                                        size="small"
                                                        variant="outlined"
                                                        color={
                                                            selected.appliedHttpStatus >= 200 &&
                                                                selected.appliedHttpStatus < 300
                                                                ? "success"
                                                                : "error"
                                                        }
                                                        label={selected.appliedHttpStatus}
                                                    />
                                                </Box>
                                            )}
                                            {selected.appliedResponse && (
                                                <div>
                                                    <Typography variant="caption" className="!text-gray-500">
                                                        Response
                                                    </Typography>
                                                    <pre className="mt-0.5 max-h-60 overflow-auto whitespace-pre-wrap break-all rounded bg-[var(--bg-secondary)] p-2 text-[11px]">
                                                        {selected.appliedResponse}
                                                    </pre>
                                                </div>
                                            )}
                                        </div>
                                    </>
                                )}


                        </div>
                    ) : null}
                    <div className="p-3 border-t border-gray-200">
                        {/* Decisions */}
                        {canDecide(selected) && (
                            <>
                                {/* <Divider className="!my-4" /> */}
                                <div className="flex flex-wrap justify-end gap-2">
                                    <Button
                                        variant="outlined"
                                        color="inherit"
                                        className="!text-[var(--text-primary)] !border-gray-200"
                                        startIcon={<UndoIcon />}
                                        onClick={() => openDecision("returned")}
                                        disabled={deciding}
                                    >
                                        Return
                                    </Button>
                                    <Button
                                        variant="contained"
                                        color="error"
                                        startIcon={<CancelIcon />}
                                        onClick={() => openDecision("rejected")}
                                        disabled={deciding}
                                    >
                                        Reject
                                    </Button>
                                    <Button
                                        variant="contained"
                                        disableElevation
                                        color="success"
                                        startIcon={<CheckCircleIcon />}
                                        onClick={() => openDecision("approved")}
                                        disabled={deciding}
                                    >
                                        Approve
                                    </Button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </Drawer>

            {/* Decision Dialog */}
            <Dialog
                open={decisionOpen}
                onClose={() => !deciding && setDecisionOpen(false)}
                fullWidth
                maxWidth="sm"
                slotProps={dialogSlotProps}
            >
                <DialogTitle className="flex items-center justify-between !p-3 !border-b !border-gray-200">
                    <span className="!ml-2">
                        {decisionValue === "approved"
                            ? "Approve change"
                            : decisionValue === "rejected"
                                ? "Reject change"
                                : "Return change"}
                    </span>
                    <IconButton
                        onClick={() => setDecisionOpen(false)}
                        disabled={deciding}
                    >
                        <CloseIcon className="!text-[var(--text-primary)] !w-4" />
                    </IconButton>
                </DialogTitle>
                <DialogContent className="!p-4 space-y-4">
                    <TextField
                        label="Comments"
                        fullWidth
                        multiline
                        minRows={3}
                        value={decisionComments}
                        onChange={(e) => setDecisionComments(e.target.value)}
                        placeholder="Optional — but recommended for reject/return."
                    />

                    {decisionValue === "approved" && (
                        <Alert severity="info" variant="outlined" sx={{ "& .MuiAlert-message": { color: "var(--text-primary)" } }}>
                            If this is the final approval, the original request will be
                            replayed and applied. The outcome will appear in the
                            <strong> Applied Outcome </strong> section.
                        </Alert>
                    )}
                </DialogContent>
                <DialogActions className="!border-t !border-gray-200 !p-3">
                    <Button
                        onClick={() => setDecisionOpen(false)}
                        disabled={deciding}
                        variant="outlined"
                        className="!text-[var(--text-primary)] !border-gray-300"
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        disableElevation
                        className="!bg-primary"
                        onClick={submitDecision}
                        disabled={deciding}
                        startIcon={deciding ? <CircularProgress size={14} color="inherit" /> : null}
                    >
                        {deciding
                            ? "Submitting..."
                            : decisionValue === "approved"
                                ? "Approve"
                                : decisionValue === "rejected"
                                    ? "Reject"
                                    : "Return"}
                    </Button>
                </DialogActions>
            </Dialog>
        </div>
    );
}

function Info({
    label,
    value,
    children,
}: {
    label: string;
    value?: string;
    children?: React.ReactNode;
}) {
    return (
        <div>
            <Typography variant="caption" className="!text-gray-500">
                {label}
            </Typography>
            <div className="mt-0.5 text-[var(--text-primary)]">
                {children ?? <Typography variant="body2">{value || "—"}</Typography>}
            </div>
        </div>
    );
}