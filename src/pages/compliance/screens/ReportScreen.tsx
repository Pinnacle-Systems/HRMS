import { useMemo, useState } from "react";

import { useComplianceCtx } from "../ComplianceContext";
import { useToast } from "../Toast";
import { Card, Empty, PlanRibbon } from "../UI";
import { API_ENDPOINTS, apiService } from "../../../services";
import type { ReportFormat } from "../../../services/api/compliance.types";
import { complianceService } from "../../../services/modules/compliance";
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";
import { useUI } from "../../../context/Snackbar";

const R = API_ENDPOINTS.COMPLIANCE.REPORTS;

type PKind = "ym" | "y" | "none" | "date" | "ym-view";

interface ReportDef {
  key: string;
  endpoint: string;
  title: string;
  desc: string;
  params: PKind;
  base: string;
  plan?: boolean;
  group: string;
  needsPayroll?: boolean;
}

const REPORTS: ReportDef[] = [
  {
    key: "att-monthly",
    endpoint: R.SAMPLE,
    title: "Attendance Monthly",
    desc: "Attendance generation for a month — daily lines or summary per employee.",
    params: "ym-view",
    base: "monthly-attendance",
    group: "Attendance Generation",
  },
  {
    key: "att-daily",
    endpoint: R.ATTENDANCE_DAILY,
    title: "Attendance Daily",
    desc: "Shift window with tolerance next to actual punches for one day.",
    params: "date",
    base: "daily-attendance",
    group: "Attendance Generation",
  },
  // Overtime & working hours
  {
    key: "ot",
    endpoint: R.OVERTIME,
    title: "OT compliance",
    desc: "OT within / above monthly limit, total actual and paid.",
    params: "ym",
    base: "overtime",
    group: "Overtime & working hours",
  },
  {
    key: "ot-reg",
    endpoint: R.OVERTIME_REGISTER,
    title: "Overtime register",
    desc: "Each OT day with hours, day type, multiplier and amount.",
    params: "ym",
    base: "overtime-register",
    group: "Overtime & working hours",
  },
  {
    key: "exceptions",
    endpoint: R.EXCEPTIONS,
    title: "Compliance exceptions",
    desc: "Daily / weekly hours, spread-over, no rest, OT over limit.",
    params: "ym",
    base: "exceptions",
    group: "Overtime & working hours",
  },
  {
    key: "data-quality",
    endpoint: R.DATA_QUALITY,
    title: "Attendance data quality",
    desc: "Missing check-out, far punches, repeated times, manual punches.",
    params: "ym",
    base: "data-quality",
    group: "Overtime & working hours",
  },
  {
    key: "roster-check",
    endpoint: R.ROSTER_CHECK,
    title: "Planned roster & swaps",
    desc: "Planned roster and pending swaps checked against rule pack.",
    params: "ym",
    base: "roster-check",
    plan: true,
    group: "Overtime & working hours",
  },
  {
    key: "shift-plan",
    endpoint: R.SHIFT_ROSTER_PLAN,
    title: "Shift roster plan",
    desc: "Planned shifts kept apart from the time card.",
    params: "ym",
    base: "shift-plan",
    plan: true,
    group: "Overtime & working hours",
  },
  // PF / ESI
  {
    key: "pfesi",
    endpoint: R.PF_ESI_APPLICABILITY,
    title: "PF / ESI applicability",
    desc: "Flags vs wage ceilings, deductions, decisions on record.",
    params: "ym",
    base: "pf-esi-applicability",
    group: "PF / ESI & payment",
    needsPayroll: true,
  },
  {
    key: "cash",
    endpoint: R.CASH_REGISTER,
    title: "Cash register",
    desc: "Cash-paid employees with receipt / signature columns.",
    params: "ym",
    base: "cash-register",
    group: "PF / ESI & payment",
    needsPayroll: true,
  },
  // Wages & deductions
  {
    key: "min-wage",
    endpoint: R.MINIMUM_WAGE_CHECK,
    title: "Minimum wage check",
    desc: "Monthly wages vs state minimum wage table.",
    params: "ym",
    base: "min-wage",
    group: "Wages & deductions",
    needsPayroll: true,
  },
  {
    key: "ded-cap",
    endpoint: R.DEDUCTION_CAP,
    title: "Deduction cap breaches",
    desc: "Total deductions exceeding the legal share of wages.",
    params: "ym",
    base: "deduction-cap",
    group: "Wages & deductions",
    needsPayroll: true,
  },
  {
    key: "equal-pay",
    endpoint: R.EQUAL_PAY,
    title: "Equal pay",
    desc: "Average pay of men vs women in the same designation.",
    params: "ym",
    base: "equal-pay",
    group: "Wages & deductions",
    needsPayroll: true,
  },
  {
    key: "ded-reg",
    endpoint: R.DEDUCTIONS_REGISTER,
    title: "Deductions register",
    desc: "Fines, advances and other deductions for the month.",
    params: "ym",
    base: "deductions",
    group: "Wages & deductions",
    needsPayroll: true,
  },
  {
    key: "gratuity",
    endpoint: R.GRATUITY,
    title: "Gratuity liability",
    desc: "Gratuity liability at month end.",
    params: "ym",
    base: "gratuity",
    group: "Wages & deductions",
    needsPayroll: true,
  },
  // Registers & annual
  {
    key: "workers",
    endpoint: R.WORKERS_REGISTER,
    title: "Workers register",
    desc: "All employees — current and former.",
    params: "none",
    base: "workers-register",
    group: "Registers & annual",
  },
  {
    key: "leave-wages",
    endpoint: R.LEAVE_WITH_WAGES,
    title: "Leave with wages",
    desc: "Days worked, leave earned, availed, balance.",
    params: "y",
    base: "leave-with-wages",
    group: "Registers & annual",
  },
  {
    key: "leave-encash",
    endpoint: R.LEAVE_ENCASHMENT,
    title: "Leave encashment",
    desc: "Leave encashment register for a leave year.",
    params: "y",
    base: "leave-encashment",
    group: "Registers & annual",
  },
  {
    key: "annual",
    endpoint: R.ANNUAL_SUMMARY,
    title: "Annual summary",
    desc: "Month-by-month totals: man-days, wages, PF, ESI, PT, OT.",
    params: "y",
    base: "annual-summary",
    group: "Registers & annual",
  },
  {
    key: "bonus",
    endpoint: R.BONUS_STATEMENT,
    title: "Bonus statement",
    desc: "Bonus for Apr→Mar at min and max percentage.",
    params: "y",
    base: "bonus",
    group: "Registers & annual",
  },
  // State returns
  {
    key: "pt",
    endpoint: R.PROFESSIONAL_TAX,
    title: "Professional tax vs deducted",
    desc: "State PT slab vs what payroll deducted.",
    params: "ym",
    base: "pt",
    group: "State returns",
    needsPayroll: true,
  },
  {
    key: "pt-return",
    endpoint: R.PT_RETURN,
    title: "PT return",
    desc: "Employees who paid PT and summary by amount.",
    params: "ym",
    base: "pt-return",
    group: "State returns",
    needsPayroll: true,
  },
  {
    key: "lwf",
    endpoint: R.LWF,
    title: "LWF",
    desc: "Labour welfare fund due (employee + employer share).",
    params: "ym",
    base: "lwf",
    group: "State returns",
    needsPayroll: true,
  },
];

export default function ReportsScreen({ onBack }: { onBack: () => void }) {
  const { state, year, month } = useComplianceCtx();
  const { notify } = useToast();
  const { showSpinner,hideSpinner  } = useUI();
  const [q, setQ] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [history, setHistory] = useState<
    { name: string; at: string; format: ReportFormat }[]
  >([]);

  // Attendance monthly view toggle: daily or summary
  const [attView, setAttView] = useState<"daily" | "summary">("summary");

  // Attendance daily date picker (defaults to first day of the selected month)
  const defaultDate = useMemo(() => {
    const mm = String(month).padStart(2, "0");
    const dd = "01";
    return `${year}-${mm}-${dd}`;
  }, [year, month]);
  const [attDate, setAttDate] = useState(defaultDate);

  // Sync date when year/month context changes
  useMemo(() => {
    setAttDate(defaultDate);
  }, [defaultDate]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return REPORTS.filter(
      (r) =>
        !term ||
        r.title.toLowerCase().includes(term) ||
        r.group.toLowerCase().includes(term) ||
        r.desc.toLowerCase().includes(term),
    );
  }, [q]);

  const grouped = useMemo(() => {
    const map = new Map<string, ReportDef[]>();
    filtered.forEach((r) => {
      if (!map.has(r.group)) map.set(r.group, []);
      map.get(r.group)!.push(r);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const buildParams = (kind: PKind) =>
    kind === "ym"
      ? { year, month, state }
      : kind === "y"
        ? { year, state }
        : kind === "none"
          ? { state }
          : kind === "date"
            ? { date: attDate, state }
            : kind === "ym-view"
              ? { year, month, state, view: attView }
              : { state };

  const filenameFor = (def: ReportDef, format: ReportFormat) => {
    const ext = format === "excel" ? "xlsx" : "pdf";
    const scope =
      def.params === "y"
        ? String(year)
        : def.params === "none"
          ? state
          : def.params === "date"
            ? attDate
            : def.params === "ym-view"
              ? `${year}-${month}-${attView}`
              : `${year}-${month}`;
    return `${def.base}-${scope}.${ext}`;
  };

  const run = async (def: ReportDef, format: ReportFormat) => {
    const key = `${def.key}-${format}`;
    showSpinner();
    try {
      setBusyKey(key);
      const env = await complianceService.generateReport(def.endpoint, {
        ...buildParams(def.params),
        format,
      });
      const filename = filenameFor(def, format);

      const fileUrl = (env as any)?.fileUrl ?? (env as any)?.data?.fileUrl;
      if (!fileUrl) {
        throw new Error("Report did not return a file URL");
      }

      await apiService.downloadFromPath(fileUrl, filename);

      setHistory((h) => [
        { name: filename, at: new Date().toLocaleTimeString(), format },
        ...h.slice(0, 9),
      ]);
      notify(`Generated ${format.toUpperCase()}`, "success");
    } catch (e: any) {
      notify(e?.message ?? "Export failed", "error");
    } finally {
      setBusyKey(null);
      hideSpinner();
    }
  };

  return (
    <main className="px-4 py-3 space-y-3 bg-white-50">
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={onBack}
          className="px-3 py-1.5 text-[12px] rounded border border-gray-300 bg-white hover:bg-gray-50"
        >
          ← Back to overview
        </button>
        <h1 className="text-[12px] font-semibold text-gray-800">
          Reports &amp; Downloads
        </h1>
        <span className="text-[11px] text-gray-500">
          {state} · {month}/{year}
        </span>
        <input
          placeholder="Search reports…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="ml-auto border border-gray-200 bg-white rounded px-2 py-1 text-[12px] w-56"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
        <div className="lg:col-span-3 space-y-3">
          {grouped.length === 0 ? (
            <Card title="Reports">
              <Empty>No reports match “{q}”.</Empty>
            </Card>
          ) : (
            grouped.map(([group, items]) => (
              <Card key={group} title={group} className="!rounded-md">
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
                  {items.map((def) => {
                    const excelBusy = busyKey === `${def.key}-excel`;
                    const pdfBusy = busyKey === `${def.key}-pdf`;
                    return (
                      <div
                        key={def.key}
                        className="border border-gray-200 rounded-lg p-2.5 flex flex-col gap-1.5 bg-white"
                      >
                        <div className="flex items-start justify-between gap-1">
                          <div className="text-[12px] font-medium text-gray-800">
                            {def.title}
                            {def.plan && <PlanRibbon />}
                          </div>
                          {def.needsPayroll && (
                            <span className="text-[9px] px-1 py-0.5 rounded bg-gray-100 text-gray-600 whitespace-nowrap">
                              payroll
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-gray-500 leading-snug flex-1">
                          {def.desc}
                        </p>

                        {/* Attendance Monthly: view selector */}
                        {def.params === "ym-view" && (
                          <div className="flex items-center gap-1.5">
                            <label className="text-[10px] text-gray-600">
                              View
                            </label>
                            <select
                              value={attView}
                              onChange={(e) =>
                                setAttView(
                                  e.target.value as "daily" | "summary",
                                )
                              }
                              className="text-[11px] border border-gray-200 rounded px-1.5 py-0.5 bg-white"
                            >
                              <option value="summary">Summary</option>
                              <option value="daily">Daily</option>
                            </select>
                          </div>
                        )}

                        {/* Attendance Daily: date picker */}
                        {def.params === "date" && (
                          <div className="flex items-center gap-1.5">
                            <label className="text-[10px] text-gray-600">
                              Date
                            </label>
                            <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
                              <DatePicker
                                // label="Date"
                                format="DD/MM/YYYY"
                                value={attDate ? dayjs(attDate) : null}
                                onChange={(v) =>
                                  setAttDate( v ? dayjs(v).format('YYYY-MM-DD') : '' )
                                }
                                slotProps={{
                                        textField: {
                                          fullWidth: true, sx: {
                                            "& .MuiPickersSectionList-root": {
                                              padding: "2px !important",
                                              fontSize: "12px" 
                                            },
                                          },
                                        },
                                      }}
                              />
                            </LocalizationProvider>
                            {/* <input
                              type="date"
                              value={attDate}
                              onChange={(e) => setAttDate(e.target.value)}
                              className="text-[11px] border border-gray-200 rounded px-1.5 py-0.5 bg-white"
                            /> */}
                          </div>
                        )}

                        <div className="flex gap-1.5">
                          <button
                            disabled={!!busyKey}
                            onClick={() => run(def, "excel")}
                            className="flex-1 px-2 py-1 text-[11px] rounded bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {excelBusy ? "…" : "Excel"}
                          </button>
                          <button
                            disabled={!!busyKey}
                            onClick={() => run(def, "pdf")}
                            className="flex-1 px-2 py-1 text-[11px] rounded bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            {pdfBusy ? "…" : "PDF"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            ))
          )}
        </div>

        <div className="space-y-3">
          <Card title="Recent downloads">
            {history.length === 0 ? (
              <Empty>Nothing downloaded yet.</Empty>
            ) : (
              <ul className="space-y-1.5">
                {history.map((h, i) => (
                  <li
                    key={i}
                    className="text-[11px] flex justify-between gap-2 border-b border-gray-200 pb-1"
                  >
                    <span className="truncate" title={h.name}>
                      {h.name}
                    </span>
                    <span
                      className={`text-[10px] px-1 py-0.5 rounded ${h.format === "excel"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                        }`}
                    >
                      {h.format}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Tips">
            <ul className="text-[11px] text-gray-600 space-y-1 list-disc pl-4">
              <li>Reports marked “payroll” need a completed payroll run.</li>
              <li>
                <PlanRibbon /> — planning reports, not attendance.
              </li>
              <li>Excel is the default; PDF for sign-off copies.</li>
              <li>Files are streamed with your bearer token.</li>
            </ul>
          </Card>
        </div>
      </div>
    </main>
  );
}