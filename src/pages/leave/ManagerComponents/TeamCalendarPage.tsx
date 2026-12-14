import { useEffect, useState, useCallback, useMemo } from "react";
import {
  Chip,
  IconButton,
  Dialog,
  DialogContent,
  DialogActions,
  Button,
  Card,
  CardContent,
} from "@mui/material";
import {
  CloseOutlined,
  ChevronLeft,
  ChevronRight,
  PeopleAltOutlined,
  AssignmentOutlined,
  GroupOutlined,
  EventAvailableOutlined,
  HourglassEmptyOutlined,
  CheckCircleOutlined,
  CancelOutlined,
  WarningAmberOutlined,
} from "@mui/icons-material";
import DataState from "../../../components/DataState";
import { useUI } from "../../../context/Snackbar";
import LeavePageShell from "../components/LeavePageShell";
// import { formatDate } from "../leaveFormatters";
import dayjs, { type Dayjs } from "dayjs";
import type { TeamCalendarLeaveRequest } from "../../../services/modules/leaveTypes";
import { leaveService } from "../../../services";

// ── Status palette ────────────────────────────────────────────────────────────
const STATUS_STYLES: Record<
  string,
  { bg: string; fg: string; dot: string; label: string }
> = {
  APPROVED: { bg: "#dcfce7", fg: "#166534", dot: "#16a34a", label: "Approved" },
  PENDING: { bg: "#fef3c7", fg: "#92400e", dot: "#d97706", label: "Pending" },
  REJECTED: { bg: "#fee2e2", fg: "#991b1b", dot: "#dc2626", label: "Rejected" },
};
const FALLBACK_STATUS = {
  bg: "#e0e7ff",
  fg: "#3730a3",
  dot: "#6366f1",
  label: "Unknown",
};

const WEEK_DAYS = ["S", "M", "T", "W", "T", "F", "S"];

// ── Stat card (compact pill) ─────────────────────────────────────────────────
type StatTone =
  | "blue"
  | "violet"
  | "green"
  | "amber"
  | "emerald"
  | "rose"
  | "orange";

const TONE_MAP: Record<StatTone, { grad: string; ring: string; text: string; icon: string }> = {
  blue: { grad: "linear-gradient(135deg,#eff6ff,#dbeafe)", ring: "#bfdbfe", text: "#1d4ed8", icon: "#3b82f6" },
  violet: { grad: "linear-gradient(135deg,#f5f3ff,#ede9fe)", ring: "#ddd6fe", text: "#6d28d9", icon: "#8b5cf6" },
  green: { grad: "linear-gradient(135deg,#f0fdf4,#dcfce7)", ring: "#bbf7d0", text: "#15803d", icon: "#22c55e" },
  amber: { grad: "linear-gradient(135deg,#fffbeb,#fef3c7)", ring: "#fde68a", text: "#b45309", icon: "#f59e0b" },
  emerald: { grad: "linear-gradient(135deg,#ecfdf5,#d1fae5)", ring: "#a7f3d0", text: "#047857", icon: "#10b981" },
  rose: { grad: "linear-gradient(135deg,#fef2f2,#fee2e2)", ring: "#fecaca", text: "#b91c1c", icon: "#ef4444" },
  orange: { grad: "linear-gradient(135deg,#fff7ed,#ffedd5)", ring: "#fed7aa", text: "#c2410c", icon: "#f97316" },
};

function StatPill({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: number;
  tone: StatTone;
  icon: React.ReactNode;
}) {
  const t = TONE_MAP[tone];
  return (
    <div
      className="flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-1.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm"
      style={{ background: t.grad, borderColor: t.ring }}
    >
      <span className="shrink-0" style={{ color: t.icon }}>
        {icon}
      </span>
      <div className="min-w-0">
        <div
          className="!font-bold text-[12px]"
          style={{ color: t.text }}
        >
          {label}
        </div>
        <div className="text-base font-bold " style={{ color: t.text }}>
          {value}
        </div>
      </div>
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────
export default function TeamCalendarPage() {
  const { showSnackbar, showSpinner, hideSpinner } = useUI();

  const [entries, setEntries] = useState<TeamCalendarLeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [calendarMonth, setCalendarMonth] = useState(dayjs().startOf("month"));

  const [fromDate, setFromDate] = useState(dayjs().startOf("month").format("YYYY-MM-DD"));
  const [toDate, setToDate] = useState(dayjs().format("YYYY-MM-DD"));

  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<TeamCalendarLeaveRequest | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const [statistics, setStatistics] = useState({
    totalRequests: 0,
    totalEmployees: 0,
    totalDays: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    lopDays: 0,
  });

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchTeamCalendar = useCallback(
    async (startDate = fromDate, endDate = toDate) => {
      setLoading(true);
      showSpinner();
      try {
        const response: any = await leaveService.getTeamCalendar({
          fromDate: startDate,
          toDate: endDate,
        });
        const data = response?.data ?? [];
        setEntries(data);
        calculateStatistics(data);
      } catch (err: any) {
        showSnackbar(err?.message || "Team calendar is not available", "error");
        setEntries([]);
      } finally {
        setLoading(false);
        hideSpinner();
      }
    },
    [fromDate, toDate, showSnackbar, showSpinner, hideSpinner],
  );

  const calculateStatistics = (data: TeamCalendarLeaveRequest[]) => {
    const uniqueEmployees = new Set(data.map((r) => r.employeeId));
    const totalDays = data.reduce((s, r) => s + r.totalDays, 0);
    const lopDays = data.filter((r) => r.lop).reduce((s, r) => s + r.totalDays, 0);
    setStatistics({
      totalRequests: data.length,
      totalEmployees: uniqueEmployees.size,
      totalDays,
      pending: data.filter((r) => r.currentStatus === "PENDING").length,
      approved: data.filter((r) => r.currentStatus === "APPROVED").length,
      rejected: data.filter((r) => r.currentStatus === "REJECTED").length,
      lopDays,
    });
  };

  useEffect(() => {
    void fetchTeamCalendar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleMonthChange = (month: Dayjs) => {
    const next = month.startOf("month");
    const start = next.format("YYYY-MM-DD");
    const end = next.endOf("month").format("YYYY-MM-DD");
    setCalendarMonth(next);
    setFromDate(start);
    setToDate(end);
    void fetchTeamCalendar(start, end);
  };

  const openDateDetails = (date: Dayjs) => {
    const requests = getEntriesForDate(date);
    if (requests.length === 0) return;
    setSelectedDate(date.format("YYYY-MM-DD"));
    setSelectedEntry(requests[0]);
    setDetailOpen(true);
  };

  // ── Derived ────────────────────────────────────────────────────────────────
  const getEntriesForDate = useCallback(
    (date: Dayjs) =>
      entries.filter((entry) =>
        entry.dates?.some((d) => dayjs(d.leaveDate).isSame(date, "day")),
      ),
    [entries],
  );

  const calendarDates = useMemo(() => {
    const start = calendarMonth.startOf("month").startOf("week");
    const count =
      Math.ceil(
        (calendarMonth.startOf("month").day() + calendarMonth.daysInMonth()) / 7,
      ) * 7;
    return Array.from({ length: count }, (_, i) => start.add(i, "day"));
  }, [calendarMonth]);

  const selectedDateEntries = selectedDate
    ? getEntriesForDate(dayjs(selectedDate))
    : [];

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <LeavePageShell
      group="manager"
      title="Team Calendar"
      subtitle="See who is on leave across your team"
    >
      {/* ── Statistics strip (horizontal, compact) ─────────────────────── */}
      {!loading && entries.length > 0 && (
        <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          <StatPill label="Requests" value={statistics.totalRequests} tone="blue" icon={<AssignmentOutlined fontSize="small" />} />
          <StatPill label="Employees" value={statistics.totalEmployees} tone="violet" icon={<GroupOutlined fontSize="small" />} />
          <StatPill label="Days" value={statistics.totalDays} tone="green" icon={<EventAvailableOutlined fontSize="small" />} />
          <StatPill label="Pending" value={statistics.pending} tone="amber" icon={<HourglassEmptyOutlined fontSize="small" />} />
          <StatPill label="Approved" value={statistics.approved} tone="emerald" icon={<CheckCircleOutlined fontSize="small" />} />
          <StatPill label="Rejected" value={statistics.rejected} tone="rose" icon={<CancelOutlined fontSize="small" />} />
          <StatPill label="LOP" value={statistics.lopDays} tone="orange" icon={<WarningAmberOutlined fontSize="small" />} />
        </div>
      )}

      <div className="grid grid-cols-2">
        {/* ── Compact calendar (names instead of dots) ───────────────────── */}
        <Card
          variant="outlined" className="bg-white border-gray-200"
          sx={{ borderRadius: 2, overflow: "hidden" }}
        >
          <div className="h-1 w-full bg-gradient-to-r from-blue-400 via-violet-400 to-emerald-400" />

          <CardContent sx={{ p: 1.25, "&:last-child": { pb: 1.25 } }}>
            {/* Header row (compact) */}
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-0.5">
                <IconButton
                  aria-label="Previous month"
                  size="small"
                  disabled={loading}
                  onClick={() => handleMonthChange(calendarMonth.subtract(1, "month"))}
                  sx={{ p: 0.25, color: "#4338ca", "&:hover": { bgcolor: "#eef2ff" } }}
                >
                  <ChevronLeft fontSize="small" />
                </IconButton>
                <div className="min-w-28 text-center text-[13px] font-semibold text-gray-800">
                  {calendarMonth.format("MMM YYYY")}
                </div>
                <IconButton
                  aria-label="Next month"
                  size="small"
                  disabled={loading}
                  onClick={() => handleMonthChange(calendarMonth.add(1, "month"))}
                  sx={{ p: 0.25, color: "#4338ca", "&:hover": { bgcolor: "#eef2ff" } }}
                >
                  <ChevronRight fontSize="small" />
                </IconButton>
                <Button
                  size="small"
                  disabled={loading}
                  onClick={() => handleMonthChange(dayjs())}
                  sx={{
                    ml: 0.5,
                    minWidth: 0,
                    px: 1,
                    py: 0.25,
                    fontSize: 10,
                    textTransform: "none",
                    borderRadius: 999,
                    color: "#4338ca",
                    bgcolor: "#eef2ff",
                    "&:hover": { bgcolor: "#e0e7ff" },
                  }}
                >
                  Today
                </Button>
              </div>

              {/* Compact legend */}
              <div className="flex items-center gap-2 text-[10px] text-gray-600">
                {(["APPROVED", "PENDING", "REJECTED"] as const).map((s) => (
                  <div key={s} className="flex items-center gap-1">
                    <span
                      className="inline-block h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: STATUS_STYLES[s].dot }}
                    />
                    <span className="hidden sm:inline">{STATUS_STYLES[s].label}</span>
                  </div>
                ))}
              </div>
            </div>

            {loading ? (
              <DataState compact type="loading" title="Loading team calendar..." />
            ) : (
              <>
                {/* Weekday row (compact) */}
                <div className="grid grid-cols-7 border-b border-gray-200">
                  {WEEK_DAYS.map((d, i) => (
                    <div
                      key={i}
                      className={`py-1 text-center text-[10px] font-semibold uppercase tracking-wide ${i === 0 || i === 6 ? "text-rose-500" : "text-gray-500"
                        }`}
                    >
                      {d}
                    </div>
                  ))}
                </div>

                {/* Days grid — names instead of dots */}
                <div className="grid grid-cols-7">
                  {calendarDates.map((date) => {
                    const dateEntries = getEntriesForDate(date);
                    const isCurrentMonth = date.isSame(calendarMonth, "month");
                    const isToday = date.isSame(dayjs(), "day");
                    const isWeekend = date.day() === 0 || date.day() === 6;
                    const clickable = isCurrentMonth && dateEntries.length > 0;
                    const visibleEntries = dateEntries.slice(0, 2);
                    const overflow = dateEntries.length - visibleEntries.length;

                    return (
                      <button
                        key={date.format("YYYY-MM-DD")}
                        type="button"
                        disabled={!clickable}
                        onClick={() => openDateDetails(date)}
                        aria-label={`${date.format("D MMM YYYY")}${dateEntries.length ? `, ${dateEntries.length} leave` : ""
                          }`}
                        className={`relative flex min-h-[72px] flex-col border-b border-r border-gray-100 p-1 text-left transition-colors ${clickable
                          ? "cursor-pointer hover:bg-blue-50"
                          : "cursor-default"
                          } ${!isCurrentMonth ? "opacity-40" : ""}`}
                        style={{
                          backgroundColor: !isCurrentMonth
                            ? "#1adac069"
                            : isWeekend
                              ? "#f1d7d756"
                              : "var(--bg-white)",
                        }}
                      >
                        {/* Day number */}
                        <div className="mb-0.5 flex items-center justify-between">
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full text-[12px] leading-none ${isToday
                              ? "bg-gradient-to-br from-indigo-500 to-violet-600 font-semibold text-white"
                              : "text-gray-700"
                              }`}
                          >
                            {date.date()}
                          </span>
                          {dateEntries.length > 0 && (
                            <span className="text-[9px] font-semibold text-indigo-600">
                              {dateEntries.length}
                            </span>
                          )}
                        </div>

                        {/* Employee name pills */}
                        <div className="flex flex-col gap-0.5">
                          {visibleEntries.map((entry) => {
                            const colors =
                              STATUS_STYLES[entry.currentStatus] ?? FALLBACK_STATUS;
                            return (
                              <div
                                key={entry.id}
                                title={`${entry.employeeName} · ${entry.leaveTypeName || entry.leaveTypeCode
                                  }`}
                                className="truncate rounded px-1 py-0.5 text-[9px] font-medium "
                                style={{
                                  backgroundColor: colors.bg,
                                  color: colors.fg,
                                }}
                              >
                                {entry.employeeName}
                              </div>
                            );
                          })}
                          {overflow > 0 && (
                            <div className="px-1 text-[9px] font-semibold text-indigo-600">
                              +{overflow} more
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {!loading && entries.length === 0 && (
              <div className="mt-2 flex items-center gap-2 rounded bg-amber-50 p-2 text-[12px] text-amber-700">
                <PeopleAltOutlined sx={{ fontSize: 14 }} />
                No team leave found for this period.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Detail dialog (unchanged) ──────────────────────────────────── */}
      <Dialog
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        maxWidth="sm"
        fullWidth
      // PaperProps={{ sx: { borderRadius: 3, overflow: 'hidden' } }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200">
          <span className="text-[12px] text-gray-800">
            Leave Request Details
            {selectedDate ? ` · ${dayjs(selectedDate).format("DD MMM YYYY")}` : ""}
          </span>
          <IconButton size="small" onClick={() => setDetailOpen(false)}>
            <CloseOutlined fontSize="small" className="text-gray-800" />
          </IconButton>
        </div>

        <DialogContent className="!p-3">
          {selectedEntry && (
            <div className="space-y-2">
              {/* Multi-request selector */}
              {selectedDateEntries.length > 1 && (
                <div className="rounded-lg border border-indigo-200 bg-white p-2">
                  <div className="mb-1 text-[12px] font-semibold">
                    {selectedDateEntries.length} requests on this date
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {selectedDateEntries.map((entry) => (
                      <Chip
                        key={entry.id}
                        label={`${entry.employeeName} · ${entry.leaveTypeCode}`}
                        size="small"
                        clickable
                        color={entry.id === selectedEntry.id ? "primary" : "default"}
                        variant={entry.id === selectedEntry.id ? "filled" : "outlined"}
                        onClick={() => setSelectedEntry(entry)}
                        sx={{ height: 22, fontSize: 11 }}
                        className="text-gray-800"
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Employee + request header */}
              <div className="flex items-center justify-between rounded-lg p-2 border border-emerald-200">
                <div>
                  <div className="text-[12px] font-bold text-emerald-700">
                    {selectedEntry.employeeName} 
                  </div>
                  
                  <div className="text-[12px] text-emerald-600">
                    {selectedEntry.employeeCode} · {selectedEntry.departmentName}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[12px] font-medium text-gray-600">
                    #{selectedEntry.requestNumber}
                  </div>
                  <Chip
                    label={selectedEntry.currentStatus}
                    size="small"
                    color={selectedEntry.currentStatus === "APPROVED" ? "success" : "warning"}
                    sx={{ height: 20, fontSize: 10, mt: 0.5 }}
                  />
                </div>
              </div>

              {/* Summary grid: leave type, days, pay, HR */}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-amber-200 p-2">
                  <div className="text-[10px] text-amber-600">Leave Type</div>
                  <div className="text-[12px] font-semibold text-amber-800">
                    {selectedEntry.leaveTypeName} ({selectedEntry.leaveTypeCode})
                  </div>
                </div>
                <div className="rounded-lg border border-sky-200 p-2">
                  <div className="text-[10px] text-sky-600">Total Days</div>
                  <div className="text-[12px] font-semibold text-sky-800">
                    {selectedEntry.totalDays} day{selectedEntry.totalDays > 1 ? "s" : ""}
                  </div>
                </div>
                <div className="rounded-lg border border-violet-200 p-2">
                  <div className="text-[10px] text-violet-600">Pay Type</div>
                  <div className="text-[12px] font-semibold text-violet-800">
                    {selectedEntry.payrollTreatment || "Standard"}
                  </div>
                </div>
                <div className="rounded-lg border border-rose-200 p-2">
                  <div className="text-[10px] text-rose-600">HR Verified</div>
                  <div className="text-[12px] font-semibold text-rose-800">
                    {selectedEntry.hrVerified ? "✅ Yes" : "❌ No"}
                    {selectedEntry.hrVerifiedBy && (
                      <span className="block text-[10px] font-normal text-rose-500">
                        by {selectedEntry.hrVerifiedBy}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Leave dates */}
              <div className="rounded-lg bg-gray-50 border border-gray-200 p-2">
                <div className="mb-1 text-[10px] font-semibold text-gray-500">Leave Dates</div>
                <div className="flex flex-wrap gap-1">
                  {selectedEntry.dates.map((date, index) => (
                    <Chip
                      key={index}
                      label={`${dayjs(date.leaveDate).format("DD MMM")} · ${date.sessionType.replace("_", " ")}`}
                      size="small"
                      color={
                        date.holiday ? "warning" : date.weeklyOff ? "info" : "default"
                      }
                      variant="outlined"
                      className="text-gray-800"
                      sx={{ height: 20, fontSize: 10 }}
                    />
                  ))}
                </div>
              </div>

              {/* Approvals compact */}
              {selectedEntry.approvals.length > 0 && (
                <div className="rounded-lg border border-slate-200 p-2">
                  <div className="mb-1 text-[10px] font-semibold text-gray-800">Approvals</div>
                  <div className="space-y-1">
                    {selectedEntry.approvals.map((approval, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between rounded bg-white px-2 py-1 border border-slate-100"
                      >
                        <div className="min-w-0">
                          <div className="text-[12px] font-medium text-gray-800">
                            {approval.approverName || "System"}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            L{approval.approvalLevel}
                            {approval.actionComments ? ` · ${approval.actionComments}` : ""}
                          </div>
                        </div>
                        <Chip
                          label={approval.actionTaken}
                          size="small"
                          color={
                            approval.actionTaken === "APPROVED"
                              ? "success"
                              : approval.actionTaken === "REJECTED"
                                ? "error"
                                : approval.actionTaken === "SUBMITTED"
                                  ? "default"
                                  : "info"
                          }
                          sx={{ height: 18, fontSize: 9 }}
                          className="text-gray-800"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Reason */}
              {selectedEntry.appliedReason && (
                <div className="rounded-lg border border-orange-200 p-2">
                  <div className="text-[10px] font-semibold text-orange-600">Reason</div>
                  <div className="text-[12px] text-orange-800 truncate">
                    {selectedEntry.appliedReason}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>

        <DialogActions className="!border-t !border-gray-200 !p-2">
          <Button
            variant="outlined"
            size="small"
            className="!border-gray-200 !text-gray-800"
            onClick={() => setDetailOpen(false)}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </LeavePageShell>
  );
}