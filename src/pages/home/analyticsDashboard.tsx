import React, { useMemo, useState } from "react";
import {
    Box, Card, CardContent, Chip, Grid, IconButton,
    MenuItem, Select, Stack, Table, TableBody, TableCell,
    TableContainer, TableHead, TablePagination, TableRow, TextField,
    Typography, Dialog, DialogTitle, DialogContent, ToggleButton,
    ToggleButtonGroup, Tooltip,  alpha,
} from "@mui/material";
import {
    ArrowBack, Close, People, Person, Female, Male,
    FileDownload, TrendingUp, TrendingDown, AttachMoney,
    LocalHospital, Savings, Groups, PersonOff, PersonAdd, Insights,
    ChevronRight, EventNote,
} from "@mui/icons-material";
import * as ApexChartsImport from "react-apexcharts";
import type { ApexOptions } from "apexcharts";

const ApexChart = (
    (ApexChartsImport as any).default?.default ??
    (ApexChartsImport as any).default ??
    ApexChartsImport
) as React.ComponentType<{ options: ApexOptions; series: any[]; type: string; height?: number | string; width?: string | number }>;

/* ============================================================
   TYPES
   ============================================================ */
type AnalyticsType = "SALARY" | "ESI" | "PF" | "EMPLOYEE_STRENGTH" | "ATTRITION";

type Employee = {
    employeeId: string;
    employeeName: string;
    gender: "MALE" | "FEMALE";
    department: string;
    designation: string;
    employeeType: "PERMANENT" | "CONTRACT" | "TRAINEE";
    dateOfJoining: string;
    dateOfLeaving?: string;
    leavingReason?: string;
    age: number;
    ageGroup: string;
    experienceGroup: string;
    grossSalary: number;
    netPay: number;
    employeePF: number;
    employerPF: number;
    employeeESI: number;
    employerESI: number;
    overtimeWages: number;
};

type DrilldownRequest = {
    analyticsType: AnalyticsType;
    chartType: string;
    selectedValue: Record<string, any>;
    title: string;
};

/* ============================================================
   DESIGN TOKENS — aligned with TeamSummaryPage
   ============================================================ */
const PRIMARY = "#6366f1";
const BLUE = "#3478C8";
const NAVY = "#1F2937";
const GREEN = "#22c55e";
const PURPLE = "#a855f7";
const MUTED = "#6B7280";
const SUBTLE = "#9CA3AF";
const RED = "#ef4444";
const AMBER = "#f59e0b";
const TEAL = "#14b8a6";
const PINK = "#ec4899";
const INFO = "#0284c7";

const SURFACE = "#FFFFFF";
const PAGE_BG = "#F9FAFB";
const BORDER = "#E5E7EB";

const PALETTE = [BLUE, PURPLE, GREEN, AMBER, RED, TEAL, PINK, NAVY, INFO];

const money = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`;
const compact = (v: number) =>
    v >= 100000 ? `₹${(v / 100000).toFixed(2)}L` : money(v);

/* ============================================================
   CHART HELPERS — 3D gradient, NO black shadows
   ============================================================ */
const lighten = (hex: string, amt = 0.45) => {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.round(((n >> 16) & 0xff) + (255 - ((n >> 16) & 0xff)) * amt);
    const g = Math.round(((n >> 8) & 0xff) + (255 - ((n >> 8) & 0xff)) * amt);
    const b = Math.round((n & 0xff) + (255 - (n & 0xff)) * amt);
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
};

const base3D: ApexOptions = {
    chart: {
        toolbar: { show: false },
        fontFamily: "Inter, sans-serif",
        animations: { enabled: true, speed: 700 },
        // no dropShadow — keeps colors bright
    },
    dataLabels: { enabled: false, dropShadow: { enabled: false } },
    legend: {
        position: "bottom",
        fontSize: "12px",
        fontWeight: 600,
        labels: { colors: MUTED },
        itemMargin: { horizontal: 8, vertical: 4 },
        markers: { size: 6 } as any,
    },
    tooltip: {
        theme: "light",
        style: { fontSize: "12px" },
        y: { formatter: (v: number) => money(v) },
    },
};

const column3DOptions = (categories: string[], colors = PALETTE): ApexOptions => ({
    ...base3D,
    chart: { ...base3D.chart, type: "bar" },
    plotOptions: {
        bar: {
            borderRadius: 6,
            borderRadiusApplication: "end",
            columnWidth: "52%",
            distributed: true,
            dataLabels: { position: "top" },
        },
    },
    colors,
    stroke: { width: 0 },
    fill: {
        type: "gradient",
        gradient: {
            shade: "light",
            type: "vertical",
            shadeIntensity: 0.35,
            gradientToColors: colors.map(c => lighten(c, 0.5)),
            inverseColors: false,
            opacityFrom: 1,
            opacityTo: 0.9,
            stops: [0, 100],
        },
    },
    xaxis: {
        categories,
        labels: { style: { fontSize: "11px", fontWeight: 600, colors: MUTED } },
        axisBorder: { show: false },
        axisTicks: { show: false },
    },
    yaxis: { labels: { style: { colors: MUTED, fontSize: "11px" } } },
    grid: { borderColor: "#F3F4F6", strokeDashArray: 4 },
    tooltip: { ...base3D.tooltip, shared: false },
});

const donut3DOptions = (labels: string[], colors = PALETTE, totalLabel = "Total"): ApexOptions => ({
    ...base3D,
    chart: { ...base3D.chart, type: "donut" },
    labels,
    colors,
    stroke: { width: 3, colors: ["#ffffff"] },
    fill: {
        type: "gradient",
        gradient: {
            shade: "light",
            type: "radial",
            shadeIntensity: 0.4,
            gradientToColors: colors.map(c => lighten(c, 0.5)),
            opacityFrom: 1,
            opacityTo: 0.9,
            stops: [0, 100],
        },
    },
    plotOptions: {
        pie: {
            expandOnClick: true,
            donut: {
                size: "70%",
                labels: {
                    show: true,
                    name: { show: true, fontSize: "12px", fontWeight: 600, color: MUTED },
                    value: {
                        show: true,
                        fontSize: "20px",
                        fontWeight: 800,
                        color: NAVY,
                        formatter: (v: string) => money(Number(v)),
                    },
                    total: {
                        show: true,
                        label: totalLabel,
                        fontSize: "12px",
                        fontWeight: 600,
                        color: MUTED,
                        formatter: () => "",
                    },
                },
            },
        },
    },
    dataLabels: { enabled: true, dropShadow: { enabled: false }, style: { fontSize: "10px", fontWeight: 700 } },
    legend: { ...base3D.legend, position: "bottom", formatter: (val: string) => val },
});

const radial3DOptions = (labels: string[], colors = PALETTE): ApexOptions => ({
    ...base3D,
    chart: { ...base3D.chart, type: "radialBar" },
    labels,
    colors,
    plotOptions: {
        radialBar: {
            hollow: { size: "45%", margin: 5, background: "#fff", dropShadow: { enabled: false } },
            track: { background: "#F3F4F6", strokeWidth: "100%", margin: 4, dropShadow: { enabled: false } },
            dataLabels: {
                name: { fontSize: "11px", fontWeight: 700, color: MUTED },
                value: { fontSize: "18px", fontWeight: 800, color: NAVY },
                total: { show: true, label: "Total", fontSize: "12px", fontWeight: 700, color: NAVY },
            },
        },
    },
    fill: {
        type: "gradient",
        gradient: {
            shade: "light",
            type: "vertical",
            shadeIntensity: 0.35,
            gradientToColors: colors.map(c => lighten(c, 0.5)),
            opacityFrom: 1,
            opacityTo: 0.9,
            stops: [0, 100],
        },
    },
    stroke: { lineCap: "round", width: 4 },
    legend: { ...base3D.legend, show: true, position: "bottom" },
});

const stacked3DOptions = (categories: string[], seriesNames: string[], colors = [BLUE, PURPLE]): ApexOptions => ({
    ...base3D,
    chart: { ...base3D.chart, type: "bar", stacked: true },
    plotOptions: {
        bar: {
            columnWidth: "50%",
            borderRadius: 4,
            borderRadiusApplication: "end",
            borderRadiusWhenStacked: "last",
        },
    },
    colors,
    stroke: { width: 0 },
    fill: {
        type: "gradient",
        gradient: {
            shade: "light",
            type: "vertical",
            shadeIntensity: 0.35,
            gradientToColors: colors.map(c => lighten(c, 0.5)),
            opacityFrom: 1,
            opacityTo: 0.9,
            stops: [0, 100],
        },
    },
    xaxis: { categories, labels: { style: { fontSize: "10px", fontWeight: 600, colors: MUTED }, rotate: -35 } },
    yaxis: { labels: { style: { colors: MUTED, fontSize: "11px" } } },
    legend: { ...base3D.legend, position: "top", horizontalAlign: "right" },
    grid: { borderColor: "#F3F4F6", strokeDashArray: 4 },
    series: seriesNames.map(() => ({ data: [] })) as any,
});

/* ============================================================
   UI PRIMITIVES — TeamSummaryPage style
   ============================================================ */

/** Stat card matching TeamSummaryPage.StatCard */
const StatCard = ({
    icon, label, value, color,
}: { icon: React.ReactNode; label: string; value: string | number; color: string }) => (
    <Card
        elevation={0}
        sx={{
            border: `1px solid ${BORDER}`,
            bgcolor: SURFACE,
            borderRadius: 2,
            transition: "all 0.3s ease-in-out",
            "&:hover": {
                transform: "translateY(-4px)",
                boxShadow: `0 8px 25px ${alpha(color, 0.15)}`,
                borderColor: alpha(color, 0.3),
            },
        }}
    >
        <CardContent className="!p-2">
            <div className="flex items-center justify-between">
                <div className="flex-1">
                    <div className="text-[12px] text-gray-800">{label}</div>
                    <div className="mt-1 text-xl font-bold text-gray-800">{value ?? 0}</div>
                </div>
                <div
                    className="flex h-8 w-8 items-center justify-center rounded-2xl shadow-sm"
                    style={{ background: `linear-gradient(135deg, ${color}20 0%, ${color}10 100%)` }}
                >
                    <span style={{ color, fontSize: 20 }}>{icon}</span>
                </div>
            </div>
        </CardContent>
    </Card>
);

/** Section header with vertical bar — matches TeamSummaryPage */
const SectionHeader = ({
    title, meta, action,
}: { title: string; meta?: string; action?: React.ReactNode }) => (
    <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
            <div className="h-6 w-1 rounded-full bg-primary" />
            <div>
                <span className="text-[12px] font-semibold text-gray-700">{title}</span>
                {meta && <span className="ml-2 text-[12px] font-medium text-gray-400">{meta}</span>}
            </div>
        </div>
        {action}
    </div>
);

/** Drill hint chip — subtle, matches the "click to filter" pattern */
const DrillHint = ({ text = "Drill down" }: { text?: string }) => (
    <Chip
        size="small"
        label={text}
        icon={<ChevronRight sx={{ fontSize: 14 }} />}
        sx={{
            bgcolor: "#EEF2FF", color: PRIMARY, fontWeight: 700, fontSize: 10.5,
            height: 22, "& .MuiChip-icon": { ml: 0.5, color: PRIMARY },
        }}
    />
);

/** Surface card — card style from TeamSummaryPage */
const SurfaceCard = ({
    children, onClick,
}: { children: React.ReactNode; onClick?: () => void }) => (
    <Card
        variant="outlined"
        onClick={onClick}
        sx={{
            borderRadius: 2,
            borderColor: BORDER,
            bgcolor: SURFACE,
            cursor: onClick ? "pointer" : "default",
            transition: "all 0.2s ease",
            "&:hover": onClick
                ? { boxShadow: "0 8px 20px rgba(15,23,42,.06)", transform: "translateY(-2px)" }
                : undefined,
            "&:focus-visible": { outline: `2px solid ${PRIMARY}`, outlineOffset: 2 },
        }}
        tabIndex={onClick ? 0 : -1}
        onKeyDown={onClick ? (e) => (e.key === "Enter" || e.key === " ") && onClick() : undefined}
        role={onClick ? "button" : undefined}
    >
        <CardContent>{children}</CardContent>
    </Card>
);

/** Chart card header */
const ChartHeader = ({ title, action, icon }: { title: string; action?: React.ReactNode; icon?: React.ReactNode }) => (
    <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
            {icon}
            <span className="text-[12px] font-semibold text-gray-700">{title}</span>
        </div>
        {action}
    </div>
);

/* ============================================================
   STATUS PILL — matches TeamSummaryPage
   ============================================================ */
// function StatusPill({ label, color }: { label: string; color: string }) {
//     return (
//         <span
//             className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold"
//             style={{ color, backgroundColor: alpha(color, 0.1) }}
//         >
//             <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
//             {label}
//         </span>
//     );
// }

/* ============================================================
   DATA
   ============================================================ */
const DEPARTMENTS = ["CUTTING_CUT", "ADMIN", "CANTEEN", "ELECTRICAL", "MCMTING"];
const DESIGNATIONS = [
    "HOUSE KEEPER", "STITCHING", "CHECKING", "CANTEEN ATTENDENT", "SECURITY",
    "NURSE", "SUPERVISOR", "LAB TECHNICIAN", "MECHANICAL ENGINEER", "QC",
];

const MOCK_EMPLOYEES: Employee[] = Array.from({ length: 350 }, (_, i) => {
    const dept = DEPARTMENTS[i % DEPARTMENTS.length];
    const desig = DESIGNATIONS[i % DESIGNATIONS.length];
    const type = i % 4 === 0 ? "CONTRACT" : "PERMANENT";
    const gender = i % 10 < 6 ? "MALE" : "FEMALE";
    const age = 21 + ((i * 3) % 39);
    const base = type === "CONTRACT" ? 15000 : 25000;
    const gross = base + (i % 5) * 1000;
    const employeePF = Math.round(gross * 0.12);
    const employerPF = employeePF;
    const esiEligible = gross <= 21000;
    const employeeESI = esiEligible ? Math.round(gross * 0.0075) : 0;
    const employerESI = esiEligible ? Math.round(gross * 0.0325) : 0;
    const netPay = gross - employeePF - employeeESI;
    const expYears = i % 6;
    const expGroup = expYears < 1 ? "0-1 Years" : expYears < 3 ? "1-3 Years" : expYears < 5 ? "3-5 Years" : "5+ Years";

    return {
        employeeId: `400${String(i + 1).padStart(3, "0")}`,
        employeeName: ["BHARATHKUMAR ANNAD..", "SRI LAKSHMANAN AYYA..", "KANCHAN MUNDARY", "ABHI BHUKHOR", "MAMTA", "JAMMU BAI PATEL", "SIDDHANT A MISHRA", "DEBA BHUMI"][i % 8] + (i > 7 ? ` ${i}` : ""),
        gender: gender as "MALE" | "FEMALE",
        department: dept,
        designation: desig,
        employeeType: type as "PERMANENT" | "CONTRACT" | "TRAINEE",
        dateOfJoining: `202${i % 6}-0${(i % 9) + 1}-15`,
        dateOfLeaving: i % 8 === 0 ? "2026-04-25" : undefined,
        leavingReason: i % 8 === 0 ? "PERSONAL PROBLEM - RESIGN" : undefined,
        age,
        ageGroup: age < 26 ? "18 - 25" : age < 36 ? "26 - 35" : age < 46 ? "36 - 45" : "46 - 60",
        experienceGroup: expGroup,
        grossSalary: gross,
        netPay,
        employeePF,
        employerPF,
        employeeESI,
        employerESI,
        overtimeWages: (i % 4) * 1500,
    };
});

/* ============================================================
   LEVEL 3: DRILL-DOWN DIALOG
   ============================================================ */
function EmployeeDialog({
    open, onClose, employees, request,
}: { open: boolean; onClose: () => void; employees: Employee[]; request: DrilldownRequest | null }) {
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(15);
    const [genderFilter, setGenderFilter] = useState("BOTH");

    const filtered = useMemo(() => {
        if (!request) return [];
        let rows = [...employees];
        const { chartType, selectedValue } = request;
        if (chartType === "DEPARTMENT" && selectedValue.department)
            rows = rows.filter(e => e.department === selectedValue.department);
        else if (chartType === "AGE" && selectedValue.ageGroup)
            rows = rows.filter(e => e.ageGroup === selectedValue.ageGroup);
        else if (chartType === "JOINING") rows = rows.filter(e => e.dateOfJoining >= "2026-01-01");
        else if (chartType === "LEFT") rows = rows.filter(e => !!e.dateOfLeaving);

        if (genderFilter !== "BOTH") rows = rows.filter(e => e.gender === genderFilter);
        if (search.trim()) {
            const q = search.toLowerCase();
            rows = rows.filter(e =>
                [e.employeeId, e.employeeName, e.department, e.designation].some(v => v.toLowerCase().includes(q)),
            );
        }
        return rows;
    }, [employees, request, search, genderFilter]);

    if (!request) return null;
    const isAttrition = request.analyticsType === "ATTRITION";
    const isSalary = request.analyticsType === "SALARY";

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="xl"
            fullWidth
            // PaperProps={{ sx: { borderRadius: 2, overflow: "hidden", border: `1px solid ${BORDER}` } }}
        >
            <DialogTitle
                sx={{
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    bgcolor: SURFACE, borderBottom: `1px solid ${BORDER}`, px: 3, py: 2,
                }}
            >
                <Box>
                    <Typography sx={{ fontWeight: 800, color: NAVY, fontSize: 16 }}>
                        {request.analyticsType} · {request.selectedValue.department || request.selectedValue.ageGroup || "All records"}
                    </Typography>
                    <Typography sx={{ color: MUTED, fontSize: 12 }}>
                        {filtered.length} matching records
                    </Typography>
                </Box>
                <IconButton onClick={onClose} aria-label="Close" sx={{ color: MUTED }}>
                    <Close />
                </IconButton>
            </DialogTitle>

            {/* Filter bar */}
            <Box
                sx={{
                    px: 3, py: 1.5, bgcolor: "#F9FAFB", borderBottom: `1px solid ${BORDER}`,
                    display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center",
                }}
            >
                <ToggleButtonGroup size="small" exclusive value={genderFilter} onChange={(_, v) => v && setGenderFilter(v)}>
                    <ToggleButton value="MALE" sx={{ textTransform: "none", gap: 0.5, fontSize: 12 }}>
                        <Male fontSize="small" /> Male
                    </ToggleButton>
                    <ToggleButton value="FEMALE" sx={{ textTransform: "none", gap: 0.5, fontSize: 12 }}>
                        <Female fontSize="small" /> Female
                    </ToggleButton>
                    <ToggleButton value="BOTH" sx={{ textTransform: "none", fontSize: 12 }}>Both</ToggleButton>
                </ToggleButtonGroup>

                <TextField
                    size="small"
                    placeholder="Search employee…"
                    value={search}
                    onChange={e => { setSearch(e.target.value); setPage(0); }}
                    sx={{ width: 260, bgcolor: SURFACE }}
                    // InputProps={{
                    //     startAdornment: (
                    //         <InputAdornment position="start">
                    //             <Search fontSize="small" sx={{ color: SUBTLE }} />
                    //         </InputAdornment>
                    //     ),
                    // }}
                />

                <Box sx={{ flexGrow: 1 }} />

                <Tooltip title="Export CSV">
                    <IconButton aria-label="Export CSV" sx={{ color: GREEN, bgcolor: alpha(GREEN, 0.1), "&:hover": { bgcolor: alpha(GREEN, 0.18) } }}>
                        <FileDownload fontSize="small" />
                    </IconButton>
                </Tooltip>
            </Box>

            <DialogContent sx={{ p: 0, bgcolor: SURFACE }}>
                <TableContainer sx={{ maxHeight: 560 }}>
                    <Table size="small" stickyHeader>
                        <TableHead>
                            <TableRow>
                                {["#", "ID", "Name", "Gender", "Department", "Designation",
                                    isAttrition ? "DOL" : isSalary ? "Net Pay" : "Age",
                                    ...(isAttrition ? ["Reason"] : []),
                                ].map(h => (
                                    <TableCell
                                        key={h}
                                        sx={{
                                            fontWeight: 700, color: MUTED, bgcolor: "#F9FAFB",
                                            borderBottom: `1px solid ${BORDER}`,
                                            fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5,
                                        }}
                                    >
                                        {h}
                                    </TableCell>
                                ))}
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((e, idx) => (
                                <TableRow key={e.employeeId} hover sx={{ "&:nth-of-type(even)": { bgcolor: "#FCFCFD" } }}>
                                    <TableCell sx={{ color: SUBTLE, fontSize: 12 }}>{page * rowsPerPage + idx + 1}</TableCell>
                                    <TableCell sx={{ fontFamily: "ui-monospace, monospace", fontSize: 12.5 }}>{e.employeeId}</TableCell>
                                    <TableCell sx={{ fontWeight: 600, fontSize: 12 }}>{e.employeeName}</TableCell>
                                    <TableCell>
                                        <Chip
                                            size="small"
                                            icon={e.gender === "MALE" ? <Male sx={{ fontSize: 12 }} /> : <Female sx={{ fontSize: 12 }} />}
                                            label={e.gender}
                                            sx={{
                                                height: 22, fontSize: 10.5, fontWeight: 700, textTransform: "capitalize",
                                                bgcolor: e.gender === "MALE" ? alpha(BLUE, 0.1) : alpha(PINK, 0.1),
                                                color: e.gender === "MALE" ? BLUE : PINK,
                                                "& .MuiChip-icon": { color: "inherit" },
                                            }}
                                        />
                                    </TableCell>
                                    <TableCell sx={{ fontSize: 12 }}>{e.department}</TableCell>
                                    <TableCell sx={{ fontSize: 12 }}>{e.designation}</TableCell>
                                    {isAttrition ? (
                                        <>
                                            <TableCell sx={{ fontSize: 12 }}>{e.dateOfLeaving}</TableCell>
                                            <TableCell sx={{ color: RED, fontSize: 12, fontWeight: 600 }}>{e.leavingReason}</TableCell>
                                        </>
                                    ) : isSalary ? (
                                        <TableCell sx={{ fontWeight: 700, color: BLUE, fontSize: 12 }}>{money(e.netPay)}</TableCell>
                                    ) : (
                                        <TableCell sx={{ fontSize: 12 }}>{e.age}</TableCell>
                                    )}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            </DialogContent>

            <Box sx={{ borderTop: `1px solid ${BORDER}`, bgcolor: SURFACE }}>
                <TablePagination
                    component="div"
                    count={filtered.length}
                    page={page}
                    onPageChange={(_, p) => setPage(p)}
                    rowsPerPage={rowsPerPage}
                    onRowsPerPageChange={e => { setRowsPerPage(Number(e.target.value)); setPage(0); }}
                    rowsPerPageOptions={[15, 30, 50]}
                    sx={{ "& .MuiTablePagination-toolbar": { minHeight: 52 } }}
                />
            </Box>
        </Dialog>
    );
}

/* ============================================================
   APP HEADER
   ============================================================ */
function AppHeader({
    title, subtitle, onBack, filters,
}: { title: string; subtitle?: string; onBack?: () => void; filters?: React.ReactNode }) {
    return (
        <Box
            sx={{
                position: "sticky", top: 0, zIndex: 10,
                bgcolor: "rgba(255,255,255,0.85)",
                backdropFilter: "saturate(180%) blur(10px)",
                borderBottom: `1px solid ${BORDER}`,
                px: { xs: 2, md: 3 },
                py: 1.75,
            }}
        >
            <Stack direction="row">
                {onBack && (
                    <IconButton
                        onClick={onBack}
                        size="small"
                        aria-label="Back"
                        sx={{ bgcolor: "#F3F4F6", color: NAVY, "&:hover": { bgcolor: "#E5E7EB" } }}
                    >
                        <ArrowBack fontSize="small" />
                    </IconButton>
                )}
                <Box
                    sx={{
                        width: 34, height: 34, borderRadius: 2,
                        bgcolor: PRIMARY, color: "#fff",
                        display: "grid", placeItems: "center",
                    }}
                >
                    <Insights fontSize="small" />
                </Box>
                <Box>
                    <Typography sx={{ fontWeight: 800, color: NAVY, fontSize: 15.5, lineHeight: 1.2 }}>
                        {title}
                    </Typography>
                    {subtitle && (
                        <Typography sx={{ color: MUTED, fontSize: 11.5 }}>{subtitle}</Typography>
                    )}
                </Box>
                <Box sx={{ flexGrow: 1 }} />
                <Stack direction="row">
                    {filters}
                </Stack>
            </Stack>
        </Box>
    );
}

const filterSelectSx = {
    height: 34, bgcolor: SURFACE, fontSize: 12.5,
    borderRadius: 2, "& .MuiOutlinedInput-notchedOutline": { borderColor: BORDER },
    minWidth: 130,
};

/* ============================================================
   LEVEL 2: OVERVIEW SCREENS
   ============================================================ */
function OverviewScreen({
    type, employees, onBack, onDrilldown,
}: { type: AnalyticsType; employees: Employee[]; onBack: () => void; onDrilldown: (r: DrilldownRequest) => void }) {
    const deptData = DEPARTMENTS.map(d => {
        const rows = employees.filter(e => e.department === d);
        return {
            name: d,
            count: rows.length,
            net: rows.reduce((s, e) => s + e.netPay, 0),
        };
    });
    const ageData = ["18 - 25", "26 - 35", "36 - 45", "46 - 60"].map(a => {
        const rows = employees.filter(e => e.ageGroup === a);
        return { age: a, count: rows.length, net: rows.reduce((s, e) => s + e.netPay, 0) };
    });

    const Header = ({ title }: { title: string }) => (
        <AppHeader
            title={title}
            subtitle="Drill down into any chart for employee-level details"
            onBack={onBack}
            filters={
                <>
                    <ToggleButtonGroup size="small" exclusive value="ALL" sx={{ bgcolor: SURFACE, borderRadius: 2 }}>
                        <ToggleButton value="EMP" sx={{ textTransform: "none", gap: 0.5, fontSize: 12 }}>
                            <People sx={{ fontSize: 14 }} /> Employees
                        </ToggleButton>
                        <ToggleButton value="STAFF" sx={{ textTransform: "none", gap: 0.5, fontSize: 12 }}>
                            <Person sx={{ fontSize: 14 }} /> Staff
                        </ToggleButton>
                        <ToggleButton value="ALL" sx={{ textTransform: "none", fontSize: 12 }}>All</ToggleButton>
                    </ToggleButtonGroup>
                    <Select size="small" value="26-27" sx={filterSelectSx}>
                        <MenuItem value="26-27">FY 2026-27</MenuItem>
                    </Select>
                    <Select size="small" value="Oct" sx={filterSelectSx}>
                        <MenuItem value="Oct">October 2026</MenuItem>
                    </Select>
                    <Select size="small" value="AGFC" sx={filterSelectSx}>
                        <MenuItem value="AGFC">AGFC</MenuItem>
                    </Select>
                </>
            }
        />
    );

    if (type === "SALARY") {
        const totalGross = employees.reduce((s, e) => s + e.grossSalary, 0);
        const totalNet = employees.reduce((s, e) => s + e.netPay, 0);
        const totalOt = employees.reduce((s, e) => s + e.overtimeWages, 0);
        const salaryByType = ["PERMANENT", "CONTRACT", "TRAINEE"].map(t => ({
            type: t,
            net: employees.filter(e => e.employeeType === t).reduce((s, e) => s + e.netPay, 0),
        }));

        return (
            <Box sx={{ bgcolor: PAGE_BG, minHeight: "100vh" }}>
                <Header title="Salary Distribution" />
                <Box sx={{ p: { xs: 2, md: 3 } }}>
                    <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
                        <StatCard icon={<People />} label="Total Employees" value={employees.length} color={PURPLE} />
                        <StatCard icon={<AttachMoney />} label="Gross Salary" value={compact(totalGross)} color={BLUE} />
                        <StatCard icon={<Savings />} label="Net Pay" value={compact(totalNet)} color={GREEN} />
                        <StatCard icon={<TrendingUp />} label="Overtime" value={compact(totalOt)} color={AMBER} />
                    </div>

                    <SectionHeader title="Salary Breakdown" meta={`${employees.length} employees · AGFC`} />

                    <Grid container spacing={2}>
                        <Grid size={{ xs: 12, md: 4 }}>
                            <SurfaceCard>
                                <ChartHeader title="Employee Type · Net Pay" icon={<EventNote sx={{ fontSize: 16, color: PRIMARY }} />} />
                                <ApexChart type="bar" height={260}
                                    options={column3DOptions(salaryByType.map(s => s.type), [BLUE, PURPLE, GREEN])}
                                    series={[{ name: "Net Pay", data: salaryByType.map(s => s.net) }]} />
                            </SurfaceCard>
                        </Grid>

                        <Grid size={{ xs: 12, md: 4 }}>
                            <SurfaceCard onClick={() => onDrilldown({ analyticsType: type, chartType: "AGE", selectedValue: {}, title: "Age wise" })}>
                                <ChartHeader title="Age-wise Distribution" action={<DrillHint />} />
                                <ApexChart type="donut" height={260}
                                    options={donut3DOptions(ageData.map(a => a.age), [AMBER, BLUE, PURPLE, GREEN], "Net Pay")}
                                    series={ageData.map(a => a.net)} />
                            </SurfaceCard>
                        </Grid>

                        <Grid size={{ xs: 12, md: 4 }}>
                            <SurfaceCard>
                                <ChartHeader title="Month-wise Trend" />
                                <ApexChart type="radialBar" height={260}
                                    options={radial3DOptions(["Apr", "May", "Jun", "Jul"], [BLUE, GREEN, AMBER, RED])}
                                    series={[62, 74, 58, 88]} />
                            </SurfaceCard>
                        </Grid>

                        <Grid size={{ xs: 12, md: 7 }}>
                            <SurfaceCard onClick={() => onDrilldown({ analyticsType: type, chartType: "DEPARTMENT", selectedValue: { department: "CUTTING_CUT" }, title: "Department wise" })}>
                                <ChartHeader title="Department-wise Net Pay" action={<DrillHint />} />
                                <ApexChart type="bar" height={280}
                                    options={column3DOptions(deptData.map(d => d.name))}
                                    series={[{ name: "Net Pay", data: deptData.map(d => d.net) }]} />
                            </SurfaceCard>
                        </Grid>

                        <Grid size={{ xs: 12, md: 5 }}>
                            <SurfaceCard>
                                <ChartHeader title="Designation-wise" />
                                <ApexChart type="bar" height={280}
                                    options={column3DOptions(DESIGNATIONS.slice(0, 8), [TEAL, BLUE, PURPLE, AMBER, GREEN, RED, PINK, NAVY])}
                                    series={[{ name: "Net Pay", data: [17806, 16694, 435053, 143122, 13755, 206053, 35565, 48600] }]} />
                            </SurfaceCard>
                        </Grid>
                    </Grid>
                </Box>
            </Box>
        );
    }

    if (type === "ESI") {
        const esiTotalEmp = employees.reduce((s, e) => s + e.employeeESI, 0);
        const esiTotalEmpr = employees.reduce((s, e) => s + e.employerESI, 0);
        const esiByAge = ["18 - 25", "26 - 35", "36 - 45", "46 - 60"].map(a => {
            const rows = employees.filter(e => e.ageGroup === a);
            return rows.reduce((s, e) => s + e.employeeESI + e.employerESI, 0);
        });

        return (
            <Box sx={{ bgcolor: PAGE_BG, minHeight: "100vh" }}>
                <Header title="ESI Contribution" />
                <Box sx={{ p: { xs: 2, md: 3 } }}>
                    <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
                        <StatCard icon={<LocalHospital />} label="Employee ESI" value={compact(esiTotalEmp)} color={BLUE} />
                        <StatCard icon={<LocalHospital />} label="Employer ESI" value={compact(esiTotalEmpr)} color={PURPLE} />
                        <StatCard icon={<People />} label="Covered Employees" value={180} color={GREEN} />
                        <StatCard icon={<Savings />} label="Total Contribution" value={compact(esiTotalEmp + esiTotalEmpr)} color={AMBER} />
                    </div>

                    <SectionHeader title="ESI Breakdown" meta={`${DEPARTMENTS.length} departments · AGFMGI`} />

                    <Grid container spacing={2}>
                        <Grid size={{ xs: 12, md: 4 }}>
                            <SurfaceCard>
                                <ChartHeader title="Employer vs Employee" />
                                <ApexChart type="donut" height={260}
                                    options={donut3DOptions(["Employee", "Employer"], [PURPLE, BLUE], "Total ESI")}
                                    series={[esiTotalEmp, esiTotalEmpr]} />
                            </SurfaceCard>
                        </Grid>
                        <Grid size={{ xs: 12, md: 4 }}>
                            <SurfaceCard onClick={() => onDrilldown({ analyticsType: type, chartType: "AGE", selectedValue: {}, title: "Age wise ESI" })}>
                                <ChartHeader title="Age-wise ESI" action={<DrillHint />} />
                                <ApexChart type="bar" height={260}
                                    options={column3DOptions(["18-25", "26-35", "36-45", "46-60"], [BLUE, PURPLE, GREEN, RED])}
                                    series={[{ name: "ESI", data: esiByAge }]} />
                            </SurfaceCard>
                        </Grid>
                        <Grid size={{ xs: 12, md: 4 }}>
                            <SurfaceCard>
                                <ChartHeader title="Monthly Trend" />
                                <ApexChart type="radialBar" height={260}
                                    options={radial3DOptions(["Apr", "May", "Jun", "Jul"], [BLUE, GREEN, AMBER, RED])}
                                    series={[48, 62, 55, 78]} />
                            </SurfaceCard>
                        </Grid>
                        <Grid size={{ xs: 12 }}>
                            <SurfaceCard onClick={() => onDrilldown({ analyticsType: type, chartType: "DEPARTMENT", selectedValue: { department: "SEWING" }, title: "Dept wise ESI" })}>
                                <ChartHeader title="Department-wise ESI" action={<DrillHint />} />
                                <ApexChart type="bar" height={260}
                                    options={column3DOptions(["SEWING", "PACKING", "CUTPANEL", "SAMPLE", "CHECKING", "GARMENT", "ADMIN"])}
                                    series={[{ name: "ESI", data: [68000, 12000, 5000, 3000, 21000, 6000, 1000] }]} />
                            </SurfaceCard>
                        </Grid>
                    </Grid>
                </Box>
            </Box>
        );
    }

    if (type === "PF") {
        const pfEmp = employees.reduce((s, e) => s + e.employeePF, 0);
        const pfEmpr = employees.reduce((s, e) => s + e.employerPF, 0);
        const pfByAge = ["18 - 25", "26 - 35", "36 - 45", "46 - 60"].map(a => {
            const rows = employees.filter(e => e.ageGroup === a);
            return rows.reduce((s, e) => s + e.employeePF + e.employerPF, 0);
        });

        return (
            <Box sx={{ bgcolor: PAGE_BG, minHeight: "100vh" }}>
                <Header title="PF Contribution" />
                <Box sx={{ p: { xs: 2, md: 3 } }}>
                    <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
                        <StatCard icon={<Savings />} label="Employee PF" value={compact(pfEmp)} color={BLUE} />
                        <StatCard icon={<Savings />} label="Employer PF" value={compact(pfEmpr)} color={PURPLE} />
                        <StatCard icon={<People />} label="Covered Employees" value={350} color={GREEN} />
                        <StatCard icon={<Insights />} label="Total Contribution" value={compact(pfEmp + pfEmpr)} color={AMBER} />
                    </div>

                    <SectionHeader title="PF Breakdown" meta="Employee vs Employer · Age groups" />

                    <Grid container spacing={2}>
                        <Grid size={{ xs: 12, md: 4 }}>
                            <SurfaceCard>
                                <ChartHeader title="Employee vs Employer" />
                                <ApexChart type="radialBar" height={260}
                                    options={radial3DOptions(["Employee", "Employer"], [PURPLE, BLUE])}
                                    series={[48, 52]} />
                            </SurfaceCard>
                        </Grid>
                        <Grid size={{ xs: 12, md: 4 }}>
                            <SurfaceCard>
                                <ChartHeader title="Age-wise PF" />
                                <ApexChart type="donut" height={260}
                                    options={donut3DOptions(["18-25", "26-35", "36-45", "46-60"], [BLUE, PURPLE, GREEN, AMBER], "PF")}
                                    series={pfByAge} />
                            </SurfaceCard>
                        </Grid>
                        <Grid size={{ xs: 12, md: 4 }}>
                            <SurfaceCard onClick={() => onDrilldown({ analyticsType: type, chartType: "DEPARTMENT", selectedValue: {}, title: "PF Dept" })}>
                                <ChartHeader title="Department-wise PF" action={<DrillHint />} />
                                <ApexChart type="bar" height={260}
                                    options={column3DOptions(DEPARTMENTS)}
                                    series={[{ name: "PF", data: [42667, 98609, 94954, 504, 5374] }]} />
                            </SurfaceCard>
                        </Grid>
                    </Grid>
                </Box>
            </Box>
        );
    }

    if (type === "EMPLOYEE_STRENGTH") {
        const male = employees.filter(e => e.gender === "MALE").length;
        const female = employees.filter(e => e.gender === "FEMALE").length;
        return (
            <Box sx={{ bgcolor: PAGE_BG, minHeight: "100vh" }}>
                <Header title="Employee Strength" />
                <Box sx={{ p: { xs: 2, md: 3 } }}>
                    <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
                        <StatCard icon={<Groups />} label="Total Headcount" value={employees.length} color={PURPLE} />
                        <StatCard icon={<Male />} label="Male" value={male} color={BLUE} />
                        <StatCard icon={<Female />} label="Female" value={female} color={PINK} />
                        <StatCard icon={<TrendingDown />} label="Attrition %" value="1.24%" color={RED} />
                    </div>

                    <SectionHeader title="Strength Breakdown" meta={`${employees.length} employees · AGFMGI`} />

                    <Grid container spacing={2}>
                        <Grid size={{ xs: 12, md: 4 }}>
                            <SurfaceCard onClick={() => onDrilldown({ analyticsType: type, chartType: "AGE", selectedValue: {}, title: "Age HeadCount" })}>
                                <ChartHeader title="Age-wise Headcount" action={<DrillHint />} />
                                <ApexChart type="donut" height={260}
                                    options={donut3DOptions(["18-25", "26-35", "36-45", "46-60"], [RED, PINK, PURPLE, AMBER], "Headcount")}
                                    series={[31.4, 49.0, 14.5, 5.1]} />
                            </SurfaceCard>
                        </Grid>
                        <Grid size={{ xs: 12, md: 4 }}>
                            <SurfaceCard>
                                <ChartHeader title="Experience-wise" />
                                <ApexChart type="bar" height={260}
                                    options={column3DOptions(["0-1", "1-3", "3-5", "5-10", "11+"], [BLUE, PURPLE, GREEN, AMBER, RED])}
                                    series={[{ name: "Count", data: [3540, 2122, 2468, 3300, 125] }]} />
                            </SurfaceCard>
                        </Grid>
                        <Grid size={{ xs: 12, md: 4 }}>
                            <SurfaceCard>
                                <ChartHeader title="Gender Split" />
                                <ApexChart type="radialBar" height={260}
                                    options={radial3DOptions(["Male", "Female"], [BLUE, PINK])}
                                    series={[Math.round((male / employees.length) * 100), Math.round((female / employees.length) * 100)]} />
                            </SurfaceCard>
                        </Grid>
                        <Grid size={{ xs: 12 }}>
                            <SurfaceCard onClick={() => onDrilldown({ analyticsType: type, chartType: "GENDER", selectedValue: {}, title: "Gender HeadCount" })}>
                                <ChartHeader title="Department-wise Male vs Female" action={<DrillHint />} />
                                <ApexChart type="bar" height={280}
                                    options={stacked3DOptions(
                                        ["Production", "General", "Admin", "Sewing", "QA", "Checking", "Packing", "Cutting", "Stores", "HR"],
                                        ["Male", "Female"],
                                        [BLUE, PINK],
                                    )}
                                    series={[
                                        { name: "Male", data: [10, 5, 2, 8, 6, 5, 3, 4, 2, 1] },
                                        { name: "Female", data: [20, 15, 8, 15, 12, 10, 8, 9, 5, 2] },
                                    ]} />
                            </SurfaceCard>
                        </Grid>
                    </Grid>
                </Box>
            </Box>
        );
    }

    // ATTRITION
    const joined = employees.filter(e => e.dateOfJoining >= "2026-04-01").length;
    const left = employees.filter(e => !!e.dateOfLeaving).length;
    return (
        <Box sx={{ bgcolor: PAGE_BG, minHeight: "100vh" }}>
            <Header title="Attrition Analytics" />
            <Box sx={{ p: { xs: 2, md: 3 } }}>
                <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <StatCard icon={<People />} label="Opening Strength" value={400} color={BLUE} />
                    <StatCard icon={<PersonAdd />} label="Joined" value={joined} color={GREEN} />
                    <StatCard icon={<PersonOff />} label="Left" value={left} color={RED} />
                    <StatCard icon={<TrendingDown />} label="Attrition %" value="1.24%" color={AMBER} />
                </div>

                <SectionHeader title="Movement Breakdown" meta="Joining vs Left · AGFC" />

                <Grid container spacing={2}>
                    <Grid size={{ xs: 12, md: 8 }}>
                        <SurfaceCard>
                            <ChartHeader title="Month-wise Joining vs Left" />
                            <ApexChart type="bar" height={300}
                                options={stacked3DOptions(
                                    ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"],
                                    ["Joined", "Left"],
                                    [GREEN, RED],
                                )}
                                series={[
                                    { name: "Joined", data: [14, 15, 7, 16, 7, 15, 19, 10] },
                                    { name: "Left", data: [6, 4, 8, 5, 9, 3, 5, 7] },
                                ]} />
                        </SurfaceCard>
                    </Grid>
                    <Grid size={{ xs: 12, md: 4 }}>
                        <SurfaceCard onClick={() => onDrilldown({ analyticsType: type, chartType: "JOINING", selectedValue: {}, title: "Joining List" })}>
                            <ChartHeader title="Joining Split" action={<DrillHint />} />
                            <ApexChart type="donut" height={260}
                                options={donut3DOptions(["Female", "Male"], [PINK, BLUE], "Joined")}
                                series={[7, 2]} />
                        </SurfaceCard>
                    </Grid>
                    <Grid size={{ xs: 12, md: 4 }}>
                        <SurfaceCard onClick={() => onDrilldown({ analyticsType: type, chartType: "LEFT", selectedValue: {}, title: "Left List" })}>
                            <ChartHeader title="Left Split" action={<DrillHint />} />
                            <ApexChart type="donut" height={260}
                                options={donut3DOptions(["Female", "Male"], [AMBER, GREEN], "Left")}
                                series={[4, 6]} />
                        </SurfaceCard>
                    </Grid>
                    <Grid size={{ xs: 12, md: 4 }}>
                        <SurfaceCard onClick={() => onDrilldown({ analyticsType: type, chartType: "JOINING", selectedValue: {}, title: "Dept Joining" })}>
                            <ChartHeader title="Dept-wise Joining" action={<DrillHint />} />
                            <ApexChart type="bar" height={260}
                                options={column3DOptions(["CUTTING_CUT", "CANTEEN", "ADMIN"], [GREEN, TEAL, BLUE])}
                                series={[{ name: "Joined", data: [6, 2, 1] }]} />
                        </SurfaceCard>
                    </Grid>
                    <Grid size={{ xs: 12, md: 4 }}>
                        <SurfaceCard onClick={() => onDrilldown({ analyticsType: type, chartType: "LEFT", selectedValue: {}, title: "Dept Left" })}>
                            <ChartHeader title="Dept-wise Left" action={<DrillHint />} />
                            <ApexChart type="bar" height={260}
                                options={column3DOptions(["CUTTING_CUT", "ADMIN"], [RED, AMBER])}
                                series={[{ name: "Left", data: [7, 3] }]} />
                        </SurfaceCard>
                    </Grid>
                </Grid>
            </Box>
        </Box>
    );
}

/* ============================================================
   LEVEL 1: MAIN DASHBOARD
   ============================================================ */
export default function AnalyticsDashboard() {
    const [activeTab, setActiveTab] = useState<AnalyticsType | "MAIN">("MAIN");
    const [dialogOpen, setDialogOpen] = useState(false);
    const [dialogReq, setDialogReq] = useState<DrilldownRequest | null>(null);

    const handleLevel2Drilldown = (req: DrilldownRequest) => {
        setDialogReq(req);
        setDialogOpen(true);
    };

    const deptCount = DEPARTMENTS.map(d => MOCK_EMPLOYEES.filter(e => e.department === d).length);

    if (activeTab !== "MAIN") {
        return (
            <>
                <OverviewScreen
                    type={activeTab}
                    employees={MOCK_EMPLOYEES}
                    onBack={() => setActiveTab("MAIN")}
                    onDrilldown={handleLevel2Drilldown}
                />
                <EmployeeDialog
                    open={dialogOpen}
                    onClose={() => setDialogOpen(false)}
                    employees={MOCK_EMPLOYEES}
                    request={dialogReq}
                />
            </>
        );
    }

    const totalNet = MOCK_EMPLOYEES.reduce((s, e) => s + e.netPay, 0);
    const totalPF = MOCK_EMPLOYEES.reduce((s, e) => s + e.employeePF + e.employerPF, 0);
    const totalESI = MOCK_EMPLOYEES.reduce((s, e) => s + e.employeeESI + e.employerESI, 0);

    return (
        <Box sx={{ bgcolor: PAGE_BG, minHeight: "100vh" }}>
            <AppHeader
                title="Payroll Analytics"
                subtitle="Drill down into any chart for employee-level details"
                filters={
                    <>
                        <Select size="small" value="Oct" sx={filterSelectSx}>
                            <MenuItem value="Oct">October 2026</MenuItem>
                        </Select>
                        <Select size="small" value="AGFC" sx={filterSelectSx}>
                            <MenuItem value="AGFC">AGFC</MenuItem>
                        </Select>
                    </>
                }
            />

            <Box sx={{ p: { xs: 2, md: 3 } }}>
                {/* KPI row — StatCard style */}
                <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <StatCard icon={<People />} label="Total Employees" value={MOCK_EMPLOYEES.length} color={PURPLE} />
                    <StatCard icon={<AttachMoney />} label="Net Salary" value={compact(totalNet)} color={GREEN} />
                    <StatCard icon={<Savings />} label="PF Contribution" value={compact(totalPF)} color={BLUE} />
                    <StatCard icon={<LocalHospital />} label="ESI Contribution" value={compact(totalESI)} color={AMBER} />
                </div>

                {/* Section header — same pattern as TeamSummaryPage */}
                <SectionHeader
                    title="Payroll Overview"
                    meta={`${MOCK_EMPLOYEES.length} employees · 5 modules`}
                />

                {/* Main grid */}
                <Grid container spacing={2}>
                    <Grid size={{ xs: 12, md: 6 }}>
                        <SurfaceCard onClick={() => setActiveTab("SALARY")}>
                            <ChartHeader
                                title="Salary Distribution"
                                action={<DrillHint />}
                                icon={<EventNote sx={{ fontSize: 16, color: PRIMARY }} />}
                            />
                            <ApexChart type="bar" height={240}
                                options={column3DOptions(DEPARTMENTS)}
                                series={[{ name: "Net Pay", data: [3112150, 1224567, 4004615, 917170, 3535532] }]} />
                            <div className="mt-3 rounded-lg bg-gray-50 p-2 text-center">
                                <div className="text-[12px] font-medium text-gray-500">Overall Distribution</div>
                                <div className="text-[14px] font-bold text-gray-800">₹4,38,12,096</div>
                            </div>
                        </SurfaceCard>
                    </Grid>

                    <Grid size={{ xs: 12, md: 6 }}>
                        <SurfaceCard onClick={() => setActiveTab("ESI")}>
                            <ChartHeader
                                title="ESI Contribution"
                                action={<DrillHint />}
                                icon={<LocalHospital sx={{ fontSize: 16, color: PURPLE }} />}
                            />
                            <ApexChart type="donut" height={240}
                                options={donut3DOptions(DEPARTMENTS, [PURPLE, BLUE, GREEN, RED, PRIMARY], "ESI")}
                                series={[45000, 25000, 60000, 15000, 32000]} />
                            <div className="mt-3 rounded-lg bg-gray-50 p-2 text-center">
                                <div className="text-[12px] font-medium text-gray-500">Overall Contribution</div>
                                <div className="text-[14px] font-bold text-gray-800">₹2,57,973</div>
                            </div>
                        </SurfaceCard>
                    </Grid>

                    <Grid size={{ xs: 12, md: 4 }}>
                        <SurfaceCard onClick={() => setActiveTab("PF")}>
                            <ChartHeader
                                title="PF Contribution"
                                action={<DrillHint />}
                                icon={<Savings sx={{ fontSize: 16, color: BLUE }} />}
                            />
                            <ApexChart type="radialBar" height={260}
                                options={radial3DOptions(["Employee", "Employer"], [PURPLE, BLUE])}
                                series={[48, 52]} />
                        </SurfaceCard>
                    </Grid>

                    <Grid size={{ xs: 12, md: 4 }}>
                        <SurfaceCard onClick={() => setActiveTab("EMPLOYEE_STRENGTH")}>
                            <ChartHeader
                                title="Employee Strength"
                                action={<DrillHint />}
                                icon={<Groups sx={{ fontSize: 16, color: GREEN }} />}
                            />
                            <ApexChart type="bar" height={260}
                                options={column3DOptions(DEPARTMENTS, [BLUE, PURPLE, GREEN, AMBER, NAVY])}
                                series={[{ name: "Count", data: deptCount }]} />
                        </SurfaceCard>
                    </Grid>

                    <Grid size={{ xs: 12, md: 4 }}>
                        <SurfaceCard onClick={() => setActiveTab("ATTRITION")}>
                            <ChartHeader
                                title="Attrition Breakup"
                                action={<DrillHint />}
                                icon={<TrendingDown sx={{ fontSize: 16, color: RED }} />}
                            />
                            <ApexChart type="bar" height={260}
                                options={column3DOptions(
                                    ["AGF", "FLFD", "AGFM", "AGFMGI", "AGFK", "AGFP", "VELU2", "AGFC"],
                                    [RED, AMBER, PINK, PURPLE, BLUE, TEAL, GREEN, NAVY],
                                )}
                                series={[{ name: "Attrition", data: [1, 10, 1, 1, 1, 2, 1, 0] }]} />
                        </SurfaceCard>
                    </Grid>
                </Grid>
            </Box>

            <EmployeeDialog
                open={dialogOpen}
                onClose={() => setDialogOpen(false)}
                employees={MOCK_EMPLOYEES}
                request={dialogReq}
            />
        </Box>
    );
}