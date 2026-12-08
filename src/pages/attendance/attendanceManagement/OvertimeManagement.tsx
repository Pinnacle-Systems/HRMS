import { useState, useEffect, useCallback, useRef } from "react";
import {
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, TextField, IconButton, Tooltip, Chip,
  FormControl, InputLabel, Select, MenuItem,
  CircularProgress,
} from "@mui/material";
import {
  CalculateOutlined, CheckOutlined, CloseOutlined,
  VisibilityOutlined,
} from "@mui/icons-material";
import { useUI } from "../../../context/Snackbar";
import { attendanceService } from "../../../services/modules/attendance";
import { GlobalPagination } from "../../../components/GlobalPagination";
import { departmentService } from "../../../services/modules/department";
import type { Department } from "../../employees/type";
import dayjs from "dayjs";
import { getRowColor } from "../../const";
import { useOvertimeCalculator } from "../../../hooks/useOTCalculator";
import { OvertimeCalculatorDialog } from "./OvertimeCalculatorDialog";
import { useAuth } from "../../../auth/authContext";
import { selectSx } from "../../../const";

interface OvertimeRecord {
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  attendanceDate: string;
  overtimeMinutes: number;
  overtimeHours: number;
  recordId: string;
  department: string;
  otApprovalStatus: string;
  otApprovedBy?: string;
  otRemarks: string;
}

export function OvertimeManagement() {
  const { showSnackbar, showSpinner, hideSpinner } = useUI();

  const [records, setRecords] = useState<OvertimeRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(20);
  const [loading, setLoading] = useState(false);

  const [selectedEmployee, setSelectedEmployee] = useState<any>(null);
  const [departmentId, setDepartmentId] = useState("");
  const [departments, setDepartments] = useState<Department[]>([]);

  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<OvertimeRecord | null>(null);
  const [approveRemarks, setApproveRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { session } = useAuth();

  // Refs to keep latest UI helpers without adding them to useCallback deps
  const uiRef = useRef({ showSnackbar, showSpinner, hideSpinner });
  uiRef.current = { showSnackbar, showSpinner, hideSpinner };

  const {
    loading: calculating,
    calculations: otCalculations,
    dialogOpen: otDialogOpen,
    params: otParams,
    setParams: setOtParams,
    setDialogOpen: setOtDialogOpen,
    calculateOvertime,
    resetCalculator,
  } = useOvertimeCalculator();

  // ----- Load overtime (stable identity: only re-creates when departmentId changes) -----
  const loadOvertime = useCallback(async () => {
    setLoading(true);
    uiRef.current.showSpinner();
    try {
      const res: any = await attendanceService.getOvertimeApprovalRequired({
        departmentId: departmentId || undefined,
        dateRangeStart: "2026-08-01",
      });
      const data = res?.data?.items ?? res?.data;
      setRecords(Array.isArray(data) ? data : data?.content ?? []);
      setTotal(data?.totalElements ?? (Array.isArray(data) ? data.length : 0));
    } catch {
      uiRef.current.showSnackbar("Failed to load overtime records", "error");
    } finally {
      setLoading(false);
      uiRef.current.hideSpinner();
    }
  }, [departmentId]); // <-- no UI helper deps

  // ----- Fetch departments ONCE on mount -----
  const fetchDepartments = useCallback(async () => {
    try {
      const res: any = await departmentService.getActiveDepartments();
      const data = res.data?.content || res.data;
      setDepartments(Array.isArray(data) ? data : []);
    } catch {
      uiRef.current.showSnackbar("Failed to load departments", "error");
    }
  }, []);

  // Guard so departments never re-fetch
  const departmentsFetched = useRef(false);
  useEffect(() => {
    if (departmentsFetched.current) return;
    departmentsFetched.current = true;
    fetchDepartments();
  }, [fetchDepartments]);

  // Load overtime: fires on mount + whenever departmentId changes (that's desired)
  useEffect(() => {
    loadOvertime();
  }, [loadOvertime]);

  // ----- Approve / Reject -----
  const handleApprove = async (id?: string) => {
    const recordId = id || selectedRecord?.recordId;
    if (!recordId) return;

    setSubmitting(true);
    try {
      await attendanceService.approveOvertime(recordId, {
        status: "APPROVED",
        remarks: approveRemarks,
        approvedBy: session?.user?.userId,
      });
      showSnackbar("Overtime approved", "success");
      setDetailOpen(false);
      loadOvertime();
    } catch {
      showSnackbar("Failed to approve overtime", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async (id?: string) => {
    const recordId = id || selectedRecord?.recordId;
    if (!recordId) return;

    if (!approveRemarks.trim()) {
      showSnackbar("Remarks required for rejection", "warning");
      return;
    }

    setSubmitting(true);
    try {
      await attendanceService.approveOvertime(recordId, {
        status: "REJECTED",
        remarks: approveRemarks,
        approvedBy: session?.user?.userId,
      });
      showSnackbar("Overtime rejected", "success");
      setDetailOpen(false);
      loadOvertime();
    } catch {
      showSnackbar("Failed to reject overtime", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const openDetail = (record: OvertimeRecord) => {
    setSelectedRecord(record);
    setApproveRemarks("");
    setDetailOpen(true);
  };

  const handleOpenCalculator = () => {
    setOtParams({
      startDate: dayjs().startOf("month").format("YYYY-MM-DD"),
      endDate: dayjs().format("YYYY-MM-DD"),
      employeeId: selectedEmployee?.id || "",
    });
    setOtDialogOpen(true);
  };

  const handleCalculationComplete = async () => {
    await calculateOvertime();
    loadOvertime();
  };

  return (
    <div className="p-4 space-y-3">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-[12px] font-semibold text-gray-800">Overtime Management</h2>
          <p className="text-[12px] text-gray-500">Manage and approve overtime requests</p>
        </div>
        <div className="flex items-center gap-2">
          <FormControl className="!w-[220px]">
            <InputLabel>Department</InputLabel>
            <Select
              value={departmentId}
              label="Department"
              onChange={(e) => setDepartmentId(e.target.value)}
              sx={selectSx}
            >
              <MenuItem value="">All</MenuItem>
              {departments.map((d) => (
                <MenuItem key={d.id} value={d.id}>{d.departmentName}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <Button
            variant="contained"
            startIcon={<CalculateOutlined />}
            onClick={handleOpenCalculator}
            className="!bg-primary"
          >
            Calculate OT
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-sm overflow-hidden">
        <TableContainer className="max-h-[calc(100vh-325px)]">
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                {["S No", "Employee", "Department", "Attendance Date", "Overtime Minutes", "OT Hours", "Status", "Actions"].map((h) => (
                  <TableCell key={h} className="!font-bold">{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    <div className="py-6 text-gray-400">Loading...</div>
                  </TableCell>
                </TableRow>
              ) : records.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    <div className="py-6 text-gray-400">No overtime records found</div>
                  </TableCell>
                </TableRow>
              ) : (
                records.map((r, i) => (
                  <TableRow key={r.recordId} hover sx={getRowColor(i)}>
                    <TableCell>{i + 1}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      <div>{r.employeeName}</div>
                      <span className="text-primary text-[10px]">({r.employeeCode})</span>
                    </TableCell>
                    <TableCell>{r.department || "-"}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {dayjs(r.attendanceDate).format("DD MMM YYYY")}
                    </TableCell>
                    <TableCell align="center">
                      {Number(r.overtimeMinutes ?? 0).toFixed(0)} min
                    </TableCell>
                    <TableCell align="center">
                      {Number(r.overtimeHours ?? 0).toFixed(1)} h
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={r.otApprovalStatus}
                        size="small"
                        color={
                          r.otApprovalStatus?.toUpperCase() === "APPROVED" ? "success"
                          : r.otApprovalStatus?.toUpperCase() === "REJECTED" ? "error"
                          : "warning"
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-between">
                        <Tooltip title="View Details">
                          <span>
                            <IconButton size="small" onClick={() => openDetail(r)} disabled={submitting} aria-label="View details">
                              <VisibilityOutlined fontSize="small" className="text-primary" />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title="Approve">
                          <span>
                            <IconButton size="small" onClick={() => handleApprove(r.recordId)} disabled={submitting} aria-label="Approve">
                              {submitting ? (
                                <CircularProgress size={16} />
                              ) : (
                                <CheckOutlined fontSize="small" className="!w-3 !h-3 border border-green-700 rounded-full text-green-700" />
                              )}
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title="Reject">
                          <span>
                            <IconButton size="small" onClick={() => handleReject(r.recordId)} disabled={submitting} aria-label="Reject">
                              <CloseOutlined fontSize="small" className="!w-3 !h-3 border border-red-700 rounded-full text-red-700" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
        {total > 0 && (
          <GlobalPagination
            total={total}
            page={page + 1}
            limit={limit}
            onPageChange={(p) => setPage(p - 1)}
            onLimitChange={(l) => { setLimit(l); setPage(0); }}
          />
        )}
      </div>

      {/* Detail Dialog */}
      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle className="flex items-center justify-between border-b border-gray-200 !p-2">
          <span className="!pl-4">Overtime Details</span>
          <IconButton size="small" onClick={() => setDetailOpen(false)}>
            <CloseOutlined fontSize="small" className="text-gray-800" />
          </IconButton>
        </DialogTitle>
        <DialogContent className="!p-4">
          {selectedRecord && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {[
                  ["Employee", selectedRecord.employeeName],
                  ["Code", selectedRecord.employeeCode],
                  ["Department", selectedRecord.department],
                  ["Attendance Date", dayjs(selectedRecord.attendanceDate).format("DD MMM YYYY")],
                  ["Overtime Minutes", `${Number(selectedRecord.overtimeMinutes ?? 0).toFixed(1)} min`],
                  ["Overtime Hours", `${Number(selectedRecord.overtimeHours ?? 0).toFixed(1)} h`],
                  ["OT Approved By", selectedRecord.otApprovedBy],
                  ["OT Remarks", selectedRecord.otRemarks],
                  ["Status", selectedRecord.otApprovalStatus],
                ].map(([label, value]) => (
                  <div key={label} className="bg-head rounded p-2">
                    <div className="text-gray-500 text-[12px]">{label}</div>
                    <div className="text-gray-800 text-[12px] font-medium">{value || "-"}</div>
                  </div>
                ))}
              </div>

              {selectedRecord.otApprovalStatus?.toUpperCase() === "PENDING" && (
                <TextField
                  label="Remarks (optional)"
                  fullWidth
                  multiline
                  rows={2}
                  value={approveRemarks}
                  onChange={(e) => setApproveRemarks(e.target.value)}
                  placeholder="Add remarks (optional)"
                />
              )}
            </div>
          )}
        </DialogContent>
        <DialogActions className="!p-4 !border-t !border-gray-200">
          <Button variant="outlined" className="!border-gray-200 !text-gray-800" onClick={() => setDetailOpen(false)} disabled={submitting}>
            Close
          </Button>
          {selectedRecord?.otApprovalStatus?.toUpperCase() === "PENDING" && (
            <>
              <Button variant="contained" className="!bg-red-600" onClick={() => handleReject()} disabled={submitting}>
                Reject
              </Button>
              <Button variant="contained" className="!bg-green-700" onClick={() => handleApprove()} disabled={submitting}>
                {submitting ? "Processing..." : "Approve"}
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>

      <OvertimeCalculatorDialog
        open={otDialogOpen}
        onClose={() => { setOtDialogOpen(false); resetCalculator(); }}
        params={otParams}
        setParams={setOtParams}
        calculations={otCalculations}
        loading={calculating}
        onCalculate={handleCalculationComplete}
        selectedEmployee={selectedEmployee}
        setSelectedEmployee={setSelectedEmployee}
      />
    </div>
  );
}