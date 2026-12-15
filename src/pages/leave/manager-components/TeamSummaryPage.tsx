import { useEffect, useMemo, useState } from "react";
import {
  alpha,
  useTheme,
  Card,
  CardContent,
  LinearProgress,
  Tooltip as MuiTooltip,
  Chip,
} from "@mui/material";
import { useAuth } from "../../../auth/authContext";
import { resolveEmployeeIdFromSession } from "../../../auth/sessionIdentity";
import DataState from "../../../components/DataState";
import { useUI } from "../../../context/Snackbar";
import { leaveService } from "../../../services/modules/leave";
import type {
  // LeaveRequest,
  LeaveType,
} from "../../../services/modules/leaveTypes";
import LeavePageShell from "../components/LeavePageShell";
import { getLeaveStatusMeta } from "../leaveStatusMeta";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import EventNoteIcon from "@mui/icons-material/EventNote";
import CloseIcon from "@mui/icons-material/Close";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import { formatDateTime } from "../../../utils/dateFormatter";

/* ──────────────────────────────────────────────────────────────────────────
   Types mirroring the API response (leave list endpoint)
   ────────────────────────────────────────────────────────────────────────── */
interface LeaveDateEntry {
  id: string;
  leaveDate: string;
  sessionType: "FULL_DAY" | "FIRST_HALF" | "SECOND_HALF";
  holiday: boolean;
  weeklyOff: boolean;
  calculatedLeaveDays: number;
}

interface LeaveApproval {
  id: string;
  approverEmployeeId?: string;
  approverName?: string;
  approvalLevel: number;
  actionTaken: string;
  actionComments?: string;
  actionAt: string;
}

interface ApiLeaveRequest {
  id: string;
  requestNumber: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  departmentName: string;
  branchName: string;
  leaveTypeId: string;
  leaveTypeCode: string;
  leaveTypeName: string;
  fromDate: string;
  toDate: string;
  fromSession: string;
  toSession: string;
  totalDays: number;
  appliedReason: string;
  currentStatus: string;
  approvedByName?: string;
  payrollTreatment: string;
  lop: boolean;
  cancellationRequested: boolean;
  submittedAt: string;
  approvedAt?: string;
  dates: LeaveDateEntry[];
  approvals: LeaveApproval[];
}

/* ──────────────────────────────────────────────────────────────────────────
   Colour palette
   ────────────────────────────────────────────────────────────────────────── */
const CHART_COLORS = [
  "#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#06b6d4",
  "#a855f7", "#ec4899", "#84cc16", "#f97316", "#14b8a6",
];
const colorAt = (i: number) => CHART_COLORS[i % CHART_COLORS.length];

/* ──────────────────────────────────────────────────────────────────────────
   Helpers
   ────────────────────────────────────────────────────────────────────────── */
const fmtDate = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

// const sessionLabel = (s: string) =>
//   s === "FULL_DAY" ? "Full" : s === "FIRST_HALF" ? "1st ½" : "2nd ½";

/* ──────────────────────────────────────────────────────────────────────────
   Horizontal bar chart (pure CSS) — clickable
   ────────────────────────────────────────────────────────────────────────── */
function LeaveTypeBarChart({
  data,
  // metric,
  title,
  unit,
  selected,
  onSelect,
}: {
  data: { label: string; code: string; value: number; color: string; key: string }[];
  metric: "count" | "days";
  title: string;
  unit: string;
  selected: string | null;
  onSelect: (key: string | null) => void;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (data.length === 0) {
    return <DataState compact type="empty" title="No leave requests found." />;
  }
  return (
    <div className="space-y-2.5">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[12px] font-semibold uppercase tracking-wide text-gray-500">
          {title}
        </span>
        <span className="text-[12px] text-gray-400">{unit}</span>
      </div>
      {data.map((d) => {
        const pct = (d.value / max) * 100;
        const isActive = selected === d.key;
        const dim = selected !== null && !isActive;
        return (
          <MuiTooltip
            key={d.key}
            arrow
            title={`${d.label} (${d.code}) · ${d.value} ${unit}${isActive ? " · click to clear" : " · click to filter"}`}
          >
            <div
              className="group cursor-pointer rounded-lg px-1 py-0.5 transition-all"
              onClick={() => onSelect(isActive ? null : d.key)}
              style={{ opacity: dim ? 0.35 : 1 }}
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="inline-block h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: d.color }}
                  />
                  <span
                    className={`text-[12px] ${isActive ? "font-bold text-gray-900" : "font-medium text-gray-700"}`}
                  >
                    {d.label}
                  </span>
                  <span className="shrink-0 text-[12px] text-gray-400">({d.code})</span>
                </div>
                <span className="shrink-0 text-[12px] font-bold" style={{ color: d.color }}>
                  {d.value}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                <div
                  className="h-full rounded-full transition-all duration-500 group-hover:opacity-80"
                  style={{
                    width: `${pct}%`,
                    background: `linear-gradient(90deg, ${d.color} 0%, ${d.color}cc 100%)`,
                  }}
                />
              </div>
            </div>
          </MuiTooltip>
        );
      })}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
   Donut chart (pure SVG) — clickable segments
   ────────────────────────────────────────────────────────────────────────── */
function LeaveTypeDonut({
  data,
  total,
  selected,
  onSelect,
}: {
  data: { label: string; code: string; value: number; color: string; key: string }[];
  total: number;
  selected: string | null;
  onSelect: (key: string | null) => void;
}) {
  const size = 180;
  const stroke = 26;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const active = data.filter((d) => d.value > 0);
  const safeTotal = Math.max(1, total);
  let cumulative = 0;

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#f1f5f9" strokeWidth={stroke} />
          {active.map((d, i) => {
            const frac = d.value / safeTotal;
            const dash = frac * circumference;
            const gap = circumference - dash;
            const offset = -cumulative * circumference;
            cumulative += frac;
            const isActive = selected === d.key;
            const dim = selected !== null && !isActive;
            return (
              <MuiTooltip
                key={d.key + i}
                arrow
                title={`${d.label} (${d.code}) · ${d.value} day${d.value === 1 ? "" : "s"} (${(frac * 100).toFixed(1)}%)`}
              >
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={d.color}
                  strokeWidth={isActive ? stroke + 4 : stroke}
                  strokeDasharray={`${dash} ${gap}`}
                  strokeDashoffset={offset}
                  strokeLinecap="butt"
                  className="transition-all duration-300 hover:opacity-80"
                  style={{ cursor: "pointer", opacity: dim ? 0.3 : 1 }}
                  onClick={() => onSelect(isActive ? null : d.key)}
                />
              </MuiTooltip>
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-gray-800">{total}</span>
          <span className="text-[12px] uppercase tracking-wide text-gray-500">total days</span>
        </div>
      </div>
      <div className="mt-3 flex w-full max-w-xs flex-wrap justify-center gap-x-3 gap-y-1.5">
        {active.map((d) => {
          const isActive = selected === d.key;
          return (
            <button
              key={d.key + "-lg"}
              onClick={() => onSelect(isActive ? null : d.key)}
              className={`flex items-center gap-1.5 rounded-full px-2 py-0.5 transition-all ${
                isActive ? "bg-gray-100 ring-1 ring-gray-300" : "hover:bg-gray-50"
              }`}
            >
              <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: d.color }} />
              <span className="text-[12px] font-medium text-gray-600">{d.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
   Stat card
   ────────────────────────────────────────────────────────────────────────── */
const StatCard = ({ icon, label, value, color }: any) => (
  <Card
    elevation={0}
    className="border border-gray-200 bg-white"
    sx={{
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

/* ──────────────────────────────────────────────────────────────────────────
   Status pill
   ────────────────────────────────────────────────────────────────────────── */
function StatusPill({ status }: { status: string }) {
  const theme = useTheme();
  const color =
    status === "APPROVED" ? theme.palette.success.main
    : status === "PENDING" ? theme.palette.warning.main
    : status === "REJECTED" ? theme.palette.error.main
    : status === "WITHDRAWN" ? theme.palette.grey[500]
    : status === "CLARIFICATION_REQUESTED" ? theme.palette.secondary.main
    : theme.palette.info.main;
  const meta = getLeaveStatusMeta(status);
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold"
      style={{ color, backgroundColor: alpha(color, 0.1) }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      {meta?.label ?? status}
    </span>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
   Request detail card (expandable)
   ────────────────────────────────────────────────────────────────────────── */
function RequestCard({ request }: { request: ApiLeaveRequest }) {
  const [expanded, setExpanded] = useState(false);
  // const theme = useTheme();

  const totalCalcDays =
    request.dates?.reduce((s, d) => s + d.calculatedLeaveDays, 0) ?? 0;

  const initials = request.employeeName
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");

  const isSingleDay = request.fromDate === request.toDate;

  return (
    <div
      className={`overflow-hidden rounded-xl border border-gray-200 bg-head transition-all duration-200 `}
    >
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        {/* Avatar */}
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-[12px] font-bold text-white shadow-sm">
          {initials}
        </div>

        {/* Identity + summary */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-[12px] text-gray-800">
              {request.employeeName}
            </span>
            <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-500">
              ({request.employeeCode})
            </span>
            <span className="text-[12px] text-gray-400">
              {request.departmentName}
            </span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-gray-500">
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-600">
              {request.leaveTypeCode}
            </span>
            <span className="font-medium text-gray-700">
              {request.leaveTypeName}
            </span>
            <span className="text-gray-500">|</span>
            <div className="flex items-center gap-1">
              <CalendarMonthIcon className="!w-4"/>
              <div>{isSingleDay
                ? fmtDate(request.fromDate)
                : `${fmtDate(request.fromDate)} → ${fmtDate(request.toDate)}`}</div>
            </div>
            <span className="text-gray-500">|</span>
            <span className="font-semibold text-gray-700">
              {request.totalDays} day{request.totalDays === 1 ? "" : "s"}
            </span>
          </div>
        </div>

        {/* Right: request no + status + chevron */}
        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden text-[10px] text-gray-400 md:inline">
            {request.requestNumber}
          </span>
          <StatusPill status={request.currentStatus} />
          <span
            className={`text-gray-400 transition-transform duration-200 ${
              expanded ? "rotate-180" : ""
            }`}
          >
            ▾
          </span>
        </div>
      </button>

      {/* ── Expanded detail ────────────────────────────────────────────── */}
      {expanded && (
        <div className="border-t border-gray-200 bg-gray-50 px-4 py-4">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.1fr_1fr]">
            {/* ── LEFT: Day breakdown ─────────────────────────────────── */}
            <section>
              <SectionTitle icon={<CalendarMonthIcon sx={{ fontSize: 14 }} />}>
                Day Breakdown
              </SectionTitle>

              <div className="space-y-1.5">
                {request.dates.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-3 py-2 text-[12px]"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-700">
                        {fmtDate(d.leaveDate)}
                      </span>
                      <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600">
                        {/* {sessionLabel(d.sessionType)} */}
                        {(d.sessionType)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {d.weeklyOff && (
                        <Chip
                          label="Weekly Off"
                          size="small"
                          sx={{
                            height: 16,
                            fontSize: 9,
                            bgcolor: "#f1f5f9",
                            color: "#64748b",
                          }}
                        />
                      )}
                      {d.holiday && (
                        <Chip
                          label="Holiday"
                          size="small"
                          sx={{
                            height: 16,
                            fontSize: 9,
                            bgcolor: "#fef3c7",
                            color: "#b45309",
                          }}
                        />
                      )}
                      <span
                        className={`min-w-[32px] rounded px-1.5 py-0.5 text-right font-bold ${
                          d.calculatedLeaveDays > 0
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-gray-50 text-gray-400"
                        }`}
                      >
                        {d.calculatedLeaveDays} d
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-2 flex items-center justify-between rounded-lg bg-indigo-50 px-3 py-2 text-[12px]">
                <span className="font-medium text-indigo-700">
                  Total calculated
                </span>
                <span className="font-bold text-indigo-700">
                  {totalCalcDays} day{totalCalcDays === 1 ? "" : "s"}
                </span>
              </div>
            </section>

            {/* ── RIGHT: Details + Timeline ───────────────────────────── */}
            <section className="space-y-4">
              {/* Details grid */}
              <div>
                <SectionTitle>Request Details</SectionTitle>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[12px]">
                  <dt className="text-gray-500">Reason</dt>
                  <dd
                    className="text-right font-medium text-gray-700"
                    title={request.appliedReason || "—"}
                  >
                    {request.appliedReason || "—"}
                  </dd>

                  <dt className="text-gray-500">Payroll</dt>
                  <dd className="text-right">
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[12px] font-semibold ${
                        request.lop
                          ? "bg-red-50 text-red-600"
                          : "bg-green-50 text-green-700"
                      }`}
                    >
                      {request.payrollTreatment}
                      {request.lop && " · LOP"}
                    </span>
                  </dd>

                  <dt className="text-gray-500">Submitted</dt>
                  <dd className="text-right font-medium text-gray-700">
                    {formatDateTime(request.submittedAt)}
                  </dd>

                  {request.approvedAt && (
                    <>
                      <dt className="text-gray-500">Approved</dt>
                      <dd className="text-right font-medium text-gray-700">
                        {formatDateTime(request.approvedAt)}
                      </dd>
                    </>
                  )}

                  {request.approvedByName && (
                    <>
                      <dt className="text-gray-500">Approved by</dt>
                      <dd className="text-right font-medium text-gray-700">
                        {request.approvedByName}
                      </dd>
                    </>
                  )}
                </dl>
              </div>

              {/* Approval timeline */}
              <div>
                <SectionTitle>Approval Trail</SectionTitle>
                <ol className="relative ml-1.5 border-l-2 border-gray-200 pl-4">
                  {request.approvals.map((a) => {
                    const { color, bg } = approvalTone(a.actionTaken);
                    return (
                      <li key={a.id} className="relative pb-3 last:pb-0">
                        {/* dot */}
                        <span
                          className="absolute -left-[21px] top-0.5 flex h-3 w-3 items-center justify-center rounded-full ring-2 ring-white"
                          style={{ backgroundColor: color }}
                        />
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px]">
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                            style={{ color, backgroundColor: bg }}
                          >
                            {a.actionTaken.replace(/_/g, " ")}
                          </span>
                          {a.approverName && (
                            <span className="font-medium text-gray-700">
                              {a.approverName}
                            </span>
                          )}
                          <span className="text-[12px] text-gray-400">
                            {formatDateTime(a.actionAt)}
                          </span>
                        </div>
                        {a.actionComments && (
                          <div className="mt-1 rounded-md border border-gray-200 bg-white px-2 py-1 text-[12px] italic text-gray-600">
                            “{a.actionComments}”
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Small helpers ──────────────────────────────────────────────────────── */

function SectionTitle({
  children,
  icon,
}: {
  children: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-gray-500">
      {icon}
      {children}
    </div>
  );
}

function approvalTone(action: string) {
  switch (action) {
    case "APPROVED":
      return { color: "#16a34a", bg: "#dcfce7" };
    case "SUBMITTED":
    case "RESUBMITTED":
      return { color: "#4f46e5", bg: "#e0e7ff" };
    case "CLARIFICATION_REQUESTED":
      return { color: "#d97706", bg: "#fef3c7" };
    case "WITHDRAWN":
      return { color: "#6b7280", bg: "#f3f4f6" };
    case "REJECTED":
      return { color: "#dc2626", bg: "#fee2e2" };
    default:
      return { color: "#0284c7", bg: "#e0f2fe" };
  }
}

// function Row({ label, value }: { label: string; value: string }) {
//   return (
//     <div className="flex justify-between gap-2">
//       <dt className="text-gray-500">{label}</dt>
//       <dd className="max-w-[60%] text-right font-medium text-gray-700" title={value}>{value}</dd>
//     </div>
//   );
// }

/* ──────────────────────────────────────────────────────────────────────────
   Main page
   ────────────────────────────────────────────────────────────────────────── */
export default function TeamSummaryPage() {
  const theme = useTheme();
  const { session } = useAuth();
  const { showSnackbar, showSpinner, hideSpinner } = useUI();
  const [requests, setRequests] = useState<ApiLeaveRequest[]>([]);
  const [_leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const currentManagerEmployeeId = resolveEmployeeIdFromSession(session);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setLoading(true);
      showSpinner();
      try {
        const [requestResponse, typeResponse]: any = await Promise.all([
          leaveService.getMyManagerLeaveApprovals({ page: 0, size: 100, sort: "createdAt,DESC" }),
          leaveService.getLeaveTypes({ page: 0, size: 50, sort: "name,ASC" }),
        ]);
        if (isMounted) {
          setRequests(requestResponse.data?.content ?? []);
          setLeaveTypes(typeResponse.data ?? typeResponse.data?.content ?? []);
        }
      } catch (err: any) {
        if (isMounted) showSnackbar(err?.message || "Failed to load team summary", "error");
      } finally {
        if (isMounted) { hideSpinner(); setLoading(false); }
      }
    };
    load();
    return () => { isMounted = false; };
  }, [currentManagerEmployeeId]);

  /* ── Statistics ───────────────────────────────────────────────────────── */
  const totalRequests = requests.length;
  const totalDays = useMemo(
    () => requests.reduce((t, r) => t + (r.totalDays ?? 0), 0),
    [requests],
  );
  const pendingRequests = requests.filter((r) => r.currentStatus === "PENDING").length;
  const approvedRequests = requests.filter((r) => r.currentStatus === "APPROVED").length;

  const statusCounts = useMemo(() => {
    const m = new Map<string, number>();
    requests.forEach((r) => {
      if (r.currentStatus) m.set(r.currentStatus, (m.get(r.currentStatus) ?? 0) + 1);
    });
    return m;
  }, [requests]);

  /* ── Leave-type aggregation keyed by leaveTypeId ──────────────────────── */
  const leaveTypeAgg = useMemo(() => {
    const m = new Map<string, { name: string; code: string; count: number; days: number }>();
    requests.forEach((r) => {
      const cur = m.get(r.leaveTypeId) ?? {
        name: r.leaveTypeName ?? "Unknown",
        code: r.leaveTypeCode ?? "N/A",
        count: 0,
        days: 0,
      };
      cur.count += 1;
      cur.days += r.totalDays ?? 0;
      m.set(r.leaveTypeId, cur);
    });
    return m;
  }, [requests]);

  const chartData = useMemo(() => {
    return Array.from(leaveTypeAgg.entries())
      .sort((a, b) => b[1].days - a[1].days)
      .map(([key, v], i) => ({
        key,
        label: v.name,
        code: v.code,
        count: v.count,
        days: v.days,
        value: v.days,
        color: colorAt(i),
      }));
  }, [leaveTypeAgg]);

  const countChartData = useMemo(() => chartData.map((d) => ({ ...d, value: d.count })), [chartData]);
  const daysChartData = useMemo(() => chartData.map((d) => ({ ...d, value: d.days })), [chartData]);

  /* ── Filtered request list (driven by chart selection) ────────────────── */
  const filteredRequests = useMemo(() => {
    if (!selectedType) return requests;
    return requests.filter((r) => r.leaveTypeId === selectedType);
  }, [requests, selectedType]);

  const selectedMeta = selectedType ? leaveTypeAgg.get(selectedType) : null;

  /* ── Status helpers ───────────────────────────────────────────────────── */
  const getStatusColor = (status?: string) => {
    switch (status) {
      case "PENDING": return theme.palette.warning.main;
      case "APPROVED": return theme.palette.success.main;
      case "REJECTED": return theme.palette.error.main;
      case "DRAFT": return theme.palette.grey[500];
      case "WITHDRAWN": return theme.palette.grey[500];
      case "CLARIFICATION_REQUESTED": return theme.palette.secondary.main;
      default: return theme.palette.info.main;
    }
  };
  const getStatusBgColor = (status?: string) => alpha(getStatusColor(status), 0.08);

  /* ── Render ───────────────────────────────────────────────────────────── */
  return (
    <LeavePageShell
      group="manager"
      title="Team Summary"
      subtitle="Leave counts and day totals across your team"
    >
      <div className="space-y-2">
        {/* Stats cards */}
        <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={<PeopleIcon />} label="Total Leave Requests" value={totalRequests} color={theme.palette.secondary.main} />
          <StatCard icon={<TrendingUpIcon />} label="Total Requested Days" value={totalDays} color={theme.palette.info.main} />
          <StatCard icon={<PendingIcon />} label="Pending" value={pendingRequests} color={theme.palette.warning.main} />
          <StatCard icon={<CheckCircleIcon />} label="Approved" value={approvedRequests} color={theme.palette.success.main} />
        </div>

        {/* Status distribution */}
        <div className="mb-8">
          <div className="mb-4 flex items-center gap-3">
            <div className="h-6 w-1 rounded-full bg-primary" />
            <div>
              <span className="text-[12px] font-semibold text-gray-700">Status Distribution</span>
              <span className="ml-2 text-[12px] font-medium text-gray-400">{requests.length} total requests</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
            {Array.from(statusCounts.entries()).map(([status, count]) => {
              const meta = getLeaveStatusMeta(status);
              const pct = totalRequests > 0 ? (count / totalRequests) * 100 : 0;
              return (
                <div
                  key={status}
                  className="group relative rounded-2xl border p-4 transition-all duration-200 hover:shadow-md"
                  style={{ borderColor: alpha(getStatusColor(status), 0.15), backgroundColor: getStatusBgColor(status) }}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-2 rounded-full" style={{ backgroundColor: getStatusColor(status) }} />
                      <span className="text-[12px] font-medium text-gray-600">{meta?.label ?? status}</span>
                    </div>
                    <span className="text-[12px] font-bold" style={{ color: getStatusColor(status) }}>{count}</span>
                  </div>
                  <LinearProgress
                    variant="determinate"
                    value={pct}
                    sx={{
                      height: 4, borderRadius: 2,
                      backgroundColor: alpha(getStatusColor(status), 0.1),
                      "& .MuiLinearProgress-bar": { backgroundColor: getStatusColor(status), borderRadius: 2 },
                    }}
                  />
                  <div className="mt-1.5 text-[10px] font-medium text-gray-400">{pct.toFixed(1)}%</div>
                </div>
              );
            })}
            {!loading && statusCounts.size === 0 && (
              <div className="col-span-full">
                <DataState compact type="empty" title="No team leave requests found." />
              </div>
            )}
          </div>
        </div>

        {/* ── Leave Type Distribution + interactive filter ───────────────── */}
        <div className="!mb-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-6 w-1 rounded-full bg-primary" />
              <div>
                <span className="text-[12px] font-semibold text-gray-700">Leave Type Distribution</span>
                <span className="ml-2 text-[12px] font-medium text-gray-400">
                  {chartData.length} active type{chartData.length === 1 ? "" : "s"} · click to filter
                </span>
              </div>
            </div>
            {selectedType && (
              <button
                onClick={() => setSelectedType(null)}
                className="flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-[12px] font-medium text-gray-600 transition-colors hover:bg-gray-200"
              >
                <CloseIcon sx={{ fontSize: 12 }} /> Clear filter
              </button>
            )}
          </div>

          {loading ? (
            <Card variant="outlined" sx={{ borderRadius: 2 }}>
              <CardContent><DataState compact type="loading" title="Loading team summary..." /></CardContent>
            </Card>
          ) : chartData.length === 0 ? (
            <Card variant="outlined" sx={{ borderRadius: 2 }}>
              <CardContent><DataState compact type="empty" title="No leave requests found." /></CardContent>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.5fr_1fr]">
                <Card variant="outlined" sx={{ borderRadius: 2 }} className="border-gray-200 bg-white">
                  <CardContent>
                    <div className="mb-4 flex items-center gap-2">
                      <EventNoteIcon sx={{ fontSize: 16, color: theme.palette.primary.main }} />
                      <span className="text-[12px] font-semibold text-gray-700">Requests & Days by Leave Type</span>
                    </div>
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                      <LeaveTypeBarChart data={countChartData} metric="count" title="Requests" unit="requests" selected={selectedType} onSelect={setSelectedType} />
                      <LeaveTypeBarChart data={daysChartData} metric="days" title="Total Days" unit="days" selected={selectedType} onSelect={setSelectedType} />
                    </div>
                  </CardContent>
                </Card>

                <Card variant="outlined" sx={{ borderRadius: 2 }} className="border-gray-200 bg-white">
                  <CardContent>
                    <div className="mb-3 text-[12px] font-semibold text-gray-700">Day Share by Leave Type</div>
                    <LeaveTypeDonut data={daysChartData} total={totalDays} selected={selectedType} onSelect={setSelectedType} />
                  </CardContent>
                </Card>
              </div>

              {/* ── Filtered request list ───────────────────────────────── */}
              <div className="mt-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="h-5 w-1 rounded-full bg-primary" />
                    <span className="text-[12px] font-semibold text-gray-700">
                      {selectedMeta ? `${selectedMeta.name} Requests` : "All Leave Requests"}
                    </span>
                    <span className="text-[12px] font-medium text-gray-400">
                      {filteredRequests.length} request{filteredRequests.length === 1 ? "" : "s"}
                      {selectedMeta && ` · ${selectedMeta.days} day${selectedMeta.days === 1 ? "" : "s"}`}
                    </span>
                  </div>
                </div>

                {filteredRequests.length === 0 ? (
                  <Card variant="outlined" sx={{ borderRadius: 2 }}>
                    <CardContent>
                      <DataState compact type="empty" title="No requests for this leave type." />
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-2">
                    {filteredRequests.map((r) => (
                      <RequestCard key={r.id} request={r} />
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </LeavePageShell>
  );
}