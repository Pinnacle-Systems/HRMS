import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, Box, Button, Card, CardContent, CircularProgress, Dialog,
  DialogContent, DialogTitle, Grid, IconButton, MenuItem, Select,
  Stack, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TextField, Typography,
} from "@mui/material";
import { ChevronRight, Close, Download } from "@mui/icons-material";
import {
  payrollService,
  type PayrollDashboardRequest,
} from "../../services/modules/payroll-services/payroll";
import { departmentService } from "../../services/modules/department";
import { categoryService } from "../../services/modules/category";
import { fiscalYearService } from "../../services";
import { useAuth } from "../../auth/authContext";
import { getRowColor } from "../const";
import { GlobalPagination } from "../../components/GlobalPagination";
import {
  Chart3D,
  column3D,
  cylinder3D,
  bar3D,
  pie3D,
  waterfall,
  splineArea3D,
  stackedBar3D,
  salaryColumn3D,
  headcountBar3D,
  groupedBar3D,
  splineArea3DDual,
  // overtimeCombo3D,
  pfEsiMonthly3D,
  // ageBandsByDept3D,
  // deptStacked3D,
  demographicDonut3D,
  attritionMovement3D,
} from "./Payroll3DCharts";

/* ============================================================
   TYPES
   ============================================================ */
export type Employee = {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  branch: string;
  department: string;
  designation: string;
  employeeGroup: string;
  gender: string;
  age: number;
  grossSalary: number;
  netSalary: number;
  employeePF: number;
  employeeESI: number;
  overtimeHours: number;
  overtimeWages: number;
};

type Filters = {
  financialYearId: string;
  departmentIds: string[];
  designationIds: string[];
  employeeGroup: string;
  gender: string;
  ageRange: string;
  bloodGroup: string;
  employeeType: string;
  employeeId: string;
};

type DropdownOption = { id: string; name: string };

type DropdownData = {
  departments: DropdownOption[];
  designations: DropdownOption[];
  financialYears: DropdownOption[];
  genders: DropdownOption[];
  bloodGroups: DropdownOption[];
};

type MonthRow = {
  month: string;
  monthNumber: number;
  year: number;
  employeeCount: number;
  basic: number;
  hra: number;
  allowances: number;
  overtimeWages: number;
  bonus: number;
  arrears: number;
  grossSalary: number;
  lossOfPay: number;
  employeePF: number;
  employerPF: number;
  employeeESI: number;
  employerESI: number;
  otherDeductions: number;
  netSalary: number;
  totalPayrollCost: number;
};

type DepartmentRow = {
  departmentId: string;
  departmentName: string;
  employeeCount: number;
  grossSalary: number;
  netSalary: number;
  employeePF: number;
  employerPF: number;
  employeeESI: number;
  employerESI: number;
  overtimeHours: number;
  overtimeWages: number;
  totalPayrollCost: number;
};

type DesignationRow = {
  designationId: string;
  designationName: string;
  employeeCount: number;
  grossSalary: number;
  netSalary: number;
  employeePF?: number;
  employerPF?: number;
  employeeESI?: number;
  employerESI?: number;
  overtimeHours?: number;
  overtimeWages: number;
  totalPayrollCost?: number;
};

type OtMonthlyRow = {
  month: string;
  monthNumber: number;
  overtimeHours: number;
  overtimeWages: number;
};

type PfEsiMonthlyRow = {
  month: string;
  monthNumber: number;
  employeePF: number;
  employerPF: number;
  employeeESI: number;
  employerESI: number;
};

type DemographicRow = { label: string; count: number; percentage: number };

type Summary = {
  totalEmployees: number;
  grossSalary: number;
  netSalary: number;
  lossOfPay: number;
  totalPayrollCost: number;
};

type DemographicByDeptBase = {
  departmentId: string;
  departmentName: string;
};

type EmployeeTypeByDeptRow = DemographicByDeptBase & {
  permanent: number; contract: number; trainee: number; other: number;
};
type GenderByDeptRow = DemographicByDeptBase & {
  male: number; female: number; other: number; notSpecified: number;
};
type AgeGroupByDeptRow = DemographicByDeptBase & {
  bands: { "18-25": number; "26-35": number; "36-45": number; "46-60": number };
};

type AttritionMonthRow = {
  month: string;
  monthNumber: number;
  year: number;
  count: number;
};

type AttritionDeptSlice = {
  departmentId?: string;
  departmentName?: string;
  label?: string;
  count: number;
  percentage?: number;
};

type AttritionReasonSlice = {
  reason?: string;
  label?: string;
  count: number;
  percentage?: number;
};

type AttritionAgeSlice = {
  label: string;
  count: number;
  percentage: number;
};

// type AttritionSlice = {
//   label: string;
//   count: number;
//   percentage: number;
// };

type AttritionAnalysis = {
  totalExits: number;
  totalJoinings: number;
  attritionRate: number;
  exitsByMonth: AttritionMonthRow[];
  joiningsByMonth: AttritionMonthRow[];
  exitsByDepartment: AttritionDeptSlice[];
  exitsByReason: AttritionReasonSlice[];
  exitsByAgeGroup: AttritionAgeSlice[];
};

type DashboardData = {
  selectedPeriod?: {
    financialYear: string;
    month: string;
    monthNumber: number;
  };
  summary?: Summary;
  salaryDistribution?: {
    viewBy: string;
    financialYear: string;
    data: MonthRow[];
  };
  departmentAnalysis?: DepartmentRow[];
  designationAnalysis?: DesignationRow[];
  pfEsiAnalysis?: {
    employeePF: number;
    employerPF: number;
    employeeESI: number;
    employerESI: number;
    pfEmployees?: number;
    esiEmployees?: number;
    monthly?: PfEsiMonthlyRow[];
  };
  overtimeAnalysis?: {
    overtimeHours: number;
    overtimeWages: number;
    employeesWithOvertime: number;
    monthly: OtMonthlyRow[];
  };
  demographicAnalysis?: {
    gender: DemographicRow[];
    employeeGroup: DemographicRow[];
    age: DemographicRow[];
    bloodGroup: DemographicRow[];
    employeeType: DemographicRow[];
    experienceGroup?: DemographicRow[];
    employeeTypeByDepartment?: EmployeeTypeByDeptRow[];
    genderByDepartment?: GenderByDeptRow[];
    ageGroupByDepartment?: AgeGroupByDeptRow[];
  };
  employeeDetails?: {
    content: Employee[];
    page: number;
    size: number;
    totalElements: number;
    totalPages: number;
  };
  attritionAnalysis?: AttritionAnalysis;
};

type DrillLevel = "COMPANY" | "MONTH" | "DEPARTMENT" | "SEGMENT" | "PF_ESI" | "OVERTIME" | "ATTRITION";

type SegmentDimension =
  | "GENDER"
  | "EMPLOYEE_GROUP"
  | "AGE"
  | "BLOOD_GROUP"
  | "EMPLOYEE_TYPE";

type DrillDown = {
  level: DrillLevel;
  selectedMonth?: number;
  departmentId?: string;
  departmentName?: string;
  designationId?: string;
  designationName?: string;
  contributionType?: "PF" | "ESI";
  dimension?: SegmentDimension;
  value?: string;
};

/* ============================================================
   DESIGN TOKENS
   ============================================================ */
const INK = "#0b0b0b";
const MUTED = "#807e77";
const BORDER = "#e4e3dd";
const PRIMARY = "#2a78d6";

/* Palettes — one family per chart */
const P_SALARY = ["#2563eb", "#8b5cf6", "#e11d48"];
const P_OT = ["#ea580c", "#be123c", "#0d9488", "#0ea5e9", "#65a30d", "#7c3aed", "#0284c7", "#f59e0b"];
const P_PFESI = ["#0d9488", "#06b6d4", "#84cc16", "#8b5cf6"];
const P_DEPT_NET = ["#d97706", "#0ea5e9", "#eab308", "#8b5cf6", "#ea580c"];
const P_DEPT_HEADCOUNT = ["#059669", "#84cc16", "#7e22ce", "#65a30d", "#e11d48"];
const P_DESIG_NET = ["#1e3a8a", "#a78bfa", "#7dd3fc", "#7c3aed", "#c026d3"];
const P_OT_WAGES = ["#b91c1c", "#eab308", "#22c55e", "#0ea5e9", "#f59e0b"];
const P_GENDER = ["#0c4a6e", "#a3a32e", "#22c55e", "#dc2626", "#14b8a6"];
const P_GROUP = ["#2563eb", "#16a34a", "#84cc16", "#6366f1", "#d946ef"];
const P_AGE = ["#581c87", "#0d9488", "#ec4899", "#eab308", "#7c3aed", "#c026d3"];
const P_BLOOD = ["#84cc16", "#a16207", "#2563eb", "#a21caf", "#0d9488"];
const P_EMPTYPE = ["#0d9488", "#c026d3", "#3f89e4", "#e9620e"];

const MONTH_OPTIONS = [
  { value: 1, label: "January" }, { value: 2, label: "February" },
  { value: 3, label: "March" }, { value: 4, label: "April" },
  { value: 5, label: "May" }, { value: 6, label: "June" },
  { value: 7, label: "July" }, { value: 8, label: "August" },
  { value: 9, label: "September" }, { value: 10, label: "October" },
  { value: 11, label: "November" }, { value: 12, label: "December" },
];

/* ============================================================
   HELPERS
   ============================================================ */
const money = (v: number) =>
  `₹${Number(v ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const compact = (v: number) => {
  if (!Number.isFinite(v)) return "₹0";
  if (v >= 10000000) return `₹${(v / 10000000).toFixed(2)} Cr`;
  if (v >= 100000) return `₹${(v / 100000).toFixed(2)} L`;
  if (v >= 1000) return `₹${(v / 1000).toFixed(1)}K`;
  return money(v);
};

const asArray = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

const EMPTY_FILTERS: Filters = {
  financialYearId: "", departmentIds: [], designationIds: [],
  employeeGroup: "All", gender: "All", ageRange: "All",
  bloodGroup: "All", employeeType: "All", employeeId: "",
};

const EMPTY_SUMMARY: Summary = {
  totalEmployees: 0, grossSalary: 0, netSalary: 0, lossOfPay: 0, totalPayrollCost: 0,
};

const AGE_RANGES = ["All", "Under 20", "20-29", "30-39", "40-49", "50-59", "60+"];

/* ============================================================
   SHARED UI
   ============================================================ */
const DashCard = ({ children, sx }: { children: React.ReactNode; sx?: any }) => (
  <Card variant="outlined" className="bg-white border border-gray-200 rounded-md"
    sx={{ boxShadow: "none", width: "100%", height: "100%", boxSizing: "border-box", ...sx }}>
    {children}
  </Card>
);

const CardHead = ({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) => (
  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 1.5, mb: 1, flexWrap: "wrap", flexShrink: 0 }}>
    <Box>
      <Typography sx={{ fontSize: 12, fontWeight: 600 }} className="text-gray-800">{title}</Typography>
      {hint && <Typography sx={{ fontSize: 11 }} className="text-gray-500">{hint}</Typography>}
    </Box>
    {action}
  </Box>
);

const Loading = ({ label = "Loading…" }: { label?: string }) => (
  <Stack direction="row" spacing={1.5} sx={{ p: 4, color: MUTED, alignItems: "center" }}>
    <CircularProgress size={20} sx={{ color: PRIMARY }} />
    <Typography sx={{ fontSize: 13 }}>{label}</Typography>
  </Stack>
);

/* ResizableCard — updated for smaller default sizes and 4-column layout */

function ResizableCard({
  children,
  initialHeight = 350,
  minHeight = 220,
  minWidth = 280,
  fullWidth = false,
}: {
  children: React.ReactNode;
  initialHeight?: number;
  minHeight?: number;
  minWidth?: number;
  fullWidth?: boolean;
}) {
  const [size, setSize] = useState<{
    width: number | null;
    height: number;
  }>({
    width: null,
    height: initialHeight,
  });

  const containerRef = useRef<HTMLDivElement>(null);

  const dragRef = useRef({
    active: false,
    direction: "both" as "x" | "y" | "both",
    startX: 0,
    startY: 0,
    startW: 0,
    startH: 0,
  });

  const onPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    direction: "x" | "y" | "both"
  ) => {
    e.preventDefault();
    e.stopPropagation();

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    dragRef.current = {
      active: true,
      direction,
      startX: e.clientX,
      startY: e.clientY,
      startW: rect.width,
      startH: rect.height,
    };

    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    setSize((prev) => ({
      width:
        drag.direction === "y"
          ? prev.width
          : Math.max(minWidth, drag.startW + dx),

      height:
        drag.direction === "x"
          ? prev.height
          : Math.max(minHeight, drag.startH + dy),
    }));
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current.active = false;

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Pointer capture may already have been released.
    }
  };

  const handleEvents = {
    onPointerMove,
    onPointerUp,
    onPointerCancel: onPointerUp,
  };

  const handleStyle = {
    position: "absolute" as const,
    zIndex: 30,
    touchAction: "none",
    userSelect: "none" as const,
  };

  return (
    <Box
      ref={containerRef}

      sx={{
        position: "relative",
        flex: "0 0 auto",

        width: fullWidth
          ? "100%"
          : size.width !== null
            ? `${size.width}px`
            : {
              xs: "100%",
              sm: "calc((100% - 12px) / 2)",
              lg: "calc((100% - 24px) / 3)",
            },

        minWidth: {
          xs: fullWidth ? "100%" : `${minWidth}px`,
          sm: `${minWidth}px`,
        },

        maxWidth: "100%",
        height: `${size.height}px`,
        minHeight: `${minHeight}px`,
        boxSizing: "border-box",
        flexShrink: 0,
        overflow: "visible",
      }}

    >
      {/* Actual chart card */}
      <Box
        sx={{
          width: "100%",
          height: "100%",
          minWidth: 0,
          minHeight: 0,
          overflow: "hidden",

          "& > .MuiCard-root": {
            width: "100%",
            height: "100%",
          },
        }}
      >
        {children}
      </Box>


      {/* Right resize handle */}
      <Box
        {...handleEvents}
        onPointerDown={(e) => onPointerDown(e, "x")}
        sx={{
          ...handleStyle,
          top: 0,
          right: -5,
          width: 10,
          height: "100%",
          cursor: "ew-resize",
          borderRadius: 2,
          "&:hover": {
            bgcolor: `${PRIMARY}35`,
          },
        }}
      />

      {/* Bottom resize handle */}
      <Box
        {...handleEvents}
        onPointerDown={(e) => onPointerDown(e, "y")}
        sx={{
          ...handleStyle,
          left: 0,
          bottom: -5,
          width: "100%",
          height: 10,
          cursor: "ns-resize",
          borderRadius: 2,
          "&:hover": {
            bgcolor: `${PRIMARY}35`,
          },
        }}
      />

      {/* Bottom-right diagonal resize handle */}
      <Box
        {...handleEvents}
        onPointerDown={(e) => onPointerDown(e, "both")}
        sx={{
          ...handleStyle,
          right: 0,
          bottom: 0,
          width: 22,
          height: 22,
          cursor: "nwse-resize",
          bgcolor: "#ffffff",
          borderRadius: "3px",

          "&:hover": {
            bgcolor: `${PRIMARY}20`,
          },

          "&::after": {
            content: '""',
            position: "absolute",
            right: 5,
            bottom: 5,
            width: 10,
            height: 10,
            borderRight: `2px solid ${PRIMARY}`,
            borderBottom: `2px solid ${PRIMARY}`,
          },
        }}
      />
    </Box>
  );
}



const ChartLayout = ({
  children,
}: {
  children: React.ReactNode;
}) => (
  <Box
    sx={{
      display: "flex",
      flexWrap: "wrap",
      alignItems: "stretch",
      gap: 1,
      width: "100%",
      minWidth: 0,
      overflow: "visible",
    }}
  >
    {children}
  </Box>
);



const ChartCardContent = ({
  title,
  hint,
  children,
  action,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) => (
  <DashCard>
    <CardContent
      className="!bg-primary-50/40"
      sx={{
        p: 1,
        height: "100%",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        boxSizing: "border-box",
        overflow: "hidden",
        "&:last-child": {
          pb: 1,
        },
      }}
    >
      <CardHead title={title} hint={hint} action={action} />


      <Box
        sx={{
          flex: "1 1 0",
          minHeight: 0,
          minWidth: 0,
          width: "100%",
          height: "100%",
          position: "relative",
          overflow: "hidden",

          "& > div": {
            width: "100%",
            height: "100%",
          },

          "& .highcharts-container": {
            width: "100% !important",
            height: "100% !important",
          },

          "& .highcharts-root": {
            width: "100%",
            height: "100%",
          },

          "& .highcharts-canvas": {
            maxWidth: "100%",
          },
        }}
      >
        {children}
      </Box>

    </CardContent>
  </DashCard>
);


/* EmployeeDialog */
function EmployeeDialog({ open, onClose, employees, title }: {
  open: boolean; onClose: () => void; employees: Employee[]; title: string;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  useEffect(() => { if (open) { setSearch(""); setPage(0); } }, [open]);
  const filtered = useMemo(() => {
    if (!search.trim()) return employees;
    const q = search.toLowerCase();
    return employees.filter(e => [e.employeeCode, e.employeeName, e.department, e.designation].some(v => String(v).toLowerCase().includes(q)));
  }, [employees, search]);
  const exportCsv = () => {
    const headers = ["Code", "Name", "Department", "Designation", "Group", "Gender", "Age", "Gross", "Net", "OT Hours", "OT Wages"];
    const csv = [headers.join(","), ...filtered.map(e => [e.employeeCode, e.employeeName, e.department, e.designation, e.employeeGroup, e.gender, e.age, e.grossSalary, e.netSalary, e.overtimeHours, e.overtimeWages].map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = "payroll.csv"; a.click(); URL.revokeObjectURL(url);
  };
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xl" fullWidth>
      <DialogTitle className="border-b border-gray-200 !p-2" sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Box className="!ml-2">
          <Typography sx={{ fontWeight: 800, fontSize: 12 }} className="text-blue-800">{title}</Typography>
          <Typography className="text-gray-500">{filtered.length} matching employees</Typography>
        </Box>
        <IconButton onClick={onClose} aria-label="Close"><Close className="text-gray-800" /></IconButton>
      </DialogTitle>
      <Box sx={{ px: 2, pt: 1.5, display: "flex", alignItems: "center" }}>
        <TextField size="small" placeholder="Search employee…" value={search}
          onChange={e => { setSearch(e.target.value); setPage(0); }} sx={{ width: 360 }} />
        <Box sx={{ flexGrow: 1 }} />
        <Button size="small" variant="outlined" startIcon={<Download />} onClick={exportCsv} className="!h-8">Export</Button>
      </Box>
      <DialogContent sx={{ p: 2 }}>
        <TableContainer sx={{ maxHeight: 560 }}>
          <Table size="small" stickyHeader className="border border-gray-200 !rounded-lg"
            sx={{ borderCollapse: "separate", borderSpacing: 0, borderRadius: 1, overflow: "hidden" }}>
            <TableHead>
              <TableRow>
                {["Code", "Name", "Department", "Designation", "Group", "Gender", "Age", "Gross", "Net", "OT Hours"].map(h => (
                  <TableCell key={h} sx={{
                    fontWeight: 700, fontSize: 11, letterSpacing: 0.4, textTransform: "uppercase",
                    color: "#ffffff !important", bgcolor: "#1e3a8a !important",
                    borderBottom: "2px solid #0f2e6b !important", py: 1.25, whiteSpace: "nowrap",
                    "&:first-of-type": { borderRadius: "6px 0 0 0" }, "&:last-of-type": { borderRadius: "0 6px 0 0" },
                  }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((e, i) => (
                <TableRow key={e.employeeId} sx={{ ...getRowColor(i), "&:hover": { bgcolor: "#0f6cef18" }, "&:last-child td": { borderBottom: 0 } }}>
                  <TableCell sx={{ fontFamily: "monospace", fontSize: 12, fontWeight: 600, color: "#1e3a8a" }}>{e.employeeCode}</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: 12 }}>{e.employeeName}</TableCell>
                  <TableCell sx={{ fontSize: 12 }}>{e.department}</TableCell>
                  <TableCell sx={{ fontSize: 12 }}>{e.designation}</TableCell>
                  <TableCell sx={{ fontSize: 12 }}>{e.employeeGroup}</TableCell>
                  <TableCell sx={{ fontSize: 12 }}>{e.gender}</TableCell>
                  <TableCell sx={{ fontSize: 12 }}>{e.age}</TableCell>
                  <TableCell sx={{ fontSize: 12 }}>{money(e.grossSalary)}</TableCell>
                  <TableCell sx={{ fontSize: 12, fontWeight: 700, color: "#1e3a8a !important" }}>{money(e.netSalary)}</TableCell>
                  <TableCell sx={{ fontSize: 12, fontWeight: 600 }}>{e.overtimeHours}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </DialogContent>
      <Box className="border-t border-gray-200">
        {filtered.length > 0 && (
          <GlobalPagination total={filtered.length} page={page + 1} limit={rowsPerPage}
            onPageChange={p => setPage(p - 1)} onLimitChange={l => { setRowsPerPage(l); setPage(0); }}
            pageSizeOptions={[10, 20, 50, 100]} showTotal />
        )}
      </Box>
    </Dialog>
  );
}

/* ============================================================
   MAIN DASHBOARD
   ============================================================ */
export default function PayrollAnalyticsDashboard() {
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [drill, setDrill] = useState<DrillDown>({ level: "COMPANY" });
  const [data, setData] = useState<DashboardData>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { session } = useAuth();

  const [dropdowns, setDropdowns] = useState<DropdownData>({
    departments: [], designations: [], financialYears: [], genders: [], bloodGroups: [],
  });
  const [selectedMonthFilter, setSelectedMonthFilter] = useState(new Date().getMonth() + 1);
  const hasData = <T,>(arr: T[]) => Array.isArray(arr) && arr.length > 0;

  useEffect(() => {
    const fetchDropdowns = async () => {
      try {
        const deptRes: any = await departmentService.getActiveDepartments();
        const category: any = await categoryService.getActiveCategoryItem();

        // `category.data` may come back as `undefined`, `null`, or an object
        // instead of an array — guard against that so `.find` doesn't throw.
        const categoriesList: any[] = Array.isArray(category?.data)
          ? category.data
          : Array.isArray(category)
            ? category
            : [];

        const designationCategory = categoriesList.find(
          (el: any) => String(el?.categoryName ?? "").toLowerCase().includes("designation"),
        );
        const genderCategory = categoriesList.find(
          (el: any) => String(el?.categoryName ?? "").toLowerCase().includes("gender"),
        );
        const bloodGroupCategory = categoriesList.find(
          (el: any) => String(el?.categoryName ?? "").toLowerCase().includes("blood"),
        );

        const rawDesignations = Array.isArray(designationCategory?.items) ? designationCategory.items : [];
        const rawGenders = Array.isArray(genderCategory?.items) ? genderCategory.items : [];
        const rawBloodGroups = Array.isArray(bloodGroupCategory?.items) ? bloodGroupCategory.items : [];

        let rawFiscalYears: any[] = [];
        try {
          const fyRes: any = await fiscalYearService.getFiscalYears(session?.company?.companyId || "");
          rawFiscalYears = Array.isArray(fyRes?.data) ? fyRes.data : [];
        } catch (e) {
          console.warn("Fiscal years fetch failed", e);
        }

        const mappedFiscalYears = asArray<any>(rawFiscalYears).map((fy: any) => ({
          id: String(fy.id || fy.financialYearId || fy.year),
          name: String(fy.name || fy.yearLabel || fy.year || fy.financialYearId),
        }));

        setFilters((prev) => ({
          ...prev,
          financialYearId: prev.financialYearId || mappedFiscalYears[0]?.id || "",
        }));

        setDropdowns({
          departments: asArray<any>(deptRes?.data?.content ?? deptRes?.data).map((d: any) => ({
            id: String(d.id || d.departmentId),
            name: d.name || d.departmentName,
          })),
          designations: asArray<any>(rawDesignations).map((d: any) => ({
            id: String(d.id || d.itemId),
            name: d.name || d.itemName,
          })),
          genders: asArray<any>(rawGenders).map((g: any) => ({
            id: String(g.id || g.itemId),
            name: g.name || g.itemName,
          })),
          bloodGroups: asArray<any>(rawBloodGroups).map((b: any) => ({
            id: String(b.id || b.itemId),
            name: b.name || b.itemName,
          })),
          financialYears: mappedFiscalYears,
        });
      } catch (err) {
        console.error("Failed to load dropdowns", err);
      }
    };
    fetchDropdowns();
  }, []);

  const buildRequest = useCallback((): PayrollDashboardRequest => {
    const isSegment = drill.level === "SEGMENT";
    const isPfEsiDrill = drill.level === "PF_ESI";
    const isOvertimeDrill = drill.level === "OVERTIME";
    const isContributionDrill = isPfEsiDrill || isOvertimeDrill;
    const viewBy = drill.level === "COMPANY" ? "MONTH" : "DEPARTMENT";
    const drillLevel = drill.level === "COMPANY" ? "COMPANY" : drill.level === "MONTH" ? "MONTH" : "DEPARTMENT";
    const departmentIds = drill.departmentId ? [drill.departmentId] : filters.departmentIds;
    const designationIds = drill.designationId ? [drill.designationId] : filters.designationIds;
    const resolvedMonth = drill.selectedMonth ?? selectedMonthFilter;
    const fyStart = Number((filters.financialYearId || "2026-2027").split("-")[0]);
    return {
      tenantId: "tenant-default",
      financialYearId: filters.financialYearId || "2026-2027",
      calendarYear: fyStart,
      periodType: "MONTHLY",
      viewBy,
      selectedMonth: resolvedMonth,
      filters: {
        branchIds: [], departmentIds, designationIds,
        employeeGroup: drill.dimension === "EMPLOYEE_GROUP" ? drill.value ?? "All" : filters.employeeGroup,
        gender: drill.dimension === "GENDER" ? drill.value ?? "All" : filters.gender,
        ageRange: drill.dimension === "AGE" ? drill.value ?? "All" : filters.ageRange,
        bloodGroup: drill.dimension === "BLOOD_GROUP" ? drill.value ?? "All" : filters.bloodGroup,
        employeeType: drill.dimension === "EMPLOYEE_TYPE" ? drill.value ?? "All" : filters.employeeType,
        employeeId: filters.employeeId,
      },
      drillDown: {
        level: drillLevel as any,
        departmentId: drill.departmentId ?? "",
        designationId: drill.designationId ?? "",
        dimension: isContributionDrill ? undefined : drill.dimension,
        value: drill.value ?? String(resolvedMonth),
      },
      include: {
        salaryDistribution: drill.level === "COMPANY",
        departmentAnalysis: drill.level === "MONTH" || isContributionDrill,
        branchAnalysis: false,
        pfEsiAnalysis: !isSegment,
        overtimeAnalysis: !isSegment,
        designationAnalysis: drill.level === "MONTH" || isContributionDrill,
        demographicAnalysis: drill.level === "DEPARTMENT" || drill.level === "SEGMENT",
        employeeDetails: isSegment || drill.level === "DEPARTMENT",
        attritionAnalysis: true
      },
      page: 0,
      size: isSegment ? 100 : 20,
      sortBy: "employeeCode",
      sortDir: "ASC",
    };
  }, [filters, drill, selectedMonthFilter]);

  const loadDashboard = useCallback(async () => {
    if (!filters.financialYearId) return;
    setLoading(true); setError(null);
    try {
      const res = await payrollService.getPayrollDashboard(buildRequest());
      setData((res.data ?? {}) as DashboardData);
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || "Failed to load payroll analytics.");
    } finally { setLoading(false); }
  }, [buildRequest, filters.financialYearId]);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  const summary: Summary = data.summary ?? EMPTY_SUMMARY;
  const monthRows = asArray<MonthRow>(data.salaryDistribution?.data);
  const departmentRows = asArray<DepartmentRow>(data.departmentAnalysis);
  const designationRows = asArray<DesignationRow>(data.designationAnalysis);
  const otMonthly = asArray<OtMonthlyRow>(data.overtimeAnalysis?.monthly);
  const pfEsi = data.pfEsiAnalysis ?? { employeePF: 0, employerPF: 0, employeeESI: 0, employerESI: 0 };
  const otDepartmentRows = asArray<DepartmentRow>(data.departmentAnalysis);
  const otDesignationRows = asArray<DesignationRow>(data.designationAnalysis);
  const genderRows = asArray<DemographicRow>(data.demographicAnalysis?.gender);
  const groupRows = asArray<DemographicRow>(data.demographicAnalysis?.employeeGroup);
  const ageRows = asArray<DemographicRow>(data.demographicAnalysis?.age);
  const bloodRows = asArray<DemographicRow>(data.demographicAnalysis?.bloodGroup);
  const employeeTypeRows = asArray<DemographicRow>(data.demographicAnalysis?.employeeType);
  const employeeRows = asArray<Employee>(data.employeeDetails?.content);
  const employeesTotal = data.employeeDetails?.totalElements ?? 0;
  const fallbackHeadcount = summary.totalEmployees || employeesTotal;

  const attrition = data.attritionAnalysis;
  const attritionMonths = asArray<AttritionMonthRow>(attrition?.exitsByMonth);
  const joiningsMonths = asArray<AttritionMonthRow>(attrition?.joiningsByMonth);

  const attritionDepartments = useMemo(
    () => asArray<AttritionDeptSlice>(attrition?.exitsByDepartment).map(d => ({
      label: d.departmentName ?? d.label ?? "Unknown",
      count: d.count ?? 0,
      percentage: d.percentage
        ?? (attrition?.totalExits ? (d.count / attrition.totalExits) * 100 : 0),
      departmentId: d.departmentId,
    })),
    [attrition]
  );

  const attritionReasons = useMemo(
    () => asArray<AttritionReasonSlice>(attrition?.exitsByReason).map(r => ({
      label: r.reason ?? r.label ?? "Unknown",
      count: r.count ?? 0,
      percentage: r.percentage
        ?? (attrition?.totalExits ? (r.count / attrition.totalExits) * 100 : 0),
    })),
    [attrition]
  );

  const attritionAgeGroups = asArray<AttritionAgeSlice>(attrition?.exitsByAgeGroup);

  const attritionSeries = useMemo(() => {
    const key = (r: AttritionMonthRow) => `${r.year}-${r.monthNumber}`;
    const joinMap = new Map(joiningsMonths.map(r => [key(r), r.count]));
    return {
      categories: attritionMonths.map(r => r.month.slice(0, 3)),
      exits: attritionMonths.map(r => r.count ?? 0),
      joinings: attritionMonths.map(r => joinMap.get(key(r)) ?? 0),
    };
  }, [attritionMonths, joiningsMonths]);

  const goAttrition = (monthNumber: number) => {
    setSelectedMonthFilter(monthNumber);
    setDrill({ level: "ATTRITION", selectedMonth: monthNumber });
  };

  const deptByNet = useMemo(() => [...departmentRows].sort((a, b) => (b.netSalary ?? 0) - (a.netSalary ?? 0)), [departmentRows]);
  const deptByOt = useMemo(() => [...departmentRows].sort((a, b) => (b.overtimeWages ?? 0) - (a.overtimeWages ?? 0)), [departmentRows]);
  const deptByHeadcount = useMemo(() => [...departmentRows].sort((a, b) => (b.employeeCount ?? 0) - (a.employeeCount ?? 0)), [departmentRows]);
  const desigByNet = useMemo(() => [...designationRows].sort((a, b) => (b.netSalary ?? 0) - (a.netSalary ?? 0)), [designationRows]);

  const salaryComponentSeries = useMemo(() => ([
    { name: "Basic", color: "#0b6e75", data: monthRows.map(m => m.basic ?? 0) },
    { name: "HRA", color: "#2fb888", data: monthRows.map(m => m.hra ?? 0) },
    { name: "Allowances", color: "#5dd39e", data: monthRows.map(m => m.allowances ?? 0) },
    { name: "Overtime", color: "#e3a52b", data: monthRows.map(m => m.overtimeWages ?? 0) },
    { name: "Bonus", color: "#b84c8a", data: monthRows.map(m => m.bonus ?? 0) },
    { name: "Arrears", color: "#8f6cff", data: monthRows.map(m => m.arrears ?? 0) },
  ]), [monthRows]);

  const lopSeries = useMemo(() => ([{
    name: "Loss of Pay", color: "#ef4444",
    data: monthRows.map(m => m.lossOfPay ?? 0),
  }]), [monthRows]);

  const headcountTrend = useMemo(() => ([{
    name: "Employees", color: "#2a78d6",
    data: monthRows.map(m => m.employeeCount ?? 0),
  }]), [monthRows]);

  const costWaterfall = useMemo(() => {
    const month = monthRows.find(m => m.monthNumber === (drill.selectedMonth ?? selectedMonthFilter))
      ?? monthRows[monthRows.length - 1];
    if (!month) return { categories: [] as string[], values: [] as number[] };
    return {
      categories: ["Gross", "Employee PF", "Employee ESI", "Other Deductions", "LOP", "Net", "Employer PF", "Employer ESI", "Total Cost"],
      values: [
        month.grossSalary ?? 0,
        -(month.employeePF ?? 0),
        -(month.employeeESI ?? 0),
        -(month.otherDeductions ?? 0),
        -(month.lossOfPay ?? 0),
        month.netSalary ?? 0,
        month.employerPF ?? 0,
        month.employerESI ?? 0,
        month.totalPayrollCost ?? 0,
      ],
    };
  }, [monthRows, drill.selectedMonth, selectedMonthFilter]);

  const pfEsiSlices = useMemo(() => ([
    { label: "Employee PF", value: pfEsi.employeePF ?? 0 },
    { label: "Employer PF", value: pfEsi.employerPF ?? 0 },
    { label: "Employee ESI", value: pfEsi.employeeESI ?? 0 },
    { label: "Employer ESI", value: pfEsi.employerESI ?? 0 },
  ]), [pfEsi]);

  const goCompany = () => setDrill({ level: "COMPANY" });
  // const goPfEsi = (contributionType: "PF" | "ESI") =>
  //   setDrill(d => ({ level: "PF_ESI", selectedMonth: d.selectedMonth ?? selectedMonthFilter, contributionType }));
  const goPfEsiMonth = (monthNumber: number) => {
    setSelectedMonthFilter(monthNumber);
    setDrill({
      level: "PF_ESI",
      selectedMonth: monthNumber,
      contributionType: "PF",
    });
  };
  const pfEsiMonthly = asArray<PfEsiMonthlyRow>(data.pfEsiAnalysis?.monthly);
  const goOvertime = (monthNumber: number) => { setSelectedMonthFilter(monthNumber); setDrill({ level: "OVERTIME", selectedMonth: monthNumber }); };
  const goDesignationEmployees = (designationId: string, designationName: string) =>
    setDrill(d => ({ ...d, level: "DEPARTMENT", departmentId: undefined, departmentName: undefined, designationId, designationName, dimension: undefined, value: undefined }));
  const goMonth = (monthNumber: number) => { setSelectedMonthFilter(monthNumber); setDrill({ level: "MONTH", selectedMonth: monthNumber }); };
  const goDept = (departmentId: string, departmentName: string) =>
    setDrill(d => ({ ...d, level: "DEPARTMENT", departmentId, departmentName, designationId: undefined, designationName: undefined, dimension: undefined, value: undefined }));
  const goSegment = (dimension: SegmentDimension, value: string) =>
    setDrill(d => ({ ...d, level: "SEGMENT", dimension, value }));
  const closeDialog = () => setDrill(d => ({ ...d, level: "DEPARTMENT", dimension: undefined, value: undefined }));

  const selectedFyName = dropdowns.financialYears.find(fy => fy.id === filters.financialYearId)?.name || "Loading...";
  const crumbs: { label: string; onClick?: () => void }[] = [
    { label: `FY ${selectedFyName}`, onClick: drill.level !== "COMPANY" ? goCompany : undefined },
  ];
  const experienceRows = asArray<DemographicRow>(data.demographicAnalysis?.experienceGroup);
  // const empTypeByDept = asArray<EmployeeTypeByDeptRow>(data.demographicAnalysis?.employeeTypeByDepartment);
  // const genderByDept = asArray<GenderByDeptRow>(data.demographicAnalysis?.genderByDepartment);
  // const ageByDept = asArray<AgeGroupByDeptRow>(data.demographicAnalysis?.ageGroupByDepartment);
  // if (drill.selectedMonth) {
  //   const month = monthRows.find(x => x.monthNumber === drill.selectedMonth)?.month;
  //   crumbs.push({ label: month ?? `Month ${drill.selectedMonth}`, onClick: drill.level !== "MONTH" ? () => goMonth(drill.selectedMonth!) : undefined });
  // }
  if (drill.selectedMonth) {
    const month = monthRows.find(x => x.monthNumber === drill.selectedMonth)?.month;
    crumbs.push({
      label: month ?? `Month ${drill.selectedMonth}`,
      onClick:
        drill.level === "MONTH"
          ? undefined
          : drill.level === "ATTRITION"
            ? () => goMonth(drill.selectedMonth!)   // step back to payroll month view
            : () => goMonth(drill.selectedMonth!),
    });
  }
  if (drill.designationId && drill.designationName) crumbs.push({ label: drill.designationName });
  if (drill.departmentId) crumbs.push({ label: drill.departmentName ?? "Department", onClick: drill.level !== "DEPARTMENT" ? () => goDept(drill.departmentId!, drill.departmentName ?? "") : undefined });
  const isSegment = drill.level === "SEGMENT";

  return (
    <Box sx={{ minHeight: "100vh", color: INK, overflowX: "hidden" }} className="bg-white-50 border border-gray-200 !px-2">
      {/* HEADER */}
      <Box sx={{ maxWidth: 1600, mx: "auto", px: 1, pt: 0.25, pb: 0.5 }}>
        <Stack direction="row" sx={{ alignItems: "center", gap: 0.25, flexWrap: "wrap", mb: 0.25 }}>
          {crumbs.map((c, i) => (
            <React.Fragment key={i}>
              {i > 0 && <ChevronRight sx={{ fontSize: 14, color: MUTED }} />}
              <Button size="small" onClick={c.onClick} disabled={!c.onClick}
                className={`${i === crumbs.length - 1 ? "!text-gray-800" : "!text-primary"}`}
                sx={{ textTransform: "none", fontWeight: i === crumbs.length - 1 ? 600 : 500, fontSize: 12, minWidth: 0, minHeight: 0, py: 1, px: 0.25, lineHeight: 1.3, "&.Mui-disabled": { color: INK } }}>
                {c.label}
              </Button>
            </React.Fragment>
          ))}
          <Box sx={{ flexGrow: 1 }} />
          <Typography sx={{ fontSize: 12 }} className="text-gray-500" noWrap>
            {drill.level === "COMPANY" ? "Company Payroll Overview"
              : drill.level === "MONTH" ? `Department Breakdown · ${monthRows.find(m => m.monthNumber === drill.selectedMonth)?.month ?? ""}`
                : drill.level === "PF_ESI" ? `${drill.contributionType ?? "PF / ESI"} Department & Designation Breakdown`
                  : drill.level === "OVERTIME" ? "Overtime Department & Designation Breakdown"
                    : drill.level === "ATTRITION" ? `Attrition Breakdown · ${MONTH_OPTIONS.find(m => m.value === drill.selectedMonth)?.label ?? ""}`
                      : `${drill.designationName ?? drill.departmentName ?? "Department"} Deep Dive`}
          </Typography>
        </Stack>

        {/* FILTERS */}
        <Stack direction="row" sx={{
          flexWrap: "wrap", gap: 0.5, alignItems: "center",
          "& .MuiInputBase-root": { height: 28, fontSize: 11.5 },
          "& .MuiSelect-select": { py: 0.25, pl: 0.75, pr: "20px !important" },
          "& .MuiSelect-icon": { fontSize: 16, right: 2 },
          "& .MuiOutlinedInput-notchedOutline": { borderColor: BORDER },
          "& .MuiInputBase-input": { py: 0.25 },
        }}>
          <Select size="small" value={filters.financialYearId}
            onChange={e => { setFilters(p => ({ ...p, financialYearId: e.target.value })); goCompany(); }} sx={{ minWidth: 100 }}>
            {dropdowns.financialYears.map(fy => (<MenuItem key={fy.id} value={fy.id} sx={{ fontSize: 11.5, minHeight: 28 }}>{fy.name}</MenuItem>))}
          </Select>
          <Select size="small" value={selectedMonthFilter}
            onChange={e => { setSelectedMonthFilter(Number(e.target.value)); goCompany(); }} sx={{ minWidth: 84 }}>
            {MONTH_OPTIONS.map(m => (<MenuItem key={m.value} value={m.value} sx={{ fontSize: 11.5, minHeight: 28 }}>{m.label.slice(0, 3)}</MenuItem>))}
          </Select>
          <Select size="small" multiple displayEmpty value={filters.departmentIds}
            onChange={e => setFilters(p => ({ ...p, departmentIds: e.target.value as string[] }))}
            sx={{ minWidth: 96 }} renderValue={sel => sel.length === 0 ? "Dept: All" : `${sel.length} Dept`}>
            {dropdowns.departments.map(d => (<MenuItem key={d.id} value={d.id} sx={{ fontSize: 11.5, minHeight: 28 }}>{d.name}</MenuItem>))}
          </Select>
          <Select size="small" multiple displayEmpty value={filters.designationIds}
            onChange={e => setFilters(p => ({ ...p, designationIds: e.target.value as string[] }))}
            sx={{ minWidth: 96 }} renderValue={sel => sel.length === 0 ? "Desig: All" : `${sel.length} Desig`}>
            {dropdowns.designations.map(d => (<MenuItem key={d.id} value={d.id} sx={{ fontSize: 11.5, minHeight: 28 }}>{d.name}</MenuItem>))}
          </Select>
          <Select size="small" value={filters.employeeGroup}
            onChange={e => setFilters(p => ({ ...p, employeeGroup: e.target.value }))} sx={{ minWidth: 90 }}>
            <MenuItem value="All" sx={{ fontSize: 11.5, minHeight: 28 }}>Group: All</MenuItem>
            <MenuItem value="Staff" sx={{ fontSize: 11.5, minHeight: 28 }}>Staff</MenuItem>
            <MenuItem value="Labour" sx={{ fontSize: 11.5, minHeight: 28 }}>Labour</MenuItem>
          </Select>
          <Select size="small" value={filters.gender}
            onChange={e => setFilters(p => ({ ...p, gender: e.target.value }))} sx={{ minWidth: 80 }}>
            <MenuItem value="All" sx={{ fontSize: 11.5, minHeight: 28 }}>Gender: All</MenuItem>
            {dropdowns.genders.map(g => (<MenuItem key={g.id} value={g.name} sx={{ fontSize: 11.5, minHeight: 28 }}>{g.name}</MenuItem>))}
          </Select>
          <Select size="small" value={filters.ageRange}
            onChange={e => setFilters(p => ({ ...p, ageRange: e.target.value }))} sx={{ minWidth: 80 }}>
            {AGE_RANGES.map(a => (<MenuItem key={a} value={a} sx={{ fontSize: 11.5, minHeight: 28 }}>{a === "All" ? "Age: All" : a}</MenuItem>))}
          </Select>
          <Select size="small" value={filters.bloodGroup}
            onChange={e => setFilters(p => ({ ...p, bloodGroup: e.target.value }))} sx={{ minWidth: 88 }}>
            <MenuItem value="All" sx={{ fontSize: 11.5, minHeight: 28 }}>Blood: All</MenuItem>
            {dropdowns.bloodGroups.map(b => (<MenuItem key={b.id} value={b.name} sx={{ fontSize: 11.5, minHeight: 28 }}>{b.name}</MenuItem>))}
          </Select>
          <TextField size="small" placeholder="Code / name" value={filters.employeeId}
            onChange={e => setFilters(p => ({ ...p, employeeId: e.target.value }))}
            sx={{ width: 130, "& input": { py: 0.25, fontSize: 11.5 } }} />
          <Button variant="text" size="small"
            onClick={() => { setFilters({ ...EMPTY_FILTERS, financialYearId: dropdowns.financialYears[0]?.id || "" }); setSelectedMonthFilter(new Date().getMonth() + 1); goCompany(); }}
            sx={{ height: 28, minWidth: 0, px: 1, fontSize: 11.5, textTransform: "none", color: MUTED, "&:hover": { color: INK, bgcolor: "action.hover" } }}>
            Reset
          </Button>
        </Stack>
      </Box>

      {/* KPI STRIP */}
      <Box sx={{ maxWidth: 1600, mx: "auto", px: 1, pt: 0.5, pb: 1 }}>
        <Grid container spacing={2} sx={{ mb: 0 }}>
          {[
            { label: "Employees", value: String(fallbackHeadcount), note: "paid in this period", color: "#2a78d6", bg: "#7ba8eb34", icon: "👥" },
            { label: "Gross salary", value: compact(summary.grossSalary ?? 0), note: money(summary.grossSalary ?? 0), color: "#2ebe8c", bg: "#45de9c16", icon: "💰" },
            { label: "Net salary", value: compact(summary.netSalary ?? 0), note: money(summary.netSalary ?? 0), color: "#f5a623", bg: "#f2d0961e", icon: "🏦" },
            { label: "Total payroll cost", value: compact(summary.totalPayrollCost ?? 0), note: "incl. employer PF/ESI", color: "#9b6dff", bg: "#9878dd21", icon: "📊" },
          ].map((kpi, i) => (
            <Grid size={{ xs: 12, sm: 6, md: 3 }} key={i}>
              <Card variant="outlined" sx={{
                boxShadow: "none", width: "100%", height: "100%", boxSizing: "border-box",
                borderColor: `${kpi.color}40`, borderLeft: `4px solid ${kpi.color}`,
                background: `linear-gradient(135deg, ${kpi.bg} 0%, #9e93930f 65%)`, borderRadius: 1.5,
                transition: "transform 0.15s ease, box-shadow 0.15s ease",
                "&:hover": { transform: "translateY(-2px)", boxShadow: `0 4px 14px ${kpi.color}25` },
              }}>
                <CardContent sx={{ p: 1.5, "&:last-child": { pb: 1.5 } }}>
                  <Stack direction="row" spacing={0.75} sx={{ mb: 0.5, alignItems: "center" }}>
                    <Box sx={{ width: 24, height: 24, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, bgcolor: `${kpi.color}18`, color: kpi.color, flexShrink: 0 }}>{kpi.icon}</Box>
                    <Typography sx={{ fontSize: 11.5, color: MUTED, fontWeight: 500 }}>{kpi.label}</Typography>
                  </Stack>
                  <Typography sx={{ fontSize: 16, fontWeight: 800, lineHeight: 1.25, color: kpi.color, letterSpacing: -0.2 }}>{kpi.value}</Typography>
                  <Typography sx={{ fontSize: 10.5, color: MUTED, mt: 0.25 }}>{kpi.note}</Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Box>

      <Box sx={{ maxWidth: 1600, mx: "auto", px: 1, pb: 6, overflow: "visible" }}>
        {loading ? <Loading label="Loading analytics…" /> : error ? <Alert severity="error">{error}</Alert> : (
          <>
            {/* STEP 1: COMPANY */}
            {drill.level === "COMPANY" && (
              <ChartLayout>
                <Box sx={{ width: "100%", flex: "0 0 100%", display: "flex", gap: 1, flexWrap: "wrap", alignItems: "stretch" }}>
                  <Box sx={{ flex: "1 1 380px", minWidth: 0 }}>
                    <ResizableCard initialHeight={350} fullWidth>
                      <ChartCardContent title="Salary Distribution"
                        hint={`FY: ${selectedFyName} · Month: ${MONTH_OPTIONS.find(m => m.value === selectedMonthFilter)?.label}`}>
                        {hasData(monthRows) ? (
                          <Chart3D chartTitle="salary-distribution" chartKey={`salary-${drill.level}-${monthRows.length}`}
                            options={salaryColumn3D(
                              monthRows.map(m => m.month.slice(0, 3)),
                              [
                                { name: "Gross Salary", color: P_SALARY[0], data: monthRows.map(m => m.grossSalary ?? 0) },
                                { name: "Net Pay", color: P_SALARY[1], data: monthRows.map(m => m.netSalary ?? 0) },
                                { name: "Payroll Cost", color: P_SALARY[2], data: monthRows.map(m => m.totalPayrollCost ?? 0) },
                              ],
                              (i) => { const m = monthRows[i]; if (m && m.employeeCount > 0) goMonth(m.monthNumber); }
                            )} />
                        ) : <Loading label="No salary data for this period" />}
                      </ChartCardContent>
                    </ResizableCard>
                  </Box>
                  <Box sx={{ flex: "1 1 380px", minWidth: 0 }}>
                    <ResizableCard initialHeight={350} fullWidth>
                      <ChartCardContent title="Salary Components by Month"
                        hint="Earnings composition · 3D stacked columns">
                        {hasData(monthRows) ? (
                          <Chart3D chartTitle="Salary Components by Month" chartKey={`components-${drill.level}-${monthRows.length}`}
                            options={stackedBar3D(
                              monthRows.map(m => m.month.slice(0, 3)),
                              salaryComponentSeries,
                              (i) => { const m = monthRows[i]; if (m && m.employeeCount > 0) goMonth(m.monthNumber); }
                            )} />
                        ) : <Loading label="No component data" />}
                      </ChartCardContent>
                    </ResizableCard>
                  </Box>
                </Box>

                <Box sx={{ width: "100%", flex: "0 0 100%", display: "flex", gap: 1, flexWrap: "wrap", alignItems: "stretch" }}>
                  <Box sx={{ flex: "1 1 480px", minWidth: 0 }}>
                    <ResizableCard initialHeight={350} fullWidth>
                      <ChartCardContent
                        title="Attrition Analysis"
                        hint={`Exits vs joinings · Attrition rate: ${attrition?.attritionRate ?? 0}% · Total exits: ${attrition?.totalExits ?? 0} · Total joinings: ${attrition?.totalJoinings ?? 0}`}
                      >
                        {hasData(attritionMonths) || hasData(joiningsMonths) ? (
                          <Chart3D
                            chartTitle="Attrition Analysis"
                            chartKey={`attrition-${drill.level}-${attritionMonths.length}`}
                            options={attritionMovement3D(
                              attritionSeries.categories,
                              attritionSeries.exits,
                              attritionSeries.joinings,
                              (i) => {
                                const m = attritionMonths[i];
                                if (m && (m.count > 0 || (attritionSeries.joinings[i] ?? 0) > 0)) {
                                  goAttrition(m.monthNumber);
                                }
                              },
                              { colors: { exits: "#e11d48", joinings: "#16a34a", net: "#2a78d6" } }
                            )}
                          />
                        ) : (
                          <Loading label="No attrition data for this period" />
                        )}
                      </ChartCardContent>
                    </ResizableCard>
                  </Box>

                  {hasData(attritionAgeGroups) && (
                    <Box sx={{ flex: "1 1 360px", minWidth: 0 }}>
                      <ResizableCard initialHeight={350} fullWidth>
                        <ChartCardContent title="Exits by Age Group" hint="Attrition age distribution">
                          <Chart3D
                            chartTitle="Exits by Age Group"
                            chartKey={`attrition-age-${attritionAgeGroups.length}`}
                            options={pie3D(
                              attritionAgeGroups.filter(r => r.count > 0).map(r => ({
                                label: r.label,
                                value: r.count,
                              })),
                              {
                                donut: true,
                                colors: ["#581c87", "#0d9488", "#ec4899", "#eab308", "#7c3aed"],
                              }
                            )}
                          />
                        </ChartCardContent>
                      </ResizableCard>
                    </Box>
                  )}
                </Box>

                <Box sx={{ width: "100%", flex: "0 0 100%", display: "flex", gap: 1, flexWrap: "wrap", alignItems: "stretch" }}>
                  <Box sx={{ flex: "1 1 380px", minWidth: 0 }}>
                    <ResizableCard initialHeight={350} fullWidth>
                      <ChartCardContent title="Headcount Trend" hint="Paid employees per month">
                        {hasData(monthRows) ? (
                          <Chart3D chartTitle="Headcount Trend" chartKey={`headcount-trend-${drill.level}-${monthRows.length}`}
                            options={splineArea3D(
                              monthRows.map(m => m.month.slice(0, 3)),
                              headcountTrend
                            )} />
                        ) : <Loading label="No headcount data" />}
                      </ChartCardContent>
                    </ResizableCard>
                  </Box>

                  <Box sx={{ flex: "1 1 380px", minWidth: 0 }}>
                    <ResizableCard initialHeight={350} fullWidth>
                      <ChartCardContent title="Loss of Pay Trend" hint="Monthly LOP value">
                        {hasData(monthRows) ? (
                          <Chart3D chartTitle="Loss of Pay Trend" chartKey={`lop-${drill.level}-${monthRows.length}`}
                            options={column3D(
                              monthRows.map(m => m.month.slice(0, 3)),
                              lopSeries,
                              undefined,
                              { money: true }
                            )} />
                        ) : <Loading label="No LOP data" />}
                      </ChartCardContent>
                    </ResizableCard>
                  </Box>
                </Box>

                <Box sx={{ width: "100%", flex: "0 0 100%", display: "flex", gap: 1, flexWrap: "wrap", alignItems: "stretch" }}>
                  <Box sx={{ flex: "1 1 480px", minWidth: 0 }}>
                    <ResizableCard initialHeight={350} fullWidth>
                      <ChartCardContent
                        title="Payroll Cost Waterfall"
                        hint={`Gross → deductions → Net → employer contributions → Total · ${MONTH_OPTIONS.find(m => m.value === (drill.selectedMonth ?? selectedMonthFilter))?.label}`}>
                        {costWaterfall.categories.length ? (
                          <Chart3D chartTitle="Payroll Cost Waterfall" chartKey={`cost-wf-${drill.selectedMonth ?? selectedMonthFilter}-${costWaterfall.values.length}`}
                            options={waterfall(
                              costWaterfall.categories,
                              costWaterfall.values,
                              undefined,
                              { colors: ["#ca3908", "#e3ff13", "#48f57c", "#9edef7", "#f59e0b", "#2ba89f", "#41bbdd", "#81b218", "#b563c8"] }
                            )} />
                        ) : <Loading label="No month data" />}
                      </ChartCardContent>
                    </ResizableCard>
                  </Box>

                  <Box sx={{ flex: "1 1 360px", minWidth: 0 }}>
                    <ResizableCard initialHeight={350} fullWidth>
                      <ChartCardContent title="PF & ESI Contribution Split" hint="Employee vs Employer · 4-slice">
                        <Chart3D chartTitle="PF & ESI Contribution Split" chartKey={`pfesi-donut-${drill.level}`}
                          options={pie3D(pfEsiSlices, { donut: true, colors: P_PFESI })} />
                      </ChartCardContent>
                    </ResizableCard>
                  </Box>
                </Box>

                <Box sx={{ width: "100%", flex: "0 0 100%", display: "flex", gap: 1, flexWrap: "wrap", alignItems: "stretch" }}>
                  <Box sx={{ flex: "1 1 400px", minWidth: 0 }}>
                    {/* <ResizableCard initialHeight={350} fullWidth>
                      <ChartCardContent title="Monthly Overtime Trend" hint="Hours per month · 3D spline area">
                        {hasData(otMonthly) ? (
                          <Chart3D chartTitle="Monthly Overtime Trend" chartKey={`ot-${drill.level}-${otMonthly.length}`}
                            options={{
                              ...splineArea3D(
                                otMonthly.map(m => m.month.slice(0, 3)),
                                [{ name: "OT Hours", color: P_OT[0], data: otMonthly.map(m => m.overtimeHours ?? 0) }]
                              ),
                              plotOptions: {
                                ...(splineArea3D(
                                  otMonthly.map(m => m.month.slice(0, 3)),
                                  [{ name: "OT Hours", color: P_OT[0], data: otMonthly.map(m => m.overtimeHours ?? 0) }]
                                ) as any).plotOptions,
                                series: {
                                  point: {
                                    events: {
                                      click: function (this: any) {
                                        const row = otMonthly[this.index];
                                        if (row && (row.overtimeHours > 0 || row.overtimeWages > 0)) goOvertime(row.monthNumber);
                                      }
                                    }
                                  }
                                },
                              },
                            } as any} />
                        ) : <Loading label="No overtime data" />}
                      </ChartCardContent>
                    </ResizableCard> */}
                    <ResizableCard initialHeight={350} fullWidth>
                      <ChartCardContent
                        title="Monthly Overtime Trend"
                        hint="Hours & wages per month · 3D spline area"
                      >
                        {hasData(otMonthly) ? (
                          <Chart3D
                            chartTitle="Monthly Overtime Trend"
                            chartKey={`ot-${drill.level}-${otMonthly.length}`}
                            options={{
                              ...splineArea3DDual(
                                otMonthly.map(m => m.month.slice(0, 3)),
                                {
                                  name: "OT Hours",
                                  color: P_OT[0],
                                  data: otMonthly.map(m => m.overtimeHours ?? 0),
                                },
                                {
                                  name: "OT Wages",
                                  color: P_OT[1] ?? "#e85d75",
                                  data: otMonthly.map(m => m.overtimeWages ?? 0),
                                }
                              ),
                              plotOptions: {
                                ...(splineArea3DDual(
                                  otMonthly.map(m => m.month.slice(0, 3)),
                                  { name: "OT Hours", color: P_OT[0], data: [] },
                                  { name: "OT Wages", color: P_OT[1] ?? "#e85d75", data: [] }
                                ) as any).plotOptions,
                                series: {
                                  point: {
                                    events: {
                                      click: function (this: any) {
                                        const row = otMonthly[this.index];
                                        if (row && (row.overtimeHours > 0 || row.overtimeWages > 0)) {
                                          goOvertime(row.monthNumber);
                                        }
                                      },
                                    },
                                  },
                                },
                              },
                            } as any}
                          // options={{
                          //   ...overtimeCombo3D(
                          //     otMonthly.map(m => m.month.slice(0, 3)),
                          //     otMonthly.map(m => m.overtimeHours ?? 0),
                          //     otMonthly.map(m => m.overtimeWages ?? 0)
                          //   ),
                          // }}
                          />
                        ) : (
                          <Loading label="No overtime data" />
                        )}
                      </ChartCardContent>
                    </ResizableCard>
                  </Box>

                  <Box sx={{ flex: "1 1 400px", minWidth: 0 }}>
                    {/* <ResizableCard initialHeight={350} fullWidth>
                      <ChartCardContent title="PF & ESI Contribution" hint="Employee vs Employer · 3D stacked">
                        <Chart3D chartTitle="PF & ESI Contribution" chartKey={`pfesi-${drill.level}`}
                          options={stackedBar3D(
                            ["PF", "ESI"],
                            [
                              { name: "Employee PF", color: P_PFESI[0], data: [pfEsi.employeePF ?? 0, 0] },
                              { name: "Employer PF", color: P_PFESI[1], data: [pfEsi.employerPF ?? 0, 0] },
                              { name: "Employee ESI", color: P_PFESI[2], data: [0, pfEsi.employeeESI ?? 0] },
                              { name: "Employer ESI", color: P_PFESI[3], data: [0, pfEsi.employerESI ?? 0] },
                            ],
                            (categoryIndex) => goPfEsi(categoryIndex === 0 ? "PF" : "ESI")
                          )} />
                      </ChartCardContent>
                    </ResizableCard> */}
                    <ResizableCard initialHeight={350} fullWidth>
                      <ChartCardContent
                        title="PF & ESI Contribution by Month"
                        hint="Employee vs Employer · 3D grouped columns"
                      >
                        {hasData(pfEsiMonthly) ? (
                          <Chart3D
                            chartTitle="PF & ESI Contribution by Month"
                            chartKey={`pfesi-monthly-${drill.level}-${pfEsiMonthly.length}`}
                            options={pfEsiMonthly3D(
                              pfEsiMonthly.map(m => m.month.slice(0, 3)),
                              {
                                employeePF: pfEsiMonthly.map(m => m.employeePF ?? 0),
                                employerPF: pfEsiMonthly.map(m => m.employerPF ?? 0),
                                employeeESI: pfEsiMonthly.map(m => m.employeeESI ?? 0),
                                employerESI: pfEsiMonthly.map(m => m.employerESI ?? 0),
                              },
                              {
                                // stacked: true,
                                colors: {
                                  epf: P_PFESI[0],
                                  rpf: P_PFESI[1],
                                  eesi: P_PFESI[2],
                                  resi: P_PFESI[3],
                                },
                                onClick: (i) => {
                                  const m = pfEsiMonthly[i];
                                  if (m && (m.employeePF || m.employerPF || m.employeeESI || m.employerESI)) {
                                    goPfEsiMonth(m.monthNumber); // optional drill
                                  }
                                },
                              }
                            )}
                          />
                        ) : (
                          <Loading label="No PF/ESI monthly data" />
                        )}
                      </ChartCardContent>
                    </ResizableCard>
                  </Box>
                </Box>
              </ChartLayout>
            )}

            {/* STEP 2: MONTH */}
            {drill.level === "MONTH" && (
              <>
                <ChartLayout>
                  <ResizableCard initialHeight={350}>
                    <ChartCardContent title="Net Salary by Department" hint="Sorted descending · 3D cylinders · click to drill in">
                      <Chart3D chartTitle="Net Salary by Department" chartKey={`deptnet-${drill.level}-${deptByNet.length}`}
                        options={cylinder3D(
                          deptByNet.map(d => d.departmentName), "Net Salary", deptByNet.map(d => d.netSalary ?? 0),
                          { money: true, colors: P_DEPT_NET, onClick: i => { const d = deptByNet[i]; if (d) goDept(d.departmentId, d.departmentName); } }
                        )} />
                    </ChartCardContent>
                  </ResizableCard>

                  <ResizableCard initialHeight={350}>
                    <ChartCardContent title="Headcount by Department" hint="Sorted by headcount · 3D horizontal bars · click to drill in">
                      <Chart3D chartTitle="Headcount by Department" chartKey={`headcount-${drill.level}-${deptByHeadcount.length}`}
                        options={headcountBar3D(
                          deptByHeadcount.map(d => ({ label: d.departmentName, value: d.employeeCount ?? 0 })),
                          i => { const d = deptByHeadcount[i]; if (d) goDept(d.departmentId, d.departmentName); },
                          { colors: P_DEPT_HEADCOUNT }
                        )} />
                    </ChartCardContent>
                  </ResizableCard>

                  <ResizableCard initialHeight={350}>
                    <ChartCardContent title="Net Salary by Designation">
                      <Chart3D chartTitle="Net Salary by Designation" chartKey={`designation-${drill.level}-${desigByNet.length}`}
                        options={bar3D(
                          desigByNet.map(d => ({ label: d.designationName, value: d.netSalary ?? 0 })),
                          "Net Salary", undefined, { colors: P_DESIG_NET }
                        )} />
                    </ChartCardContent>
                  </ResizableCard>

                  <ResizableCard initialHeight={350}>
                    <ChartCardContent title="Overtime Wages by Department" hint="Click a bar to drill into that department">
                      <Chart3D chartTitle="Overtime Wages by Department" chartKey={`otwages-${drill.level}-${deptByOt.length}`}
                        options={waterfall(
                          deptByOt.map(d => d.departmentName),
                          deptByOt.map(d => d.overtimeWages ?? 0),
                          i => { const d = deptByOt[i]; if (d) goDept(d.departmentId, d.departmentName); },
                          { colors: P_OT_WAGES }
                        )} />
                    </ChartCardContent>
                  </ResizableCard>
                </ChartLayout>

                {/* Department Summary table */}
                <Box sx={{ mt: 1, width: "100%" }}>
                  <DashCard>
                    <CardContent sx={{ p: 3 }}>
                      <CardHead title="Department Summary" hint="Click a row to drill into demographics" />
                      <TableContainer>
                        <Table size="small" className="border border-gray-200 !rounded-lg"
                          sx={{ borderCollapse: "separate", borderSpacing: 0, borderRadius: 1, overflow: "hidden" }}>
                          <TableHead>
                            <TableRow>
                              {["Department", "Employees", "Gross", "Net", "Emp PF", "Er PF", "Emp ESI", "Er ESI", "OT Hrs", "OT Wages"].map(h => (
                                <TableCell key={h} sx={{
                                  fontWeight: 700, fontSize: 11, letterSpacing: 0.4, textTransform: "uppercase",
                                  color: "#ffffff !important", bgcolor: "#7f1d1d !important", borderBottom: "2px solid #450a0a !important",
                                  py: 1.25, whiteSpace: "nowrap", "&:first-of-type": { borderRadius: "6px 0 0 0" }, "&:last-of-type": { borderRadius: "0 6px 0 0" },
                                }}>{h}</TableCell>
                              ))}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {departmentRows.map((d, i) => (
                              <TableRow key={d.departmentId} sx={{ ...getRowColor(i), cursor: "pointer", "&:hover": { bgcolor: "#ed07071d" }, "&:last-child td": { borderBottom: 0 } }}
                                onClick={() => goDept(d.departmentId, d.departmentName)}>
                                <TableCell sx={{ fontWeight: 700, fontSize: 12, color: "#7f1d1d !important" }}>{d.departmentName}</TableCell>
                                <TableCell sx={{ fontSize: 12, fontWeight: 600 }}>{d.employeeCount}</TableCell>
                                <TableCell sx={{ fontSize: 12 }}>{money(d.grossSalary)}</TableCell>
                                <TableCell sx={{ fontSize: 12, color: "#860f0f !important", fontWeight: 700 }}>{money(d.netSalary)}</TableCell>
                                <TableCell sx={{ fontSize: 12 }}>{money(d.employeePF)}</TableCell>
                                <TableCell sx={{ fontSize: 12 }}>{money(d.employerPF)}</TableCell>
                                <TableCell sx={{ fontSize: 12 }}>{money(d.employeeESI)}</TableCell>
                                <TableCell sx={{ fontSize: 12 }}>{money(d.employerESI)}</TableCell>
                                <TableCell sx={{ fontSize: 12, fontWeight: 600 }}>{d.overtimeHours}</TableCell>
                                <TableCell sx={{ fontSize: 12, fontWeight: 600 }}>{money(d.overtimeWages)}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </CardContent>
                  </DashCard>
                </Box>

                {/* Designation Summary table */}
                <Box sx={{ mt: 1, width: "100%" }}>
                  <DashCard>
                    <CardContent sx={{ p: 3 }}>
                      <CardHead title="Designation Summary" hint="Click a row to drill into employees" />
                      <TableContainer>
                        <Table size="small" className="border border-gray-200 !rounded-lg"
                          sx={{ borderCollapse: "separate", borderSpacing: 0, borderRadius: 1, overflow: "hidden" }}>
                          <TableHead>
                            <TableRow>
                              {["Designation", "Employees", "Gross", "Net", "OT Hours", "OT Wages"].map(h => (
                                <TableCell key={h} sx={{
                                  fontWeight: 700, fontSize: 11, letterSpacing: 0.4, textTransform: "uppercase",
                                  color: "#ffffff !important", bgcolor: "#312e81 !important", borderBottom: "2px solid #1e1b4b !important",
                                  py: 1.25, whiteSpace: "nowrap", "&:first-of-type": { borderRadius: "6px 0 0 0" }, "&:last-of-type": { borderRadius: "0 6px 0 0" },
                                }}>{h}</TableCell>
                              ))}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {designationRows.map((d, i) => (
                              <TableRow key={d.designationId}
                                sx={{ ...getRowColor(i), cursor: "pointer", "&:hover": { bgcolor: "#312e811d" }, "&:last-child td": { borderBottom: 0 } }}
                                onClick={() => goDesignationEmployees(d.designationId, d.designationName)}>
                                <TableCell sx={{ fontWeight: 700, fontSize: 12, color: "#312e81 !important" }}>{d.designationName}</TableCell>
                                <TableCell sx={{ fontSize: 12, fontWeight: 600 }}>{d.employeeCount}</TableCell>
                                <TableCell sx={{ fontSize: 12 }}>{money(d.grossSalary)}</TableCell>
                                <TableCell sx={{ fontSize: 12, color: "#312e81 !important", fontWeight: 700 }}>{money(d.netSalary)}</TableCell>
                                <TableCell sx={{ fontSize: 12, fontWeight: 600 }}>{d.overtimeHours ?? 0}</TableCell>
                                <TableCell sx={{ fontSize: 12, fontWeight: 600 }}>{money(d.overtimeWages ?? 0)}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </CardContent>
                  </DashCard>
                </Box>
              </>
            )}

            {/* STEP 2A: PF/ESI */}
            {drill.level === "PF_ESI" && (
              <>
                <Stack direction="row" spacing={1} sx={{ mb: 1, alignItems: "center" }}>
                  <Button size="small" onClick={goCompany} sx={{ textTransform: "none" }}>← Company overview</Button>
                  <Typography sx={{ fontSize: 12, color: MUTED }}>· {drill.contributionType} contribution</Typography>
                </Stack>

                <ChartLayout>
                  <ResizableCard initialHeight={350} fullWidth>
                    <ChartCardContent title={`${drill.contributionType} by Department`}
                      hint="Employee vs Employer share · click a bar for employee details">
                      <Chart3D chartTitle={`${drill.contributionType} by Department`} chartKey={`pfesi-dept-${drill.contributionType}-${departmentRows.length}`}
                        options={groupedBar3D(
                          departmentRows.map(r => r.departmentName),
                          drill.contributionType === "PF"
                            ? [
                              { name: "Employee PF", color: P_DEPT_NET[0], data: departmentRows.map(r => r.employeePF ?? 0) },
                              { name: "Employer PF", color: P_PFESI[0], data: departmentRows.map(r => r.employerPF ?? 0) },
                            ]
                            : [
                              { name: "Employee ESI", color: P_DEPT_NET[2], data: departmentRows.map(r => r.employeeESI ?? 0) },
                              { name: "Employer ESI", color: P_GENDER[4], data: departmentRows.map(r => r.employerESI ?? 0) },
                            ],
                          i => { const r = departmentRows[i]; if (r) goDept(r.departmentId, r.departmentName); },
                          { money: true }
                        )} />
                    </ChartCardContent>
                  </ResizableCard>

                  <ResizableCard initialHeight={350} fullWidth>
                    <ChartCardContent title={`${drill.contributionType} by Designation`}
                      hint="Employee vs Employer share · click a bar for employee details">
                      <Box sx={{ display: "flex", gap: 1, height: "100%", width: "100%", minHeight: 0 }}>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography sx={{ fontSize: 11, fontWeight: 600, color: P_GENDER[0], mb: 0.5 }}>Employee {drill.contributionType}</Typography>
                          <Chart3D chartTitle={`${drill.contributionType} by Designation`} chartKey={`pfesi-desig-emp-${drill.contributionType}-${designationRows.length}`}
                            options={bar3D(
                              designationRows.map(r => ({
                                label: r.designationName,
                                value: drill.contributionType === "PF" ? r.employeePF ?? 0 : r.employeeESI ?? 0,
                              })),
                              `Employee ${drill.contributionType}`,
                              i => { const r = designationRows[i]; if (r) goDesignationEmployees(r.designationId, r.designationName); },
                              { colors: [P_GENDER[0]], money: true }
                            )} />
                        </Box>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography sx={{ fontSize: 11, fontWeight: 600, color: P_GENDER[3], mb: 0.5 }}>Employer {drill.contributionType}</Typography>
                          <Chart3D chartTitle="" chartKey={`pfesi-desig-er-${drill.contributionType}-${designationRows.length}`}
                            options={bar3D(
                              designationRows.map(r => ({
                                label: r.designationName,
                                value: drill.contributionType === "PF" ? r.employerPF ?? 0 : r.employerESI ?? 0,
                              })),
                              `Employer ${drill.contributionType}`,
                              i => { const r = designationRows[i]; if (r) goDesignationEmployees(r.designationId, r.designationName); },
                              { colors: [P_GENDER[3]], money: true }
                            )} />
                        </Box>
                      </Box>
                    </ChartCardContent>
                  </ResizableCard>
                </ChartLayout>

                {!departmentRows.length && !designationRows.length && (
                  <Alert severity="info" sx={{ mt: 1 }}>No contribution breakdown returned for this period.</Alert>
                )}
              </>
            )}

            {/* STEP 2B: OVERTIME */}
            {drill.level === "OVERTIME" && (
              <>
                <Stack direction="row" spacing={1} sx={{ mb: 1, alignItems: "center" }}>
                  <Button size="small" onClick={goCompany} sx={{ textTransform: "none" }}>← Company overview</Button>
                  <Typography sx={{ fontSize: 12, color: MUTED }}>· {MONTH_OPTIONS.find(m => m.value === drill.selectedMonth)?.label ?? "Selected month"}</Typography>
                </Stack>
                <ChartLayout>
                  <ResizableCard initialHeight={350}>
                    <ChartCardContent title="Overtime by Department" hint="Approved overtime hours · click a bar for employee details">
                      <Chart3D chartTitle="Overtime by Department"
                        chartKey={`ot-dept-${drill.selectedMonth}-${otDepartmentRows.length}`}
                        options={column3D(
                          otDepartmentRows.map(r => r.departmentName),
                          [{
                            name: "OT Hours",
                            color: P_OT[0],
                            data: otDepartmentRows.map((r, idx) => ({ y: r.overtimeHours ?? 0, color: P_OT[idx % P_OT.length] })),
                          }],
                          i => { const r = otDepartmentRows[i]; if (r) goDept(r.departmentId, r.departmentName); },
                          { money: false }
                        )}
                      />
                    </ChartCardContent>
                  </ResizableCard>
                  <ResizableCard initialHeight={350}>
                    <ChartCardContent title="Overtime by Designation" hint="Approved overtime hours · click a bar for employee details">
                      <Chart3D chartTitle="Overtime by Designation" chartKey={`ot-desig-${drill.selectedMonth}-${otDesignationRows.length}`}
                        options={column3D(
                          otDesignationRows.map(r => r.designationName),
                          [{
                            name: "OT Hours",
                            color: P_DESIG_NET[0],
                            data: otDesignationRows.map((r, idx) => ({ y: r.overtimeHours ?? 0, color: P_DESIG_NET[idx % P_DESIG_NET.length] })),
                          }],
                          i => { const r = otDesignationRows[i]; if (r) goDesignationEmployees(r.designationId, r.designationName); },
                          { money: false }
                        )} />
                    </ChartCardContent>
                  </ResizableCard>
                  <ResizableCard initialHeight={350}>
                    <ChartCardContent title="Overtime Wages by Department" hint="Approved overtime wages">
                      <Chart3D chartTitle="Overtime Wages by Department" chartKey={`ot-wages-dept-${drill.selectedMonth}-${otDepartmentRows.length}`}
                        options={bar3D(
                          otDepartmentRows.map(r => ({ label: r.departmentName, value: r.overtimeWages ?? 0 })),
                          "OT Wages",
                          i => { const r = otDepartmentRows[i]; if (r) goDept(r.departmentId, r.departmentName); },
                          { colors: P_OT_WAGES, money: true }
                        )} />
                    </ChartCardContent>
                  </ResizableCard>
                  <ResizableCard initialHeight={350}>
                    <ChartCardContent title="Overtime Wages by Designation" hint="Approved overtime wages">
                      <Chart3D chartTitle="Overtime Wages by Designation" chartKey={`ot-wages-desig-${drill.selectedMonth}-${otDesignationRows.length}`}
                        options={bar3D(
                          otDesignationRows.map(r => ({ label: r.designationName, value: r.overtimeWages ?? 0 })),
                          "OT Wages",
                          i => { const r = otDesignationRows[i]; if (r) goDesignationEmployees(r.designationId, r.designationName); },
                          { colors: P_GENDER, money: true }
                        )} />
                    </ChartCardContent>
                  </ResizableCard>
                </ChartLayout>
                {!otDepartmentRows.length && !otDesignationRows.length && (
                  <Alert severity="info" sx={{ mt: 1 }}>No overtime breakdown returned for this period.</Alert>
                )}
              </>
            )}

            {/* STEP 2C: ATTRITION (month-scoped) */}
            {drill.level === "ATTRITION" && (
              <>
                <Stack direction="row" spacing={1} sx={{ mb: 1, alignItems: "center" }}>
                  <Button size="small" onClick={goCompany} sx={{ textTransform: "none" }}>
                    ← Company overview
                  </Button>
                  <Typography sx={{ fontSize: 12, color: MUTED }}>
                    · {MONTH_OPTIONS.find(m => m.value === drill.selectedMonth)?.label ?? "Selected month"} attrition
                    · {attrition?.totalExits ?? 0} exits · {attrition?.attritionRate ?? 0}% rate
                  </Typography>
                </Stack>

                {!attritionDepartments.length && !attritionReasons.length && !attritionAgeGroups.some(r => r.count > 0) ? (
                  <Alert severity="info">No attrition breakdown returned for this period.</Alert>
                ) : (
                  <ChartLayout>
                    {/* Exits by Department */}
                    <ResizableCard initialHeight={350}>
                      <ChartCardContent
                        title="Exits by Department"
                        hint={`${attritionDepartments.reduce((s, d) => s + d.count, 0)} exits · click a bar for employee detail`}
                      >
                        {hasData(attritionDepartments) ? (
                          <Chart3D
                            chartTitle="Exits by Department"
                            chartKey={`attrition-dept-${drill.selectedMonth}-${attritionDepartments.length}`}
                            options={bar3D(
                              attritionDepartments.map(d => ({ label: d.label, value: d.count })),
                              "Exits",
                              (i) => {
                                const d = attritionDepartments[i];
                                if (d?.departmentId) goDept(d.departmentId, d.label);
                              },
                              { colors: ["#e11d48", "#ea580c", "#f59e0b", "#0d9488", "#8b5cf6"], money: false }
                            )}
                          />
                        ) : <Loading label="No department exits" />}
                      </ChartCardContent>
                    </ResizableCard>

                    {/* Exits by Reason */}
                    <ResizableCard initialHeight={350}>
                      <ChartCardContent
                        title="Exits by Reason"
                        hint="Why employees left · click a slice"
                      >
                        {hasData(attritionReasons) ? (
                          <Chart3D
                            chartTitle="Exits by Reason"
                            chartKey={`attrition-reason-${drill.selectedMonth}-${attritionReasons.length}`}
                            options={pie3D(
                              attritionReasons.filter(r => r.count > 0).map(r => ({
                                label: r.label,
                                value: r.count,
                              })),
                              {
                                donut: true,
                                colors: ["#be123c", "#ea580c", "#f59e0b", "#0d9488", "#8b5cf6"],
                              }
                            )}
                          />
                        ) : <Loading label="No reason breakdown" />}
                      </ChartCardContent>
                    </ResizableCard>

                    {/* Exits by Age Group */}
                    <ResizableCard initialHeight={350}>
                      <ChartCardContent
                        title="Exits by Age Group"
                        hint="Attrition age distribution · click a slice"
                      >
                        {hasData(attritionAgeGroups) ? (
                          <Chart3D
                            chartTitle="Exits by Age Group"
                            chartKey={`attrition-age-${drill.selectedMonth}-${attritionAgeGroups.length}`}
                            options={pie3D(
                              attritionAgeGroups.filter(r => r.count > 0).map(r => ({
                                label: r.label,
                                value: r.count,
                              })),
                              {
                                donut: true,
                                colors: ["#581c87", "#0d9488", "#ec4899", "#eab308", "#7c3aed"],
                              }
                            )}
                          />
                        ) : <Loading label="No age breakdown" />}
                      </ChartCardContent>
                    </ResizableCard>

                    {/* Monthly trend recap */}
                    {/* <ResizableCard initialHeight={350}>
          <ChartCardContent
            title="Monthly Exits vs Joinings"
            hint="Context for the selected month · click another month"
          >
            {hasData(attritionMonths) ? (
              <Chart3D
                chartTitle="Monthly Exits vs Joinings"
                chartKey={`attrition-trend-${attritionMonths.length}`}
                options={attritionMovement3D(
                  attritionSeries.categories,
                  attritionSeries.exits,
                  attritionSeries.joinings,
                  (i) => {
                    const m = attritionMonths[i];
                    if (m) goAttrition(m.monthNumber);
                  },
                  { colors: { exits: "#e11d48", joinings: "#16a34a", net: "#2a78d6" } }
                )}
              />
            ) : <Loading label="No monthly data" />}
          </ChartCardContent>
        </ResizableCard> */}
                  </ChartLayout>
                )}
              </>
            )}

            {/* STEP 3: DEPARTMENT / SEGMENT */}
            {(drill.level === "DEPARTMENT" || drill.level === "SEGMENT") && (
              <>
                <ChartLayout>
                  <ResizableCard initialHeight={350}>
                    <ChartCardContent title="Gender" hint="Click a slice to view employees">
                      <Chart3D chartTitle="Gender" chartKey={`gender-${drill.level}-${genderRows.length}`}
                        options={pie3D(
                          genderRows.map(r => ({ label: r.label, value: r.count })),
                          {
                            onClick: i => { const r = genderRows[i]; if (r && r.count > 0) goSegment("GENDER", r.label); },
                            colors: P_GENDER,
                          }
                        )} />
                    </ChartCardContent>
                  </ResizableCard>

                  <ResizableCard initialHeight={350}>
                    <ChartCardContent title="Staff vs Labour" hint="Click a slice to view employees">
                      <Chart3D chartTitle="Staff vs Labour" chartKey={`group-${drill.level}-${groupRows.length}`}
                        options={pie3D(
                          groupRows.map(r => ({ label: r.label, value: r.count })),
                          {
                            donut: true,
                            onClick: i => { const r = groupRows[i]; if (r && r.count > 0) goSegment("EMPLOYEE_GROUP", r.label); },
                            colors: P_GROUP,
                          }
                        )} />
                    </ChartCardContent>
                  </ResizableCard>

                  {/* NEW: Experience Group */}
                  {hasData(experienceRows) && (
                    <ResizableCard initialHeight={350}>
                      <ChartCardContent title="Experience Group" hint="Tenure bands · click a slice for employees">
                        <Chart3D chartTitle="Experience Group" chartKey={`exp-${drill.level}-${experienceRows.length}`}
                          options={demographicDonut3D(
                            experienceRows.filter(r => r.count > 0).map(r => ({ label: r.label, value: r.count })),
                            { colors: ["#0d9488", "#22c55e", "#eab308", "#f97316", "#dc2626"] }
                          )} />
                      </ChartCardContent>
                    </ResizableCard>
                  )}

                  {/* NEW: Employee Type by Department */}
                  {/* {hasData(empTypeByDept) && (
                    <ResizableCard>
                      <ChartCardContent title="Employee Type by Department" hint="Stacked by type · click a column for details">
                        <Chart3D chartTitle="Employee Type by Department"
                          chartKey={`emptype-dept-${drill.level}-${empTypeByDept.length}`}
                          options={deptStacked3D(
                            empTypeByDept.map(r => r.departmentName),
                            [
                              { name: "Permanent", color: "#0d9488", data: empTypeByDept.map(r => r.permanent) },
                              { name: "Contract", color: "#0ea5e9", data: empTypeByDept.map(r => r.contract) },
                              { name: "Trainee", color: "#8b5cf6", data: empTypeByDept.map(r => r.trainee) },
                              { name: "Other", color: "#f59e0b", data: empTypeByDept.map(r => r.other) },
                            ],
                            (i) => { const r = empTypeByDept[i]; if (r) goDept(r.departmentId, r.departmentName); }
                          )} />
                      </ChartCardContent>
                    </ResizableCard>
                  )} */}

                  {/* NEW: Gender by Department */}
                  {/* {hasData(genderByDept) && (
                    <ResizableCard initialHeight={350} fullWidth>
                      <ChartCardContent title="Gender by Department" hint="Stacked by gender · click a column for details">
                        <Chart3D chartTitle="Gender by Department"
                          chartKey={`gender-dept-${drill.level}-${genderByDept.length}`}
                          options={deptStacked3D(
                            genderByDept.map(r => r.departmentName),
                            [
                              { name: "Male", color: "#0c4a6e", data: genderByDept.map(r => r.male) },
                              { name: "Female", color: "#a3a32e", data: genderByDept.map(r => r.female) },
                              { name: "Other", color: "#22c55e", data: genderByDept.map(r => r.other) },
                              { name: "Not Specified", color: "#8d99ae", data: genderByDept.map(r => r.notSpecified) },
                            ],
                            (i) => { const r = genderByDept[i]; if (r) goDept(r.departmentId, r.departmentName); }
                          )} />
                      </ChartCardContent>
                    </ResizableCard>
                  )} */}

                  {/* NEW: Age Group by Department */}
                  {/* {hasData(ageByDept) && (
                    <ResizableCard>
                      <ChartCardContent title="Age Group by Department" hint="Stacked by age band · click a column for details">
                        <Chart3D chartTitle="Age Group by Department"
                          chartKey={`age-dept-${drill.level}-${ageByDept.length}`}
                          options={ageBandsByDept3D(ageByDept, (i) => {
                            const r = ageByDept[i];
                            if (r) goDept(r.departmentId, r.departmentName);
                          })} />
                      </ChartCardContent>
                    </ResizableCard>
                  )} */}

                  <ResizableCard initialHeight={350}>
                    <ChartCardContent title="Age Group" hint="Click a bar to view employees">
                      <Chart3D chartTitle="Age Group" chartKey={`age-${drill.level}-${ageRows.length}`}
                        options={column3D(
                          ageRows.map(r => r.label),
                          [{
                            name: "Employees",
                            color: P_AGE[0],
                            data: ageRows.map((r, idx) => ({ y: r.count, color: P_AGE[idx % P_AGE.length] })),
                          }],
                          i => { const r = ageRows[i]; if (r && r.count > 0) goSegment("AGE", r.label); },
                          { money: false }
                        )} />
                    </ChartCardContent>
                  </ResizableCard>

                  <ResizableCard initialHeight={350}>
                    <ChartCardContent title="Blood Group" hint="Click a cylinder to view employees">
                      <Chart3D chartTitle="Blood Group" chartKey={`blood-${drill.level}-${bloodRows.length}`}
                        options={cylinder3D(
                          bloodRows.map(r => r.label), "Employees", bloodRows.map(r => r.count),
                          {
                            money: false, colors: P_BLOOD,
                            onClick: i => { const r = bloodRows[i]; if (r && r.count > 0) goSegment("BLOOD_GROUP", r.label); },
                          }
                        )} />
                    </ChartCardContent>
                  </ResizableCard>

                  <ResizableCard initialHeight={350}>
                    <ChartCardContent title="Employee Type" hint="Permanent / Contract / Trainee · click a slice for employees">
                      {hasData(employeeTypeRows) ? (
                        <Chart3D chartTitle="Employee Type" chartKey={`emptype-${drill.level}-${employeeTypeRows.length}`}
                          options={pie3D(
                            employeeTypeRows.map(r => ({ label: r.label, value: r.count })),
                            {
                              donut: true,
                              onClick: i => { const r = employeeTypeRows[i]; if (r && r.count > 0) goSegment("EMPLOYEE_TYPE", r.label); },
                              colors: P_EMPTYPE,
                            }
                          )} />
                      ) : <Loading label="No employee type breakdown" />}
                    </ChartCardContent>
                  </ResizableCard>
                </ChartLayout>

                {/* Employee table */}
                <Box sx={{ mt: 1, width: "100%" }}>
                  <DashCard>
                    <CardContent sx={{ p: 3, pb: 1 }}>
                      <CardHead
                        title={drill.designationName ? `${drill.designationName} Employees` : "Department Employees"}
                        hint={`${employeesTotal} employees`}
                      />
                      <TableContainer sx={{ maxHeight: 420 }}>
                        <Table size="small" stickyHeader className="border border-gray-200 !rounded-lg"
                          sx={{ borderCollapse: "separate", borderSpacing: 0, borderRadius: 1, overflow: "hidden" }}>
                          <TableHead>
                            <TableRow>
                              {["Code", "Name", "Designation", "Group", "Gender", "Age", "Gross", "Net", "OT Hrs"].map(h => (
                                <TableCell key={h} sx={{
                                  fontWeight: 700, fontSize: 11, letterSpacing: 0.4, textTransform: "uppercase",
                                  color: "#ffffff !important", bgcolor: "#14532d !important", borderBottom: "2px solid #067432 !important",
                                  py: 1.25, whiteSpace: "nowrap", "&:first-of-type": { borderRadius: "6px 0 0 0" }, "&:last-of-type": { borderRadius: "0 6px 0 0" },
                                }}>{h}</TableCell>
                              ))}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {employeeRows.map((e, i) => (
                              <TableRow key={e.employeeId} sx={{ ...getRowColor(i), "&:hover": { bgcolor: "#07c9752d" }, "&:last-child td": { borderBottom: 0 } }}>
                                <TableCell sx={{ fontFamily: "monospace", fontSize: 12, fontWeight: 600, color: "#14532d" }}>{e.employeeCode}</TableCell>
                                <TableCell>{e.employeeName}</TableCell>
                                <TableCell>{e.designation}</TableCell>
                                <TableCell>{e.employeeGroup}</TableCell>
                                <TableCell>{e.gender}</TableCell>
                                <TableCell>{e.age}</TableCell>
                                <TableCell>{money(e.grossSalary)}</TableCell>
                                <TableCell sx={{ fontSize: 12, fontWeight: 700, color: "#0b813a !important" }}>{money(e.netSalary)}</TableCell>
                                <TableCell sx={{ fontSize: 12, fontWeight: 600 }}>{e.overtimeHours}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </CardContent>
                  </DashCard>
                </Box>
              </>
            )}
          </>
        )}
      </Box>

      <EmployeeDialog
        open={isSegment}
        onClose={closeDialog}
        employees={employeeRows}
        title={drill.dimension && drill.value ? `${drill.dimension.replace(/_/g, " ")}: ${drill.value}` : "Employees"}
      />
    </Box>
  );
}