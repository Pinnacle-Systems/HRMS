import { useEffect, useMemo, useState } from "react";
import {
  alpha,
  useTheme,
  Card,
  CardContent,
  LinearProgress,
  Tooltip as MuiTooltip,
} from "@mui/material";
import { useAuth } from "../../../auth/authContext";
import { resolveEmployeeIdFromSession } from "../../../auth/sessionIdentity";
import DataState from "../../../components/DataState";
import { useUI } from "../../../context/Snackbar";
import { leaveService } from "../../../services/modules/leave";
import type {
  LeaveRequest,
  LeaveType,
} from "../../../services/modules/leaveTypes";
import LeavePageShell from "../components/LeavePageShell";
import { getLeaveStatusMeta } from "../leaveStatusMeta";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import EventNoteIcon from "@mui/icons-material/EventNote";

// ── Colour palette for leave types (cycles if more types exist) ──────────────
const CHART_COLORS = [
  "#6366f1", // indigo
  "#22c55e", // green
  "#f59e0b", // amber
  "#ef4444", // red
  "#06b6d4", // cyan
  "#a855f7", // violet
  "#ec4899", // pink
  "#84cc16", // lime
  "#f97316", // orange
  "#14b8a6", // teal
];

function colorAt(index: number) {
  return CHART_COLORS[index % CHART_COLORS.length];
}

// ── Horizontal bar chart (pure CSS) ──────────────────────────────────────────
function LeaveTypeBarChart({
  data,
  metric,
  title,
  unit,
}: {
  data: { label: string; code: string; value: number; color: string }[];
  metric: "count" | "days";
  title: string;
  unit: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (data.length === 0) {
    return (
      <DataState compact type="empty" title="No leave requests found." />
    );
  }
  return (
    <div className="space-y-2.5">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
          {title}
        </span>
        <span className="text-[10px] text-gray-400">{unit}</span>
      </div>
      {data.map((d) => {
        const pct = (d.value / max) * 100;
        return (
          <MuiTooltip
            key={d.code + d.label}
            arrow
            title={`${d.label} (${d.code}) · ${d.value} ${unit}`}
          >
            <div className="group">
              <div className="mb-1 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="inline-block h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: d.color }}
                  />
                  <span className="truncate text-[11px] font-medium text-gray-700">
                    {d.label}
                  </span>
                  <span className="shrink-0 text-[10px] text-gray-400">
                    ({d.code})
                  </span>
                </div>
                <span
                  className="shrink-0 text-[11px] font-bold"
                  style={{ color: d.color }}
                >
                  {d.value}
                  {metric === "count" ? "" : ""}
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

// ── Donut chart (pure SVG) ───────────────────────────────────────────────────
function LeaveTypeDonut({
  data,
  total,
}: {
  data: { label: string; code: string; value: number; color: string }[];
  total: number;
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
          {/* Track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#f1f5f9"
            strokeWidth={stroke}
          />
          {active.map((d, i) => {
            const frac = d.value / safeTotal;
            const dash = frac * circumference;
            const gap = circumference - dash;
            const offset = -cumulative * circumference;
            cumulative += frac;
            return (
              <MuiTooltip
                key={d.code + i}
                arrow
                title={`${d.label} (${d.code}) · ${d.value} day${
                  d.value === 1 ? "" : "s"
                } (${(frac * 100).toFixed(1)}%)`}
              >
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={d.color}
                  strokeWidth={stroke}
                  strokeDasharray={`${dash} ${gap}`}
                  strokeDashoffset={offset}
                  strokeLinecap="butt"
                  className="transition-all duration-300 hover:opacity-80"
                  style={{ cursor: "pointer" }}
                />
              </MuiTooltip>
            );
          })}
        </svg>
        {/* Centre label */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-gray-800">{total}</span>
          <span className="text-[10px] uppercase tracking-wide text-gray-500">
            total days
          </span>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-3 flex w-full max-w-xs flex-wrap justify-center gap-x-3 gap-y-1.5">
        {active.map((d) => (
          <div key={d.code + "-lg"} className="flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: d.color }}
            />
            <span className="text-[10px] font-medium text-gray-600">
              {d.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Stat card (unchanged) ────────────────────────────────────────────────────
const StatCard = ({
  icon,
  label,
  value,
  color,
  // theme,
  trend,
}: any) => (
  <Card
    elevation={0}
    className="border border-gray-200 bg-white-50"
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
    <CardContent sx={{ px: 3, py: 2 }}>
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <div className="text-[12px] text-gray-800">{label}</div>
          <div className="mt-1 text-xl font-bold text-gray-800">
            {value ?? 0}
          </div>
          {trend && (
            <div
              className={`mt-1 text-[10px] font-medium ${
                trend > 0 ? "text-green-500" : "text-red-400"
              }`}
            >
              {trend > 0 ? "↑" : "↓"} {Math.abs(trend)}% from last month
            </div>
          )}
        </div>
        <div
          className="flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm"
          style={{
            background: `linear-gradient(135deg, ${color}20 0%, ${color}10 100%)`,
          }}
        >
          <span style={{ color, fontSize: 24 }}>{icon}</span>
        </div>
      </div>
    </CardContent>
  </Card>
);

// ── Main page ────────────────────────────────────────────────────────────────
export default function TeamSummaryPage() {
  const theme = useTheme();
  const { session } = useAuth();
  const { showSnackbar, showSpinner, hideSpinner } = useUI();
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [loading, setLoading] = useState(true);
  const currentManagerEmployeeId = resolveEmployeeIdFromSession(session);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setLoading(true);
      showSpinner();
      try {
        const [requestResponse, typeResponse]: any = await Promise.all([
          leaveService.getMyManagerLeaveApprovals(
            { page: 0, size: 100, sort: "createdAt,DESC" },
          ),
          leaveService.getLeaveTypes({ page: 0, size: 50, sort: "name,ASC" }),
        ]);
        if (isMounted) {
          setRequests(requestResponse.data?.content ?? []);
          setLeaveTypes(typeResponse.data ?? typeResponse.data?.content ?? []);
        }
      } catch (err: any) {
        if (isMounted) {
          showSnackbar(err?.message || "Failed to load team summary", "error");
        }
      } finally {
        if (isMounted) {
          hideSpinner();
          setLoading(false);
        }
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [currentManagerEmployeeId]);

  // ── Statistics ─────────────────────────────────────────────────────────────
  const totalRequests = requests?.length ?? 0;
  const totalDays =
    requests?.reduce((total, req) => total + (req?.days ?? 0), 0) ?? 0;
  const pendingRequests =
    requests?.filter((req) => req?.status === "PENDING").length ?? 0;
  const approvedRequests =
    requests?.filter((req) => req?.status === "APPROVED").length ?? 0;

  const statusCounts = useMemo(() => {
    const counts = new Map<string, number>();
    if (requests && Array.isArray(requests)) {
      requests.forEach((request) => {
        if (request?.status) {
          counts.set(request.status, (counts.get(request.status) ?? 0) + 1);
        }
      });
    }
    return counts;
  }, [requests]);

  const leaveTypeCounts = useMemo(() => {
    if (!leaveTypes || !Array.isArray(leaveTypes)) return [];
    return leaveTypes.map((leaveType) => ({
      leaveType,
      count:
        requests?.filter((request) => request?.leaveTypeId === leaveType?.id)
          .length ?? 0,
      days:
        requests
          ?.filter((request) => request?.leaveTypeId === leaveType?.id)
          .reduce((total, request) => total + (request?.days ?? 0), 0) ?? 0,
    }));
  }, [requests, leaveTypes]);

  // Chart-ready data (only active types, sorted by days desc)
  const chartData = useMemo(() => {
    return leaveTypeCounts
      .filter(({ count, days }) => count > 0 || days > 0)
      .sort((a, b) => b.days - a.days)
      .map(({ leaveType, count, days }, i) => ({
        label: leaveType?.name ?? "Unknown",
        code: leaveType?.code ?? "N/A",
        count,
        days,
        value: days,
        color: colorAt(i),
      }));
  }, [leaveTypeCounts]);

  const countChartData = useMemo(
    () => chartData.map((d) => ({ ...d, value: d.count })),
    [chartData],
  );

  const daysChartData = useMemo(
    () => chartData.map((d) => ({ ...d, value: d.days })),
    [chartData],
  );

  // ── Status helpers ─────────────────────────────────────────────────────────
  const getStatusColor = (status?: string) => {
    switch (status) {
      case "PENDING": return theme.palette.warning.main;
      case "APPROVED": return theme.palette.success.main;
      case "REJECTED": return theme.palette.error.main;
      case "DRAFT": return theme.palette.grey[500];
      case "CLARIFICATION_REQUESTED": return theme.palette.secondary.main;
      default: return theme.palette.info.main;
    }
  };

  const getStatusBgColor = (status?: string) => {
    switch (status) {
      case "PENDING": return alpha(theme.palette.warning.main, 0.08);
      case "APPROVED": return alpha(theme.palette.success.main, 0.08);
      case "REJECTED": return alpha(theme.palette.error.main, 0.08);
      case "DRAFT": return alpha(theme.palette.grey[500], 0.08);
      case "CLARIFICATION_REQUESTED": return alpha(theme.palette.secondary.main, 0.08);
      default: return alpha(theme.palette.info.main, 0.08);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <LeavePageShell
      group="manager"
      title="Team Summary"
      subtitle="Leave counts and day totals across your team"
    >
      <div className="space-y-4">
        {/* Stats cards */}
        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard
            theme={theme}
            icon={<PeopleIcon />}
            label="Total Leave Requests"
            value={totalRequests}
            color={theme.palette.secondary.main}
          />
          <StatCard
            theme={theme}
            icon={<TrendingUpIcon />}
            label="Total Requested Days"
            value={totalDays}
            color={theme.palette.info.main}
          />
          <StatCard
            theme={theme}
            icon={<PendingIcon />}
            label="Pending"
            value={pendingRequests}
            color={theme.palette.warning.main}
          />
          <StatCard
            theme={theme}
            icon={<CheckCircleIcon />}
            label="Approved"
            value={approvedRequests}
            color={theme.palette.success.main}
          />
        </div>

        {/* Status distribution (unchanged) */}
        <div className="mb-8">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-6 w-1 rounded-full bg-primary" />
              <div>
                <span className="text-[13px] font-semibold text-gray-700">
                  Status Distribution
                </span>
                <span className="ml-2 text-[10px] font-medium text-gray-400">
                  {requests?.length ?? 0} total requests
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
            {Array.from(statusCounts.entries()).map(([status, count]) => {
              const meta = getLeaveStatusMeta(status);
              const percentage =
                totalRequests > 0 ? (count / totalRequests) * 100 : 0;
              return (
                <div
                  key={status}
                  className="group relative rounded-2xl border p-4 transition-all duration-200 hover:shadow-md"
                  style={{
                    borderColor: alpha(getStatusColor(status), 0.15),
                    backgroundColor: getStatusBgColor(status),
                  }}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: getStatusColor(status) }}
                      />
                      <span className="text-[11px] font-medium text-gray-600">
                        {meta?.label ?? status}
                      </span>
                    </div>
                    <span
                      className="text-[12px] font-bold"
                      style={{ color: getStatusColor(status) }}
                    >
                      {count}
                    </span>
                  </div>
                  <LinearProgress
                    variant="determinate"
                    value={percentage}
                    sx={{
                      height: 4,
                      borderRadius: 2,
                      backgroundColor: alpha(getStatusColor(status), 0.1),
                      "& .MuiLinearProgress-bar": {
                        backgroundColor: getStatusColor(status),
                        borderRadius: 2,
                      },
                    }}
                  />
                  <div className="mt-1.5 text-[9px] font-medium text-gray-400">
                    {percentage.toFixed(1)}%
                  </div>
                </div>
              );
            })}
            {!loading && statusCounts.size === 0 && (
              <div className="col-span-full">
                <DataState
                  compact
                  type="empty"
                  title="No team leave requests found."
                />
              </div>
            )}
          </div>
        </div>

        {/* ── Leave Type Distribution — CHARTS (replaces table) ─────────── */}
        <div className="!mb-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-6 w-1 rounded-full bg-primary" />
              <div>
                <span className="text-[13px] font-semibold text-gray-700">
                  Leave Type Distribution
                </span>
                <span className="ml-2 text-[10px] font-medium text-gray-400">
                  {chartData.length} active type
                  {chartData.length === 1 ? "" : "s"}
                </span>
              </div>
            </div>
          </div>

          {loading ? (
            <Card variant="outlined" sx={{ borderRadius: 2 }}>
              <CardContent>
                <DataState
                  compact
                  type="loading"
                  title="Loading team summary..."
                />
              </CardContent>
            </Card>
          ) : chartData.length === 0 ? (
            <Card variant="outlined" sx={{ borderRadius: 2 }} >
              <CardContent>
                <DataState
                  compact
                  type="empty"
                  title="No leave requests found."
                />
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.5fr_1fr]">
              {/* Left: bar charts (requests + days) */}
              <Card variant="outlined" sx={{ borderRadius: 2 }} className="bg-white border-gray-200">
                <CardContent>
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <EventNoteIcon
                        sx={{ fontSize: 16, color: theme.palette.primary.main }}
                      />
                      <span className="text-[12px] font-semibold text-gray-700">
                        Requests & Days by Leave Type
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <LeaveTypeBarChart
                      data={countChartData}
                      metric="count"
                      title="Requests"
                      unit="requests"
                    />
                    <LeaveTypeBarChart
                      data={daysChartData}
                      metric="days"
                      title="Total Days"
                      unit="days"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Right: donut chart (day share) */}
              <Card variant="outlined" sx={{ borderRadius: 2 }} className="bg-white border-gray-200">
                <CardContent>
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-gray-700">
                      Day Share by Leave Type
                    </span>
                  </div>
                  <LeaveTypeDonut
                    data={daysChartData}
                    total={totalDays}
                  />
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    </LeavePageShell>
  );
}