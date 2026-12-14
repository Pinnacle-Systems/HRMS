import { useState, useEffect, useRef } from "react";
import {
  Box,
  Button,
  IconButton,
  Tooltip,
  Chip,
  Dialog,
  DialogContent,
  DialogActions,
  Select,
  MenuItem,
  FormControl,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  useTheme,
} from "@mui/material";
import {
  Dashboard as DashboardIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
  DragIndicator as DragIndicatorIcon,
  Restore as RestoreIcon,
  People as PeopleIcon,
  Assessment as AssessmentIcon,
  Timeline as TimelineIcon,
  TrendingUp as TrendingUpIcon,
  AttachMoney as AttachMoneyIcon,
  BusinessCenter as BusinessCenterIcon,
  School as SchoolIcon,
  EmojiEvents as EmojiEventsIcon,
  CloudDownload as CloudDownloadIcon,
  Print as PrintIcon,
  Share as ShareIcon,
  PersonOutlined,
  CloseOutlined,
  ArrowForwardRounded,
} from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import { useUI } from "../../context/Snackbar";
import { dashboardService } from "../../services/modules/dashboard";
import type {
  DashboardPage,
  DashboardData,
  DashboardWidget,
  CatalogWidget,
  DashboardPreferences,
  DrilldownResponse,
  UpdatePreferencesRequest,
  SupportedFilter,
  WidgetAction,
} from "../../services/modules/dashboard";

// ===== Highcharts Imports =====
import Highcharts from "highcharts";
import "highcharts/highcharts-3d";
import "highcharts/modules/cylinder";
import "highcharts/modules/funnel3d";
import "highcharts/modules/pyramid3d";
import "highcharts/highcharts-more";
import { formatDate } from "../leave/leaveFormatters";

// ===== Drag & Drop =====
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { getWidgetColor, isDateString, isIdColumn } from "./const";
import { getRowColor } from "../const";
import { useAuth } from "../../auth/authContext";
import PayrollAnalyticsDashboard from "./PayrollAnalyticsDashboard";
import AnalyticsDashboard from "./analyticsDashboard";
import { useThemeApp } from "../../context/themeContext";

// ============================================================================
// UTILITIES
// ============================================================================

const safeDisplayValue = (value: any): string => {
  if (value === null || value === undefined) return "-";
  if (typeof value === "string") {
    if (isDateString(value)) return formatDate(value);
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value === "object") {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return "[Complex Object]";
    }
  }
  return String(value);
};

const getWidgetIcon = (type: string) => {
  const typeLower = type?.toLowerCase() || "";
  if (["employee", "employees", "headcount", "summary-box"].includes(typeLower)) return <PeopleIcon />;
  if (["attendance", "absenteeism"].includes(typeLower)) return <TimelineIcon />;
  if (["performance", "rating"].includes(typeLower)) return <TrendingUpIcon />;
  if (["payroll", "salary", "cost"].includes(typeLower)) return <AttachMoneyIcon />;
  if (["recruitment", "hiring", "candidates"].includes(typeLower)) return <BusinessCenterIcon />;
  if (["training", "learning"].includes(typeLower)) return <SchoolIcon />;
  if (["rewards", "recognition"].includes(typeLower)) return <EmojiEventsIcon />;
  if (["analytics", "report", "kpi"].includes(typeLower)) return <AssessmentIcon />;
  return <DashboardIcon />;
};

const CHART_COLORS = [
  "#2563eb", "#10b981", "#f59e0b", "#ef4444",
  "#8b5cf6", "#06b6d4", "#ec4899", "#14b8a6",
  "#f97316", "#6366f1", "#84cc16", "#22d3ee",
];

// ============================================================================
// HIGHCHARTS 3D RENDERER
// ============================================================================

const HighchartsRenderer = ({ data, type, is3D = true }: { data: any; type: string; is3D?: boolean }) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const theme = useTheme();

  const rows = data?.data || [];
  const columns = data?.columns || [];
  const meta = data?.meta || {};
  const palette = meta?.palette || CHART_COLORS;

  const typeLower = type?.toLowerCase() || "";

  // Find numeric & string columns
  const numericColumns = columns.filter((col: any) => ["int", "float", "double", "decimal", "number"].includes(col.type));
  const stringColumns = columns.filter((col: any) => ["string", "text", "varchar"].includes(col.type));

  const xAxisCol = stringColumns[0]?.id || columns[0]?.id;
  const yAxisCols = numericColumns.slice(0, 3).map((c: any) => c.id); // Max 3 series
  const labelDim = stringColumns[0]?.id || columns[0]?.id;
  const valueMetric = numericColumns[0]?.id || columns[1]?.id;

  const categories = rows.map((r: any) => safeDisplayValue(r[xAxisCol]));

  useEffect(() => {
    if (!chartRef.current || rows.length === 0) return;

    let series: Highcharts.SeriesOptionsType[] = [];

    // Build Series based on type
    if (["bar", "column", "stacked-bar", "grouped-bar", "composed"].includes(typeLower)) {
      series = yAxisCols.map((col: string, idx: number) => ({
        type: typeLower === "composed" && idx > 0 ? "spline" : "column",
        name: col.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase()),
        data: rows.map((r: any) => Number(r[col]) || 0),
        color: palette[idx % palette.length],
      }));
    } else if (["line", "area"].includes(typeLower)) {
      series = yAxisCols.map((col: string, idx: number) => ({
        type: typeLower === "area" ? "areaspline" : "spline",
        name: col.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase()),
        data: rows.map((r: any) => Number(r[col]) || 0),
        color: palette[idx % palette.length],
      }));
    } else if (["pie", "donut"].includes(typeLower)) {
      // Group by label
      const grouped: Record<string, number> = {};
      rows.forEach((r: any) => {
        const key = safeDisplayValue(r[labelDim]);
        grouped[key] = (grouped[key] || 0) + (Number(r[valueMetric]) || 0);
      });
      series = [{
        type: "pie",
        name: "Total",
        data: Object.entries(grouped).map(([name, y], i) => ({ name, y, color: palette[i % palette.length] })),
      }];
    } else if (typeLower === "funnel") {
      series = [{
        type: "funnel3d",
        name: "Value",
        data: rows.map((r: any, i: number) => ({ name: safeDisplayValue(r[labelDim]), y: Number(r[valueMetric]) || 0, color: palette[i % palette.length] })),
      }];
    } else if (typeLower === "scatter") {
      series = [{
        type: "scatter3d",
        name: "Data",
        data: rows.map((r: any, i: number) => ({
          x: i,
          y: Number(r[yAxisCols[0]]) || 0,
          z: Math.max(1, Number(r[yAxisCols[1]]) || 10),
          name: safeDisplayValue(r[xAxisCol]),
          color: palette[i % palette.length],
        })),
      }];
    } else {
      // Fallback to column
      series = [{
        type: "column",
        name: "Value",
        data: rows.map((r: any) => Number(r[valueMetric]) || 0),
        color: palette[0],
      }];
    }

    const options: Highcharts.Options = {
      chart: {
        type: typeLower === "pie" || typeLower === "donut" ? "pie" : undefined,
        backgroundColor: "transparent",
        options3d: {
          enabled: is3D,
          alpha: 15,
          beta: 15,
          depth: 70,
          viewDistance: 25,
        },
        style: { fontFamily: "system-ui,-apple-system,'Segoe UI',sans-serif" },
        animation: { duration: 500 },
      },
      title: { text: undefined },
      credits: { enabled: false },
      legend: {
        enabled: yAxisCols.length > 1 || typeLower === "pie" || typeLower === "donut" || typeLower === "funnel",
        align: "right",
        verticalAlign: "top",
        itemStyle: { color: "#6b7280", fontSize: "10px", fontWeight: "500" },
      },
      xAxis: typeLower === "pie" || typeLower === "donut" || typeLower === "funnel" ? undefined : {
        categories,
        labels: { style: { color: "#6b7280", fontSize: "10px" } },
      },
      yAxis: typeLower === "pie" || typeLower === "donut" || typeLower === "funnel" ? undefined : {
        title: { text: undefined },
        labels: { style: { color: "#6b7280", fontSize: "10px" } },
        gridLineColor: "rgba(20,38,58,0.06)",
      },
      tooltip: {
        outside: true,
        backgroundColor: "rgba(255,255,255,0.95)",
        borderColor: "#e5e7eb",
        borderWidth: 1,
        style: { color: "#1f2937", fontSize: "12px" },
        shared: true,
      },
      plotOptions: {
        series: {
          animation: { duration: 500 },
        },
        column: {
          depth: 30,
          groupZPadding: 10,
          borderWidth: 0,
          edgeWidth: 1,
          edgeColor: "rgba(255,255,255,0.35)",
          stacking: typeLower === "stacked-bar" ? "normal" : undefined,
        },
        spline: {
          lineWidth: 3,
          marker: { enabled: true, radius: 4 },
        },
        areaspline: {
          fillOpacity: 0.5,
          lineWidth: 3,
          marker: { enabled: true, radius: 4 },
        },
        pie: {
          depth: 45,
          innerSize: typeLower === "donut" ? "55%" : "0%",
          allowPointSelect: true,
          cursor: "pointer",
          dataLabels: {
            enabled: true,
            format: "{point.name}: {point.y:,.0f}",
            style: { fontSize: "10px", fontWeight: "600", color: "#1f2937", textOutline: "none" },
          },
          showInLegend: true,
        },
        funnel3d: {
          depth: 45,
          width: "80%",
          height: "80%",
          // center: ["50%", "50%"],
          dataLabels: {
            enabled: true,
            format: "{point.name}: {point.y:,.0f}",
            style: { fontSize: "10px", fontWeight: "600", color: "#fff", textOutline: "1px rgba(0,0,0,0.3)" },
          },
        },
        scatter3d: {
          marker: { radius: 8, enabled: true, states: { hover: { radius: 12 } } },
        },
      },
      series: series,
    };

    Highcharts.chart(chartRef.current, options);
  }, [rows, type, is3D, theme, columns, palette, xAxisCol, yAxisCols, labelDim, valueMetric, categories, typeLower]);

  if (rows.length === 0) {
    return <div className="flex h-[220px] items-center justify-center text-[11px] text-gray-400">No data available</div>;
  }

  return <div ref={chartRef} style={{ width: "100%", height: 220 }} />;
};

// ============================================================================
// TABLE WIDGET (compact)
// ============================================================================
const TableWidget = ({ data }: { data: any }) => {
  const theme = useTheme();
  const rows = data?.data || [];
  const [localPage, setLocalPage] = useState(0);
  const [localRowsPerPage, setLocalRowsPerPage] = useState(5);
  if (rows.length === 0) return <div className="py-4 text-center text-[11px] text-gray-400">No data available</div>;
  const columns = Object.keys(rows[0]).filter((k) => !k.startsWith("_") && k !== "meta" && !isIdColumn(k));
  if (columns.length === 0) return <div className="py-4 text-center text-[11px] text-gray-400">No columns found</div>;
  const paginated = rows.slice(localPage * localRowsPerPage, localPage * localRowsPerPage + localRowsPerPage);
  return (
    <Box>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: theme.palette.grey[50] }}>
              {columns.map((col) => (
                <TableCell key={col} className="!py-1.5 !text-[10px] !font-semibold !text-gray-600">
                  {col.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {paginated.map((row: any, idx: number) => (
              <TableRow key={idx} hover sx={getRowColor(idx)}>
                {columns.map((col) => (
                  <TableCell key={col} className="!py-1.5">
                    <div className={`!text-[10px] ${typeof row[col] === "number" ? "text-sky-500" : "text-gray-700"}`}>
                      {safeDisplayValue(row[col])}
                    </div>
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {rows.length > localRowsPerPage && (
        <TablePagination
          component="div"
          count={rows.length}
          page={localPage}
          onPageChange={(_, p) => setLocalPage(p)}
          rowsPerPage={localRowsPerPage}
          onRowsPerPageChange={(e) => { setLocalRowsPerPage(parseInt(e.target.value, 10)); setLocalPage(0); }}
          rowsPerPageOptions={[5, 10, 25]}
          sx={{ "& .MuiTablePagination-toolbar": { minHeight: 36 }, "& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows": { fontSize: 10 } }}
        />
      )}
    </Box>
  );
};

// ============================================================================
// SUMMARY BOX WIDGET (compact)
// ============================================================================
const SummaryBoxWidget = ({ data }: { data: any }) => {
  const rows = data?.data || [];
  if (rows.length === 0) return <div className="py-4 text-center text-[11px] text-gray-400">No summary data</div>;
  const entries = Object.entries(rows[0]).filter(([k]) => !k.startsWith("_") && k !== "id" && k !== "meta");
  if (entries.length === 0) return <div className="py-4 text-center text-[11px] text-gray-400">No metrics</div>;
  return (
    <div className="grid grid-cols-2 gap-2">
      {entries.map(([key, value]) => (
        <div key={key} className="rounded-md border border-gray-100 bg-gray-50/60 px-2 py-2 text-center">
          <div className="text-base font-bold text-blue-600 tabular-nums">{safeDisplayValue(value)}</div>
          <div className="mt-0.5 text-[9px] uppercase tracking-wider text-gray-400">
            {key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())}
          </div>
        </div>
      ))}
    </div>
  );
};

// ============================================================================
// EMPLOYEE CARD LIST (compact)
// ============================================================================
interface EmployeeCardListProps {
  data: any;
  widgetId: string;
  onDrilldown?: (actionId: string, context?: any) => void;
  actions?: WidgetAction[];
}

function EmployeeCardList({ data, widgetId, onDrilldown, actions }: EmployeeCardListProps) {
  const rows = data?.data || [];
  if (rows.length === 0) return <div className="py-4 text-center text-[11px] text-gray-400">No records found</div>;

  const isAnniversary = widgetId.includes("workAnniversaries");
  const firstRow = rows[0] || {};
  const nameField = firstRow.name ? "name" : firstRow.employeeName ? "employeeName" : null;
  const dateField = firstRow.joiningDate ? "joiningDate" : firstRow.occursOn ? "occursOn" : firstRow.resignationDate ? "resignationDate" : null;
  const daysField = firstRow.daysFromToday !== undefined ? "daysFromToday" : "";
  const idField = firstRow.employeeId ? "employeeId" : firstRow.id ? "id" : "";
  const yearsField = firstRow.anniversaryYears !== undefined ? "anniversaryYears" : "";

  if (!nameField || !dateField) return <TableWidget data={data} />;

  const handleClick = (record: any) => {
    if (onDrilldown && actions && actions.length > 0) onDrilldown(actions[0].id, { record });
  };

  return (
    <div className="space-y-1.5">
      {rows.map((record: any, index: number) => {
        const name = record[nameField] || "Unknown";
        const date = record[dateField] || "";
        const days = record[daysField] !== undefined ? record[daysField] : null;
        const employeeId = record[idField] || "";
        const anniversaryYears = isAnniversary ? record[yearsField] : null;

        let daysText = "";
        let chipColor: "default" | "success" | "warning" | "error" = "default";
        if (days !== null) {
          const abs = Math.abs(days);
          if (days === 0) { daysText = "Today"; chipColor = "success"; }
          else if (days < 0) { daysText = `${abs}d ago`; chipColor = "error"; }
          else { daysText = `In ${abs}d`; chipColor = "warning"; }
        }

        return (
          <div
            key={index}
            onClick={() => handleClick(record)}
            className={`flex items-center justify-between rounded-md border border-gray-100 bg-white px-2 py-1.5 transition hover:border-blue-300 hover:shadow-sm ${onDrilldown ? "cursor-pointer" : ""}`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gray-100">
                <PersonOutlined sx={{ fontSize: 12, color: "#6b7280" }} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1 truncate text-[11px] font-semibold text-gray-800">
                  {name}
                  {anniversaryYears && (
                    <Chip label={`${anniversaryYears}y`} size="small" variant="outlined" color="info" sx={{ height: 14, fontSize: "0.5rem" }} />
                  )}
                </div>
                {employeeId && <div className="truncate text-[9px] text-gray-400">{employeeId}</div>}
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-0.5">
              <div className="text-[9px] text-gray-400">{date ? formatDate(date) : ""}</div>
              {daysText && <Chip label={daysText} size="small" color={chipColor} sx={{ height: 14, fontSize: "0.5rem" }} />}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ============================================================================
// KPI STRIP — auto-derived from the first numeric summary widgets
// ============================================================================
function KpiStrip({ widgets }: { widgets: DashboardWidget[] }) {
  const kpis = widgets
    .filter((w) => ["kpi", "summary-box"].includes((w.type || "").toLowerCase()))
    .flatMap((w) => {
      const row = w.data?.data?.[0] || {};
      return Object.entries(row)
        .filter(([, v]) => typeof v === "number")
        .map(([k, v], i) => ({ label: w.title || k, value: v as number, idx: i }));
    })
    .slice(0, 4);
  if (kpis.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
      {kpis.map((k, i) => (
        <div key={i} className="rounded-lg border border-gray-200 bg-white px-3 py-2 shadow-sm">
          <div className="truncate text-[9px] uppercase tracking-wider text-gray-400">{k.label}</div>
          <div className="mt-0.5 text-base font-bold text-gray-800 tabular-nums">{k.value.toLocaleString()}</div>
        </div>
      ))}
    </div>
  );
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================
export default function Home() {
  const theme = useTheme();
  const { mode } = useThemeApp();
  const navigate = useNavigate();
  const { session } = useAuth();
  const user = session?.user;
  const { showSnackbar, showSpinner, hideSpinner } = useUI();

  const [pages, setPages] = useState<DashboardPage[]>([]);
  const [selectedPage, setSelectedPage] = useState<string>("");
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [catalogWidgets, setCatalogWidgets] = useState<CatalogWidget[]>([]);
  const [preferences, setPreferences] = useState<DashboardPreferences | null>(null);
  const [_supportedFilters, setSupportedFilters] = useState<SupportedFilter[]>([]);
  const [filterValues, setFilterValues] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(false);
  const [editingMode, setEditingMode] = useState(false);

  // 3D is ALWAYS enabled now
  // const _is3DEnabled = true;

  const [addWidgetDialogOpen, setAddWidgetDialogOpen] = useState(false);
  const [drilldownDialogOpen, setDrilldownDialogOpen] = useState(false);
  const [drilldownData, setDrilldownData] = useState<DrilldownResponse | null>(null);
  const [drilldownLoading, setDrilldownLoading] = useState(false);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [widgetToRemove, setWidgetToRemove] = useState<string | null>(null);

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const [clock, setClock] = useState(() => new Date());
  const userName = user?.email?.split("@")[0] || "Admin";
  const profileImage = user?.profilePic || "";
  const hour = clock.getHours();
  const greeting = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : hour < 21 ? "Good Evening" : "Good Night";
  const emoji = hour < 12 ? "🌅" : hour < 17 ? "☀️" : hour < 21 ? "🌆" : "🌙";
  const getHeaderTheme = (hour: number, isDark: boolean) => {
    console.log(isDark);

    // One image per time-of-day (no separate dark variants)
    const morning = "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=1600&auto=format&fit=crop&q=70";
    const afternoon = "https://images.unsplash.com/photo-1513002749550-c59d786b8e6c?w=1600&auto=format&fit=crop&q=70";
    const evening = "https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?w=1600&auto=format&fit=crop&q=70";
    const night = "https://images.unsplash.com/photo-1505322022379-7c3353ee6291?w=1600&auto=format&fit=crop&q=70";

    let image = night;
    if (hour >= 5 && hour < 12) image = morning;
    else if (hour >= 12 && hour < 17) image = afternoon;
    else if (hour >= 17 && hour < 20) image = evening;

    return {
      image,
      overlay: isDark
        ? "bg-gradient-to-r from-slate-900 via-slate-900/85 to-slate-900/10"
        : "bg-gradient-to-r from-white via-white/85 to-white/10",
      // Extra bottom sheen so controls stay legible in both modes
      bottomSheen: isDark
        ? "bg-gradient-to-t from-slate-950/60 to-transparent"
        : "bg-gradient-to-t from-white/40 to-transparent",
      textColor: isDark ? "text-white" : "text-gray-900",
      subTextColor: isDark ? "text-slate-300" : "text-gray-500",
      avatarRing: isDark ? "ring-slate-700" : "ring-white",
      controlBg: isDark ? "rgba(15,23,42,0.78)" : "rgba(255,255,255,0.9)",
      controlBorder: isDark ? "rgba(148,163,184,0.35)" : "rgba(0,0,0,0.08)",
      controlText: isDark ? "#e2e8f0" : "#1f2937",
      controlHover: isDark ? "rgba(148,163,184,0.55)" : "rgba(0,0,0,0.35)",
    };
  };
  const currentHour = clock.getHours();
  const theme1 = getHeaderTheme(currentHour, mode == "dark");

  useEffect(() => {
    const t = window.setInterval(() => setClock(new Date()), 60000);
    return () => window.clearInterval(t);
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => { loadPages(); }, []);
  useEffect(() => {
    if (selectedPage && selectedPage !== "payroll-analytics" && selectedPage !== "analytics-dashboard") {
      loadDashboard(selectedPage);
      loadPreferences(selectedPage);
      loadCatalogWidgets(selectedPage);
      loadPageContext(selectedPage);
    }
  }, [selectedPage]);

  const loadPages = async () => {
    showSpinner();
    try {
      const response = await dashboardService.getPages();
      const data = response?.data || [];
      const availablePages = Array.isArray(data) ? data : [];
      const payrollPage: DashboardPage = { pageKey: "payroll-analytics", title: "Payroll Analytics", description: "Three-tier payroll analytics", displayOrder: -1 };
      const analyticsPage: DashboardPage = { pageKey: "analytics-dashboard", title: "Analytics Dashboard", description: "Three-tier payroll analytics", displayOrder: -1 };
      const dashboardPages = [payrollPage, analyticsPage, ...availablePages.filter((p) => p.pageKey !== payrollPage.pageKey)];
      setPages(dashboardPages);
      if (dashboardPages.length > 0) setSelectedPage(dashboardPages[0].pageKey);
    } catch {
      showSnackbar("Failed to load dashboard pages", "error");
    } finally {
      hideSpinner();
    }
  };

  const loadPageContext = async (pageKey: string) => {
    try {
      const response = await dashboardService.getPageContext(pageKey);
      const data = response?.data;
      if (data) {
        setSupportedFilters(data.supportedFilters || []);
        const defaults: Record<string, any> = {};
        data.supportedFilters?.forEach((f: SupportedFilter) => {
          if (f.defaultValue !== undefined && f.defaultValue !== null) defaults[f.id] = f.defaultValue;
        });
        setFilterValues(defaults);
      }
    } catch (error) {
      console.error("Failed to load page context:", error);
    }
  };

  const loadDashboard = async (pageKey: string) => {
    showSpinner();
    setLoading(true);
    try {
      const response = await dashboardService.getDashboard(pageKey, { ...filterValues });
      const data = response?.data;
      if (data) {
        setDashboardData({
          ...data,
          widgets: data.widgets?.map((w: any) => ({ ...w, data: w.data || {}, actions: w.actions || [], visible: w.visible !== false })) || [],
        });
      }
    } catch {
      showSnackbar("Failed to load dashboard", "error");
    } finally {
      hideSpinner();
      setLoading(false);
    }
  };

  const loadPreferences = async (pageKey: string) => {
    try {
      const response = await dashboardService.getPreferences(pageKey);
      if (response?.data) setPreferences(response.data);
    } catch {
      setPreferences(null);
    }
  };

  const loadCatalogWidgets = async (pageKey: string) => {
    try {
      const response = await dashboardService.getAvailableWidgets(pageKey);
      const data = response?.data || [];
      setCatalogWidgets(Array.isArray(data) ? data : []);
    } catch {
      showSnackbar("Failed to load available widgets", "error");
    }
  };

  const handleAddWidget = async (widgetId: string) => {
    setLoading(true);
    try {
      const currentWidgets = dashboardData?.widgets || [];
      const catalogWidget = catalogWidgets.find((w) => w.widgetId === widgetId);
      if (!catalogWidget) { showSnackbar("Widget not found in catalog", "error"); return; }
      const newWidget: DashboardWidget = {
        id: widgetId,
        title: catalogWidget.title || "Untitled",
        type: catalogWidget.type || "unknown",
        size: catalogWidget.size || "medium",
        position: currentWidgets.length,
        locked: catalogWidget.locked || false,
        data: {},
        actions: catalogWidget.actions || [],
        visible: true,
      };
      const updatedWidgets = [...currentWidgets, newWidget];
      const payload: UpdatePreferencesRequest = {
        widgets: updatedWidgets.map((w) => ({ widgetId: w.id, visible: w.visible !== false, position: w.position, size: w.size || "medium" })),
      };
      await dashboardService.updatePreferences(selectedPage, payload);
      await loadDashboard(selectedPage);
      showSnackbar("Widget added successfully", "success");
      setAddWidgetDialogOpen(false);
    } catch (error: any) {
      showSnackbar(error?.message || "Failed to add widget", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveWidget = async (widgetId: string) => {
    if (!dashboardData) return;
    const updatedWidgets = dashboardData.widgets.filter((w) => w.id !== widgetId);
    try {
      const payload: UpdatePreferencesRequest = {
        widgets: updatedWidgets.map((w, i) => ({ widgetId: w.id, visible: w.visible !== false, position: i, size: w.size || "medium" })),
      };
      await dashboardService.updatePreferences(selectedPage, payload);
      await loadDashboard(selectedPage);
      showSnackbar("Widget removed successfully", "success");
      setConfirmDialogOpen(false);
      setWidgetToRemove(null);
    } catch {
      showSnackbar("Failed to remove widget", "error");
    }
  };

  const handleToggleVisibility = async (widgetId: string) => {
    if (!dashboardData) return;
    const widget = dashboardData.widgets.find((w) => w.id === widgetId);
    if (!widget) return;
    const newVisibility = widget.visible === false;
    const updatedWidgets = dashboardData.widgets.map((w) => ({ ...w, visible: w.id === widgetId ? newVisibility : w.visible }));
    try {
      const payload: UpdatePreferencesRequest = {
        widgets: updatedWidgets.map((w) => ({ widgetId: w.id, visible: w.visible !== false, position: w.position, size: w.size || "medium" })),
      };
      await dashboardService.updatePreferences(selectedPage, payload);
      await loadDashboard(selectedPage);
      showSnackbar(`Widget ${newVisibility ? "shown" : "hidden"}`, "success");
    } catch {
      showSnackbar("Failed to update widget visibility", "error");
    }
  };

  const handleResetPreferences = async () => {
    try {
      await dashboardService.resetPreferences(selectedPage);
      await loadDashboard(selectedPage);
      await loadPreferences(selectedPage);
      showSnackbar("Dashboard reset to default", "success");
    } catch {
      showSnackbar("Failed to reset preferences", "error");
    }
  };

  const handleDrilldown = async (widgetId: string, actionId: string, context?: any) => {
    setDrilldownLoading(true);
    try {
      const response: any = await dashboardService.executeDrilldown(selectedPage, widgetId, {
        actionId,
        context: { ...filterValues, ...(dashboardData?.context || {}), ...context },
      });
      if (response?.data) {
        setDrilldownData(response.data);
        setDrilldownDialogOpen(true);
        setPage(0);
      }
    } catch {
      showSnackbar("Failed to execute drilldown", "error");
    } finally {
      setDrilldownLoading(false);
    }
  };

  const handleSaveLayout = async () => {
    if (!dashboardData) return;
    try {
      const payload: UpdatePreferencesRequest = {
        widgets: dashboardData.widgets.map((w) => ({ widgetId: w.id, visible: w.visible !== false, position: w.position, size: w.size || "medium" })),
      };
      await dashboardService.updatePreferences(selectedPage, payload);
      await loadPreferences(selectedPage);
      setEditingMode(false);
      showSnackbar("Layout saved successfully", "success");
    } catch {
      showSnackbar("Failed to save layout", "error");
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !dashboardData) return;
    const oldIndex = dashboardData.widgets.findIndex((w) => w.id === active.id);
    const newIndex = dashboardData.widgets.findIndex((w) => w.id === over.id);
    const reordered = arrayMove(dashboardData.widgets, oldIndex, newIndex).map((w, i) => ({ ...w, position: i }));
    setDashboardData((prev) => (prev ? { ...prev, widgets: reordered } : null));
    const payload: UpdatePreferencesRequest = {
      widgets: reordered.map((w) => ({ widgetId: w.id, visible: w.visible !== false, position: w.position, size: w.size || "medium" })),
    };
    dashboardService.updatePreferences(selectedPage, payload)
      .then(() => showSnackbar("Widget order updated", "success"))
      .catch(() => showSnackbar("Failed to save new order", "error"));
  };

  const isPayrollAnalytics = selectedPage === "payroll-analytics";
  const isAnalytics = selectedPage === "analytics-dashboard";

  const renderWidgetContent = (widget: DashboardWidget) => {
    const widgetData = widget.data || {};
    const type = widget.type?.toLowerCase() || "";
    const id = widget.id || "";

    if (widget.error) {
      return (
        <div className="flex flex-col items-center justify-center rounded-md border border-red-200 bg-red-50/60 p-3 text-center">
          <div className="text-[11px] font-medium text-red-600">⚠️ {widget.error}</div>
          <div className="mt-1 text-[10px] text-gray-500">Configure dimensions & metrics</div>
        </div>
      );
    }

    const hasData = widgetData?.data && widgetData.data.length > 0;

    if (type === "kpi") {
      if (!hasData) return <div className="py-4 text-center text-[11px] text-gray-400">No KPI data</div>;
      const firstRow = widgetData.data?.[0] || {};
      const numericKeys = Object.keys(firstRow).filter((k) => typeof firstRow[k] === "number");
      if (numericKeys.length > 0) {
        const value = firstRow[numericKeys[0]];
        const label = numericKeys[0].replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
        return (
          <div className="flex flex-col items-center justify-center py-3 text-center">
            <div className="text-2xl font-bold text-blue-600 tabular-nums">{safeDisplayValue(value)}</div>
            <div className="text-[10px] uppercase tracking-wider text-gray-400">{label}</div>
          </div>
        );
      }
      return <div className="py-4 text-center text-[11px] text-gray-400">No KPI data</div>;
    }

    if (type === "summary-box") {
      if (!hasData) return <div className="py-4 text-center text-[11px] text-gray-400">No summary data</div>;
      return <SummaryBoxWidget data={widgetData} />;
    }

    if (type === "table") {
      if (!hasData) return <div className="py-4 text-center text-[11px] text-gray-400">No table data</div>;
      const isEmployeeList = ["recentJoiners", "upcomingBirthdays", "workAnniversaries", "recentResignations", "upcomingHolidays"].some((k) => id.includes(k));
      if (isEmployeeList) {
        return (
          <EmployeeCardList
            data={widgetData}
            widgetId={id}
            onDrilldown={(actionId, ctx) => handleDrilldown(widget.id, actionId, ctx)}
            actions={widget.actions}
          />
        );
      }
      return <TableWidget data={widgetData} />;
    }

    const chartTypes = ["line", "area", "bar", "column", "stacked-bar", "grouped-bar", "donut", "pie", "heatmap", "gauge", "funnel", "boxplot", "composed", "radar", "radial-bar", "scatter", "treemap", "sankey", "sunburst"];

    if (chartTypes.includes(type)) {
      if (!hasData) {
        return (
          <div className="flex flex-col items-center justify-center rounded-md border border-blue-200 bg-blue-50/40 p-4 text-center">
            <AssessmentIcon sx={{ fontSize: 28, color: "#3b82f6", mb: 0.5 }} />
            <div className="text-[11px] text-blue-600">No data for this chart</div>
            <div className="mt-0.5 text-[9px] text-gray-400">Configure dimensions & metrics</div>
          </div>
        );
      }
      return (
        <HighchartsRenderer
          data={widgetData}
          type={type}
          is3D={true} // Force 3D
        />
      );
    }

    // Fallback
    const colors = getWidgetColor(type);
    return (
      <div className="flex items-center gap-2 py-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-md" style={{ backgroundColor: colors.bg, color: colors.color }}>
          <span style={{ fontSize: 14 }}>{getWidgetIcon(type)}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] text-gray-600">{type || "Widget"}</div>
          <div className="truncate text-[10px] text-gray-400">{Object.keys(widgetData).length > 0 ? safeDisplayValue(widgetData).substring(0, 60) : "No data configured"}</div>
        </div>
      </div>
    );
  };

  // ============ Sortable Widget Card ============
  function WidgetCard({ widget }: { widget: DashboardWidget }) {
    const isVisible = widget.visible !== false;
    const hasError = !!widget.error;
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: widget.id });
    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
      opacity: isDragging ? 0.4 : 1,
      zIndex: isDragging ? 1000 : "auto",
    };
    const colors = getWidgetColor(widget.type);

    return (
      <div
        ref={setNodeRef}
        style={style}
        className={`group relative overflow-hidden rounded-lg border bg-white shadow-sm transition hover:shadow-md ${hasError ? "border-red-200" : "border-gray-200"}`}
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-2.5 py-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: colors.color }} />
            <span className="truncate text-[11px] font-semibold text-gray-800">{widget.title}</span>
            {hasError && <Chip label="Error" size="small" color="error" variant="outlined" sx={{ height: 14, fontSize: "0.5rem" }} />}
            {widget.locked && <Chip label="🔒" size="small" color="info" sx={{ height: 14, fontSize: "0.5rem", minWidth: 18 }} />}
          </div>
          <div className="flex items-center gap-0.5">
            {widget.actions?.length > 0 && !editingMode && !hasError && (
              <Tooltip title="Drilldown">
                <IconButton size="small" onClick={() => handleDrilldown(widget.id, widget.actions[0].id)} sx={{ p: 0.5 }}>
                  <ArrowForwardRounded sx={{ fontSize: 12, color: "#6b7280" }} />
                </IconButton>
              </Tooltip>
            )}
            {editingMode && (
              <>
                {isVisible ? (
                  <Tooltip title="Hide">
                    <IconButton size="small" color="info" onClick={() => handleToggleVisibility(widget.id)} sx={{ p: 0.5 }}>
                      <VisibilityIcon sx={{ fontSize: 12 }} />
                    </IconButton>
                  </Tooltip>
                ) : (
                  <Tooltip title="Show">
                    <IconButton size="small" color="info" onClick={() => handleToggleVisibility(widget.id)} sx={{ p: 0.5 }}>
                      <VisibilityOffIcon sx={{ fontSize: 12 }} />
                    </IconButton>
                  </Tooltip>
                )}
                {!widget.locked && (
                  <Tooltip title="Remove">
                    <IconButton size="small" color="error" onClick={() => { setWidgetToRemove(widget.id); setConfirmDialogOpen(true); }} sx={{ p: 0.5 }}>
                      <DeleteIcon sx={{ fontSize: 12 }} />
                    </IconButton>
                  </Tooltip>
                )}
                <Tooltip title="Drag">
                  <IconButton size="small" color="primary" sx={{ p: 0.5, cursor: "grab" }} {...attributes} {...listeners}>
                    <DragIndicatorIcon sx={{ fontSize: 12 }} />
                  </IconButton>
                </Tooltip>
              </>
            )}
          </div>
        </div>

        <div className="px-2.5 py-2" style={{ opacity: isVisible ? 1 : 0.35 }}>
          {renderWidgetContent(widget)}
        </div>

        {widget.actions?.length > 0 && !editingMode && !hasError && (
          <div className="flex flex-wrap gap-1 border-t border-gray-100 px-2.5 py-1.5">
            {widget.actions.slice(0, 3).map((action, idx) => (
              <button
                key={idx}
                onClick={() => handleDrilldown(widget.id, action.id)}
                className="rounded border border-gray-200 px-1.5 py-0.5 text-[9px] text-gray-600 transition hover:border-blue-400 hover:text-blue-600"
              >
                {action.label}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ============ MAIN RENDER ============
  return (
    <div className="mx-auto w-full space-y-3">
      {/* ── HERO HEADER ─────────────────────────────────────── */}
      <div
        className="relative overflow-hidden rounded-xl border border-gray-200/60 shadow-sm dark:border-slate-700/60"
      >
        {/* Background image + adaptive overlay */}
        <div className="absolute inset-0 z-0">
          <img
            src={theme1.image}
            alt=""
            className="h-full w-full object-cover object-center"
          />
          <div className={`absolute inset-0 ${theme1.overlay}`} />
          {/* subtle bottom sheen so controls always sit on contrast */}
          <div className={`absolute inset-x-0 bottom-0 h-16 ${theme1.bottomSheen}`} />
        </div>

        {/* Content */}
        <div className="relative z-10 flex flex-col gap-4 p-4 sm:p-5 md:flex-row md:items-center md:justify-between">
          {/* Left: avatar + greeting */}
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-blue-500 to-orange-400 ${theme1.avatarRing}`}
            >
              {profileImage ? (
                <img src={profileImage} alt={userName} className="h-full w-full object-cover" />
              ) : (
                <span className="text-xs font-bold text-white">
                  {userName.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className={`truncate text-base font-bold leading-tight ${theme1.textColor}`}>
                {greeting}, {userName} <span className="ml-0.5">{emoji}</span>
              </div>
              <div className={`mt-0.5 text-[11px] font-medium ${theme1.subTextColor}`}>
                {clock.toLocaleDateString([], {
                  weekday: "long",
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </div>
            </div>
          </div>

          {/* Right: controls (glassmorphism) */}
          <div className="flex flex-wrap items-center gap-2">
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <Select
                value={selectedPage}
                onChange={(e) => setSelectedPage(e.target.value)}
                displayEmpty
                sx={{
                  fontSize: "12px",
                  height: 34,
                  borderRadius: "8px",
                  backgroundColor: theme1.controlBg,
                  color: theme1.controlText,
                  backdropFilter: "blur(8px)",
                  border: `1px solid ${theme1.controlBorder}`,
                  "& .MuiSelect-select": { py: 0.5, px: 1.5 },
                  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
                  "& .MuiSvgIcon-root": { color: theme1.controlText },
                }}
              >
                {pages.map((p) => (
                  <MenuItem key={p.pageKey} value={p.pageKey} sx={{ fontSize: "12px" }}>
                    {p.title}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Button
              variant="outlined"
              size="small"
              onClick={() => navigate("/bi-workspace")}
              className="!h-8 !rounded-lg !text-[11px] !font-semibold backdrop-blur-md"
              sx={{
                backgroundColor: theme1.controlBg,
                color: theme1.controlText,
                borderColor: theme1.controlBorder,
                "&:hover": { borderColor: theme1.controlHover },
              }}
            >
              BI Workspace
            </Button>

            {editingMode ? (
              <>
                <Button
                  size="small"
                  variant="contained"
                  onClick={handleSaveLayout}
                  className="!h-8 !rounded-lg !text-[11px] !font-semibold !bg-emerald-600 hover:!bg-emerald-700"
                >
                  Save Layout
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => setEditingMode(false)}
                  className="!h-8 !rounded-lg !text-[11px] !font-semibold backdrop-blur-md"
                  sx={{
                    backgroundColor: theme1.controlBg,
                    color: theme1.controlText,
                    borderColor: theme1.controlBorder,
                    "&:hover": { borderColor: theme1.controlText },
                  }}
                >
                  Cancel
                </Button>
              </>
            ) : (
              <Button
                size="small"
                variant="contained"
                onClick={() => setEditingMode(true)}
                className="!h-8 !rounded-lg !text-[11px] !font-semibold"
              >
                Edit Layout
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* ── CONTEXT STRIP ────────────────────────────────────────── */}
      {!isPayrollAnalytics && !isAnalytics && dashboardData?.context && Object.keys(dashboardData.context).length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-blue-100 bg-blue-50/40 px-3 py-1.5 text-[10px] text-gray-600">
          <AssessmentIcon sx={{ fontSize: 12, color: "#3b82f6" }} />
          <span className="font-semibold text-blue-700">Context:</span>
          {preferences?.usingRoleDefault && <Chip label="Default Layout" size="small" color="info" variant="outlined" sx={{ height: 16, fontSize: "0.55rem" }} />}
          {!preferences?.usingRoleDefault && preferences && <Chip label="Customized" size="small" color="warning" variant="outlined" sx={{ height: 16, fontSize: "0.55rem" }} />}
          {Object.entries(dashboardData.context).map(([key, value]) => (
            <Chip key={key} label={`${key}: ${safeDisplayValue(value)}`} size="small" variant="outlined" sx={{ height: 16, fontSize: "0.55rem" }} />
          ))}
        </div>
      )}

      {/* ── KPI STRIP ────────────────────────────────────────────── */}
      {dashboardData && !isPayrollAnalytics && !isAnalytics && <KpiStrip widgets={dashboardData.widgets} />}

      {/* ── DASHBOARD BODY ───────────────────────────────────────── */}
      {isPayrollAnalytics ? (
        <PayrollAnalyticsDashboard />
      ) : isAnalytics ? (
        <AnalyticsDashboard />
      ) : loading && !dashboardData ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-lg border border-gray-200 bg-gray-100/60" />
          ))}
        </div>
      ) : dashboardData ? (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={dashboardData.widgets.map((w) => w.id)} strategy={verticalListSortingStrategy}>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {dashboardData.widgets.map((widget) => (
                <WidgetCard key={widget.id} widget={widget} />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      ) : (
        <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-4 py-8 text-center">
          <div className="text-[12px] font-medium text-gray-700">No widgets configured</div>
          <div className="mt-0.5 text-[10px] text-gray-500">Add a widget to get started.</div>
        </div>
      )}

      {/* ── EDIT MODE FOOTER ─────────────────────────────────────── */}
      {editingMode && !isPayrollAnalytics && (
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 shadow-sm">
          <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={() => setAddWidgetDialogOpen(true)} className="!text-[10px]">
            Add Widget
          </Button>
          <Button size="small" variant="outlined" color="info" startIcon={<RestoreIcon />} onClick={handleResetPreferences} className="!text-[10px]">
            Reset to Default
          </Button>
        </div>
      )}

      {/* ── RECENT ACTIVITY ──────────────────────────────────────── */}
      {!isPayrollAnalytics && !isAnalytics && (
        <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-100 px-3 py-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Recent Activity</div>
            <button
              onClick={() => navigate("/leaves/my-requests")}
              className="flex items-center gap-0.5 text-[10px] font-semibold text-blue-600 hover:text-blue-700"
            >
              View all <ArrowForwardRounded sx={{ fontSize: 11 }} />
            </button>
          </div>
          <div className="px-3 py-2 text-[10px] text-gray-500">Recent updates will appear here.</div>
        </div>
      )}

      {/* ── ADD WIDGET DIALOG ────────────────────────────────────── */}
      <Dialog open={addWidgetDialogOpen} onClose={() => setAddWidgetDialogOpen(false)} maxWidth="md" fullWidth>
        <div className="flex items-center justify-between border-b border-gray-200 px-3 py-2">
          <div className="text-[12px] font-semibold text-gray-800">Add Widget</div>
          <IconButton size="small" onClick={() => setAddWidgetDialogOpen(false)} sx={{ p: 0.5 }}>
            <CloseOutlined sx={{ fontSize: 14 }} />
          </IconButton>
        </div>
        <DialogContent dividers sx={{ p: 2 }}>
          {catalogWidgets.filter((w) => !dashboardData?.widgets?.some((dw) => dw.id === w.widgetId)).length === 0 ? (
            <div className="py-6 text-center text-[11px] text-gray-500">🎉 All available widgets have been added</div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
              {catalogWidgets
                .filter((w) => !dashboardData?.widgets?.some((dw) => dw.id === w.widgetId))
                .map((widget) => {
                  const colors = getWidgetColor(widget.type);
                  return (
                    <div key={widget.widgetId} className="flex flex-col rounded-md border border-gray-200 bg-white p-2 transition hover:border-blue-300 hover:shadow-sm">
                      <div className="mb-1.5 flex items-center gap-1.5">
                        <div className="flex h-7 w-7 items-center justify-center rounded-md" style={{ backgroundColor: colors.bg, color: colors.color }}>
                          <span style={{ fontSize: 12 }}>{getWidgetIcon(widget.type)}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[11px] font-semibold text-gray-800">{widget.title}</div>
                          <div className="text-[9px] text-gray-400">{widget.type}</div>
                        </div>
                      </div>
                      <div className="mb-1.5 flex flex-wrap gap-1">
                        <Chip label={widget.size} size="small" variant="outlined" color="warning" sx={{ height: 14, fontSize: "0.5rem" }} />
                        {widget.locked && <Chip label="Locked" size="small" color="warning" sx={{ height: 14, fontSize: "0.5rem" }} />}
                      </div>
                      <Button
                        fullWidth
                        variant="contained"
                        size="small"
                        onClick={() => handleAddWidget(widget.widgetId)}
                        disabled={loading}
                        startIcon={loading ? <CircularProgress size={10} /> : <AddIcon sx={{ fontSize: 12 }} />}
                        className="!h-6 !text-[10px]"
                      >
                        {loading ? "Adding…" : "Add"}
                      </Button>
                    </div>
                  );
                })}
            </div>
          )}
        </DialogContent>
        <DialogActions className="border-t border-gray-200 !p-2">
          <Button size="small" variant="outlined" onClick={() => setAddWidgetDialogOpen(false)} className="!text-[10px]">Close</Button>
        </DialogActions>
      </Dialog>

      {/* ── CONFIRM REMOVE ───────────────────────────────────────── */}
      <Dialog open={confirmDialogOpen} onClose={() => setConfirmDialogOpen(false)} maxWidth="xs" fullWidth>
        <div className="border-b border-gray-200 px-3 py-2 text-[12px] font-semibold text-gray-800">Remove Widget</div>
        <DialogContent sx={{ p: 2 }}>
          <div className="text-[11px] text-gray-600">Are you sure you want to remove this widget?</div>
        </DialogContent>
        <DialogActions className="border-t border-gray-200 !p-2">
          <Button size="small" variant="outlined" onClick={() => setConfirmDialogOpen(false)} className="!text-[10px]">Cancel</Button>
          <Button size="small" variant="contained" color="error" onClick={() => widgetToRemove && handleRemoveWidget(widgetToRemove)} className="!text-[10px]">Remove</Button>
        </DialogActions>
      </Dialog>

      {/* ── DRILLDOWN ────────────────────────────────────────────── */}
      <Dialog open={drilldownDialogOpen} onClose={() => setDrilldownDialogOpen(false)} fullWidth maxWidth="lg">
        <div className="flex items-center justify-between border-b border-gray-200 px-3 py-2">
          <div className="text-[12px] font-semibold text-gray-800">{drilldownData?.title || "Drilldown"}</div>
          <div className="flex items-center gap-0.5">
            <IconButton size="small" sx={{ p: 0.5 }}><CloudDownloadIcon sx={{ fontSize: 14 }} color="info" /></IconButton>
            <IconButton size="small" sx={{ p: 0.5 }}><PrintIcon sx={{ fontSize: 14 }} color="warning" /></IconButton>
            <IconButton size="small" sx={{ p: 0.5 }}><ShareIcon sx={{ fontSize: 14 }} color="success" /></IconButton>
            <IconButton size="small" sx={{ p: 0.5 }} onClick={() => setDrilldownDialogOpen(false)}>
              <CloseOutlined sx={{ fontSize: 14 }} />
            </IconButton>
          </div>
        </div>
        <DialogContent sx={{ p: 2 }}>
          {drilldownLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-[11px] text-gray-500">
              <CircularProgress size={14} /> Loading…
            </div>
          ) : drilldownData ? (
            <>
              <TableContainer sx={{ maxHeight: 420 }} className="rounded-md border border-gray-200">
                <Table stickyHeader size="small">
                  <TableHead>
                    <TableRow>
                      {drilldownData.columns?.map((col) => (
                        <TableCell key={col.id} sx={{ bgcolor: theme.palette.grey[50] }} className="!py-1.5 !text-[10px] !font-semibold !text-gray-600">
                          {col.label}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {drilldownData.data?.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((row, idx) => (
                      <TableRow key={idx} sx={getRowColor(idx)}>
                        {drilldownData.columns?.map((col) => (
                          <TableCell key={col.id} className="!py-1.5 !text-[10px] !text-gray-700">
                            {safeDisplayValue(row[col.id])}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              {drilldownData.totals && Object.keys(drilldownData.totals).length > 0 && (
                <div className="mt-2 rounded-md border border-gray-100 bg-gray-50 px-2 py-1.5">
                  <div className="mb-1 text-[10px] font-semibold text-gray-600">Totals</div>
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(drilldownData.totals).map(([key, value]) => (
                      <Chip key={key} label={`${key}: ${safeDisplayValue(value)}`} size="small" variant="outlined" sx={{ height: 16, fontSize: "0.55rem" }} />
                    ))}
                  </div>
                </div>
              )}
              {drilldownData.data && drilldownData.data.length > rowsPerPage && (
                <TablePagination
                  component="div"
                  count={drilldownData.data.length}
                  page={page}
                  onPageChange={(_, p) => setPage(p)}
                  rowsPerPage={rowsPerPage}
                  onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
                  rowsPerPageOptions={[5, 10, 25, 50]}
                  sx={{ "& .MuiTablePagination-toolbar": { minHeight: 32 }, "& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows": { fontSize: 10 } }}
                />
              )}
            </>
          ) : (
            <div className="py-6 text-center text-[11px] text-gray-500">No data</div>
          )}
        </DialogContent>
        <DialogActions className="border-t border-gray-200 !p-2">
          <Button size="small" variant="outlined" onClick={() => setDrilldownDialogOpen(false)} className="!text-[10px]">Close</Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}