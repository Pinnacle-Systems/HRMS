import { useEffect, useMemo, useState } from "react";
import {
  Chip,
  CircularProgress,
  type ChipProps,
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
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import {
  approvalWorkflowService,
  type ApprovalRequest,
} from "../../../../services/modules/approvalWorkflow";
import { useUI } from "../../../../context/Snackbar";
import { formatDateTime } from "../../../../utils/dateFormatter";
import { getRowColor } from "../../../const";
import { getErrorMessage } from "./approvalMatrixShared";
import { Toolbar, cardClass, drawerProps, mutedClass } from "./approvalUi";

const statusColor = (status: string): ChipProps["color"] => {
  switch (status?.toLowerCase()) {
    case "pending":
      return "warning";
    case "approved":
      return "success";
    case "rejected":
      return "error";
    default:
      return "default";
  }
};

const decisionColor = (decision: string): ChipProps["color"] => {
  switch (decision?.toLowerCase()) {
    case "approved":
      return "success";
    case "rejected":
      return "error";
    default:
      return "default";
  }
};

// const formatDate = (value?: string | null) => {
//   if (!value) return "—";
//   const d = new Date(value);
//   if (isNaN(d.getTime())) return "—";
//   return d.toLocaleString();
// };

export default function PendingApprovals() {
  const [requests, setRequests] = useState<ApprovalRequest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<ApprovalRequest | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const { showSpinner, hideSpinner } = useUI();

  const loadPending = async () => {
    showSpinner();
    setError(null);
    try {
      const res = await approvalWorkflowService.getPendingApprovalsForMe();
      setRequests(res?.data ?? []);
    } catch (e) {
      setError(getErrorMessage(e, "Failed to load pending approvals"));
      setRequests([]);
    } finally {
      hideSpinner();
    }
  };

  useEffect(() => {
    void loadPending();
     
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter((r) =>
      [r.workflowName, r.moduleName, r.submittedByName, r.status, r.recordId]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [requests, search]);

  const openDetail = async (req: ApprovalRequest) => {
    setSelected(req);
    setDetailLoading(true);
    try {
      const res = await approvalWorkflowService.getApprovalRequestById(req.id);
      if (res?.data) setSelected(res.data);
    } catch {
      // fall back to list row data
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <Toolbar hint="Requests waiting for your decision. Select one to see its approval steps. Held changes are approved or rejected under All changes.">
        <TextField
          size="small"
          placeholder="Search requests"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{width: "250px"}}
        />
        {/* <Tooltip title="Refresh">
          <IconButton size="small" aria-label="Refresh" onClick={loadPending} sx={{ color: "inherit" }}>
            <RefreshIcon fontSize="small" />
          </IconButton>
        </Tooltip> */}
      </Toolbar>

      {/* Body */}
      {error ? (
        <div className="py-10 text-center text-red-600">{error}</div>
      ) : (
        <TableContainer className={cardClass}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Request</TableCell>
                <TableCell>Submitted by</TableCell>
                <TableCell>Waiting at</TableCell>
                <TableCell width={110}>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center" sx={{ py: 4 }}>
                    <div className="py-6">{search ? "Nothing matches your search." : "Nothing is waiting for you."}</div>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((r, idx) => {
                  const currentLevel = r.levels?.find((l) => l.current);
                  return (
                    <TableRow
                      key={r.id}
                      sx={getRowColor(idx)}
                      className="!cursor-pointer"
                      tabIndex={0}
                      onClick={() => openDetail(r)}
                      onKeyDown={(e) => e.key === "Enter" && void openDetail(r)}
                    >
                      <TableCell>
                        <span className="font-medium">{r.workflowName}</span>
                        <span className={`block text-[11px] ${mutedClass}`}>{r.moduleName}</span>
                      </TableCell>
                      <TableCell>
                        {r.submittedByName || "-"}
                        <span className={`block text-[11px] ${mutedClass}`}>
                          {formatDateTime(r.submittedAt)}
                        </span>
                      </TableCell>
                      <TableCell>
                        {currentLevel?.levelTitle ?? `Level ${r.currentLevelSeq ?? "-"}`}
                      </TableCell>
                      <TableCell>
                        <Chip size="small" label={r.status} color={statusColor(r.status)} />
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Detail Drawer */}
      <Drawer {...drawerProps} open={!!selected} onClose={() => setSelected(null)}>
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-gray-200 p-2">
            <Typography variant="h6" className="!font-bold">
              Approval request
            </Typography>
            <IconButton onClick={() => setSelected(null)}>
              <CloseIcon fontSize="small" sx={{ color: "var(--text-primary)" }} />
            </IconButton>
          </div>

          {detailLoading ? (
            <div className="flex justify-center py-16 p-4 flex-1">
              <CircularProgress size={28} />
            </div>
          ) : selected ? (
            <div className="flex-1 overflow-y-auto p-4">
              <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                <Info label="Workflow" value={selected.workflowName} />
                <Info label="Module" value={selected.moduleName} />
                <Info label="Status">
                  <Chip
                    size="small"
                    label={selected.status}
                    color={statusColor(selected.status)}
                  />
                </Info>
                <Info
                  label="Current Level"
                  value={String(selected.currentLevelSeq ?? "—")}
                />
                <Info label="Submitted By" value={selected.submittedByName} />
                <Info
                  label="Submitted At"
                  value={formatDateTime(selected.submittedAt)}
                />
                <Info label="Record ID" value={selected.recordId} />
                <Info label="Decided At" value={formatDateTime(selected.decidedAt)} />
              </div>

              <Divider className="!my-4 border border-gray-200" />

              <Typography variant="subtitle1" className="!font-semibold text-[var(--text-primary)] mb-2">
                Levels
              </Typography>

              <div className="flex flex-col gap-4">
                {(selected.levels ?? []).map((lvl) => (
                  <div
                    key={lvl.seqNo}
                    className={`rounded-lg border p-3 ${
                      lvl.current
                        ? "border-blue-400 bg-[color-mix(in_srgb,#3b82f6_10%,transparent)]"
                        : "border-gray-200"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        {lvl.cleared ? (
                          <CheckCircleIcon
                            fontSize="small"
                            className="!text-green-600"
                          />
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
                      {lvl.current && (
                        <Chip size="small" color="info" label="Current" />
                      )}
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
                            label={`${a.employeeName}${
                              a.employeeCode ? ` (${a.employeeCode})` : ""
                            }`}
                          />
                        ))}
                        {(lvl.approvers ?? []).length === 0 && (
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
                        {(lvl.decisions ?? []).map((d, idx) => (
                          <div
                            key={idx}
                            className="rounded-md border border-gray-200 p-2"
                          >
                            <div className="flex items-center justify-between">
                              <Typography
                                variant="body2"
                                className="!font-medium"
                              >
                                {d.approverName}
                              </Typography>
                              <Chip
                                size="small"
                                label={d.decision}
                                color={decisionColor(d.decision)}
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
                              {formatDateTime(d.decidedAt)}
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
              </div>
            </div>
          ) : null}
        </div>
      </Drawer>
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