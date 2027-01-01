/** Pure compliance rules used by the screens (kept here so they can be unit tested). */
import { API_ENDPOINTS } from "../../services/api/endpoints";
import type {
  FormLayout,
  FormReportType,
  HeadroomRow,
  StateCode,
  StateRate,
  StateRateKind,
} from "../../services/api/compliance.types";

export const STATES: { code: StateCode; name: string }[] = [
  { code: "TN", name: "Tamil Nadu" },
  { code: "KA", name: "Karnataka" },
  { code: "KL", name: "Kerala" },
  { code: "AP", name: "Andhra Pradesh" },
];

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export interface Period {
  year: number;
  /** 1 = January */
  month: number;
}

export const currentPeriod = (now = new Date()): Period => ({
  year: now.getFullYear(),
  month: now.getMonth() + 1,
});

export const previousPeriod = ({ year, month }: Period): Period =>
  month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };

export const periodLabel = ({ year, month }: Period) =>
  `${MONTH_NAMES[month - 1]} ${year}`;

/* ---------------- labels ---------------- */
export const humanize = (key: string) => {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_.-]+/g, " ")
    .trim()
    .toLowerCase();
  const sentence = words.replace(/\b(ot|pf|esi|pt|lwf)\b/g, (w) => w.toUpperCase());
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
};

export const REGISTER_TYPES: { type: FormReportType; label: string }[] = [
  { type: "WORKERS_REGISTER", label: "Workers register" },
  { type: "MUSTER_ROLL", label: "Muster roll" },
  { type: "WAGE_REGISTER", label: "Wage register" },
];

export const registerLabel = (type: string) =>
  REGISTER_TYPES.find((r) => r.type === type)?.label ?? humanize(type);

/* ---------------- state tables ---------------- */
export type RateField =
  | "fromAmount"
  | "toAmount"
  | "amount"
  | "amount2"
  | "frequency"
  | "months"
  | "dateValue";

export const RATE_KINDS: {
  kind: StateRateKind;
  label: string;
  labelHint: string;
  fields: { key: RateField; label: string }[];
}[] = [
  {
    kind: "PT_SLAB",
    label: "Professional tax slabs",
    labelHint: "Slab name",
    fields: [
      { key: "fromAmount", label: "Wage from" },
      { key: "toAmount", label: "Wage to" },
      { key: "amount", label: "Tax amount" },
      { key: "amount2", label: "Second amount" },
      { key: "frequency", label: "Frequency" },
      { key: "months", label: "Months" },
    ],
  },
  {
    kind: "LWF",
    label: "Labour welfare fund",
    labelHint: "Contribution name",
    fields: [
      { key: "amount", label: "Employee share" },
      { key: "amount2", label: "Employer share" },
      { key: "frequency", label: "Frequency" },
      { key: "months", label: "Months" },
    ],
  },
  {
    kind: "HOLIDAY",
    label: "Holidays",
    labelHint: "Holiday name",
    fields: [{ key: "dateValue", label: "Date" }],
  },
  {
    kind: "MIN_WAGE",
    label: "Minimum wages",
    labelHint: "Worker category",
    fields: [
      { key: "amount", label: "Amount" },
      { key: "amount2", label: "Second amount" },
      { key: "frequency", label: "Frequency" },
    ],
  },
];

export const countDrafts = (rows: { status: string }[]) =>
  rows.filter((r) => r.status === "DRAFT").length;

/** State table kinds with no approved row. */
export const kindsWithoutApproval = (rates: StateRate[]) =>
  RATE_KINDS.filter(
    (k) => !rates.some((r) => r.kind === k.kind && r.status === "APPROVED"),
  );

export const registersWithoutApprovedLayout = (layouts: FormLayout[]) =>
  REGISTER_TYPES.filter(
    (t) => !layouts.some((l) => l.reportType === t.type && l.status === "APPROVED"),
  );

/* ---------------- overtime ---------------- */
const STATUS_ORDER: Record<HeadroomRow["status"], number> = {
  EXCEEDED: 0,
  NEAR_LIMIT: 1,
  OK: 2,
};

const round = (n: number) => Math.round(n * 100) / 100;

/** Worst first. Hours are passed through as reported, never capped. */
export const sortHeadroom = (rows: HeadroomRow[]) =>
  [...rows].sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      b.otHoursUsed - a.otHoursUsed,
  );

export const summarizeHeadroom = (rows: HeadroomRow[]) => ({
  exceeded: rows.filter((r) => r.status === "EXCEEDED").length,
  near: rows.filter((r) => r.status === "NEAR_LIMIT").length,
  ok: rows.filter((r) => r.status === "OK").length,
  totalHours: round(rows.reduce((sum, r) => sum + r.otHoursUsed, 0)),
});

/** "3 h left" or "2.5 h over". */
export const headroomText = (r: HeadroomRow) => {
  const over = round(r.otHoursUsed - r.limitHours);
  return over > 0 ? `${over} h over` : `${round(r.limitHours - r.otHoursUsed)} h left`;
};

/* ---------------- wage payment ---------------- */
export const WAGE_STATUS = {
  OK: { tone: "good", label: "Paid on time" },
  PENDING: { tone: "warn", label: "Not yet paid" },
  OVERDUE: { tone: "bad", label: "Overdue" },
  LATE: { tone: "bad", label: "Paid late" },
} as const;

/* ---------------- PF / ESI ---------------- */
export const MIN_REASON_LENGTH = 10;

const PAYMENT_MODE =
  /\b(cash|cheque|neft|rtgs|upi|bank transfer|payment mode|mode of payment|paid by)\b/i;

export const reasonError = (reason: string): string | null => {
  const text = reason.trim();
  if (PAYMENT_MODE.test(text))
    return "Coverage is never decided by how wages are paid. Give the statutory reason.";
  if (text.length < MIN_REASON_LENGTH)
    return `Write at least ${MIN_REASON_LENGTH} characters.`;
  return null;
};

/* ---------------- reports ---------------- */
export type ReportScope =
  | "month"
  | "month-department"
  | "year"
  | "financial-year"
  | "none"
  | "day";

export interface ReportDef {
  key: string;
  endpoint: string;
  title: string;
  desc: string;
  scope: ReportScope;
  group: "registers" | "checks" | "returns" | "annual";
  needsPayroll?: boolean;
  needs?: string;
  plan?: boolean;
  attendanceView?: boolean;
}

const R = API_ENDPOINTS.COMPLIANCE.REPORTS;

export const REPORT_GROUPS: { key: ReportDef["group"]; title: string; desc: string }[] = [
  { key: "registers", title: "Monthly registers", desc: "Keep on file for inspection." },
  { key: "returns", title: "Contributions and returns", desc: "Professional tax, welfare fund, PF and ESI." },
  { key: "checks", title: "Checks and exceptions", desc: "Review before wages are paid." },
  { key: "annual", title: "Annual", desc: "Leave, bonus and year totals." },
];

export const REPORTS: ReportDef[] = [
  { key: "att-monthly", endpoint: R.ATTENDANCE_MONTHLY, title: "Monthly attendance", desc: "Daily lines or one summary line per employee.", scope: "month-department", group: "registers", attendanceView: true },
  { key: "att-daily", endpoint: R.ATTENDANCE_DAILY, title: "Daily attendance", desc: "Shift window next to actual punches for one day.", scope: "day", group: "registers" },
  { key: "workers", endpoint: R.WORKERS_REGISTER, title: "Workers register", desc: "All employees, current and former.", scope: "none", group: "registers" },
  { key: "ot-register", endpoint: R.OVERTIME_REGISTER, title: "Overtime register", desc: "Each OT day with hours, day type, multiplier and amount.", scope: "month-department", group: "registers" },
  { key: "deductions", endpoint: R.DEDUCTIONS_REGISTER, title: "Deductions register", desc: "Fines, advances and other deductions.", scope: "month", group: "registers", needsPayroll: true },
  { key: "cash", endpoint: R.CASH_REGISTER, title: "Cash register", desc: "Cash-paid employees with signature columns.", scope: "month", group: "registers", needsPayroll: true },

  { key: "pt", endpoint: R.PROFESSIONAL_TAX, title: "Professional tax check", desc: "State slab against what payroll deducted.", scope: "month", group: "returns", needsPayroll: true },
  { key: "pt-return", endpoint: R.PT_RETURN, title: "PT return", desc: "Employees who paid PT, with a summary by amount.", scope: "month", group: "returns", needsPayroll: true },
  { key: "lwf", endpoint: R.LWF, title: "Labour welfare fund", desc: "Employee and employer shares due.", scope: "month", group: "returns", needsPayroll: true, needs: "LWF table" },
  { key: "pf-esi", endpoint: R.PF_ESI_APPLICABILITY, title: "PF / ESI applicability", desc: "Wage ceilings, deductions and recorded decisions.", scope: "month", group: "returns", needsPayroll: true },

  { key: "data-quality", endpoint: R.DATA_QUALITY, title: "Attendance data quality", desc: "Missing check-out, far or repeated punches, manual entries.", scope: "month-department", group: "checks" },
  { key: "exceptions", endpoint: R.EXCEPTIONS, title: "Working-hour exceptions", desc: "Daily and weekly hours, spread-over, rest, OT over limit.", scope: "month-department", group: "checks" },
  { key: "overtime", endpoint: R.OVERTIME, title: "OT compliance", desc: "Actual OT within and above the limit, and what was paid.", scope: "month-department", group: "checks" },
  { key: "shift-plan", endpoint: R.SHIFT_ROSTER_PLAN, title: "Shift roster plan", desc: "Planned shifts only.", scope: "month", group: "checks", plan: true },
  { key: "roster-check", endpoint: R.ROSTER_CHECK, title: "Roster check", desc: "Planned roster and pending swaps against the rules.", scope: "month", group: "checks", plan: true },
  { key: "min-wage", endpoint: R.MINIMUM_WAGE_CHECK, title: "Minimum wage check", desc: "Monthly wages against the state minimum.", scope: "month", group: "checks", needsPayroll: true, needs: "Minimum wage table" },
  { key: "ded-cap", endpoint: R.DEDUCTION_CAP, title: "Deduction cap", desc: "Deductions above the legal share of wages.", scope: "month", group: "checks", needsPayroll: true },
  { key: "equal-pay", endpoint: R.EQUAL_PAY, title: "Equal pay review", desc: "Men and women in the same designation. A flag is a prompt to review, not a finding.", scope: "month", group: "checks", needsPayroll: true },
  { key: "gratuity", endpoint: R.GRATUITY, title: "Gratuity liability", desc: "Liability at month end.", scope: "month", group: "annual", needsPayroll: true },

  { key: "leave-wages", endpoint: R.LEAVE_WITH_WAGES, title: "Leave with wages", desc: "Days worked, leave earned, availed and balance.", scope: "year", group: "annual" },
  { key: "leave-encash", endpoint: R.LEAVE_ENCASHMENT, title: "Leave encashment", desc: "Encashment register for the leave year.", scope: "year", group: "annual" },
  { key: "bonus", endpoint: R.BONUS_STATEMENT, title: "Bonus statement", desc: "April to March, at minimum and maximum rates.", scope: "financial-year", group: "annual", needsPayroll: true },
  { key: "annual", endpoint: R.ANNUAL_SUMMARY, title: "Annual summary", desc: "Man-days, wages, PF, ESI, PT and OT by month.", scope: "year", group: "annual" },
];

export interface ReportChoices {
  state: StateCode;
  year: number;
  month: number;
  departmentId?: string;
  date?: string;
  view?: "daily" | "summary";
  holdRepeated?: boolean;
}

export const reportParams = (def: ReportDef, c: ReportChoices) => {
  const department = c.departmentId ? { departmentId: c.departmentId } : {};
  switch (def.scope) {
    case "day":
      return { state: c.state, date: c.date, ...department };
    case "none":
      return { state: c.state };
    case "year":
    case "financial-year":
      return { state: c.state, year: c.year };
    case "month":
      return { state: c.state, year: c.year, month: c.month };
    default:
      return {
        state: c.state,
        year: c.year,
        month: c.month,
        ...department,
        ...(def.attendanceView
          ? { view: c.view ?? "summary", holdRepeated: Boolean(c.holdRepeated) }
          : {}),
      };
  }
};

export const reportFileName = (
  def: ReportDef,
  c: ReportChoices,
  format: "excel" | "pdf",
) => {
  const mm = String(c.month).padStart(2, "0");
  const scope = {
    day: c.date ?? "",
    none: c.state,
    year: String(c.year),
    "financial-year": `${c.year}-${String(c.year + 1).slice(2)}`,
    month: `${c.year}-${mm}`,
    "month-department": `${c.year}-${mm}`,
  }[def.scope];
  const view = def.attendanceView ? `-${c.view ?? "summary"}` : "";
  return `${def.key}-${scope}${view}.${format === "excel" ? "xlsx" : "pdf"}`;
};
