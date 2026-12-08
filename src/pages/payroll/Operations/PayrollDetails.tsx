import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import {
  Box, Card, CardContent, Typography, Button, Paper, Grid, Table, TableBody,
  TableCell, TableHead, TableRow, TableContainer, Chip, IconButton, Stack,
  useTheme, alpha, Tab, Tabs, Tooltip, LinearProgress, Divider,
} from "@mui/material";
import {
  ArrowBack as ArrowLeftIcon,
  Download as DownloadIcon,
  CheckCircle as CheckCircleIcon,
  People as UsersIcon,
  TrendingDown as TrendingDownIcon,
  TrendingUp as TrendingUpIcon,
  Description as FileTextIcon,
  BarChart as BarChart3Icon,
  History as HistoryIcon,
  Error as ErrorIcon,
  Warning as WarningIcon,
  CalendarMonth as CalendarIcon,
  AccountBalanceWallet as WalletIcon,
  Receipt as ReceiptIcon,
  Savings as SavingsIcon,
  School as SchoolIcon,
  LocalHospital as HospitalIcon,
} from "@mui/icons-material";
import { formatCurrency } from "../const";
import { payrollRunsService } from "../../../services/modules/payrollServices/payrollRuns";
import { useUI } from "../../../context/Snackbar";
import { getRowColor } from "../../const";
import { GlobalPagination } from "../../../components/GlobalPagination";

const normalizeCollection = (response: any) => {
  const payload = response?.data ?? response;
  const candidates = [payload?.content, payload?.items, payload?.records, payload?.data?.content, payload?.data, payload];
  const collection = candidates.find(Array.isArray);
  return Array.isArray(collection) ? collection : [];
};

const TABS = [
  { id: "breakdown", label: "Employee Breakdown", icon: UsersIcon, color: "#6366f1" },
  { id: "earnings", label: "Earnings", icon: TrendingUpIcon, color: "#10b981" },
  { id: "deductions", label: "Deductions", icon: TrendingDownIcon, color: "#ef4444" },
  { id: "taxes", label: "Taxes", icon: BarChart3Icon, color: "#f59e0b" },
  { id: "summary", label: "Summary", icon: FileTextIcon, color: "#8b5cf6" },
  { id: "history", label: "Approval History", icon: HistoryIcon, color: "#06b6d4" },
];

export default function PayrollDetails() {
  const { id, tab: tabPath } = useParams();
  const navigate = useNavigate();
  const theme = useTheme();
  const { showSpinner, hideSpinner, showSnackbar } = useUI();
  const activeTab = TABS.some((t) => t.id === tabPath) ? tabPath! : "breakdown";

  const [run, setRun] = useState<any | null>(null);
  const [breakdown, setBreakdown] = useState<any[]>([]);
  const [filterStatus, setFilterStatus] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);

  useEffect(() => { loadRun(); }, [id]);

  const loadRun = async () => {
    if (!id) return;
    showSpinner();
    try {
      const [runResponse, itemsResponse]: any = await Promise.all([
        payrollRunsService.getPayrollRunById(id),
        payrollRunsService.getPayrollRunItems(id, { size: 100 }),
      ]);
      const runData = runResponse?.data ?? runResponse;
      const items = normalizeCollection(itemsResponse).map((item: any) => ({
        id: item.id,
        employeeId: item.employeeId,
        employeeCode: item.employeeCode,
        employeeName: item.employeeName || item.name,
        status: item.status,
        errorMessage: item.errorMessage,
        basic: item.basic || 0,
        hra: item.hra || 0,
        conveyance: item.conveyance || 0,
        special: item.special || 0,
        overtimeAmount: item.overtimeAmount || 0,
        compOffAmount: item.compOffAmount || 0,
        shiftAllowance: item.shiftAllowance || 0,
        attendanceBonus: item.attendanceBonus || 0,
        otherAdditions: item.otherAdditions || 0,
        totalAdditions: item.totalAdditions || 0,
        gross: item.gross || 0,
        pf: item.pf || 0,
        esi: item.esi || 0,
        professionalTax: item.professionalTax || 0,
        tds: item.tds || 0,
        loanAdvance: item.loanAdvance || 0,
        otherDeductions: item.otherDeductions || 0,
        totalDeductions: item.totalDeductions || 0,
        lopDays: item.lopDays || 0,
        lopAmount: item.lopAmount || 0,
        netPay: item.netPay || 0,
        payslipId: item.payslipId || item.id,
      }));
      setRun(runData);
      setBreakdown(items);
      setFilterStatus(null);
      setPage(0);
    } catch {
      showSnackbar("Failed to load payroll details", "error");
    } finally {
      hideSpinner();
    }
  };

  // ---- Derived data ----
  const processedBreakdown = useMemo(
    () => breakdown.filter((e) => e.status?.toLowerCase() === "processed"),
    [breakdown]
  );

  const filtered = useMemo(() => {
    if (!filterStatus) return breakdown;
    return breakdown.filter((e) => e.status?.toLowerCase() === filterStatus.toLowerCase());
  }, [breakdown, filterStatus]);

  const paginated = useMemo(
    () => filtered.slice(page * limit, page * limit + limit),
    [filtered, page, limit]
  );

  const isProcessed =
    (run?.status || "").toLowerCase() === "completed" ||
    (run?.status || "").toLowerCase() === "approved";

  const processedCount = breakdown.filter((e) => e.status?.toLowerCase() === "processed").length;
  const failedCount = breakdown.filter((e) => e.status?.toLowerCase() === "failed").length;

  const sum = (key: string) => processedBreakdown.reduce((s, e) => s + (Number(e[key]) || 0), 0);
  const avg = (key: string) => (processedBreakdown.length ? sum(key) / processedBreakdown.length : 0);

  const totalBasic = sum("basic");
  const totalHRA = sum("hra");
  const totalConveyance = sum("conveyance");
  const totalSpecial = sum("special");
  const totalOvertime = sum("overtimeAmount");
  const totalCompOff = sum("compOffAmount");
  const totalShift = sum("shiftAllowance");
  const totalAttendance = sum("attendanceBonus");
  const totalOtherAdd = sum("otherAdditions");
  const totalPF = sum("pf");
  const totalESI = sum("esi");
  const totalPT = sum("professionalTax");
  const totalTDS = sum("tds");
  const totalLoan = sum("loanAdvance");
  const totalOtherDed = sum("otherDeductions");
  const totalLop = sum("lopAmount");

  const earningRows = [
    { name: "Basic Salary", total: totalBasic, employees: processedBreakdown.length, rate: "Fixed", color: "#6366f1" },
    { name: "House Rent Allowance", total: totalHRA, employees: processedBreakdown.length, rate: "50% of Basic", color: "#8b5cf6" },
    { name: "Conveyance Allowance", total: totalConveyance, employees: processedBreakdown.length, rate: "Fixed", color: "#a855f7" },
    { name: "Special Allowance", total: totalSpecial, employees: processedBreakdown.length, rate: "Balance", color: "#d946ef" },
    { name: "Overtime", total: totalOvertime, employees: processedBreakdown.filter((e) => e.overtimeAmount > 0).length, rate: "Hourly rate × OT hours", color: "#ec4899" },
    { name: "Comp-Off", total: totalCompOff, employees: processedBreakdown.filter((e) => e.compOffAmount > 0).length, rate: "Per day", color: "#f43f5e" },
    { name: "Shift Allowance", total: totalShift, employees: processedBreakdown.filter((e) => e.shiftAllowance > 0).length, rate: "Per shift", color: "#f97316" },
    { name: "Attendance Bonus", total: totalAttendance, employees: processedBreakdown.filter((e) => e.attendanceBonus > 0).length, rate: "Fixed", color: "#eab308" },
    { name: "Other Additions", total: totalOtherAdd, employees: processedBreakdown.filter((e) => e.otherAdditions > 0).length, rate: "Variable", color: "#84cc16" },
  ];

  const deductionRows = [
    { name: "Provident Fund", total: totalPF, employees: processedBreakdown.filter((e) => e.pf > 0).length, rate: "0.25% of Basic (as per data)", color: "#ef4444" },
    { name: "ESI", total: totalESI, employees: processedBreakdown.filter((e) => e.esi > 0).length, rate: "0.75% of Gross (as per data)", color: "#f97316" },
    { name: "Professional Tax", total: totalPT, employees: processedBreakdown.filter((e) => e.professionalTax > 0).length, rate: "Slab", color: "#f59e0b" },
    { name: "TDS", total: totalTDS, employees: processedBreakdown.filter((e) => e.tds > 0).length, rate: "Slab", color: "#eab308" },
    { name: "Loan / Advance", total: totalLoan, employees: processedBreakdown.filter((e) => e.loanAdvance > 0).length, rate: "Fixed", color: "#f43f5e" },
    { name: "Other Deductions", total: totalOtherDed, employees: processedBreakdown.filter((e) => e.otherDeductions > 0).length, rate: "Variable", color: "#ec4899" },
  ];

  const approvalHistory = [
    { step: "Payroll Run Created", by: run?.createdBy || "System", on: run?.createdAt ? new Date(run.createdAt).toLocaleString() : "-", status: "done", color: "#6366f1" },
    { step: "Processing Started", by: "System", on: run?.startedAt ? new Date(run.startedAt).toLocaleString() : "-", status: "done", color: "#8b5cf6" },
    { step: "Processing Completed", by: "System", on: run?.finishedAt ? new Date(run.finishedAt).toLocaleString() : "-", status: isProcessed ? "done" : "pending", color: "#10b981" },
    { step: "Payment Released", by: run?.paymentDate ? "Finance" : "-", on: run?.paymentDate || "-", status: run?.paymentDate ? "done" : "pending", color: "#06b6d4" },
  ];

  const getStatusChip = (status: string, errorMessage?: string) => {
    const s = (status || "").toLowerCase();
    if (s === "processed" || s === "completed")
      return (
        <Chip label="Processed" size="small" icon={<CheckCircleIcon fontSize="small" color="success" />}
          sx={{ bgcolor: alpha(theme.palette.success.main, 0.1), color: theme.palette.success.main, fontWeight: 500 }} />
      );
    if (s === "failed")
      return (
        <Tooltip title={errorMessage || "Processing failed"} arrow>
          <Chip label="Failed" size="small" icon={<ErrorIcon fontSize="small" color="error" />}
            sx={{ bgcolor: alpha(theme.palette.error.main, 0.1), color: theme.palette.error.main, fontWeight: 500 }} />
        </Tooltip>
      );
    if (s === "pending")
      return (
        <Chip label="Pending" size="small" icon={<WarningIcon fontSize="small" color="warning" />}
          sx={{ bgcolor: alpha(theme.palette.warning.main, 0.1), color: theme.palette.warning.main, fontWeight: 500 }} />
      );
    return null;
  };

  // Reconciliation
  const reconGross = Number(run?.totalGross || 0);
  const reconDeductions = Number(run?.totalDeductions || 0);
  const reconNet = Number(run?.totalNetPay || 0);
  const expectedNet = reconGross - reconDeductions - totalLop;
  const reconOk = Math.abs(expectedNet - reconNet) < 1;

  // Gradient helper
  const gradients = {
    primary: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
    success: "linear-gradient(135deg, #10b981 0%, #34d399 100%)",
    error: "linear-gradient(135deg, #ef4444 0%, #f87171 100%)",
    warning: "linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)",
    info: "linear-gradient(135deg, #06b6d4 0%, #22d3ee 100%)",
    purple: "linear-gradient(135deg, #a855f7 0%, #c084fc 100%)",
  };

  return (
    <div className="bg-gray-50 mb-4">
      {/* ---------- HEADER ---------- */}
      <Box className="bg-white p-4 rounded-lg border border-gray-200" sx={{
        display: "flex", justifyContent: "space-between", alignItems: "flex-start",
        mb: 2, flexWrap: "wrap", gap: 2,
        // background: "linear-gradient(135deg, #faf5ff 0%, #eff6ff 50%, #ecfeff 100%)",
        // p: 2.5, borderRadius: 3, border: "1px solid #e9d5ff",
      }}>
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2 }}>
          <IconButton onClick={() => navigate("/payroll/runs")}
            sx={{
              background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
              color: "#fff",
              "&:hover": { background: "linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)" },
              boxShadow: "0 2px 8px rgba(99,102,241,0.3)",
            }}>
            <ArrowLeftIcon fontSize="small" />
          </IconButton>
          <Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
              <Typography variant="h5" className="text-gray-800" sx={{
                fontWeight: 700,
                // background: "linear-gradient(135deg, #4e46e58f 0%, #7c3aed6c 50%, #db27785f 100%)",
                // WebkitBackgroundClip: "text",
                // WebkitTextFillColor: "transparent",
              }}>
                Payroll Run
              </Typography>
              <Chip
                icon={<CheckCircleIcon fontSize="small" color={isProcessed ? "success" : "warning"} />}
                label={(run?.status || "PENDING").charAt(0) + (run?.status || "PENDING").slice(1).toLowerCase()}
                sx={{
                  bgcolor: isProcessed ? alpha(theme.palette.success.main, 0.1) : alpha(theme.palette.warning.main, 0.1),
                  color: isProcessed ? theme.palette.success.main : theme.palette.warning.main,
                  fontWeight: 600,
                  border: `1px solid ${isProcessed ? alpha(theme.palette.success.main, 0.3) : alpha(theme.palette.warning.main, 0.3)}`,
                }}
              />
            </Box>
            <Stack direction="row" spacing={2} sx={{ mt: 1, flexWrap: "wrap", color: "text.secondary" }}>
              <Stack direction="row" spacing={0.5}>
                <CalendarIcon fontSize="small" sx={{ color: "#6366f1" }} />
                <Typography className="text-gray-600">{run?.periodLabel || "-"} • {run?.workingDays || 0} working days</Typography>
              </Stack>
              <Stack direction="row" spacing={0.5}>
                <WalletIcon fontSize="small" sx={{ color: "#10b981" }} />
                <Typography className="text-gray-600">Payment: {run?.paymentDate || "-"}</Typography>
              </Stack>
              <Typography className="text-gray-600">
                Run ID: <strong>{run?.id?.slice(0, 8) || "-"}</strong>
              </Typography>
            </Stack>
          </Box>
        </Box>
      </Box>

      {/* ---------- KPI CARDS ---------- */}
      <Grid container spacing={2} sx={{ mb: 2 }}>
        {[
          { label: "Employees", value: `${run?.successCount ?? processedCount} / ${run?.totalEmployees ?? breakdown.length}`, sub: ``, icon: UsersIcon, gradient: gradients.primary, lightBg: "#eef2ff" },
          { label: "Gross Payable", value: formatCurrency(reconGross), sub: ``, icon: TrendingUpIcon, gradient: gradients.success, lightBg: "#ecfdf5" },
          { label: "Deductions", value: formatCurrency(reconDeductions), sub: ``, icon: TrendingDownIcon, gradient: gradients.error, lightBg: "#fef2f2" },
          { label: "Net Payable", value: formatCurrency(reconNet), sub: "", icon: WalletIcon, gradient: gradients.info, lightBg: "#ecfeff" },
        ].map((s) => (
          <Grid size={{ xs: 12, sm: 6, md: 3 }} key={s.label}>
            <Card sx={{
              borderRadius: 3,
              boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
              border: `1px solid ${alpha(s.gradient.includes("#10b981") ? "#10b981" : s.gradient.includes("#ef4444") ? "#ef4444" : s.gradient.includes("#06b6d4") ? "#06b6d4" : "#6366f1", 0.15)}`,
              background: s.lightBg,
              transition: "transform 0.2s, box-shadow 0.2s",
              "&:hover": { transform: "translateY(-2px)", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" },
            }}>
              <CardContent sx={{ p: 2.5, display: "flex", alignItems: "center", gap: 2, "&:last-child": { pb: 2.5 } }}>
                <Box sx={{
                  width: 48, height: 48, borderRadius: 2.5,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  background: s.gradient, color: "#fff",
                  boxShadow: `0 4px 12px ${alpha(s.gradient.includes("#10b981") ? "#10b981" : s.gradient.includes("#ef4444") ? "#ef4444" : s.gradient.includes("#06b6d4") ? "#06b6d4" : "#6366f1", 0.3)}`,
                }}>
                  <s.icon fontSize="small" />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="caption" sx={{ color: "#6b7280", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.5px", fontSize: "0.7rem" }}>
                    {s.label}
                  </Typography>
                  <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2, color: "#1f2937" }}>
                    {s.value}
                  </Typography>
                  <Typography variant="caption" sx={{ color: s.label === "Net Payable" && !reconOk ? "error.main" : "#9ca3af" }}>
                    {s.sub}
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* ---------- FILTER CHIPS ---------- */}
      <Box className="flex items-center gap-2 mb-6 flex-wrap p-4 rounded-lg border border-gray-200 bg-white">
        <Typography variant="caption" className="font-bold text-gray-700 uppercase tracking-wide">
          Filter:
        </Typography>
        {[
          { key: "processed", label: `Processed (${processedCount})`, color: theme.palette.success },
          { key: "failed", label: `Failed (${failedCount})`, color: theme.palette.error },
        ].map((f) => (
          <Chip
            key={f.key}
            label={f.label}
            onClick={() => setFilterStatus(filterStatus === f.key ? null : f.key)}
            onDelete={filterStatus === f.key ? () => setFilterStatus(null) : undefined}
            sx={{
              bgcolor: filterStatus === f.key ? f.color.main : alpha(f.color.main, 0.1),
              color: filterStatus === f.key ? "#fff" : f.color.main,
              fontWeight: 600,
              border: `1px solid ${alpha(f.color.main, 0.3)}`,
              "& .MuiChip-deleteIcon": { color: filterStatus === f.key ? "#fff" : undefined },
            }}
          />
        ))}
        <Chip
          label={`All (${breakdown.length})`}
          onClick={() => setFilterStatus(null)}
          sx={{
            bgcolor: !filterStatus ? theme.palette.primary.main : alpha(theme.palette.primary.main, 0.1),
            color: !filterStatus ? "#fff" : theme.palette.primary.main,
            fontWeight: 600,
            border: `1px solid ${alpha(theme.palette.primary.main, 0.3)}`,
          }}
        />
      </Box>

      {/* ---------- TABS ---------- */}
      <Box className="mb-2 rounded-lg px-1 border border-gray-200 shadow-sm" >
        <Tabs
          value={activeTab}
          onChange={(_e, v) => navigate(`/payroll/runs/${id}/${v}`)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            minHeight: 48,
            "& .MuiTabs-indicator": {
              backgroundColor: TABS.find((t) => t.id === activeTab)?.color || "var(--color-primary)",
              height: 3,
              borderRadius: "3px 3px 0 0",
            },
            "& .MuiTab-root": {
              minHeight: 48,
              padding: "0px 14px",
              lineHeight: 1.2,
              textTransform: "none",
              fontWeight: 600,
              "&.Mui-selected": {
                color: TABS.find((t) => t.id === activeTab)?.color || "var(--color-primary)",
              },
            },
            "& .MuiTab-iconWrapper": { marginRight: "6px" },
          }}
        >
          {TABS.map((t) => (
            <Tab
              key={t.id}
              value={t.id}
              label={t.label}
              icon={<t.icon fontSize="small" />}
              iconPosition="start"
              className="text-gray-800"
            />
          ))}
        </Tabs>
      </Box>

      {/* ---------- BREAKDOWN TAB ---------- */}
      {activeTab === "breakdown" && (
        <>
          <TableContainer className="border rounded-lg border-gray-200 max-h-[calc(100vh-380px)]">
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, bgcolor: "#f3f4f6", position: "sticky", left: 0, zIndex: 5, minWidth: 60, color: "#374151" }}>S No</TableCell>
                  <TableCell sx={{ fontWeight: 700, bgcolor: "#f3f4f6", position: "sticky", left: 60, zIndex: 5, minWidth: 100, color: "#374151" }}>Emp Code</TableCell>
                  <TableCell sx={{ fontWeight: 700, bgcolor: "#f3f4f6", minWidth: 180, color: "#374151" }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 700, bgcolor: "#f3f4f6", color: "#374151" }}>Status</TableCell>
                  <TableCell align="right" className="font-bold text-gray-700">Basic</TableCell>
                  <TableCell align="right" className="font-bold text-gray-700">Allowances</TableCell>
                  <TableCell align="right" className="font-bold text-purple-600">Overtime</TableCell>
                  <TableCell align="right" className="font-bold text-green-600">Gross</TableCell>
                  <TableCell align="right" className="font-bold text-red-600">Deductions</TableCell>
                  <TableCell align="right" className="font-bold text-amber-600">LOP</TableCell>
                  <TableCell align="right" className="font-bold text-cyan-600">Net Pay</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, bgcolor: "#f3f4f6", position: "sticky", right: 0, zIndex: 5, color: "#374151" }}>Payslip</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {paginated.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={12} align="center">
                      <div className="text-gray-500 py-6">
                        {filterStatus ? `No ${filterStatus} employees found` : "No employees found"}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginated.map((emp, i) => {
                    const allowances = emp.hra + emp.conveyance + emp.special + emp.compOffAmount + emp.shiftAllowance + emp.attendanceBonus + emp.otherAdditions;
                    return (
                      <TableRow
                        key={emp.id}
                        sx={{
                          ...getRowColor(i),
                          bgcolor: emp.status?.toLowerCase() === "failed" ? alpha(theme.palette.error.main, 0.04) : undefined,
                          // "&:hover": { bgcolor: "#f9fafb" },
                        }}
                      >
                        <TableCell sx={{ position: "sticky", left: 0, bgcolor: "inherit", zIndex: 4, fontWeight: 500 }}>{page * limit + i + 1}</TableCell>
                        <TableCell sx={{ position: "sticky", left: 60, bgcolor: "inherit", zIndex: 4 }}>
                          <Chip
                            label={emp.employeeCode}
                            size="small"
                            sx={{ bgcolor: "#eef2ff", color: "#4338ca", fontWeight: 600, fontSize: "0.7rem", fontFamily: "monospace" }}
                          />
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{emp.employeeName}</Typography>
                        </TableCell>
                        <TableCell>{getStatusChip(emp.status, emp.errorMessage)}</TableCell>
                        <TableCell align="right" sx={{ color: "#4338ca", fontWeight: 500 }}>{formatCurrency(emp.basic)}</TableCell>
                        <TableCell align="right" sx={{ color: "#6d28d9", fontWeight: 500 }}>{formatCurrency(allowances)}</TableCell>
                        <TableCell align="right" sx={{ color: "#a21caf" }}>
                          {emp.overtimeAmount > 0 ? <strong>{formatCurrency(emp.overtimeAmount)}</strong> : <span style={{ color: "#9ca3af" }}>—</span>}
                        </TableCell>
                        <TableCell align="right"><strong style={{ color: "#047857" }}>{formatCurrency(emp.gross)}</strong></TableCell>
                        <TableCell align="right" sx={{ color: "#b91c1c" }}>{formatCurrency(emp.totalDeductions)}</TableCell>
                        <TableCell align="right">
                          {emp.lopAmount > 0 ? (
                            <Tooltip title={`${emp.lopDays} LOP day(s)`} arrow>
                              <Chip size="small" variant="outlined" color="warning" label={formatCurrency(emp.lopAmount)} sx={{ fontWeight: 600 }} />
                            </Tooltip>
                          ) : <span style={{ color: "#9ca3af" }}>—</span>}
                        </TableCell>
                        <TableCell align="right">
                          <Typography variant="body2" sx={{ fontWeight: 700, color: "#0e7490" }}>
                            {formatCurrency(emp.netPay)}
                          </Typography>
                        </TableCell>
                        <TableCell align="center" sx={{ position: "sticky", right: 0, bgcolor: "inherit", zIndex: 4 }}>
                          <Button size="small" startIcon={<FileTextIcon fontSize="small" />}
                            onClick={() => navigate(`/payroll/payslips/${emp.payslipId}/${encodeURIComponent(run?.periodLabel || "")}`)}
                            disabled={emp.status?.toLowerCase() === "failed"}>
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
          {filtered.length > 0 && (
            <GlobalPagination
              total={filtered.length}
              page={page + 1}
              limit={limit}
              onPageChange={(p) => setPage(p - 1)}
              onLimitChange={(l) => { setLimit(l); setPage(0); }}
              pageSizeOptions={[10, 20, 50, 100]}
              showTotal
            />
          )}
        </>
      )}

      {/* ---------- EARNINGS TAB ---------- */}
      {activeTab === "earnings" && (
        <Card sx={{ borderRadius: 3, border: "1px solid #d1fae5", background: "linear-gradient(135deg, #f0fdf4 0%, #ffffff 100%)" }}>
          <CardContent>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
              <Box sx={{
                width: 36, height: 36, borderRadius: 2,
                background: gradients.success,
                display: "flex", alignItems: "center", justifyContent: "center", color: "#fff",
              }}>
                <TrendingUpIcon fontSize="small" />
              </Box>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "#065f46" }}>Earnings Breakdown</Typography>
                <Typography variant="caption" sx={{ color: "#6b7280" }}>Aggregated across processed employees</Typography>
              </Box>
            </Box>
            <TableContainer className="mt-2 rounded-lg border border-gray-200">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell className="font-bold text-gray-700">Component</TableCell>
                    <TableCell className="font-bold text-gray-700">Rule</TableCell>
                    <TableCell align="right">Employees</TableCell>
                    <TableCell align="right">Total</TableCell>
                    <TableCell align="right">Avg / Employee</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {earningRows.map((r, i) => (
                    <TableRow key={r.name} sx={{ ...getRowColor(i)}}>
                      <TableCell>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                          <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: r.color }} />
                          <strong >{r.name}</strong>
                        </Box>
                      </TableCell>
                      <TableCell><Typography variant="caption">{r.rate}</Typography></TableCell>
                      <TableCell align="right">
                        <Chip label={r.employees} size="small" sx={{ bgcolor: alpha(r.color, 0.1), color: r.color, fontWeight: 600, minWidth: 36 }} />
                      </TableCell>
                      <TableCell align="right" sx={{ color: "#059669", fontWeight: 700 }}>{formatCurrency(r.total)}</TableCell>
                      <TableCell align="right" sx={{ color: "#6b7280" }}>{r.employees > 0 ? formatCurrency(r.total / r.employees) : "—"}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow sx={{ bgcolor: "#d1fae5" }}>
                    <TableCell colSpan={3}><strong style={{ color: "#065f46" }}>Total Earnings</strong></TableCell>
                    <TableCell align="right">
                      <div className="!font-bold !text-green-700 !text-[16px]"> {formatCurrency(earningRows.reduce((s, r) => s + r.total, 0))}</div>
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, color: "#065f46" }}>
                      {processedBreakdown.length > 0 ? formatCurrency(earningRows.reduce((s, r) => s + r.total, 0) / processedBreakdown.length) : "—"}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      )}

      {/* ---------- DEDUCTIONS TAB ---------- */}
      {activeTab === "deductions" && (
        <Card sx={{ borderRadius: 3, border: "1px solid #fecaca", background: "linear-gradient(135deg, #fef2f2 0%, #ffffff 100%)" }}>
          <CardContent>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
              <Box sx={{
                width: 36, height: 36, borderRadius: 2,
                background: gradients.error,
                display: "flex", alignItems: "center", justifyContent: "center", color: "#fff",
              }}>
                <TrendingDownIcon fontSize="small" />
              </Box>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "#991b1b" }}>Deductions Breakdown</Typography>
                <Typography variant="caption" sx={{ color: "#6b7280" }}>Aggregated across processed employees</Typography>
              </Box>
            </Box>
            <TableContainer sx={{ mt: 2, borderRadius: 2, border: "1px solid #fecaca" }}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: "#fef2f2" }}>
                    <TableCell>Component</TableCell>
                    <TableCell>Rule</TableCell>
                    <TableCell align="right">Employees</TableCell>
                    <TableCell align="right">Total</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {deductionRows.map((r, i) => (
                    <TableRow key={r.name} sx={{ ...getRowColor(i) }}>
                      <TableCell>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                          <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: r.color }} />
                          <strong >{r.name}</strong>
                        </Box>
                      </TableCell>
                      <TableCell><Typography variant="caption">{r.rate}</Typography></TableCell>
                      <TableCell align="right">
                        <Chip label={r.employees} size="small" sx={{ bgcolor: alpha(r.color, 0.1), color: r.color, fontWeight: 600, minWidth: 36 }} />
                      </TableCell>
                      <TableCell align="right" sx={{ color: "#dc2626", fontWeight: 700 }}>{formatCurrency(r.total)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow sx={{ bgcolor: "#fecaca" }}>
                    <TableCell colSpan={3}><strong style={{ color: "#991b1b" }}>Total Deductions</strong></TableCell>
                    <TableCell align="right">
                      <div className="!font-bold !text-red-700 text-[16px]"> {formatCurrency(deductionRows.reduce((s, r) => s + r.total, 0))}</div>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      )}

      {/* ---------- TAXES TAB ---------- */}
      {activeTab === "taxes" && (
        <Grid container spacing={2}>
          {[
            { label: "TDS (Income Tax)", value: totalTDS, gradient: gradients.error, bg: "#fef2f2", icon: ReceiptIcon, avg: processedBreakdown.length ? totalTDS / processedBreakdown.length : 0 },
            { label: "Professional Tax", value: totalPT, gradient: gradients.warning, bg: "#fffbeb", icon: SchoolIcon, avg: processedBreakdown.length ? totalPT / processedBreakdown.length : 0 },
            { label: "Provident Fund (Employee)", value: totalPF, gradient: gradients.primary, bg: "#eef2ff", icon: SavingsIcon, avg: processedBreakdown.length ? totalPF / processedBreakdown.length : 0 },
            { label: "ESI (Employee)", value: totalESI, gradient: gradients.info, bg: "#ecfeff", icon: HospitalIcon, avg: processedBreakdown.length ? totalESI / processedBreakdown.length : 0 },
          ].map((t) => (
            <Grid size={{ xs: 12, sm: 6, md: 3 }} key={t.label}>
              <Paper sx={{
                p: 2.5, borderRadius: 3,
                border: `1px solid ${alpha(t.gradient.includes("#ef4444") ? "#ef4444" : t.gradient.includes("#f59e0b") ? "#f59e0b" : t.gradient.includes("#06b6d4") ? "#06b6d4" : "#6366f1", 0.2)}`,
                background: t.bg,
                transition: "transform 0.2s",
                "&:hover": { transform: "translateY(-2px)" },
              }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1.5 }}>
                  <Box sx={{
                    width: 36, height: 36, borderRadius: 2,
                    background: t.gradient, color: "#fff",
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}>
                    <t.icon fontSize="small" />
                  </Box>
                  <Typography variant="caption" sx={{ color: "#6b7280", fontWeight: 600 }}>{t.label}</Typography>
                </Box>
                <Typography variant="h5" sx={{
                  fontWeight: 800,
                  background: t.gradient,
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}>
                  {formatCurrency(t.value)}
                </Typography>
                <Typography variant="caption" sx={{ color: "#9ca3af", mt: 0.5, display: "block" }}>
                  Avg {formatCurrency(t.avg)} / employee
                </Typography>
              </Paper>
            </Grid>
          ))}
          <Grid size={12}>
            <Paper sx={{ p: 2, borderRadius: 2, bgcolor: "#f0f9ff", border: "1px solid #bae6fd" }}>
              <Typography variant="body2" sx={{ color: "#0369a1" }}>
                💡 Tax summary based on declared investments at payroll date. Detailed per-employee computation is in the Employee Breakdown tab.
              </Typography>
            </Paper>
          </Grid>
        </Grid>
      )}

      {/* ---------- SUMMARY TAB ---------- */}
      {activeTab === "summary" && (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Card sx={{ borderRadius: 3, border: "1px solid #ddd6fe", background: "linear-gradient(135deg, #faf5ff 0%, #ffffff 100%)" }}>
              <CardContent>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
                  <Box sx={{
                    width: 36, height: 36, borderRadius: 2, background: gradients.purple,
                    display: "flex", alignItems: "center", justifyContent: "center", color: "#fff",
                  }}>
                    <FileTextIcon fontSize="small" />
                  </Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "#5b21b6" }}>Payroll Summary</Typography>
                </Box>
                <Stack spacing={1.25} divider={<Divider sx={{ borderColor: "#ede9fe" }} />}>
                  {[
                    ["Period", run?.periodLabel || "—"],
                    ["Working Days", run?.workingDays ?? "—"],
                    ["Total Employees", run?.totalEmployees ?? breakdown.length],
                    ["Processed", run?.processedCount ?? processedCount],
                    ["Succeeded", run?.successCount ?? processedCount],
                    ["Failed", run?.failedCount ?? failedCount],
                    ["Gross Payable", formatCurrency(reconGross)],
                    ["Total Deductions", formatCurrency(reconDeductions)],
                    ["Net Payable", formatCurrency(reconNet)],
                    ["Payment Date", run?.paymentDate || "—"],
                    ["Status", (run?.status || "PENDING")],
                  ].map(([label, value]) => (
                    <Box key={label} sx={{ display: "flex", justifyContent: "space-between", pt: 0.5, px: 0.5 }}>
                      <Typography variant="body2" sx={{ color: "#6b7280" }}>{label}</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600, color: "#1f2937" }}>{String(value)}</Typography>
                    </Box>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Card sx={{ borderRadius: 3, border: "1px solid #a7f3d0", background: "linear-gradient(135deg, #ecfdf5 0%, #ffffff 100%)" }}>
              <CardContent>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
                  <Box sx={{
                    width: 36, height: 36, borderRadius: 2, background: gradients.success,
                    display: "flex", alignItems: "center", justifyContent: "center", color: "#fff",
                  }}>
                    <TrendingUpIcon fontSize="small" />
                  </Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "#065f46" }}>Top Earners (Net Pay)</Typography>
                </Box>
                <Stack spacing={1.25} divider={<Divider sx={{ borderColor: "#d1fae5" }} />}>
                  {[...processedBreakdown]
                    .sort((a, b) => b.netPay - a.netPay)
                    .slice(0, 8)
                    .map((e, idx) => (
                      <Box key={e.id} sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", px: 0.5 }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                          <Box sx={{
                            width: 28, height: 28, borderRadius: "50%",
                            background: idx === 0 ? "linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)" :
                                       idx === 1 ? "linear-gradient(135deg, #d1d5db 0%, #9ca3af 100%)" :
                                       idx === 2 ? "linear-gradient(135deg, #fdba74 0%, #f97316 100%)" :
                                       "#ecfdf5",
                            color: idx < 3 ? "#fff" : "#059669",
                            display: "flex", alignItems: "center", justifyContent: "center",
                            fontSize: "0.7rem", fontWeight: 700,
                          }}>
                            {idx + 1}
                          </Box>
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 600, color: "#1f2937" }}>{e.employeeName}</Typography>
                            <Typography variant="caption" sx={{ color: "#9ca3af" }}>{e.employeeCode}</Typography>
                          </Box>
                        </Box>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: "#059669" }}>
                          {formatCurrency(e.netPay)}
                        </Typography>
                      </Box>
                    ))}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* ---------- HISTORY TAB ---------- */}
      {activeTab === "history" && (
        <Card sx={{ borderRadius: 3, border: "1px solid #a5f3fc", background: "linear-gradient(135deg, #ecfeff 0%, #ffffff 100%)" }}>
          <CardContent sx={{ p: 3 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 3 }}>
              <Box sx={{
                width: 36, height: 36, borderRadius: 2, background: gradients.info,
                display: "flex", alignItems: "center", justifyContent: "center", color: "#fff",
              }}>
                <HistoryIcon fontSize="small" />
              </Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "#155e75" }}>
                Approval & Processing History
              </Typography>
            </Box>
            <Stack spacing={0}>
              {approvalHistory.map((h, i) => (
                <Box key={h.step} sx={{ display: "flex", gap: 2 }}>
                  <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                    <Box sx={{
                      width: 36, height: 36, borderRadius: "50%",
                      bgcolor: h.status === "done" ? h.color : alpha(theme.palette.warning.main, 0.1),
                      border: `2px solid ${h.status === "done" ? h.color : theme.palette.warning.main}`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      boxShadow: h.status === "done" ? `0 2px 8px ${alpha(h.color, 0.3)}` : "none",
                    }}>
                      <CheckCircleIcon sx={{ fontSize: 18, color: h.status === "done" ? "#fff" : "warning.main" }} />
                    </Box>
                    {i < approvalHistory.length - 1 && (
                      <Box sx={{
                        width: 2, height: 40,
                        bgcolor: h.status === "done" ? alpha(h.color, 0.4) : alpha(theme.palette.warning.main, 0.3),
                      }} />
                    )}
                  </Box>
                  <Box sx={{ pb: 3, flex: 1 }}>
                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <Typography variant="body2" sx={{ fontWeight: 600, color: "#1f2937" }}>
                        {h.step}
                      </Typography>
                      <Chip
                        label={h.status === "done" ? "Completed" : "Pending"}
                        size="small"
                        sx={{
                          bgcolor: h.status === "done" ? alpha(h.color, 0.1) : alpha(theme.palette.warning.main, 0.1),
                          color: h.status === "done" ? h.color : theme.palette.warning.main,
                          fontWeight: 600, fontSize: "0.65rem", height: 20,
                        }}
                      />
                    </Box>
                    <Typography variant="caption" sx={{ color: "#6b7280", mt: 0.25, display: "block" }}>
                      By <strong>{h.by}</strong> — {h.on}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Stack>
          </CardContent>
        </Card>
      )}
    </div>
  );
}