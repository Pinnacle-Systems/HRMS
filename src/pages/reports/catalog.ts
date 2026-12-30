/** Every report in the app, from employee records to salary and statutory returns. */
import { apiService } from "../../services/api/api.config";
import type { StateCode } from "../../services/api/compliance.types";
import { PERMISSIONS } from "../../auth/Permissions";
import { canAccessPath } from "../../auth/accessConfig";
import type { AppRole, Permission, UserAccess } from "../../auth/authTypes";
import { attendanceService } from "../../services/modules/attendance";
import { complianceService } from "../../services/modules/compliance";
import { employeeService } from "../../services/modules/employees";
import { leaveService } from "../../services/modules/leave";
import { statutoryReportsService } from "../../services/modules/payroll-services/statutoryReports";
import { serializeEmployeeFilters } from "../employees/EmployeeFilterConfig";
import {
  REGISTER_TYPES,
  REPORTS as COMPLIANCE_REPORTS,
  reportFileName,
  reportParams,
} from "../compliance/logic";

export type Format = "excel" | "pdf" | "csv" | "file";

export const FORMAT_LABEL: Record<Format, string> = {
  excel: "Excel",
  pdf: "PDF",
  csv: "CSV",
  file: "Download",
};

export interface Filters {
  year: number;
  /** 1 = January */
  month: number;
  from: string;
  to: string;
  departmentId: string;
  employeeId: string;
  state: StateCode;
}

export type Category = "employee" | "attendance" | "leave" | "salary" | "statutory" | "policy";

export const CATEGORIES: { key: Category; title: string }[] = [
  { key: "employee", title: "Employee" },
  { key: "attendance", title: "Attendance and shifts" },
  { key: "leave", title: "Leave" },
  { key: "salary", title: "Salary and payroll" },
  { key: "statutory", title: "Statutory and compliance" },
  { key: "policy", title: "Policy" },
];

/** Which filter a report reads, shown on its row. */
export type Uses = "month" | "year" | "dates" | "department" | "employee" | "state";

/** The screen a report belongs to; its route rules decide who sees the report here. */
interface Source {
  path: string;
  roles: AppRole[];
  anyOf: Permission[];
}

const P = PERMISSIONS;
const source = (path: string, roles: AppRole[], ...anyOf: Permission[]): Source => ({ path, roles, anyOf });

export const SOURCES = {
  employees: source("/employees", ["ADMIN", "HR"], P.EMPLOYEE_READ),
  attendance: source("/attendance/reports", ["ADMIN", "HR", "MANAGER"], P.ATTENDANCE_READ, P.REPORT_READ),
  shiftRoster: source("/attendance/shift-settings", ["ADMIN", "HR", "MANAGER"], P.ATTENDANCE_READ),
  leave: source("/leaves/hr/reports", ["ADMIN", "HR"]),
  payroll: source("/payroll/reports", ["ADMIN", "HR"], P.PAYROLL_WRITE),
  compliance: source("/compliance", ["ADMIN", "HR", "MANAGER"], P.PAYROLL_READ),
  policy: source("/policies/reports", ["ADMIN", "HR"], P.POLICY_READ, P.REPORT_READ),
};

export interface Viewer {
  access?: UserAccess;
  roles: AppRole[];
  permissions: string[];
}

/** Same decision as ProtectedRoute makes for the source screen. */
export function canSee({ path, roles, anyOf }: Source, viewer: Viewer) {
  const decided = canAccessPath(viewer.access, path);
  if (decided !== undefined) return decided;
  return (
    roles.some((r) => viewer.roles.includes(r)) &&
    (anyOf.length === 0 || anyOf.some((p) => viewer.permissions.includes(p)))
  );
}

export interface ReportEntry {
  id: string;
  category: Category;
  title: string;
  desc: string;
  source: Source;
  uses: Uses[];
  formats: Format[];
  run?: (filters: Filters, format: Format) => Promise<void>;
  /** For reports viewed or set up on their own screen. */
  link?: string;
  note?: string;
}

/* ---------------- download helpers ---------------- */
const stamp = (f: Filters) => `${f.year}-${String(f.month).padStart(2, "0")}`;

const extension = (format: Format) => (format === "excel" ? "xlsx" : format);

/** Saves a `{ data: { fileUrl } }` or `{ fileUrl }` answer under a readable name. */
export async function saveFileUrl(response: any, name: string, format: Format) {
  const fileUrl: string | undefined = response?.data?.fileUrl ?? response?.fileUrl;
  if (!fileUrl) throw new Error("The report did not return a file.");
  const fromUrl = /\.([a-z0-9]{2,5})(?:\?|$)/i.exec(fileUrl)?.[1];
  const ext = format === "file" ? (fromUrl ?? "xlsx") : extension(format);
  await apiService.downloadFromPath(fileUrl, `${name}.${ext}`);
}

const POLL_MS = 2000;
const MAX_POLLS = 90;

/** Leave exports are built in the background: request, wait, then open the file. */
export async function runLeaveExport(
  payload: Parameters<typeof leaveService.exportReport>[0],
  wait = (ms: number) => new Promise((done) => setTimeout(done, ms)),
) {
  const started: any = await leaveService.exportReport(payload);
  const jobRef = started?.data?.jobRef;
  if (!jobRef) throw new Error("The export could not be started.");

  for (let attempt = 0; attempt < MAX_POLLS; attempt += 1) {
    await wait(POLL_MS);
    const status: any = await leaveService.getExportStatus(jobRef);
    const state = String(status?.data?.status ?? "").toLowerCase();
    if (state === "failed") throw new Error(status.data.errorMessage || "Export failed");
    if (state === "completed") {
      if (!status.data.downloadUrl) throw new Error("The export finished without a file.");
      window.open(status.data.downloadUrl, "_blank");
      return;
    }
  }
  throw new Error("The export is taking too long. Try it from the leave reports screen.");
}

/* ---------------- employee ---------------- */
const detailsForm = (id: string, form: string, title: string, desc: string): ReportEntry => ({
  id,
  category: "employee",
  title,
  desc,
  source: SOURCES.employees,
  uses: ["employee"],
  formats: ["pdf", "excel"],
  run: (f, format) =>
    employeeService.downloadEmployeeDetailsReport(f.employeeId, {
      format: format as "pdf" | "excel",
      lang: "both",
      forms: [form],
    }),
});

const EMPLOYEE: ReportEntry[] = [
  {
    id: "employee-list",
    category: "employee",
    title: "Employee list",
    desc: "All employees, or one department.",
    source: SOURCES.employees,
    uses: ["department"],
    formats: ["excel", "csv"],
    run: (f, format) =>
      employeeService.downloadEmployeeExport(
        // The same filter the Employee screen sends for a department.
        f.departmentId
          ? {
              filters: serializeEmployeeFilters({
                rules: [{ field: "dept", operator: "equals", value: f.departmentId }],
              } as any),
            }
          : {},
        extension(format),
      ),
  },
  detailsForm("employee-details", "details", "Employee details", "Personal and job details of one employee."),
  detailsForm("pf-form-2", "pf-form-2", "PF Form 2", "Nomination and declaration."),
  detailsForm("esi-form-1", "esi-form-1", "ESI Form 1", "Declaration and instructions."),
  detailsForm("form-34", "form-34", "Form 34", "Nomination of dues."),
  detailsForm("appointment-order", "appointment-order", "Appointment order", "Appointment order of one employee."),
];

/* ---------------- attendance ---------------- */
type AttendanceKind = "month" | "dates" | "lop" | "history";

const attendance = (
  type: string,
  title: string,
  desc: string,
  kind: AttendanceKind,
  uses: Uses[],
  extra: Record<string, unknown> = {},
): ReportEntry => ({
  id: `attendance-${type}`,
  category: "attendance",
  title,
  desc,
  source: SOURCES.attendance,
  uses,
  formats: ["excel", "pdf"],
  run: async (f, format) => {
    const params = {
      ...(kind === "month" && { month: f.month, year: f.year }),
      ...(kind === "dates" && { fromDate: f.from, toDate: f.to }),
      ...(kind === "lop" && { startDate: f.from, endDate: f.to }),
      ...(kind === "history" && { employeeId: f.employeeId, fromDate: f.from, toDate: f.to }),
      ...(uses.includes("department") && f.departmentId && { departmentId: f.departmentId }),
      ...extra,
    };
    const period = kind === "month" ? stamp(f) : `${f.from}_${f.to}`;
    const res = await attendanceService.exportReport(type, format as "excel" | "pdf", params);
    await saveFileUrl(res, `${type}-${period}`, format);
  },
});

const ATTENDANCE: ReportEntry[] = [
  attendance("monthly-summary", "Monthly attendance summary", "Present, absent, late, OT, LOP and attendance % per employee.", "month", ["month", "department"]),
  attendance("department-wise", "Department-wise attendance", "Present, absent, late and OT by department.", "dates", ["dates"]),
  attendance("employee-history", "Employee attendance history", "Date-wise log of one employee.", "history", ["employee", "dates"]),
  attendance("late-arrivals", "Late arrivals", "Who came after shift start, and by how long.", "dates", ["dates", "department"], { minLateMinutes: 1 }),
  attendance("overtime", "Overtime", "OT hours per employee per date (30 minutes or more).", "dates", ["dates", "department"], { minOtMinutes: 30 }),
  attendance("absenteeism", "Absenteeism", "Absence count, streaks and rate.", "month", ["month", "department"], { minAbsentDays: 1 }),
  attendance("irregular-punch", "Irregular punches", "Missing check-in or check-out.", "dates", ["dates", "department"]),
  attendance("lop", "Loss of pay", "LOP days with absence details.", "lop", ["dates", "department"]),
  attendance("leave-utilization", "Leave utilisation", "Balance against leave taken.", "month", ["month", "department"]),
  {
    id: "shift-roster",
    category: "attendance",
    title: "Shift roster and schedule",
    desc: "Export from the shift screen after choosing the roster.",
    source: SOURCES.shiftRoster,
    uses: [],
    formats: [],
    link: "/attendance/shift-settings",
  },
];

/* ---------------- leave ---------------- */
type LeaveType = Parameters<typeof leaveService.exportReport>[0]["reportType"];

const leave = (reportType: LeaveType, title: string, desc: string, uses: Uses[]): ReportEntry => ({
  id: reportType.toLowerCase(),
  category: "leave",
  title,
  desc,
  source: SOURCES.leave,
  uses,
  formats: ["excel", "csv"],
  run: (f, format) =>
    runLeaveExport({
      reportType,
      format: format === "excel" ? "xlsx" : "csv",
      filters: {
        ...(uses.includes("year") && { leaveYear: f.year }),
        ...(uses.includes("dates") && { from: f.from, to: f.to }),
        ...(uses.includes("employee") && f.employeeId && { employeeId: f.employeeId }),
      },
    }),
});

// "employee" here is an optional narrowing filter, so these rows do not require it.
const LEAVE: ReportEntry[] = [
  leave("LEAVE_BALANCE", "Leave balances", "Balance per employee and leave type.", ["year", "employee"]),
  leave("LEAVE_USAGE", "Leave usage", "Leave taken in the date range.", ["dates", "employee"]),
  leave("LEAVE_LOP", "Leave without pay", "LOP from leave in the date range.", ["dates", "employee"]),
  leave("LEAVE_PENDING_APPROVALS", "Pending leave approvals", "Requests still waiting.", ["dates"]),
  leave("LEAVE_COMP_OFFS", "Comp-offs", "Compensatory offs earned and used.", ["employee"]),
];

/* ---------------- salary ---------------- */
const statement = (
  id: string,
  title: string,
  desc: string,
  uses: Uses[],
  formats: Format[],
  fetch: (f: Filters, format: Format) => Promise<unknown>,
): ReportEntry => ({
  id,
  category: "salary",
  title,
  desc,
  source: SOURCES.payroll,
  uses,
  formats,
  run: async (f, format) => saveFileUrl(await fetch(f, format), `${id}-${stamp(f)}`, format),
});

const period = (f: Filters) => ({ year: f.year, month: f.month });

const linked = (id: string, title: string, desc: string, link: string): ReportEntry => ({
  id,
  category: "salary",
  title,
  desc,
  source: SOURCES.payroll,
  uses: [],
  formats: [],
  link,
});

const SALARY: ReportEntry[] = [
  statement("salary-statement", "Salary statement", "Monthly salary of every employee.", ["month"], ["excel", "pdf"], (f, format) =>
    statutoryReportsService.getSalaryStatement({ ...period(f), format: format as "excel" | "pdf" })),
  statement("muster-roll", "Muster roll with wages", "Attendance muster for the payroll month.", ["month", "department"], ["excel", "pdf"], (f, format) =>
    statutoryReportsService.getMusterRoll({ ...period(f), departmentId: f.departmentId || undefined, format: format as "excel" | "pdf" })),
  statement("time-card", "Time card", "Day-by-day time card of one employee.", ["employee", "month"], ["file"], (f) =>
    statutoryReportsService.getTimeCard({ ...period(f), employeeId: f.employeeId })),
  statement("pf-challan", "PF challan", "Provident fund challan for the month.", ["month"], ["file"], (f) =>
    statutoryReportsService.getPfChallan(period(f))),
  statement("esi-challan", "ESI challan", "ESI challan for the month.", ["month"], ["file"], (f) =>
    statutoryReportsService.getEsiChallan(period(f))),
  linked("payroll-registers", "Salary register, department, tax, PF/ESI and audit reports", "Generated and kept on the payroll reports screen.", "/payroll/reports"),
  linked("bank-advice", "Bank advice", "Payment file for the bank.", "/payroll/bank-advice"),
  linked("payslips", "Payslips", "View and download payslips.", "/payroll/payslips"),
  linked("payroll-audit", "Payroll audit log", "Who changed what in payroll.", "/payroll/audit"),
];

/* ---------------- statutory ---------------- */
const complianceUses = (scope: string): Uses[] =>
  ({
    month: ["state", "month"],
    "month-department": ["state", "month", "department"],
    year: ["state", "year"],
    "financial-year": ["state", "year"],
    day: ["state", "dates", "department"],
    none: ["state"],
  })[scope] as Uses[];

const STATUTORY: ReportEntry[] = [
  ...REGISTER_TYPES.map(({ type, label }): ReportEntry => ({
    id: `form-${type.toLowerCase()}`,
    category: "statutory",
    title: `${label} (statutory form)`,
    desc: "Printed in the approved state layout.",
    source: SOURCES.compliance,
    uses: type === "WORKERS_REGISTER" ? ["state"] : ["state", "month"],
    formats: ["excel", "pdf"],
    run: async (f, format) => {
      const res = await complianceService.exportForm({
        type,
        year: f.year,
        ...(type !== "WORKERS_REGISTER" && { month: f.month }),
        state: f.state,
        format: format as "excel" | "pdf",
      });
      await saveFileUrl(res, `${type.toLowerCase()}-${f.state}-${stamp(f)}`, format);
    },
  })),
  ...COMPLIANCE_REPORTS.map((def): ReportEntry => {
    // Whatever a report is called, made-up punches are always named as such.
    const sample = def.endpoint.includes("/sample/");
    return {
    id: `compliance-${def.key}`,
    category: "statutory",
    title: sample ? `SAMPLE ${def.title.toLowerCase()} (not actual punches)` : def.title,
    desc: sample ? "Invented punch times for demonstration. Never file it or use it for wages." : def.desc,
    source: SOURCES.compliance,
    uses: complianceUses(def.scope),
    formats: ["excel", "pdf"],
    note: [
      def.plan && "Plan, not attendance",
      def.needsPayroll && "Needs completed payroll",
      def.scope === "day" && "Uses the From date",
    ]
      .filter(Boolean)
      .join(" · ") || undefined,
    run: async (f, format) => {
      const fmt = format as "excel" | "pdf";
      const choices = { state: f.state, year: f.year, month: f.month, departmentId: f.departmentId, date: f.from };
      const res = await complianceService.generateReport(def.endpoint, {
        ...reportParams(def, choices),
        format: fmt,
      });
      const name = reportFileName(def, choices, fmt);
      await complianceService.downloadFromEnvelope(res, sample ? `SAMPLE-NOT-ACTUAL-PUNCHES-${name}` : name);
    },
    };
  }),
];

/* ---------------- policy ---------------- */
const POLICY: ReportEntry[] = [
  {
    id: "policy-reports",
    category: "policy",
    title: "Policy reports",
    desc: "Summary, simulations, conflicts, audit, assignments and approvals.",
    source: SOURCES.policy,
    uses: [],
    formats: [],
    link: "/policies/reports",
  },
];

export const ALL_REPORTS: ReportEntry[] = [
  ...EMPLOYEE,
  ...ATTENDANCE,
  ...LEAVE,
  ...SALARY,
  ...STATUTORY,
  ...POLICY,
];

/** Why a report cannot be downloaded yet, or null. */
export function missingInput(entry: ReportEntry, f: Filters): string | null {
  // In the leave reports the employee only narrows the result.
  if (entry.category !== "leave" && entry.uses.includes("employee") && !f.employeeId)
    return "Choose an employee above";
  if (entry.uses.includes("dates") && (!f.from || !f.to)) return "Choose the date range above";
  if (entry.uses.includes("dates") && f.to < f.from) return "The end date is before the start date";
  return null;
}
