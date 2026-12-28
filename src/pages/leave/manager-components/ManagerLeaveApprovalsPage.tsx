import { useEffect, useMemo, useState } from "react";
import {
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  IconButton,
  Menu,
  MenuItem,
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
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import type { Dayjs } from "dayjs";
import ApprovalActionBar from "../../../components/ApprovalActionBar";
import DataState from "../../../components/DataState";
import DetailsDialog from "../../../components/DetailsDialog";
import { GlobalPagination } from "../../../components/GlobalPagination";
import { useUI } from "../../../context/Snackbar";
import { useAuth } from "../../../auth/authContext";
import { resolveEmployeeIdFromSession } from "../../../auth/sessionIdentity";
import { leaveService } from "../../../services/modules/leave";
import type {
  LeaveCalculationResult,
  LeaveRequest,
  LeaveRequestStatus,
  LeaveType,
} from "../../../services/modules/leaveTypes";
import LeaveFilterBar from "../components/LeaveFilterBar";
import LeavePageShell from "../components/LeavePageShell";
import { formatDate } from "../leaveFormatters";
import LeaveStatusBadge from "../components/LeaveStatusBadge";
import {
  leaveTableActionHeaderCellClassName,
  leaveTableClassName,
  leaveTableHeaderCellClassName,
  leaveTableHeaderRowSx,
  leaveTableSx,
} from "../components/leaveTableStyles";
import {
  getLeaveStatusMeta,
  leaveRequestStatusOptions,
} from "../leaveStatusMeta";
import { getTeamOverlap } from "../leaveRules";
import dayjs from "dayjs";
import { getRowColor } from "../../const";
import {
  AttachFileOutlined,
  CheckCircleOutlineOutlined,
  FolderOutlined,
  GroupOutlined,
  MoreVertOutlined,
  PersonAddAltOutlined,
} from "@mui/icons-material";
import { CalendarIcon, ClockIcon } from "@mui/x-date-pickers";
import { EmployeeSelector } from "../../../components/policy-management/common/EmployeeSelector";
import { formatDateTime } from "../../../utils/dateFormatter";
import { employeeService } from "../../../services/modules/employees";
import { useAccess } from "../../../hooks/useAccess";

type ActionKind = "approve" | "reject" | "clarify" | "hrVerify" | "delegate";
type ActionDialogState = {
  kind: ActionKind;
  request: LeaveRequest;
} | null;

interface EmployeeOption {
  id: string;
  label: string;
  code?: string;
}

export default function ManagerLeaveApprovalsPage() {
  const { can } = useAccess();
  const { session } = useAuth();
  const { showSnackbar, showSpinner, hideSpinner } = useUI();
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [allManagerRequests, setAllManagerRequests] = useState<LeaveRequest[]>(
    [],
  );
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [status, setStatus] = useState<LeaveRequestStatus | "">("PENDING");
  const [department, setDepartment] = useState("");
  const [leaveTypeId, setLeaveTypeId] = useState("");
  const [fromDate, setFromDate] = useState<Dayjs | null>(null);
  const [toDate, setToDate] = useState<Dayjs | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(
    null,
  );
  const [detailCalculation, setDetailCalculation] =
    useState<LeaveCalculationResult | null>(null);
  const [teamOverlap, setTeamOverlap] = useState<LeaveRequest[]>([]);
  const [actionDialog, setActionDialog] = useState<ActionDialogState>(null);
  const [actionComments, setActionComments] = useState("");
  const [actionError, setActionError] = useState("");
  const currentManagerEmployeeId = resolveEmployeeIdFromSession(session);
  const [actionAnchorEl, setActionAnchorEl] = useState<HTMLElement | null>(
    null,
  );
  const [actionRequest, setActionRequest] = useState<LeaveRequest | null>(null);
  const isAdmin = session?.user.roles.includes("ADMIN");
  const [manager, setManager] = useState<any>(null);
  const [auditEntries, setAuditEntries] = useState<any[]>([]);

  // ─── Delegation state ───────────────────────────────────────────────
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [delegateEmployeeId, setDelegateEmployeeId] = useState<string>("");

  const loadEmployees = async () => {
    try {
      const res: any = await employeeService.getEmployees({
        includeActive: true,
        branch: session?.branchId || undefined,
      });
      const list = res?.data?.content || res?.data || res || [];
      setEmployees(
        Array.isArray(list)
          ? list.map((e: any) => ({
              id: e.id,
              label: e.name,
              code: e.employeeId,
            }))
          : [],
      );
    } catch {
      /* silent — delegation still usable if list empty */
    }
  };

  const loadRequests = async () => {
    setLoading(true);
    showSpinner();
    try {
      const response: any = await leaveService.getManagerLeaveApprovals(
        {
          page: page - 1,
          size: limit,
          sort: "createdAt,DESC",
          status: status || "PENDING",
          leaveTypeId: leaveTypeId || undefined,
          fromDate: fromDate?.format("YYYY-MM-DD"),
          toDate: toDate?.format("YYYY-MM-DD"),
          managerId: manager?.id || undefined,
        },
        manager?.id,
        isAdmin,
      );
      setRequests(response.data?.content ?? []);
      setTotal(response.data?.totalElements ?? 0);
    } catch (err: any) {
      showSnackbar(err?.message || "Failed to load approval inbox", "error");
    } finally {
      hideSpinner();
      setLoading(false);
    }
  };

  const loadLookups = async () => {
    try {
      const [typeResponse, managerResponse]: any = await Promise.all([
        leaveService.getLeaveTypes({ page: 0, size: 50, sort: "name,ASC" }),
        leaveService.getMyManagerLeaveApprovals({
          page: 0,
          size: 100,
          sort: "createdAt,DESC",
        }),
      ]);
      setLeaveTypes(typeResponse.data ?? []);
      setAllManagerRequests(managerResponse.data?.content ?? []);
    } catch (err: any) {
      showSnackbar(err?.message || "Failed to load approval filters", "error");
    }
  };

  useEffect(() => {
    loadLookups();
    loadEmployees();
  }, [currentManagerEmployeeId]);

  useEffect(() => {
    loadRequests();
  }, [
    page,
    limit,
    status,
    department,
    leaveTypeId,
    fromDate,
    toDate,
    manager,
    currentManagerEmployeeId,
  ]);

  const handleLimitChange = (newLimit: number) => {
    setLimit(newLimit);
    setPage(1);
  };

  const openDetail = async (request: LeaveRequest) => {
    setAuditEntries([]);
    try {
      const attachmentResponse: any = await leaveService.getLeaveAttachments(
        request.id,
      );
      request.attachments = attachmentResponse.data || [];
    } catch (error) {
      console.error("Failed to load attachments:", error);
      request.attachments = [];
    }
    setSelectedRequest(request);
    setTeamOverlap(getTeamOverlap(request, allManagerRequests));

    try {
      const calculationResponse: any = await leaveService.calculateLeaveDays({
        employeeId: request.employeeId,
        leaveTypeId: request.leaveTypeId,
        fromDate: request.fromDate,
        toDate: request.toDate,
      });
      setDetailCalculation(calculationResponse.data ?? null);
    } catch (error) {
      console.error("Failed to load details:", error);
      setDetailCalculation(null);
      setAuditEntries([]);
    }
  };

  const openActionDialog = (kind: ActionKind, request: any) => {
    setActionDialog({ kind, request });
    setActionComments("");
    setActionError("");
    setDelegateEmployeeId("");
    // close any open menu
    closeActionMenu();
  };

  const closeActionDialog = () => {
    setActionDialog(null);
    setActionComments("");
    setActionError("");
    setDelegateEmployeeId("");
  };

  const handleHrVerification = async (request: LeaveRequest) => {
    setActionDialog({ kind: "hrVerify", request });
    setActionComments("");
    setActionError("");
  };

  const submitAction = async () => {
    if (!actionDialog) return;

    const comments = actionComments.trim();

    // ─── Validation ────────────────────────────────────────────────────
    if (actionDialog.kind === "delegate") {
      if (!delegateEmployeeId) {
        setActionError("Please select an employee to delegate to");
        return;
      }
      if (delegateEmployeeId === actionDialog.request.employeeId) {
        setActionError("Cannot delegate to the same employee");
        return;
      }
    } else if (
      actionDialog.kind !== "approve" &&
      actionDialog.kind !== "hrVerify" &&
      !comments
    ) {
      setActionError(
        actionDialog.kind === "reject"
          ? "Rejection reason is required"
          : "Clarification comments are required",
      );
      return;
    }

    showSpinner();
    try {
      const payload: any = {
        comments: comments || "Send by manager",
        lopLeaveTypeId: actionDialog.request.leaveTypeId,
      };

      let response: any;
      if (actionDialog.kind === "approve") {
        response = await leaveService.approveLeave(
          actionDialog.request.id,
          payload,
        );
      } else if (actionDialog.kind === "reject") {
        response = await leaveService.rejectLeave(
          actionDialog.request.id,
          payload,
        );
      } else if (actionDialog.kind === "clarify") {
        response = await leaveService.requestLeaveClarification(
          actionDialog.request.id,
          payload,
        );
      } else if (actionDialog.kind === "hrVerify") {
        response = await leaveService.sendToHrVerification(
          actionDialog.request.id,
          payload,
        );
      } else if (actionDialog.kind === "delegate") {
        response = await leaveService.delegateLeave(actionDialog.request.id, {
          delegateEmployeeId,
          comments: comments || undefined,
        });
      }

      if (response?.success !== false) {
        showSnackbar(
          response?.message || "Leave request updated",
          "success",
        );
        closeActionDialog();
        setSelectedRequest(null);
        await loadLookups();
        await loadRequests();
      }
    } catch (err: any) {
      showSnackbar(err?.message || "Failed to update leave request", "error");
    } finally {
      hideSpinner();
    }
  };

  const resetFilters = () => {
    setStatus("PENDING");
    setDepartment("");
    setLeaveTypeId("");
    setFromDate(null);
    setToDate(null);
    setPage(1);
  };

  const openActionMenu = (
    event: React.MouseEvent<HTMLElement>,
    request: LeaveRequest,
  ) => {
    setActionAnchorEl(event.currentTarget);
    setActionRequest(request);
  };

  const closeActionMenu = () => {
    setActionAnchorEl(null);
    setActionRequest(null);
  };

  const selectedPending = selectedRequest?.currentStatus === "PENDING";

  const actionTitle =
    actionDialog?.kind === "approve"
      ? "Approve Leave Request"
      : actionDialog?.kind === "reject"
        ? "Reject Leave Request"
        : actionDialog?.kind === "clarify"
          ? "Request Clarification"
          : actionDialog?.kind === "delegate"
            ? "Delegate Leave Request"
            : "Send to HR Verification";

  const actionConfirmText =
    actionDialog?.kind === "approve"
      ? "Approve"
      : actionDialog?.kind === "reject"
        ? "Reject"
        : actionDialog?.kind === "clarify"
          ? "Request Clarification"
          : actionDialog?.kind === "delegate"
            ? "Delegate"
            : "Send to HR";

  const handleManagerChange = (selectedManager: any) => {
    setManager(selectedManager);
    setPage(1);
  };

  const displayBalanceAfter = (value: number | undefined | null) => {
    if (value === undefined || value === null) {
      return "N/A";
    }
    return value;
  };

  // Filter out the request's own employee from delegate options
  const delegateOptions = useMemo(
    () =>
      employees.filter(
        (e) => e.id !== actionDialog?.request?.employeeId,
      ),
    [employees, actionDialog?.request?.employeeId],
  );

  return (
    <LeavePageShell
      group="manager"
      title="Leave Approval Inbox"
      breadcrumbLabel="Approvals"
      subtitle="Review team leave requests, overlaps, balances, and policy warnings"
    >
      <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
        <LeaveFilterBar onReset={resetFilters}>
          {isAdmin && (
            <>
              <EmployeeSelector
                value={manager}
                onChange={handleManagerChange}
                label="Select Manager"
                isManager={true}
              />
              <TextField
                select
                label="Status"
                value={status}
                slotProps={{
                  inputLabel: { shrink: true },
                  select: {
                    displayEmpty: true,
                    renderValue: (value: unknown) =>
                      value
                        ? getLeaveStatusMeta(value as LeaveRequestStatus).label
                        : "All Status",
                  },
                }}
                onChange={(event) => {
                  setStatus(event.target.value as LeaveRequestStatus | "");
                  setPage(1);
                }}
              >
                <MenuItem value="">All Statuses</MenuItem>
                {leaveRequestStatusOptions.map((value) => (
                  <MenuItem key={value} value={value}>
                    {getLeaveStatusMeta(value).label}
                  </MenuItem>
                ))}
              </TextField>
            </>
          )}
          <TextField
            select
            label="Leave Type"
            value={leaveTypeId}
            slotProps={{
              inputLabel: { shrink: true },
              select: {
                displayEmpty: true,
                renderValue: (value: unknown) =>
                  value
                    ? leaveTypes.find((leaveType) => leaveType.id === value)
                        ?.name
                    : "All Leave Types",
              },
            }}
            onChange={(event) => {
              setLeaveTypeId(event.target.value);
              setPage(1);
            }}
          >
            <MenuItem value="">All Leave Types</MenuItem>
            {leaveTypes.map((leaveType) => (
              <MenuItem key={leaveType.id} value={leaveType.id}>
                {leaveType.name}
              </MenuItem>
            ))}
          </TextField>
          <DatePicker
            label="From Date"
            format="DD/MM/YYYY"
            value={fromDate}
            onChange={(value) => {
              setFromDate(dayjs(value));
              setPage(1);
            }}
            slotProps={{ textField: { fullWidth: true } }}
          />
          <DatePicker
            label="To Date"
            value={toDate}
            format="DD/MM/YYYY"
            minDate={fromDate ?? undefined}
            onChange={(value) => {
              setToDate(dayjs(value));
              setPage(1);
            }}
            slotProps={{ textField: { fullWidth: true } }}
          />
        </LeaveFilterBar>
      </LocalizationProvider>

      <TableContainer className="max-w-full overflow-auto h-[calc(100vh-435px)]">
        <Table stickyHeader className={leaveTableClassName} size="small" sx={leaveTableSx}>
          <TableHead>
            <TableRow sx={leaveTableHeaderRowSx}>
              <TableCell className={leaveTableHeaderCellClassName}>
                S No
              </TableCell>
              <TableCell className={leaveTableHeaderCellClassName}>
                Employee
              </TableCell>
              <TableCell className={leaveTableHeaderCellClassName}>
                Branch
              </TableCell>
              <TableCell className={leaveTableHeaderCellClassName}>
                Leave Type
              </TableCell>
              <TableCell className={leaveTableHeaderCellClassName}>
                From Date
              </TableCell>
              <TableCell className={leaveTableHeaderCellClassName}>
                To Date
              </TableCell>
              <TableCell className={leaveTableHeaderCellClassName}>
                Days
              </TableCell>
              <TableCell className={leaveTableHeaderCellClassName}>
                Submitted On
              </TableCell>
              <TableCell className={leaveTableHeaderCellClassName}>
                Status
              </TableCell>
              <TableCell className={leaveTableActionHeaderCellClassName}>
                Actions
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {!loading &&
              requests.map((request, i) => (
                <TableRow key={request.id} sx={getRowColor(i)}>
                  <TableCell>{i + 1}</TableCell>
                  <TableCell>
                    <div className="font-medium">{request.employeeName}</div>
                    <div className="text-[10px] text-blue-500">
                      {request.departmentName}
                    </div>
                  </TableCell>
                  <TableCell>{request.branchName}</TableCell>
                  <TableCell>{request.leaveTypeName}</TableCell>
                  <TableCell>{formatDate(request.fromDate)}</TableCell>
                  <TableCell>{formatDate(request.toDate)}</TableCell>
                  <TableCell>{request.days || request.totalDays}</TableCell>
                  <TableCell>
                    {formatDate(request.appliedOn) ||
                      formatDate(request.submittedAt)}
                  </TableCell>
                  <TableCell>
                    <LeaveStatusBadge
                      status={request.status || request.currentStatus}
                    />
                  </TableCell>
                  <TableCell>
                    <Tooltip title="View">
                      <IconButton
                        size="small"
                        onClick={() => openDetail(request)}
                      >
                        <VisibilityOutlinedIcon className="!w-4 !h-4 text-primary" />
                      </IconButton>
                    </Tooltip>
                    {request.currentStatus === "PENDING" && (
                      <Tooltip title="More">
                        <IconButton
                          size="small"
                          onClick={(event) => openActionMenu(event, request)}
                        >
                          <MoreVertOutlined className="!w-4 !h-4 text-gray-900" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            {!loading && requests.length === 0 && (
              <TableRow>
                <TableCell colSpan={10}>
                  <DataState
                    compact
                    type="empty"
                    title="No leave requests found."
                  />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {total > 0 && (
        <GlobalPagination
          total={total}
          page={page}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={handleLimitChange}
          pageSizeOptions={[5, 10, 20, 50]}
          showTotal
        />
      )}

      <Menu
        anchorEl={actionAnchorEl}
        open={Boolean(actionAnchorEl)}
        onClose={closeActionMenu}
        classes={{ paper: "bg-white shadow-2xl rounded-xl mt-1 min-w-[180px]" }}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
      >
        <ApprovalActionBar
          variant="menu"
          size="small"
          onApprove={can("leave-requests", "APPROVE") ? () => openActionDialog("approve", actionRequest) : undefined}
          onReject={can("leave-requests", "REJECT") ? () => openActionDialog("reject", actionRequest) : undefined}
          onClarify={can("leave-requests", "APPROVE") ? () => openActionDialog("clarify", actionRequest) : undefined}
        />
        {/* Per-request delegation */}
        {can("leave-delegation", "NEW") && (
          <MenuItem
            dense
            onClick={() => openActionDialog("delegate", actionRequest)}
            sx={{ fontSize: 12, gap: 1 }}
          >
            <PersonAddAltOutlined fontSize="small" className="!text-primary" />
            Delegate
          </MenuItem>
        )}
      </Menu>

      <DetailsDialog
        open={Boolean(selectedRequest)}
        title={"Leave Approval Details"}
        onClose={() => setSelectedRequest(null)}
        maxWidth="md"
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {selectedPending && selectedRequest && (
              can("leave-delegation", "NEW") && (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<PersonAddAltOutlined fontSize="small" />}
                  onClick={() =>
                    openActionDialog("delegate", selectedRequest)
                  }
                  className="!text-[11px] !normal-case !border-gray-300 !text-gray-800"
                >
                  Delegate
                </Button>
              )
            )}
            <ApprovalActionBar
              onClarify={
                selectedPending && selectedRequest && can("leave-requests", "APPROVE")
                  ? () => openActionDialog("clarify", selectedRequest)
                  : undefined
              }
              onReject={
                selectedPending && selectedRequest && can("leave-requests", "REJECT")
                  ? () => openActionDialog("reject", selectedRequest)
                  : undefined
              }
              onApprove={
                selectedPending && selectedRequest && can("leave-requests", "APPROVE")
                  ? () => openActionDialog("approve", selectedRequest)
                  : undefined
              }
              onClose={() => setSelectedRequest(null)}
            />
          </div>
        }
      >
        {selectedRequest && (
          <div className="space-y-3">
            {/* ── 1. Alert Banner ── */}
            {(detailCalculation?.insufficientBalance ||
              (detailCalculation?.warnings?.length ?? 0) > 0) && (
              <div
                className={`px-3 py-2 rounded border-l-4 text-[11px] ${
                  detailCalculation?.insufficientBalance
                    ? "bg-amber-50 border-amber-500 text-amber-800"
                    : "bg-blue-50 border-blue-500 text-blue-800"
                }`}
              >
                {detailCalculation?.insufficientBalance ? "⚠️ " : "ℹ️ "}
                {detailCalculation?.warnings?.join(" • ")}
                {detailCalculation?.insufficientBalance &&
                  ` • ${detailCalculation.potentialLop} day(s) may convert to LOP`}
              </div>
            )}

            {/* ── 2. Unified Summary Grid ── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {[
                {
                  label: "Employee",
                  value: selectedRequest.employeeName,
                  sub: selectedRequest.employeeCode,
                },
                {
                  label: "Department",
                  value: selectedRequest.departmentName,
                  sub: selectedRequest.location,
                },
                {
                  label: "Leave Type",
                  value: selectedRequest.leaveTypeName,
                  sub: selectedRequest.leaveTypeCode,
                },
                {
                  label: "Status",
                  value: (
                    <LeaveStatusBadge
                      status={
                        selectedRequest.status ||
                        selectedRequest.currentStatus
                      }
                    />
                  ),
                  sub: formatDate(
                    selectedRequest.appliedOn ||
                      selectedRequest.submittedAt,
                  ),
                },
              ].map((item, i) => (
                <div
                  key={i}
                  className="bg-gray-50 rounded-lg px-3 py-2 border border-gray-200"
                >
                  <div className="text-[10px] uppercase tracking-wide text-gray-500">
                    {item.label}
                  </div>
                  <div className="text-[12px] font-semibold text-gray-800 truncate">
                    {item.value}
                  </div>
                  <div className="text-[10px] text-gray-500 truncate">
                    {item.sub}
                  </div>
                </div>
              ))}
            </div>

            {/* ── 3. Leave Metrics ── */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
              {[
                {
                  label: "Duration",
                  value: `${formatDate(selectedRequest.fromDate)} → ${formatDate(selectedRequest.toDate)}`,
                  tone: "text-gray-800",
                },
                {
                  label: "Days",
                  value:
                    detailCalculation?.calculatedDays ||
                    selectedRequest.days ||
                    selectedRequest.totalDays ||
                    0,
                  tone: "text-blue-700",
                },
                {
                  label: "Available",
                  value: detailCalculation?.currentBalance ?? 0,
                  tone: "text-green-600",
                },
                {
                  label: "After",
                  value: displayBalanceAfter(
                    detailCalculation?.balanceAfter,
                  ),
                  tone:
                    (detailCalculation?.balanceAfter ?? 0) <= 0
                      ? "text-red-600"
                      : "text-purple-700",
                },
                {
                  label: "LOP / Paid",
                  value: `${detailCalculation?.lopDays || 0} / ${detailCalculation?.paidDays || 0}`,
                  tone: "text-amber-700",
                },
              ].map((item, i) => (
                <div
                  key={i}
                  className="bg-white rounded-lg px-2.5 py-2 border border-gray-200"
                >
                  <div className="text-[9px] uppercase tracking-wide text-gray-500">
                    {item.label}
                  </div>
                  <div className={`text-[12px] font-bold truncate ${item.tone}`}>
                    {item.value}
                  </div>
                </div>
              ))}
            </div>

            {/* ── 4. Middle Row ── */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="border border-gray-200 rounded-lg p-3 bg-white">
                <div className="flex items-center gap-1.5 mb-2 pb-1.5 border-b border-gray-200">
                  <FolderOutlined className="w-3.5 h-3.5 text-primary" />
                  <h3 className="text-[11px] font-semibold text-gray-800">
                    Reason
                  </h3>
                </div>
                <div className="text-[11px] text-gray-700 bg-gray-50 p-2 rounded leading-snug max-h-16 overflow-hidden line-clamp-3">
                  {selectedRequest.appliedReason || "No reason provided"}
                </div>
              </div>

              <div className="border border-gray-200 rounded-lg p-3 bg-white">
                <div className="flex items-center gap-1.5 mb-2 pb-1.5 border-b border-gray-200">
                  <GroupOutlined className="w-3.5 h-3.5 text-primary" />
                  <h3 className="text-[11px] font-semibold text-gray-800">
                    Team Overlap
                  </h3>
                  {teamOverlap.length > 0 && (
                    <span className="ml-auto text-[9px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-medium">
                      {teamOverlap.length}
                    </span>
                  )}
                </div>
                {teamOverlap.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {teamOverlap.slice(0, 4).map((item) => (
                      <span
                        key={item.id}
                        className="text-[10px] bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 text-amber-800 truncate max-w-full"
                      >
                        ⚠️ {item.employeeName} ({item.leaveTypeCode})
                      </span>
                    ))}
                    {teamOverlap.length > 4 && (
                      <span className="text-[10px] text-gray-500">
                        +{teamOverlap.length - 4} more
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-[10px] text-green-600 py-1">
                    <CheckCircleOutlineOutlined className="w-3.5 h-3.5" /> No
                    overlapping leave
                  </div>
                )}
              </div>

              <div className="border border-gray-200 rounded-lg p-3 bg-white">
                <div className="flex items-center gap-1.5 mb-2 pb-1.5 border-b border-gray-200">
                  <ClockIcon className="w-3.5 h-3.5 text-primary" />
                  <h3 className="text-[11px] font-semibold text-gray-800">
                    Timeline
                  </h3>
                </div>
                <div className="space-y-1.5">
                  {(selectedRequest.approvals ?? [])
                    .slice(-3)
                    .map((approval, index) => (
                      <div
                        key={index}
                        className="flex items-start gap-1.5"
                      >
                        <div
                          className={`w-1.5 h-1.5 rounded-full mt-1 flex-shrink-0 ${
                            approval.actionTaken === "APPROVED" ||
                            approval.actionTaken === "HR_VERIFIED"
                              ? "bg-green-500"
                              : approval.actionTaken === "REJECTED"
                                ? "bg-red-500"
                                : approval.actionTaken ===
                                      "CLARIFICATION_REQUESTED" ||
                                    approval.actionTaken ===
                                      "SENT_TO_HR_VERIFICATION"
                                  ? "bg-yellow-500"
                                  : "bg-blue-500"
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-[9px] uppercase text-gray-500 truncate">
                            {approval.actionTaken}
                          </div>
                          <div className="text-[10px] text-gray-700 truncate">
                            {approval.approverName || approval.actionComments || "N/A"} •{" "}
                            {formatDateTime(approval.actionAt)}
                          </div>
                        </div>
                      </div>
                    ))}
                  {(!selectedRequest.approvals ||
                    selectedRequest.approvals.length === 0) && (
                    <div className="text-[10px] text-gray-400 py-1">
                      No timeline yet
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── 5. Day Breakdown ── */}
            {detailCalculation?.dayBreakdown &&
              detailCalculation.dayBreakdown.length > 0 && (
                <div className="border border-gray-200 rounded-lg p-3 bg-white">
                  <div className="flex items-center gap-1.5 mb-2 pb-1.5 border-b border-gray-200">
                    <CalendarIcon className="w-3.5 h-3.5 text-primary" />
                    <h3 className="text-[11px] font-semibold text-gray-800">
                      Day Breakdown
                    </h3>
                    <span className="ml-auto text-[9px] text-gray-500">
                      {detailCalculation.policyApplied?.weeklyOffInclusion ===
                      "EXCLUDE"
                        ? "Weekends excl."
                        : "Weekends incl."}{" "}
                      •{" "}
                      {detailCalculation.policyApplied?.holidayInclusion ===
                      "EXCLUDE"
                        ? "Holidays excl."
                        : "Holidays incl."}
                      {detailCalculation.policyApplied?.sandwichRule
                        ? " • Sandwich"
                        : ""}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {detailCalculation.dayBreakdown.map((day, index) => (
                      <span
                        key={index}
                        className={`text-[10px] px-1.5 py-0.5 rounded border ${
                          day.holiday || day.weeklyOff
                            ? "bg-gray-50 border-gray-200 text-gray-500"
                            : "bg-blue-50 border-blue-200 text-blue-800"
                        }`}
                        title={`${day.session} • ${day.days} day(s)`}
                      >
                        {formatDate(day.date)}
                        {day.holiday
                          ? " 🎉"
                          : day.weeklyOff
                            ? " 📅"
                            : ""}
                      </span>
                    ))}
                  </div>
                </div>
              )}

            {/* ── 6. Attachments + Audit ── */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="border border-gray-200 rounded-lg p-3 bg-white">
                <div className="flex items-center gap-1.5 mb-2 pb-1.5 border-b border-gray-200">
                  <AttachFileOutlined className="w-3.5 h-3.5 text-primary" />
                  <h3 className="text-[11px] font-semibold text-gray-800">
                    Attachments
                  </h3>
                  {selectedRequest.attachments &&
                    selectedRequest.attachments.length > 0 && (
                      <span className="ml-auto text-[9px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full">
                        {selectedRequest.attachments.length}
                      </span>
                    )}
                </div>
                {selectedRequest.attachments &&
                selectedRequest.attachments.length > 0 ? (
                  <div className="space-y-1">
                    {selectedRequest.attachments
                      .slice(0, 3)
                      .map((attachment, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between px-2 py-1 bg-gray-50 rounded border border-gray-200"
                        >
                          <span className="text-[10px] text-gray-700 truncate">
                            📄{" "}
                            {attachment.documentName ||
                              `Attachment ${index + 1}`}
                          </span>
                          {attachment.fileUrl && (
                            <Button
                              size="small"
                              variant="text"
                              className="!text-primary !min-w-0 !p-0.5 !text-[10px]"
                              href={attachment.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              View
                            </Button>
                          )}
                        </div>
                      ))}
                    {selectedRequest.attachments.length > 3 && (
                      <div className="text-[10px] text-gray-500">
                        +{selectedRequest.attachments.length - 3} more file(s)
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-[10px] text-gray-400 py-1">
                    No attachments uploaded
                  </div>
                )}
                {(selectedRequest.currentStatus === "PENDING" ||
                  selectedRequest.status === "PENDING") &&
                  selectedRequest.attachments &&
                  selectedRequest.attachments.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-gray-200">
                      {can("leave-requests", "VERIFY") && (
                        <Button
                          variant="contained"
                          size="small"
                          className="!bg-blue-600 hover:!bg-blue-700 !text-white !text-[10px] !px-3 !py-0.5"
                          onClick={() => handleHrVerification(selectedRequest)}
                        >
                          Send to HR Verification
                        </Button>
                      )}
                    </div>
                  )}
              </div>

              <div className="border border-gray-200 rounded-lg p-3 bg-white">
                <div className="flex items-center gap-1.5 mb-2 pb-1.5 border-b border-gray-200">
                  <h3 className="text-[11px] font-semibold text-gray-800">
                    Audit Trail
                  </h3>
                  <span className="ml-auto text-[9px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full">
                    {auditEntries.length}
                  </span>
                </div>
                {auditEntries.length === 0 ? (
                  <div className="text-[10px] text-gray-400 py-1">
                    No audit history yet
                  </div>
                ) : (
                  <div className="space-y-1">
                    {auditEntries.slice(0, 2).map((entry, index) => (
                      <div
                        key={entry.id || index}
                        className="rounded border border-gray-200 bg-gray-50 px-2 py-1"
                      >
                        <div className="flex items-center justify-between text-[9px]">
                          <span className="font-medium text-gray-700 truncate">
                            {entry.fieldName ||
                              entry.screen ||
                              "Update"}{" "}
                            • {entry.actionType || "UPDATE"}
                          </span>
                          <span className="text-gray-500 ml-1 flex-shrink-0">
                            {entry.changedBy?.userName || "System"}
                          </span>
                        </div>
                        <div className="flex gap-1 mt-0.5">
                          <span className="text-[9px] bg-red-50 border border-red-200 text-red-600 rounded px-1 truncate flex-1">
                            {entry.oldValue || "—"}
                          </span>
                          <span className="text-[9px] bg-emerald-50 border border-emerald-200 text-emerald-600 rounded px-1 truncate flex-1">
                            {entry.newValue || "—"}
                          </span>
                        </div>
                      </div>
                    ))}
                    {auditEntries.length > 2 && (
                      <div className="text-[10px] text-gray-500">
                        +{auditEntries.length - 2} more entries
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </DetailsDialog>

      {/* ── Action / Delegate Dialog ── */}
      <Dialog
        open={Boolean(actionDialog)}
        onClose={closeActionDialog}
        maxWidth="sm"
        fullWidth
      >
        <div className="flex items-center justify-between p-2 border-b border-gray-200">
          <div className="text-gray-800 ml-4 text-[12px]">{actionTitle}</div>
          <IconButton onClick={closeActionDialog}>
            <CloseOutlinedIcon className="!text-gray-800" />
          </IconButton>
        </div>
        <DialogContent className="!p-4">
          <div className="space-y-3">
            <Typography color="text.secondary">
              {actionDialog?.request.employeeName} -{" "}
              {actionDialog?.request.leaveTypeName}
            </Typography>

            {/* Delegate target selector */}
            {actionDialog?.kind === "delegate" && (
              <Autocomplete
                options={delegateOptions}
                getOptionLabel={(o) => o.label}
                value={
                  delegateOptions.find((e) => e.id === delegateEmployeeId) ??
                  null
                }
                onChange={(_, v) => {
                  setDelegateEmployeeId(v?.id ?? "");
                  setActionError("");
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Delegate to"
                    placeholder="Select employee"
                    required
                    error={Boolean(actionError) && !delegateEmployeeId}
                    helperText={
                      !delegateEmployeeId && actionError
                        ? actionError
                        : "The selected employee will receive this approval."
                    }
                  />
                )}
              />
            )}

            <TextField
              label={
                actionDialog?.kind === "approve"
                  ? "Comments"
                  : actionDialog?.kind === "reject"
                    ? "Reason"
                    : actionDialog?.kind === "hrVerify"
                      ? "Verification Comments"
                      : actionDialog?.kind === "delegate"
                        ? "Comments (optional)"
                        : "Comments"
              }
              value={actionComments}
              required={actionDialog?.kind !== "approve" && actionDialog?.kind !== "hrVerify" && actionDialog?.kind !== "delegate"}
              onChange={(event) => {
                setActionComments(event.target.value);
                setActionError("");
              }}
              error={Boolean(actionError) && actionDialog?.kind !== "delegate"}
              helperText={
                (actionDialog?.kind !== "delegate" && actionError) ||
                (actionDialog?.kind === "approve" ||
                actionDialog?.kind === "hrVerify" ||
                actionDialog?.kind === "delegate"
                  ? "Optional"
                  : "Required")
              }
              multiline
              rows={3}
              fullWidth
            />
          </div>
        </DialogContent>
        <DialogActions className="!p-4 !border-t !border-gray-200">
          <Button
            variant="outlined"
            className="!text-gray-800 !border-gray-300"
            onClick={closeActionDialog}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color={
              actionDialog?.kind === "reject"
                ? "error"
                : actionDialog?.kind === "delegate"
                  ? "warning"
                  : "success"
            }
            className={actionDialog?.kind === "clarify" ? "!bg-primary" : ""}
            onClick={submitAction}
          >
            {actionConfirmText}
          </Button>
        </DialogActions>
      </Dialog>
    </LeavePageShell>
  );
}