// src/api/compliance.types.ts
export type Role = "ADMIN" | "HR" | "MANAGER";
export type StateCode = "TN" | "KA" | "KL" | "AP" | "TS";
export type EstablishmentType =
  | "FACTORY"
  | "SHOP_ESTABLISHMENT"
  | "CONTRACT_LABOUR";
export type RuleStatus = "DRAFT" | "APPROVED" | "EXPIRED";
export type ReportFormat = "excel" | "pdf";
export type StateRateKind = "PT_SLAB" | "LWF" | "HOLIDAY" | "MIN_WAGE";
export type FormReportType =
  | "WORKERS_REGISTER"
  | "MUSTER_ROLL"
  | "WAGE_REGISTER";

export interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data: T;
  timestamp?: string;
}

export interface ReportEnvelope {
  fileUrl: string ;
}

/* ---------- Rules ---------- */
export interface Rule {
  id: string; // UUID
  stateCode: StateCode;
  establishmentType: EstablishmentType;
  ruleKey: string;
  value: number;
  unit?: string;
  description?: string;
  legalReference?: string;
  status: RuleStatus;
  effectiveFrom?: string;
  approvedBy?: string;
  approvedAt?: string;
  note?: string;
}

export interface RuleHistory {
  id: string;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
  updatedBy?: string;
  ruleId: string;
  action?: string;
  oldValue?: number;
  newValue?: number;
  oldStatus?: RuleStatus;
  newStatus?: RuleStatus;
  note?: string;
  changedBy?: string;
  changedAt?: string;
}

export interface ListRulesParams {
  state?: StateCode;
  establishmentType?: EstablishmentType;
}

export interface UpdateRulePayload {
  value: number;
  note?: string;
}

export interface ApproveRulePayload {
  effectiveFrom: string;
  note?: string;
}

/* ---------- State rates ---------- */
export interface StateRate {
  id: string;
  stateCode: StateCode;
  kind: StateRateKind;
  label?: string;
  fromAmount?: number;
  toAmount?: number;
  amount?: number;
  amount2?: number;
  frequency?: string;
  months?: string;
  dateValue?: string;
  status: RuleStatus;
  effectiveFrom?: string;
  approvedBy?: string;
  approvedAt?: string;
  legalReference?: string;
  note?: string;
}

export interface ListStateRatesParams {
  state: StateCode;
  kind?: StateRateKind;
}

export interface CreateStateRatePayload {
  stateCode: StateCode;
  kind: StateRateKind;
  label?: string;
  fromAmount?: number;
  toAmount?: number;
  amount?: number;
  amount2?: number;
  frequency?: string;
  months?: string;
  dateValue?: string;
  legalReference?: string;
  note?: string;
}

/* ---------- PF / ESI decisions ---------- */
export interface PfEsiDecision {
  id: string;
  employeeId: string;
  employeeCode?: string;
  employeeName?: string;
  scheme: "PF" | "ESI";
  covered: boolean;
  reason: string;
  fromDate?: string;
  toDate?: string;
  recordedBy?: string;
}

export interface CreatePfEsiDecisionPayload {
  employeeId: string;
  scheme: "PF" | "ESI";
  covered: boolean;
  reason: string;
  fromDate?: string;
  toDate?: string;
}

/* ---------- Forms ---------- */
export interface FormField {
  field: string;
  heading: string;
}

export interface FormLayout {
  id: string;
  stateCode: StateCode;
  reportType: FormReportType;
  formNumber?: string;
  title: string;
  columns: FormField[];
  status: RuleStatus;
  effectiveFrom?: string;
}

export interface CreateFormLayoutPayload {
  stateCode: StateCode;
  reportType: FormReportType;
  formNumber?: string;
  title: string;
  columns: FormField[];
}

/** Register type -> { fieldKey: label } */
export type FormFieldCatalog = Record<string, Record<string, string>>;

export interface ApprovalPayload {
  effectiveFrom: string;
  note?: string;
}

export interface FormExportParams {
  type: FormReportType;
  year?: number;
  month?: number;
  state?: StateCode;
  layoutId?: string;
  format?: ReportFormat;
}

/* ---------- Controls ---------- */
export interface HeadroomParams {
  year: number;
  month: number;
  departmentId?: string;
  state?: StateCode;
}

export interface HeadroomRow {
  employeeId: string;
  employeeCode?: string;
  employeeName: string;
  department?: string;
  otHoursUsed: number;
  limitHours: number;
  remainingHours: number;
  status: "OK" | "NEAR_LIMIT" | "EXCEEDED";
}

export interface OtPolicyFinding {
  policyName: string;
  policyVersion?: number;
  employees: number;
  weekdayMultiplier?: number;
  weekOffMultiplier?: number;
  holidayMultiplier?: number;
  maxHoursPerDay?: number;
  maxHoursPerMonth?: number;
  requiresApproval?: boolean;
  findings: string[];
  status?: string;
}

export interface DashboardData {
  breachesByMonth?: { month: number; count: number }[];
  breachesByDepartment?: {
    departmentId?: string;
    department: string;
    count: number;
  }[];
  kpis?: Record<string, number>;
  [key: string]: unknown;
}

export interface RosterCheckPayload {
  employeeId: string;
  entries: { date: string; shiftCode: string }[];
}

export interface RosterCheckResult {
  check: string;
  when?: string;
  actual?: number;
  limit?: number;
}

export interface WagePaymentStatusRow {
  runId?: string;
  year?: number;
  month?: number;
  paidOn?: string;
  reference?: string;
  mode?: "BANK" | "CHEQUE" | "CASH";
  status: "OK" | "PENDING" | "OVERDUE" | "LATE";
  daysLate?: number;
}

export interface RecordWagePaymentPayload {
  paidOn: string;
  reference: string;
  mode: string;
}

/* ---------- Reports ---------- */
export interface ReportParams {
  year?: number;
  month?: number;
  departmentId?: string;
  state?: StateCode;
  date?: string;
  view?: "daily" | "summary";
  holdRepeated?: boolean;
  format?: ReportFormat;
}