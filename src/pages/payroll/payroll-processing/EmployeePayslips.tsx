import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Card,
  CardContent,
  Typography,
  // Button,
  TextField,
  Select,
  MenuItem,
  FormControl,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableContainer,
  IconButton,
  useTheme,
  alpha,
  Grid,
  Tooltip,
} from "@mui/material";
import {
  Download as DownloadIcon,
  Visibility as EyeIcon,
  People as UsersIcon,
  AttachMoney as DollarSignIcon,
  TrendingUp as TrendingUpIcon,
  RefreshOutlined,
} from "@mui/icons-material";
import { formatCurrency } from "../const";
import { payslipsService, type PayslipListItem, type PayslipSummary } from "../../../services/modules/payroll-services/payslips";
import { useUI } from "../../../context/Snackbar";
import { departmentService } from "../../../services/modules/department";
import { periodsService, type Period } from "../../../services/modules/payroll-services/period";
import { getRowColor } from "../../const";
import { apiService } from "../../../services";
import { GlobalPagination } from "../../../components/GlobalPagination";

export default function EmployeePayslips() {
  const navigate = useNavigate();
  const theme = useTheme();
  const { showSpinner, hideSpinner, showSnackbar } = useUI();
  const [search, setSearch] = useState("");
  const [dept, setDept] = useState("all");
  const [selectedPeriod, setSelectedPeriod] = useState<Period | null>(null);
  const [availablePeriods, setAvailablePeriods] = useState<Period[]>([]);
  const [payslips, setPayslips] = useState<PayslipListItem[]>([]);
  const [summary, setSummary] = useState<PayslipSummary | null>(null);
  const [departments, setDepartments] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [lang, setLang] = useState("en");
  const [layout, setLayout] = useState<"full" | "half">("full");

  useEffect(() => {
    const loadPeriods = async () => {
      try {
        const response: any = await periodsService.getPeriods();
        const periods = response?.data.items || response || [];
        setAvailablePeriods(periods);
        const monthlyPeriods = periods.filter(
          (period: Period) => period.periodType === "monthly"
        );
        if (monthlyPeriods.length > 0) {
          const currentDate = new Date();
          const currentPeriod = monthlyPeriods.find(
            (period: Period) =>
              period.month === currentDate.getMonth() + 1 &&
              period.year === currentDate.getFullYear()
          );
          setSelectedPeriod(currentPeriod || monthlyPeriods[0]);
        }
      } catch (error) {
        showSnackbar("Failed to load periods", "error");
      }
    };
    loadPeriods();
  }, []);

  useEffect(() => {
    if (selectedPeriod) {
      loadPayslips();
    }
  }, [selectedPeriod, page, limit]);

  const loadPayslips = async () => {
    if (!selectedPeriod) return;
    setLoading(true);
    showSpinner();
    try {
      const [payslipsRes, summaryRes, deptRes]: any = await Promise.all([
        payslipsService.getPayslips({
          year: selectedPeriod.year,
          month: selectedPeriod.month,
          page: page, // 0-based
          size: limit,
          search: search || undefined,
          // department: dept !== "all" ? dept : undefined,
        }),
        payslipsService.getPayslipSummary({
          year: selectedPeriod.year,
          month: selectedPeriod.month,
        }),
        departmentService.getActiveDepartments(),
      ]);

      const deptList = deptRes?.data.content || deptRes || [];
      setDepartments(["all", ...deptList.map((d: any) => d.departmentName || d)]);

      const data = payslipsRes?.data || payslipsRes || {};
      const content = data.content || data.items || data.records || [];

      const list: PayslipListItem[] = content.map((item: any) => ({
        id: item.id || item.employeeId,
        employeeId: item.employeeId,
        employeeCode: item.employeeCode || "",
        employeeName: item.employeeName || item.name || "",
        departmentId: item.departmentId || "",
        department: item.department || "General",
        designationId: item.designationId || "",
        designation: item.designation || "",
        payDays: item.payDays || 30,
        grossSalary: item.grossSalary || item.gross || 0,
        deductions: item.deductions || 0,
        netSalary: item.netSalary || item.net || 0,
        status: item.status || "generated",
      }));

      setPayslips(list);

      setTotal(data.totalElements || data.total || data.totalCount || list.length);
      if (summaryRes?.data) {
        setSummary({
          periodLabel: summaryRes.data.periodLabel || selectedPeriod.name,
          totalEmployees: summaryRes.data.totalEmployees || 0,
          totalGross: summaryRes.data.totalGross || 0,
          totalNet: summaryRes.data.totalNet || 0,
        });
      }
    } catch (error: any) {
      setPayslips([]);
      setSummary(null);
      showSnackbar(error?.message || "Failed to load payslips", "error");
    } finally {
      setLoading(false);
      hideSpinner();
    }
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage - 1);
  };

  const handleLimitChange = (newLimit: number) => {
    setLimit(newLimit);
    setPage(0);
  };

  const filtered = payslips.filter((e) => {
    const matchSearch =
      e.employeeName?.toLowerCase().includes(search.toLowerCase()) ||
      e.employeeId?.toLowerCase().includes(search.toLowerCase()) ||
      e.employeeCode?.toLowerCase().includes(search.toLowerCase());
    const matchDept = dept === "all" || e.department === dept;
    return matchSearch && matchDept;
  });

  const totalGross = filtered.reduce((s, e) => s + (e.grossSalary || 0), 0);
  const totalNet = filtered.reduce((s, e) => s + (e.netSalary || 0), 0);
  const totalDeductions = filtered.reduce((s, e) => s + (e.deductions || 0), 0);

  // Download payslip
  const handleDownload = async (item: any) => {
    showSpinner();
    try {
      const res: any = await payslipsService.downloadPayslip(item.id, {
        layout,
        lang,
      });
      await apiService.downloadFromPath(
        res.data.fileUrl,
        `payslip_${item.employeeName}_${selectedPeriod?.name}_${lang}.pdf`
      );
    } catch (error) {
      showSnackbar("Failed to download payslip", "error");
    } finally {
      hideSpinner();
    }
  };

  // Bulk download
  // const handleBulkDownload = async () => {
  //   try {
  //     showSpinner();
  //     // Implement bulk download logic
  //     showSnackbar("Bulk download started", "success");
  //   } catch (error) {
  //     showSnackbar("Failed to bulk download", "error");
  //   } finally {
  //     hideSpinner();
  //   }
  // };

  const handleRefresh = () => {
    loadPayslips();
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(0);
  };

  const handleDeptChange = (value: string) => {
    setDept(value);
    setPage(0);
  };

  const handlePeriodChange = (periodName: string) => {
    const p = availablePeriods.find(p => p.name === periodName);
    if (p) {
      setSelectedPeriod(p);
      setPage(0);
    }
  };

  return (
    <div className="bg-white-50">
      {/* Header */}
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1, flexWrap: "wrap", gap: 2 }}>
        <Box>
          <Typography variant="h5" className="text-gray-800" sx={{ fontWeight: 600 }}>
            Employee Payslips
          </Typography>
          <Typography variant="body2" className="text-gray-800 mt-1">
            View and download payslips for all employees
          </Typography>
        </Box>
        {/* <Box sx={{ display: "flex", gap: 1 }}>
          <Button
            variant="outlined"
            startIcon={<DownloadIcon fontSize="small" />}
            onClick={handleBulkDownload}
            sx={{ textTransform: "none" }}
          >
            Bulk Download
          </Button>
          <Button
            variant="contained"
            onClick={handleRefresh}
            sx={{ textTransform: "none" }}
          >
            Refresh
          </Button>
        </Box> */}
      </Box>

      {/* Summary Cards */}
      <Grid container spacing={2} sx={{ mb: 1 }}>
        {[
          {
            label: "Total Employees",
            value: summary?.totalEmployees?.toString() || payslips.length.toString(),
            icon: <UsersIcon sx={{ fontSize: 20 }} />,
            color: theme.palette.primary.main,
          },
          {
            label: "Total Gross",
            value: formatCurrency(summary?.totalGross || totalGross),
            icon: <DollarSignIcon sx={{ fontSize: 20 }} />,
            color: theme.palette.success.main,
          },
          {
            label: "Total Deductions",
            value: formatCurrency(totalDeductions),
            icon: <TrendingUpIcon sx={{ fontSize: 20 }} />,
            color: theme.palette.error.main,
          },
          {
            label: "Total Net",
            value: formatCurrency(summary?.totalNet || totalNet),
            icon: <TrendingUpIcon sx={{ fontSize: 20 }} />,
            color: theme.palette.primary.main,
          },
        ].map((s) => (
          <Grid size={{ xs: 12, sm: 6, md: 3 }} key={s.label}>
            <Card className="bg-white border border-gray-200" sx={{ borderRadius: 2, boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>
              <CardContent sx={{ px: 2 }} className="!pb-3">
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <Box>
                    <Typography variant="caption" className="text-gray-800" sx={{ fontWeight: 500 }}>
                      {s.label}
                    </Typography>
                    <Typography variant="h5" className="text-gray-800" sx={{ fontWeight: 600, mt: 0.5 }}>
                      {s.value}
                    </Typography>
                    <Typography variant="caption" className="text-gray-800" sx={{ display: "block", mt: 0.5 }}>
                      {selectedPeriod?.name || ""}
                    </Typography>
                  </Box>
                  <Box
                    sx={{
                      width: 30,
                      height: 30,
                      borderRadius: 2,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      bgcolor: alpha(s.color, 0.1),
                      color: s.color,
                    }}
                  >
                    {s.icon}
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Filters */}
      <div className="flex items-center gap-2 mb-3">
        <TextField
          placeholder="Search by name, ID..."
          value={search}
          onChange={handleSearchChange}
          size="small"
          sx={{ minWidth: 200 }}
          // className="!h-6"
        />
        <FormControl size="small" sx={{ minWidth: 140 }} className="bg-white dark:bg-white-50">
          <Select
            value={selectedPeriod?.name || ""}
            onChange={(e) => handlePeriodChange(e.target.value)}
            displayEmpty
            className="!h-9"
          >
            {availablePeriods.map((p) => (
              <MenuItem key={p.id} value={p.name}>{p.name}</MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 160 }} className="bg-white dark:bg-white-50">
          <Select
            value={dept}
            onChange={(e) => handleDeptChange(e.target.value)}
            displayEmpty
            className="!h-9"
          >
            <MenuItem value="all">All Departments</MenuItem>
            {departments.filter(d => d !== "all").map((d) => (
              <MenuItem key={d} value={d}>{d}</MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 110 }} className="bg-white dark:bg-white-50">
          <Select
            value={layout}
            onChange={(e) => setLayout(e.target.value as "full" | "half")}
            displayEmpty
            className="!h-9"
          >
            <MenuItem value="full">Full A4</MenuItem>
            <MenuItem value="half">Half A4</MenuItem>
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 110 }} className="bg-white dark:bg-white-50">
          <Select value={lang} onChange={(e) => setLang(e.target.value)} displayEmpty className="!h-9">
            <MenuItem value="en">English</MenuItem>
            <MenuItem value="ta">தமிழ்</MenuItem>
            <MenuItem value="hi">हिंदी</MenuItem>
            <MenuItem value="kn">ಕನ್ನಡ</MenuItem>
            <MenuItem value="te">తెలుగు</MenuItem>
            <MenuItem value="ml">മലയാളം</MenuItem>
          </Select>
        </FormControl>
        <IconButton onClick={handleRefresh}>
          <RefreshOutlined className="text-gray-800 !w-4" />
        </IconButton>
      </div>

      {/* Table */}
      <Card sx={{ borderRadius: 2, boxShadow: "0 1px 3px rgba(0,0,0,0.06)", overflow: "hidden" }}>
        <TableContainer className="border border-gray-200 rounded-sm bg-white-50 h-[calc(100vh-325px)] overflow-auto">
          <Table stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell className="!font-bold sticky left-0 !z-30">
                  S No
                </TableCell>
                <TableCell className="!font-bold sticky left-[60px] !z-30">
                  Employee
                </TableCell>
                <TableCell className="!font-bold">
                  Department
                </TableCell>
                <TableCell className="!font-bold">
                  Designation
                </TableCell>
                <TableCell align="right" className="!font-bold">
                  Pay Days
                </TableCell>
                <TableCell align="right" className="!font-bold">
                  Gross Salary
                </TableCell>
                <TableCell align="right" className="!font-bold">
                  Deductions
                </TableCell>
                <TableCell align="right" className="!font-bold">
                  Net Salary
                </TableCell>
                <TableCell className="!font-bold sticky right-0 !z-30">
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={9} align="center">
                    <div className="py-6">Loading payslips...</div>
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} align="center">
                    <div className="py-6">No employees match your search</div>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((emp, i) => {
                  const serialNumber = page * limit + i + 1;
                  return (
                    <TableRow
                      key={emp.id || `${emp.employeeId}-${i}`}
                      sx={getRowColor(i)}
                    >
                      <TableCell className="sticky left-0 !z-20 bg-inherit">{serialNumber}</TableCell>
                      <TableCell className="sticky left-[60px] !z-20 bg-inherit">
                        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                          {/* <Avatar
                            sx={{
                              width: 32,
                              height: 32,
                              bgcolor: alpha(theme.palette.primary.main, 0.1),
                              color: "primary.main",
                              fontSize: "0.75rem",
                              fontWeight: 600,
                            }}
                          >
                            {emp.employeeName?.split(" ").map((n: string) => n[0]).join("").slice(0, 2)}
                          </Avatar> */}
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 500 }}>
                              {emp.employeeName} <span className="text-primary !text-[10px]">({emp.employeeCode || emp.employeeId})</span>
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" className="text-gray-800">
                          {emp.department}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" className="text-gray-800">
                          {emp.designation || "Employee"}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Typography variant="body2">{emp.payDays}</Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>
                          {formatCurrency(emp.grossSalary)}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Typography variant="body2" sx={{ color: "error.main" }}>
                          {formatCurrency(emp.deductions)}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Typography variant="body2" sx={{ fontWeight: 600, color: "success.main" }}>
                          {formatCurrency(emp.netSalary)}
                        </Typography>
                      </TableCell>
                      <TableCell className="sticky right-0 !z-20 bg-inherit">
                        <div className="flex items-center">
                          <Tooltip title="View Payslip">
                            <IconButton
                              onClick={() => {
                                navigate(`/payroll/payslips/${emp.id}/${encodeURIComponent(selectedPeriod?.name || '')}`);
                              }}
                              size="small"
                            >
                              <EyeIcon className="!w-4 text-primary" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Download Payslip">
                            <IconButton
                              size="small"
                              onClick={() => handleDownload(emp)}
                            >
                              <DownloadIcon fontSize="small" className="!w-4 text-green-700" />
                            </IconButton>
                          </Tooltip>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* Global Pagination */}
      {total > 0 && (
        <GlobalPagination
          total={total}
          page={page + 1}
          limit={limit}
          onPageChange={handlePageChange}
          onLimitChange={handleLimitChange}
          pageSizeOptions={[10, 20, 50, 100]}
          showTotal={true}
        />
      )}
    </div>
  );
}