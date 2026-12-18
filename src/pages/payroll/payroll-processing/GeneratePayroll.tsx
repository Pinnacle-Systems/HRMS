import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
    Box,
    Card,
    CardContent,
    Button,
    Select,
    MenuItem,
    FormControl,
    InputLabel,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TableContainer,
    Chip,
    IconButton,
    Stack,
    useTheme,
    alpha,
    Grid,
    Checkbox,
    Alert,
    CircularProgress,
    Tooltip,
    TextField,
    InputAdornment,
} from "@mui/material";
import {
    Visibility as EyeIcon,
    CheckCircle as CheckCircleIcon,
    PlayArrow as PlayIcon,
    ArrowBack as ArrowLeftIcon,
    Error as ErrorIcon,
    Info as InfoIcon,
    TrendingUp as TrendingUpIcon,
    TrendingDown as TrendingDownIcon,
    AccessTime as AccessTimeIcon,
    Search as SearchIcon,
    Refresh as RefreshIcon,
} from "@mui/icons-material";
import { formatCurrency } from "../const";
import { useUI } from "../../../context/Snackbar";
import {
    periodsService,
    type Period,
} from "../../../services/modules/payroll-services/period";
import { employeeService } from "../../../services/modules/employees";
import { payrollRunsService } from "../../../services/modules/payroll-services/payrollRuns";
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import dayjs from "dayjs";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { getRowColor } from "../../const";
import { formatDate } from "../../leave/leaveFormatters";
import { attendanceService } from "../../../services/modules/attendance";
import { useAuth } from "../../../auth/authContext";

// Column groups for the unified table
const COLUMN_GROUPS = {
    attendance: {
        label: "Attendance",
        icon: AccessTimeIcon,
        color: "#3b82f6",
        columns: [
            { key: "present", label: "Present", align: "center" as const },
            { key: "absent", label: "Absent", align: "center" as const },
            { key: "leave", label: "Leave", align: "center" as const },
            { key: "irregular", label: "Irregular", align: "center" as const },
            { key: "otHours", label: "OT Hrs", align: "center" as const },
            { key: "lateArrivals", label: "Late", align: "center" as const },
        ],
    },
    earnings: {
        label: "Earnings",
        icon: TrendingUpIcon,
        color: "#16a34a",
        columns: [
            { key: "basic", label: "Basic", align: "right" as const },
            { key: "hra", label: "HRA", align: "right" as const },
            { key: "conveyance", label: "Conv.", align: "right" as const },
            { key: "special", label: "Special", align: "right" as const },
            { key: "overtimePay", label: "OT Pay", align: "right" as const },
            { key: "bonusAmount", label: "Bonus", align: "right" as const },
            { key: "arrearsAmount", label: "Arrears", align: "right" as const },
            { key: "gross", label: "Gross", align: "right" as const, bold: true },
        ],
    },
    deductions: {
        label: "Deductions",
        icon: TrendingDownIcon,
        color: "#eb2592",
        columns: [
            { key: "pf", label: "PF", align: "right" as const },
            { key: "esi", label: "ESI", align: "right" as const },
            { key: "profTax", label: "Prof Tax", align: "right" as const },
            { key: "tds", label: "TDS", align: "right" as const },
            { key: "loanEMI", label: "Loan/EMI", align: "right" as const },
            { key: "salaryHeld", label: "Salary Held", align: "right" as const },
            { key: "heldReleased", label: "Held Released", align: "right" as const },
            { key: "advanceDeduction", label: "Advance", align: "right" as const },
            { key: "otherDeductions", label: "Others", align: "right" as const },
            { key: "dleaveDeduction", label: "Leave Ded.", align: "right" as const },
            { key: "dabsentDeduction", label: "Absent Ded.", align: "right" as const },
            { key: "totalDeductions", label: "Total Ded.", align: "right" as const, bold: true },
        ],
    },
    net: {
        label: "Net Pay",
        color: "#2563eb",
        columns: [{ key: "netPay", label: "Net Pay", align: "right" as const, bold: true }],
    },
};

export default function GeneratePayroll() {
    const navigate = useNavigate();
    const theme = useTheme();
    const { showSnackbar } = useUI();
    const { session } = useAuth();

    // Core state
    const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
    const [selectedDept, setSelectedDept] = useState<string>("all");
    const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);
    const [processing, setProcessing] = useState<boolean>(false);
    const [done, setDone] = useState<boolean>(false);
    const [searchQuery, setSearchQuery] = useState<string>("");
    // const [showZeroValues, setShowZeroValues] = useState<boolean>(false);
    const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
        attendance: true,
        earnings: true,
        deductions: true,
        net: true,
    });

    // Data states
    const [payrollPeriods, setPayrollPeriods] = useState<Period[]>([]);
    const [finalisedPeriodKeys, setFinalisedPeriodKeys] = useState<Set<string>>(new Set());
    const [employees, setEmployees] = useState<any[]>([]);
    const [periodDetails, setPeriodDetails] = useState<Period | null>(null);
    const [previewData, setPreviewData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [previewLoading, setPreviewLoading] = useState(false);

    const periodKey = (month: number, year: number) => `${year}-${month}`;

    // Auto-select all employees when data loads
    useEffect(() => {
        if (employees.length > 0 && selectedDept === "all") {
            setSelectedEmployees(employees.map((emp: any) => emp.id));
        }
    }, [employees]);

    const isLocked = (emp: any) => {
        if (selectedDept === "all") return true;
        return emp.department === selectedDept;
    };

    const loadFinalisedPeriods = async () => {
        try {
            const res: any = await attendanceService.getFinalisedPeriods();
            const data: any[] = res?.data?.data ?? res?.data ?? [];
            const keys = new Set<string>(data.map((p: any) => periodKey(p.month, p.year)));
            setFinalisedPeriodKeys(keys);
        } catch {
            showSnackbar("Failed to load finalised periods", "error");
        }
    };

    useEffect(() => {
        fetchPeriods();
        fetchEmployees();
        loadFinalisedPeriods();
    }, []);

    // Fetch preview when period or employees change
    useEffect(() => {
        if (selectedEmployees.length > 0 && selectedPeriodId) {
            fetchPayrollPreview();
        }
    }, [selectedEmployees, selectedPeriodId]);

    const fetchPeriods = async () => {
        try {
            const res: any = await periodsService.getPeriods();
            const periods = res.data.items.filter((m: any) => m.periodType == "monthly");
            setPayrollPeriods(periods || []);
        } catch {
            showSnackbar("Failed to load payroll periods", "error");
        } finally {
            setLoading(false);
        }
    };

    const fetchEmployees = async () => {
        try {
            const res: any = await employeeService.getEmployees({
                includeActive: true,
                branch: session?.branchId || undefined,
                sort: "employeeId,ASC",
            });
            setEmployees(res.data?.content || []);
        } catch {
            showSnackbar("Failed to load employees", "error");
        }
    };

    const fetchPeriodDetails = async (periodId: string) => {
        try {
            const res: any = await periodsService.getPeriodById(periodId);
            setPeriodDetails(res.data);
        } catch {
            showSnackbar("Failed to load period details", "error");
        }
    };

    const fetchPayrollPreview = async () => {
        if (!selectedPeriodId || selectedEmployees.length === 0) return;
        const period = payrollPeriods.find((p: Period) => p.id === selectedPeriodId);
        if (!period) {
            showSnackbar("Selected payroll period could not be found", "error");
            return;
        }

        setPreviewLoading(true);
        try {
            const response: any = await payrollRunsService.previewPayrollRun({
                periodYear: period.year,
                periodMonth: period.month,
                workingDays: period.workingDays,
                employeeIds: selectedEmployees,
            });
            setPreviewData(response.data);
        } catch {
            showSnackbar("Failed to load payroll data", "error");
        } finally {
            setPreviewLoading(false);
        }
    };

    const handlePeriodChange = (periodId: string) => {
        const period = payrollPeriods.find((p) => p.id === periodId);
        if (!period || !isPeriodFinalised(period)) {
            showSnackbar(
                "This payroll period has not been finalised. Please finalise attendance first.",
                "warning"
            );
            return;
        }
        setSelectedPeriodId(periodId);
        fetchPeriodDetails(periodId);
    };

    const departments = useMemo(
        () => [
            "all",
            ...Array.from(new Set(employees.map((e: any) => e.department).filter(Boolean))),
        ],
        [employees]
    );

    const filteredEmployees = useMemo(() => {
        let result = employees;
        if (selectedDept !== "all") {
            result = result.filter((e: any) => e.department === selectedDept);
        }
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            result = result.filter(
                (e: any) =>
                    e.name?.toLowerCase().includes(q) ||
                    e.employeeId?.toLowerCase().includes(q) ||
                    e.department?.toLowerCase().includes(q)
            );
        }
        return result;
    }, [employees, selectedDept, searchQuery]);

    const getEmployeePayrollData = () => {
        if (!previewData?.employees) return [];
        return previewData.employees.map((emp: any) => ({
            id: emp.employeeId,
            name: emp.employeeName,
            code: emp.employeeCode,
            department: emp.department,
            designation: emp.designation,
            status: emp.status,
            present: emp.attendance?.present || 0,
            absent: emp.attendance?.absent || 0,
            leave: emp.attendance?.leave || 0,
            otHours: emp.attendance?.otHours || 0,
            lateArrivals: emp.attendance?.lateArrivals || 0,
            otPay: emp.attendance?.otPay || 0,
            leaveDeduction: emp.attendance?.leaveDeduction || 0,
            absentDeduction: emp.attendance?.absentDeduction || 0,
            irregular: emp.attendance?.irregular || 0,
            basic: emp.earnings?.basic || 0,
            hra: emp.earnings?.hra || 0,
            conveyance: emp.earnings?.conveyance || 0,
            special: emp.earnings?.special || 0,
            overtimePay: emp.earnings?.otPay || 0,
            bonusAmount: emp.earnings?.bonus || 0,
            arrearsAmount: emp.earnings?.arrears || 0,
            gross: emp.earnings?.gross || 0,
            pf: emp.deductions?.pf || 0,
            esi: emp.deductions?.esi || 0,
            profTax: emp.deductions?.profTax || 0,
            tds: emp.deductions?.tds || 0,
            loanEMI: emp.deductions?.loanEmi || 0,
            advanceDeduction: emp.deductions?.advance || 0,
            otherDeductions: emp.deductions?.otherDeductions || 0,
            dleaveDeduction: emp.deductions?.leaveDeduction || 0,
            dabsentDeduction: emp.deductions?.absentDeduction || 0,
            totalDeductions: emp.deductions?.totalDeductions || 0,
            netPay: emp.deductions?.netPay || 0,
        }));
    };

    const employeePayrollData = getEmployeePayrollData();
    const totals = previewData?.totals || {};
    const review = previewData?.review || {};

    const totalGross = review.totalGross || totals.gross || 0;
    const totalDeductions = (review.totalDeductions + totals.absentDeduction) || totals.totalDeductions || 0;
    const totalNet = review.netPayable || totals.netPay || 0;

    const successfulEmployees = employeePayrollData.filter((e: any) => e.status !== "Failed");
    const failedSelected = employeePayrollData.filter((e: any) => e.status === "Failed");

    // Visible employees (for display)
    const visibleEmployees = useMemo(() => {
        const bySearch = filteredEmployees.map((fe: any) => fe.id);
        return employeePayrollData.filter((e: any) => bySearch.includes(e.id));
    }, [employeePayrollData, filteredEmployees]);

    const toggleEmployee = (id: any) => {
        const emp = employees.find((e: any) => e.id === id);
        if (emp && isLocked(emp)) return;
        setSelectedEmployees((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );
    };

    const toggleAll = () => {
        if (selectedDept === "all") return;
        const filteredIds = filteredEmployees.map((e: any) => e.id);
        const allFilteredSelected = filteredIds.every((id) => selectedEmployees.includes(id));
        if (allFilteredSelected) {
            setSelectedEmployees((prev) => prev.filter((id) => !filteredIds.includes(id)));
        } else {
            setSelectedEmployees((prev) => [...new Set([...prev, ...filteredIds])]);
        }
    };

    const handleProcess = async () => {
        if (failedSelected.length > 0) {
            const confirmProcess = window.confirm(
                `${failedSelected.length} employee(s) have issues and will be skipped.\n\nDo you want to continue processing ${successfulEmployees.length} employee(s)?`
            );
            if (!confirmProcess) return;
        }

        setProcessing(true);
        try {
            const period = payrollPeriods.find((p: Period) => p.id === selectedPeriodId);
            const payload = {
                periodYear: period?.year || new Date().getFullYear(),
                periodMonth: period?.month || new Date().getMonth() + 1,
                paymentDate: periodDetails?.paymentDate || new Date().toISOString().split("T")[0],
                workingDays: period?.workingDays || 0,
                employeeIds: selectedEmployees,
                previewData: previewData,
            };
            await payrollRunsService.createPayrollRun(payload);
            setDone(true);
            showSnackbar(
                failedSelected.length > 0
                    ? `Payroll processed! ${successfulEmployees.length} processed, ${failedSelected.length} skipped.`
                    : "Payroll processed successfully!",
                failedSelected.length > 0 ? "warning" : "success"
            );
        } catch (error: any) {
            showSnackbar(error?.message || "Failed to process payroll", "error");
        } finally {
            setProcessing(false);
        }
    };

    const isPeriodFinalised = (p: Period) => finalisedPeriodKeys.has(periodKey(p.month, p.year));

    const toggleGroup = (key: string) => {
        setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    // Render a table cell value
    const renderCell = (row: any, col: any) => {
        const val = row[col.key];
        const isFailed = row.status === "Failed";

        if (col.key === "totalDeductions") {
            const total = (val || 0) + (row.dabsentDeduction || 0);
            return (
                <span style={{ fontWeight: col.bold ? 700 : 400, color: "#eb2592" }}>
                    {isFailed ? "-" : formatCurrency(total)}
                </span>
            );
        }
        if (col.key === "netPay") {
            return (
                <span style={{ fontWeight: 700, color: "#2563eb", fontSize: "13px" }}>
                    {isFailed ? "-" : formatCurrency(val || 0)}
                </span>
            );
        }
        if (col.key === "gross") {
            return (
                <span style={{ fontWeight: 600, color: "#16a34a" }}>
                    {isFailed ? "-" : formatCurrency(val || 0)}
                </span>
            );
        }
        if (col.key === "overtimePay" || col.key === "otPay") {
            return (
                <span style={{ color: "#16a34a" }}>
                    {isFailed ? "-" : formatCurrency(val || 0)}
                </span>
            );
        }
        if (["bonusAmount", "arrearsAmount", "otherDeductions"].includes(col.key)) {
            return (
                <span style={{ color: col.key === "bonusAmount" ? "#2563eb" : "#9333ea" }}>
                    {isFailed ? "-" : val > 0 ? formatCurrency(val) : "-"}
                </span>
            );
        }
        if (["loanEMI", "advanceDeduction"].includes(col.key)) {
            return (
                <span style={{ color: "#eb2592" }}>
                    {isFailed ? "-" : val > 0 ? formatCurrency(val) : "-"}
                </span>
            );
        }
        if (["dleaveDeduction", "dabsentDeduction", "tds"].includes(col.key)) {
            return (
                <span style={{ color: "#eb2592" }}>
                    {isFailed ? "-" : formatCurrency(val || 0)}
                </span>
            );
        }
        if (col.align === "center") {
            // Attendance chips
            if (col.key === "present") {
                return (
                    <Chip label={val || 0} size="small" color="success" variant="outlined" sx={{ height: 22, fontSize: 11 }} />
                );
            }
            if (col.key === "absent") {
                return (
                    <Chip label={val || 0} size="small" color="error" variant="outlined" sx={{ height: 22, fontSize: 11 }} />
                );
            }
            if (col.key === "leave") {
                return (
                    <Chip label={val || 0} size="small" color="warning" variant="outlined" sx={{ height: 22, fontSize: 11 }} />
                );
            }
            if (col.key === "otHours") {
                return (
                    <Chip label={`${val || 0}h`} size="small" color="info" variant="outlined" sx={{ height: 22, fontSize: 11 }} />
                );
            }
            return <span className="text-gray-700 text-[12px]">{val ?? 0}</span>;
        }

        return (
            <span className="text-gray-800 text-[12px]">
                {isFailed ? "-" : formatCurrency(val || 0)}
            </span>
        );
    };

    if (loading) {
        return (
            <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}>
                <CircularProgress />
            </Box>
        );
    }

    const totalColumns =
        Object.values(COLUMN_GROUPS).reduce(
            (sum, g) => sum + (expandedGroups[g.label.toLowerCase() === "net pay" ? "net" : g.label.toLowerCase()] ? g.columns.length : 0),
            0
        ) + 3; // employee + checkbox + status

    return (
        <div className="bg-gray-50 min-h-screen">
            {/* Header */}
            <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2, px: 1 }}>
                <IconButton
                    onClick={() => navigate("/payroll/runs")}
                    sx={{
                        border: `1px solid var(--border-color)`,
                        borderRadius: 1,
                        "&:hover": { bgcolor: alpha(theme.palette.primary.main, 0.04) },
                    }}
                >
                    <ArrowLeftIcon fontSize="small" className="text-gray-500" />
                </IconButton>
                <Box sx={{ flex: 1 }}>
                    <div className="text-gray-800 text-[12px] font-bold">Generate Payroll</div>
                    <div className="text-gray-500 text-[12px] mt-0.5">
                        Attendance, earnings & deductions - all in one view
                    </div>
                </Box>
                {done && (
                    <Chip
                        icon={<CheckCircleIcon />}
                        label="Payroll Processed"
                        color="success"
                        sx={{ fontWeight: 600 }}
                    />
                )}
            </Box>

            {/* Toolbar: Period, Department, Payment Date */}
            <Card className="!mb-3 !pt-2 bg-white" sx={{ borderRadius: 2 }}>
                <CardContent sx={{ p: "12px !important" }}>
                    <Grid container spacing={2}>
                        <Grid size={{ xs: 12, md: 3 }}>
                            <FormControl fullWidth required>
                                <InputLabel>Payroll Period</InputLabel>
                                <Select
                                    value={selectedPeriodId}
                                    onChange={(e) => handlePeriodChange(e.target.value)}
                                    label="Payroll Period"
                                    disabled={done}
                                >
                                    {payrollPeriods.map((p: Period) => {
                                        const finalised = isPeriodFinalised(p);
                                        return (
                                            <MenuItem key={p.id} value={p.id} disabled={!finalised} sx={!finalised ? { opacity: 0.5 } : undefined}>
                                                <Box sx={{ display: "flex", justifyContent: "space-between", width: "100%", alignItems: "center" }}>
                                                    <span>{p.name || `${p.month}/${p.year}`}</span>
                                                    {!finalised && (
                                                        <span className="text-gray-400 text-[10px] ml-2">(Not Finalised)</span>
                                                    )}
                                                </Box>
                                            </MenuItem>
                                        );
                                    })}
                                </Select>
                            </FormControl>
                        </Grid>

                        <Grid size={{ xs: 12, md: 3 }}>
                            <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
                                <DatePicker
                                    label="Payment Date"
                                    format="DD/MM/YYYY"
                                    disabled={!periodDetails || done}
                                    value={periodDetails?.paymentDate ? dayjs(periodDetails.paymentDate) : null}
                                    onChange={(newValue) =>
                                        setPeriodDetails((prev) =>
                                            prev
                                                ? { ...prev, paymentDate: newValue ? dayjs(newValue).format("YYYY-MM-DD") : "" }
                                                : prev
                                        )
                                    }
                                    slotProps={{ textField: { fullWidth: true } }}
                                />
                            </LocalizationProvider>
                        </Grid>

                        <Grid size={{ xs: 12, md: 3 }}>
                            <FormControl fullWidth size="small">
                                {/* <InputLabel>Department</InputLabel> */}
                                <Select
                                    value={selectedDept}
                                    onChange={(e) => {
                                        const dept = e.target.value;
                                        setSelectedDept(dept);
                                        if (dept === "all") {
                                            setSelectedEmployees(employees.map((emp: any) => emp.id));
                                        } else {
                                            setSelectedEmployees(
                                                employees.filter((emp: any) => emp.department === dept).map((emp: any) => emp.id)
                                            );
                                        }
                                    }}
                                    label="Department"
                                    disabled={done}
                                    className="!h-9"
                                >
                                    <MenuItem value="all">All Departments</MenuItem>
                                    {departments.filter((d) => d !== "all").map((d) => (
                                        <MenuItem key={d} value={d}>{d}</MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </Grid>

                        <Grid size={{ xs: 12, md: 3 }}>
                            <TextField
                                fullWidth
                                size="small"
                                placeholder="Search employee..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                slotProps={{
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <SearchIcon fontSize="small" className="text-gray-400 ml-3" />
                                            </InputAdornment>
                                        ),
                                    }
                                }}
                            />
                        </Grid>
                    </Grid>

                    {/* Period detail strip */}
                    {periodDetails && (
                        <Box sx={{ mt: 2, pt: 2, borderTop: "1px dashed #e5e7eb", display: "flex", flexWrap: "wrap", gap: 2 }}>
                            {[
                                ["Period", periodDetails.name || `${periodDetails.monthName} ${periodDetails.year}`],
                                ["Start", periodDetails.startDate ? formatDate(periodDetails.startDate) : "-"],
                                ["End", periodDetails.endDate ? formatDate(periodDetails.endDate) : "-"],
                                ["Working Days", String(periodDetails.workingDays ?? "-")],
                                ["Week Off", String(periodDetails.daySplit?.weekOff ?? "-")],
                                ["Holidays", String(periodDetails.daySplit?.holidays ?? "-")],
                                ["Cutoff", periodDetails.cutoffDate ? formatDate(periodDetails.cutoffDate) : "-"],
                            ].map(([k, v]) => (
                                <Box key={k} className="bg-gray-100" sx={{ display: "flex", gap: 1, alignItems: "center", px: 1.5, py: 0.5, borderRadius: 1 }}>
                                    <span className="text-gray-500 text-[12px]">{k}:</span>
                                    <span className="text-gray-800 text-[12px] font-semibold">{v}</span>
                                </Box>
                            ))}
                        </Box>
                    )}
                </CardContent>
            </Card>

            {/* Summary Strip */}
            <Grid container spacing={1.5} sx={{ mb: 2 }}>
                {[
                    { label: "Employees", value: successfulEmployees.length, color: theme.palette.primary.main, sub: failedSelected.length > 0 ? `${failedSelected.length} failed` : "All ready" },
                    { label: "Total Gross", value: formatCurrency(totalGross), color: theme.palette.success.main, sub: "Incl. bonuses & arrears" },
                    { label: "Total Deductions", value: formatCurrency(totalDeductions), color: "#eb2592", sub: "Taxes, loans & advances" },
                    { label: "Net Payable", value: formatCurrency(totalNet), color: "#2563eb", sub: "After all deductions" },
                ].map((s, i) => (
                    <Grid key={i} size={{ xs: 6, md: 3 }}>
                        <Box
                            sx={{
                                p: 1.5,
                                borderRadius: 2,
                                // bgcolor: "#fff",
                                border: `1px solid ${alpha(s.color, 0.25)}`,
                                borderLeft: `4px solid ${s.color}`,
                            }}
                            className="bg-white"
                        >
                            <div className="text-gray-600 text-[12px] font-semibold">{s.label}</div>
                            <div style={{ color: s.color, fontWeight: 700, fontSize: 16 }}>{s.value}</div>
                            <div className="text-gray-400 text-[10px]">{s.sub}</div>
                        </Box>
                    </Grid>
                ))}
            </Grid>

            {/* Alerts */}
            {!selectedPeriodId && (
                <Alert severity="info" icon={<InfoIcon />} sx={{ mb: 2, borderRadius: 2 }}>
                    Select a finalised payroll period to load employee data.
                </Alert>
            )}
            {failedSelected.length > 0 && (
                <Alert severity="warning" icon={<ErrorIcon />} sx={{ mb: 2, borderRadius: 2 }}>
                    <strong>{failedSelected.length}</strong> employee(s) have issues and will be skipped.{" "}
                    <Button size="small" onClick={() => navigate("/payroll/assign")} sx={{ textTransform: "none", ml: 1 }}>
                        Assign Salary
                    </Button>
                </Alert>
            )}

            {/* Unified Data Table */}
            <Card sx={{ borderRadius: 2, overflow: "hidden" }}>
                {/* Column group toggle bar */}
                <Box sx={{ display: "flex", gap: 1, p: 1.5, flexWrap: "wrap" }} className="bg-white border-b border-gray-200">
                    <span className="text-gray-500 text-[12px] font-semibold self-center mr-1"> SHOW COLUMN GROUPS:</span>
                    <span className="text-gray-400 text-[12px] italic self-center mr-2">
                        (click to show/hide groups in the table)
                    </span>
                    {Object.entries(COLUMN_GROUPS).map(([key, group]) => {
                        // const Icon = group.icon;
                        const active = expandedGroups[key];
                        return (
                            <Chip
                                key={key}
                                // icon={Icon ? <Icon fontSize="small" /> : undefined}
                                label={group.label}
                                size="small"
                                onClick={() => toggleGroup(key)}
                                variant={active ? "filled" : "outlined"}
                                sx={{
                                    bgcolor: active ? alpha(group.color, 0.12) : "transparent",
                                    color: active ? group.color : "#9ca3af",
                                    borderColor: active ? group.color : "#d1d5db",
                                    fontWeight: 600,
                                    "& .MuiChip-icon": { color: active ? group.color : "#9ca3af" },
                                }}
                            />
                        );
                    })}
                    <Box sx={{ flex: 1 }} />
                    <Button
                        size="small"
                        startIcon={<RefreshIcon fontSize="small" className="!w-4" />}
                        onClick={fetchPayrollPreview}
                        disabled={!selectedPeriodId || previewLoading}
                        sx={{ textTransform: "none", fontSize: 11 }}
                    >
                        Refresh
                    </Button>
                    {/* <Button
                        size="small"
                        startIcon={<DownloadIcon fontSize="small" />}
                        sx={{ textTransform: "none", fontSize: 11 }}
                    >
                        Export
                    </Button> */}
                </Box>

                {previewLoading && (
                    <Box sx={{ p: 1, textAlign: "center" }} className="!bg-white">
                        <CircularProgress size={16} sx={{ mr: 1 }} />
                        <span className="text-gray-500 text-[12px]">Loading payroll preview...</span>
                    </Box>
                )}

                <TableContainer sx={{ maxHeight: "calc(100vh - 260px)" }}>
                    <Table
                        className="bg-white"
                        size="small"
                        sx={{
                            borderCollapse: "separate",
                            borderSpacing: 0,
                            // outer border
                            border: "1px solid #95979a3d",
                            "& td, & th": {
                                py: 0.75,
                                px: 1,
                                fontSize: 12,
                                borderBottom: "1px solid #95979a3d",
                                borderRight: "1px solid #95979a3d",
                                backgroundClip: "padding-box",
                            },
                        }}
                    >
                        <TableHead>
                            {/* ===== Group header row ===== */}
                            <TableRow>
                                <TableCell
                                    colSpan={2}
                                    sx={{
                                        position: "sticky",
                                        left: 0,
                                        top: 0,
                                        zIndex: 110,
                                        bgcolor: "#1e293b",
                                        color: "#fff",
                                        fontWeight: 700,
                                    }}
                                >
                                    Employee
                                </TableCell>

                                {Object.entries(COLUMN_GROUPS).map(([key, group]) => {
                                    if (!expandedGroups[key]) return null;
                                    return (
                                        <TableCell
                                            key={key}
                                            colSpan={group.columns.length}
                                            align="center"
                                            sx={{
                                                position: "sticky",
                                                top: 0,
                                                zIndex: 100,
                                                bgcolor: group.color,
                                                color: "#fff",
                                                fontWeight: 700,
                                                borderRight: "2px solid #94a3b8",
                                                fontSize: 11,
                                                textTransform: "uppercase",
                                                letterSpacing: 0.5,
                                            }}
                                        >
                                            {group.label}
                                        </TableCell>
                                    );
                                })}

                                <TableCell
                                    colSpan={1}
                                    sx={{
                                        position: "sticky",
                                        right: 0,
                                        top: 0,
                                        zIndex: 110,
                                        bgcolor: "#64748b",
                                        color: "#fff",
                                        fontWeight: 700,
                                    }}
                                >
                                    Status
                                </TableCell>
                            </TableRow>

                            {/* ===== Column sub-header row ===== */}
                            <TableRow>
                                <TableCell
                                    padding="checkbox"
                                    sx={{
                                        position: "sticky",
                                        left: 0,
                                        top: 33,
                                        zIndex: 100,
                                        bgcolor: "#f1f5f9",
                                    }}
                                >
                                    <Checkbox
                                        size="small"
                                        checked={
                                            filteredEmployees.length > 0 &&
                                            filteredEmployees.every((e: any) => selectedEmployees.includes(e.id))
                                        }
                                        indeterminate={
                                            filteredEmployees.some((e: any) => selectedEmployees.includes(e.id)) &&
                                            !filteredEmployees.every((e: any) => selectedEmployees.includes(e.id))
                                        }
                                        onChange={toggleAll}
                                        disabled={selectedDept === "all" || done}
                                    />
                                </TableCell>

                                <TableCell
                                    sx={{
                                        position: "sticky",
                                        left: 49,
                                        top: 33,
                                        zIndex: 100,
                                        bgcolor: "#f1f5f9",
                                        fontWeight: 700,
                                        minWidth: 180,
                                    }}
                                >
                                    Employee
                                </TableCell>

                                {Object.entries(COLUMN_GROUPS).map(([key, group]) => {
                                    if (!expandedGroups[key]) return null;
                                    return group.columns.map((col, idx) => {
                                        const isLastInGroup = idx === group.columns.length - 1;
                                        return (
                                            <TableCell
                                                key={col.key}
                                                align={col.align}
                                                sx={{
                                                    position: "sticky",
                                                    top: 33,
                                                    zIndex: 90,
                                                    bgcolor: "#f1f5f9",
                                                    fontWeight: 700,
                                                    whiteSpace: "nowrap",
                                                    fontSize: 11,
                                                    minWidth:
                                                        col.key === "gross" || col.key === "netPay" ? 90 : 55,
                                                    borderRight: isLastInGroup
                                                        ? "2px solid #94a3b8"
                                                        : "1px solid #95979a3d",
                                                }}
                                            >
                                                {col.label}
                                            </TableCell>
                                        );
                                    });
                                })}

                                <TableCell
                                    sx={{
                                        position: "sticky",
                                        right: 0,
                                        top: 33,
                                        zIndex: 100,
                                        bgcolor: "#f1f5f9",
                                        fontWeight: 700,
                                        minWidth: 80,
                                    }}
                                >
                                    Status
                                </TableCell>
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {visibleEmployees.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={totalColumns} align="center" sx={{ py: 6 }}>
                                        <div className="text-gray-400 text-[13px]">
                                            {!selectedPeriodId
                                                ? "Select a payroll period to get started"
                                                : previewLoading
                                                    ? "Loading..."
                                                    : "No employees match the current filters"}
                                        </div>
                                    </TableCell>
                                </TableRow>
                            )}

                            {visibleEmployees.map((e: any, i: number) => {
                                const empMeta = employees.find((em: any) => em.id === e.id);
                                const isSelected = selectedEmployees.includes(e.id);
                                const isFailed = e.status === "Failed";

                                const rowBg = isFailed
                                    ? alpha(theme.palette.error.main, 0.06)
                                    : getRowColor(i);

                                // ✅ FIX: fully opaque backgrounds so scrolled content can't ghost
                                const stickyBg = isFailed
                                    ? "#fef2f2"
                                    : i % 2 === 0
                                        ? "inherit"
                                        : "inherit";

                                return (
                                    <TableRow
                                        key={e.id}
                                        sx={{
                                            bgcolor: rowBg,
                                            "& td": {
                                                borderBottom: "1px solid #95979a3d",
                                            },
                                        }}
                                    >
                                        {/* Sticky: checkbox */}
                                        <TableCell
                                            padding="checkbox"
                                            onClick={(ev) => ev.stopPropagation()}
                                            sx={{
                                                position: "sticky",
                                                left: 0,
                                                zIndex: 3,
                                                bgcolor: `${stickyBg} !important`,
                                                borderRight: "1px solid #95979a3d",
                                            }}
                                        >
                                            <Checkbox
                                                size="small"
                                                checked={isSelected}
                                                onChange={() => toggleEmployee(e.id)}
                                                disabled={done || (empMeta && isLocked(empMeta))}
                                            />
                                        </TableCell>

                                        {/* Sticky: employee */}
                                        <TableCell
                                            sx={{
                                                position: "sticky",
                                                left: 49,
                                                zIndex: 3,
                                                bgcolor: `${stickyBg} !important`,
                                                borderRight: "2px solid #94a3b8",
                                            }}
                                        >
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                                <Box
                                                    sx={{
                                                        width: 28,
                                                        height: 28,
                                                        borderRadius: "50%",
                                                        bgcolor: alpha(theme.palette.primary.main, 0.12),
                                                        color: theme.palette.primary.main,
                                                        display: "flex",
                                                        alignItems: "center",
                                                        justifyContent: "center",
                                                        fontSize: 10,
                                                        fontWeight: 700,
                                                        flexShrink: 0,
                                                    }}
                                                >
                                                    {e.name
                                                        ?.split(" ")
                                                        .map((n: string) => n[0])
                                                        .join("")
                                                        .slice(0, 2)}
                                                </Box>
                                                <Box>
                                                    <div className="text-gray-800 font-semibold text-[12px] leading-tight">
                                                        {e.name}
                                                    </div>
                                                    <div className="text-gray-500 text-[10px]">
                                                        {e.code || e.id} 
                                                        <span className="text-blue-500">{e.department ? `· ${e.department}` : ""}</span>
                                                        <span className="text-primary">{e.designation ? `· ${e.designation}` : ""}</span>
                                                    </div>
                                                </Box>
                                            </Box>
                                        </TableCell>

                                        {/* Scrollable middle columns */}
                                        {Object.entries(COLUMN_GROUPS).map(([key, group]) => {
                                            if (!expandedGroups[key]) return null;
                                            return group.columns.map((col, idx) => {
                                                const isLastInGroup = idx === group.columns.length - 1;
                                                return (
                                                    <TableCell
                                                        key={col.key}
                                                        align={col.align}
                                                        sx={{
                                                            borderRight: isLastInGroup
                                                                ? "2px solid #94a3b8"
                                                                : "1px solid #95979a3d",
                                                        }}
                                                    >
                                                        {renderCell(e, col)}
                                                    </TableCell>
                                                );
                                            });
                                        })}

                                        {/* Sticky: status (right) */}
                                        <TableCell
                                            sx={{
                                                position: "sticky",
                                                right: 0,
                                                zIndex: 3,
                                                bgcolor: `${stickyBg} !important`,
                                            }}
                                        >
                                            {isFailed ? (
                                                <Tooltip title="Employee data has issues">
                                                    <Chip
                                                        label="Failed"
                                                        size="small"
                                                        color="error"
                                                        icon={<ErrorIcon />}
                                                        sx={{ height: 22, fontSize: 10 }}
                                                    />
                                                </Tooltip>
                                            ) : (
                                                <Chip
                                                    label="Ready"
                                                    size="small"
                                                    color="success"
                                                    icon={<CheckCircleIcon />}
                                                    sx={{ height: 22, fontSize: 10 }}
                                                />
                                            )}
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>

                        {/* ===== Footer totals ===== */}
                        {visibleEmployees.length > 0 && (
                            <tfoot>
                                <TableRow
                                    sx={{
                                        bgcolor: "#0a1d47",
                                        "& td": {
                                            bgcolor: "#0a1d47",
                                            borderTop: "2px solid #94a3b8",
                                            position: "sticky",
                                            bottom: 0,
                                        },
                                    }}
                                >
                                    {/* Left-sticky totals label - sticky on BOTH axes */}
                                    <TableCell
                                        colSpan={2}
                                        sx={{
                                            left: 0,
                                            zIndex: 50,
                                            color: "#fff",
                                            fontWeight: 700,
                                            fontSize: 12,
                                            bgcolor: "#0a1d47 !important",
                                            borderRight: "2px solid #94a3b8",
                                        }}
                                    >
                                        Totals ({successfulEmployees.length} ready)
                                    </TableCell>

                                    {/* Middle total cells - bottom-sticky only (inherited from row sx) */}
                                    {Object.entries(COLUMN_GROUPS).map(([key, group]) => {
                                        if (!expandedGroups[key]) return null;
                                        return group.columns.map((col, idx) => {
                                            const isLastInGroup = idx === group.columns.length - 1;
                                            const sum = successfulEmployees.reduce(
                                                (acc: number, emp: any) => acc + (Number(emp[col.key]) || 0),
                                                0
                                            );
                                            const roundedSum = Math.round(sum * 100) / 100;
                                            const isMoney = ![
                                                "present", "absent", "leave", "irregular",
                                                "otHours", "lateArrivals",
                                            ].includes(col.key);

                                            return (
                                                <TableCell
                                                    key={col.key}
                                                    align={col.align}
                                                    sx={{
                                                        color:
                                                            col.key === "netPay" ? "#60a5fa"
                                                                : col.key === "gross" ? "#4ade80"
                                                                    : col.key === "totalDeductions" ? "#eb2592"
                                                                        : "#e2e8f0",
                                                        fontWeight: 700,
                                                        fontSize: 11,
                                                        whiteSpace: "nowrap",
                                                        borderRight: isLastInGroup
                                                            ? "2px solid #94a3b8"
                                                            : "1px solid #334155",
                                                    }}
                                                >
                                                    {["present", "absent", "leave", "irregular"].includes(col.key)
                                                        ? sum
                                                        : col.key === "otHours"
                                                            ? `${roundedSum.toFixed(2)}h`
                                                            : isMoney
                                                                ? formatCurrency(sum)
                                                                : sum}
                                                </TableCell>
                                            );
                                        });
                                    })}

                                    {/* Right-sticky status column - also bottom-sticky */}
                                    <TableCell
                                        sx={{
                                            right: 0,
                                            zIndex: 50,
                                            bgcolor: "#0a1d47 !important",
                                            borderLeft: "2px solid #95979a3d",
                                        }}
                                    />
                                </TableRow>
                            </tfoot>
                        )}
                    </Table>
                </TableContainer>
            </Card>

            {/* Bottom action bar */}
            <Box
                sx={{
                    position: "sticky",
                    bottom: 0,
                    my: 2,
                    p: 1.5,
                    // borderTop: "1px solid #e5e7eb",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    borderRadius: 2,
                    boxShadow: "0 -2px 8px rgba(0,0,0,0.04)",
                }}
                className="bg-white"
            >
                <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
                    <Chip
                        label={`${selectedEmployees.length} selected`}
                        size="small"
                        color="primary"
                        variant="outlined"
                    />
                    {failedSelected.length > 0 && (
                        <span className="text-red-600 text-[12px] font-semibold">
                            {failedSelected.length} will be skipped
                        </span>
                    )}
                </Box>
                <Stack direction="row" spacing={1.5}>
                    <Button
                        variant="outlined"
                        size="small"
                        className="!text-gray-800 !border-gray-200"
                        onClick={() => navigate("/payroll/runs")}
                        sx={{ textTransform: "none" }}
                    >
                        Cancel
                    </Button>
                    {!done ? (
                        <Button
                            variant="contained"
                            size="small"
                            color="success"
                            startIcon={processing ? <CircularProgress size={16} color="inherit" /> : <PlayIcon />}
                            onClick={handleProcess}
                            disabled={processing || successfulEmployees.length === 0 || !selectedPeriodId}
                            sx={{ textTransform: "none", px: 3 }}
                        >
                            {processing ? "Processing..." : `Process Payroll (${formatCurrency(totalNet)})`}
                        </Button>
                    ) : (
                        <Button
                            variant="contained"
                            size="small"
                            startIcon={<EyeIcon />}
                            onClick={() => navigate("/payroll/payslips")}
                            sx={{ textTransform: "none" }}
                            className="!bg-primary"
                        >
                            View Payslips
                        </Button>
                    )}
                </Stack>
            </Box>
        </div>
    );
}