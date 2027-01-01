import { apiService } from "../api/api.config";
import { API_ENDPOINTS } from "../api/endpoints";
import type {
  ApprovalPayload,
  ApproveRulePayload,
  CreateFormLayoutPayload,
  CreatePfEsiDecisionPayload,
  CreateStateRatePayload,
  DashboardData,
  FormExportParams,
  FormFieldCatalog,
  FormLayout,
  HeadroomParams,
  HeadroomRow,
  ListRulesParams,
  ListStateRatesParams,
  OtPolicyFinding,
  PfEsiDecision,
  RecordWagePaymentPayload,
  ReportEnvelope,
  ReportParams,
  RosterCheckPayload,
  RosterCheckResult,
  Rule,
  RuleHistory,
  StateCode,
  StateRate,
  StateRateKind,
  UpdateRulePayload,
  WagePaymentStatusRow,
} from "../api/compliance.types";

/* ============================================================
 * Unwrap / normalize helpers
 * ============================================================ */

const unwrap = <T>(response: any): T => {
  if (response && typeof response === "object" && "success" in response) {
    return response.data as T;
  }
  return (response?.data ?? response) as T;
};

const asArray = <T>(payload: any, keys: string[] = []): T[] => {
  if (Array.isArray(payload)) return payload as T[];
  for (const k of keys) {
    if (Array.isArray(payload?.[k])) return payload[k] as T[];
  }
  if (Array.isArray(payload?.content)) return payload.content as T[];
  return [];
};

const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

/* ============================================================
 * Normalizers
 * ============================================================ */

export const normalizeRule = (r: any): Rule => ({
  id: String(r.id),
  stateCode: r.stateCode,
  establishmentType: r.establishmentType,
  ruleKey: r.ruleKey ?? "",
  value: num(r.value),
  unit: r.unit,
  description: r.description,
  legalReference: r.legalReference,
  status: r.status ?? "DRAFT",
  effectiveFrom: r.effectiveFrom,
  approvedBy: r.approvedBy,
  approvedAt: r.approvedAt,
  note: r.note,
});

export const normalizeRuleHistory = (h: any): RuleHistory => ({
  id: String(h.id),
  createdAt: h.createdAt,
  updatedAt: h.updatedAt,
  createdBy: h.createdBy,
  updatedBy: h.updatedBy,
  ruleId: String(h.ruleId),
  action: h.action,
  oldValue: h.oldValue != null ? num(h.oldValue) : undefined,
  newValue: h.newValue != null ? num(h.newValue) : undefined,
  oldStatus: h.oldStatus,
  newStatus: h.newStatus,
  note: h.note,
  changedBy: h.changedBy,
  changedAt: h.changedAt,
});

export const normalizeStateRate = (r: any): StateRate => ({
  id: String(r.id),
  stateCode: r.stateCode,
  kind: r.kind,
  label: r.label,
  fromAmount: r.fromAmount != null ? num(r.fromAmount) : undefined,
  toAmount: r.toAmount != null ? num(r.toAmount) : undefined,
  amount: r.amount != null ? num(r.amount) : undefined,
  amount2: r.amount2 != null ? num(r.amount2) : undefined,
  frequency: r.frequency,
  months: r.months,
  dateValue: r.dateValue,
  status: r.status ?? "DRAFT",
  effectiveFrom: r.effectiveFrom,
  approvedBy: r.approvedBy,
  approvedAt: r.approvedAt,
  legalReference: r.legalReference,
  note: r.note,
});

export const normalizePfEsiDecision = (d: any): PfEsiDecision => ({
  id: String(d.id),
  employeeId: String(d.employeeId),
  employeeCode: d.employeeCode,
  employeeName: d.employeeName,
  scheme: d.scheme,
  covered: Boolean(d.covered),
  reason: d.reason ?? "",
  fromDate: d.fromDate,
  toDate: d.toDate,
  recordedBy: d.recordedBy,
});

export const normalizeFormLayout = (f: any): FormLayout => ({
  id: String(f.id),
  stateCode: f.stateCode,
  reportType: f.reportType,
  formNumber: f.formNumber,
  title: f.title ?? "",
  columns: Array.isArray(f.columns) ? f.columns : [],
  status: f.status ?? "DRAFT",
  effectiveFrom: f.effectiveFrom,
});

export const normalizeHeadroomRow = (r: any): HeadroomRow => ({
  employeeId: String(r.employeeId),
  employeeCode: r.employeeCode,
  employeeName: r.employeeName ?? "",
  department: r.department,
  otHoursUsed: num(r.otHoursUsed ?? r.usedHours),
  limitHours: num(r.limitHours),
  remainingHours: num(r.remainingHours),
  status: r.status ?? "OK",
});

export const normalizeOtPolicyFinding = (p: any): OtPolicyFinding => ({
  policyName: p.policyName ?? "",
  policyVersion: p.policyVersion,
  employees: num(p.employees ?? p.employeeCount),
  weekdayMultiplier: p.weekdayMultiplier,
  weekOffMultiplier: p.weekOffMultiplier,
  holidayMultiplier: p.holidayMultiplier,
  maxHoursPerDay: p.maxHoursPerDay,
  maxHoursPerMonth: p.maxHoursPerMonth,
  requiresApproval: p.requiresApproval,
  findings: Array.isArray(p.findings)
    ? p.findings.map((f: any) =>
      typeof f === "string" ? f : f?.message ?? JSON.stringify(f),
    )
    : [],
  status: p.status,
});

export const normalizeWagePaymentStatus = (r: any): WagePaymentStatusRow => ({
  runId: r.runId != null ? String(r.runId) : undefined,
  year: r.year != null ? num(r.year) : undefined,
  month: r.month != null ? num(r.month) : undefined,
  paidOn: r.paidOn,
  reference: r.reference,
  mode: r.mode,
  status: r.status ?? "PENDING",
  daysLate: r.daysLate != null ? num(r.daysLate) : undefined,
});

/** The status endpoint is documented as one object; a list of runs is accepted too. */
export const toWagePaymentRows = (payload: any): WagePaymentStatusRow[] => {
  const list = asArray<any>(payload, ["rows", "runs"]);
  if (list.length) return list.map(normalizeWagePaymentStatus);
  return payload?.status ? [normalizeWagePaymentStatus(payload)] : [];
};

/** `{ TYPE: { fieldKey: label } }`; also tolerates a list of fields per type. */
export const normalizeFieldCatalog = (payload: any): FormFieldCatalog =>
  Object.fromEntries(
    Object.entries(payload ?? {}).map(([type, fields]) => [
      type,
      Array.isArray(fields)
        ? Object.fromEntries(
            fields.map((f: any) =>
              typeof f === "string" ? [f, f] : [f.field, f.heading ?? f.label ?? f.field],
            ),
          )
        : (fields as Record<string, string>),
    ]),
  );

/** One policy object or a list of them. */
export const toPolicyFindings = (payload: any): OtPolicyFinding[] => {
  const list = asArray<any>(payload, ["policies"]);
  if (list.length) return list.map(normalizeOtPolicyFinding);
  return payload?.policyName || payload?.findings ? [normalizeOtPolicyFinding(payload)] : [];
};

/* ============================================================
 * Blob / download helpers
 * ============================================================ */

// const extractFilename = (
//   disposition: string | undefined,
//   fallback: string,
// ): string => {
//   if (!disposition) return fallback;
//   const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
//   if (match?.[1]) {
//     try {
//       return decodeURIComponent(match[1].replace(/['"]/g, ""));
//     } catch {
//       return match[1].replace(/['"]/g, "");
//     }
//   }
//   return fallback;
// };

// const validateBlob = async (blob: Blob, defaultMessage: string) => {
//   if (!blob || blob.size === 0) {
//     throw new Error("Downloaded file is empty.");
//   }
//   if (
//     blob.type?.includes("application/json") ||
//     blob.type?.includes("text/plain")
//   ) {
//     const text = await blob.text();
//     let errMsg = defaultMessage;
//     try {
//       const json = JSON.parse(text);
//       if (json.message) errMsg = json.message;
//     } catch {
//       if (text) errMsg = text;
//     }
//     throw new Error(errMsg);
//   }
// };

// const triggerDownload = (blob: Blob, filename: string) => {
//   const url = window.URL.createObjectURL(blob);
//   const link = document.createElement("a");
//   link.href = url;
//   link.setAttribute("download", filename);
//   document.body.appendChild(link);
//   link.click();
//   link.remove();
//   window.URL.revokeObjectURL(url);
// };

/* ============================================================
 * Service
 * ============================================================ */

class ComplianceService {
  /* ---------------- Rules ---------------- */
  async getRules(params: ListRulesParams = {}): Promise<Rule[]> {
    const res = await apiService.get(API_ENDPOINTS.COMPLIANCE.RULES.LIST, {
      params,
    });
    return asArray<any>(unwrap(res), ["rules"]).map(normalizeRule);
  }

  async updateRule(
    id: string,
    payload: UpdateRulePayload,
  ): Promise<Rule> {
    const res = await apiService.put(
      API_ENDPOINTS.COMPLIANCE.RULES.UPDATE(String(id)),
      payload,
    );
    return normalizeRule(unwrap(res));
  }

  async approveRule(
    id: string,
    payload: ApproveRulePayload,
  ): Promise<Rule> {
    const res = await apiService.post(
      API_ENDPOINTS.COMPLIANCE.RULES.APPROVE(String(id)),
      payload,
    );
    return normalizeRule(unwrap(res));
  }

  async getRuleHistory(id: string): Promise<RuleHistory[]> {
    const res = await apiService.get(
      API_ENDPOINTS.COMPLIANCE.RULES.HISTORY(String(id)),
    );
    return asArray<any>(unwrap(res), ["history"]).map(normalizeRuleHistory);
  }

  /* ---------------- State rates ---------------- */
  async getStateRates(params: ListStateRatesParams): Promise<StateRate[]> {
    const res = await apiService.get(
      API_ENDPOINTS.COMPLIANCE.STATE_RATES.LIST,
      { params },
    );
    return asArray<any>(unwrap(res), ["rates"]).map(normalizeStateRate);
  }

  async createStateRate(
    payload: CreateStateRatePayload,
  ): Promise<StateRate> {
    const res = await apiService.post(
      API_ENDPOINTS.COMPLIANCE.STATE_RATES.CREATE,
      payload,
    );
    return normalizeStateRate(unwrap(res));
  }

  async updateStateRate(
    id: string,
    payload: Partial<CreateStateRatePayload>,
  ): Promise<StateRate> {
    const res = await apiService.put(
      API_ENDPOINTS.COMPLIANCE.STATE_RATES.UPDATE(String(id)),
      payload,
    );
    return normalizeStateRate(unwrap(res));
  }

  async approveStateRate(
    id: string,
    payload: ApprovalPayload,
  ): Promise<StateRate> {
    const res = await apiService.post(
      API_ENDPOINTS.COMPLIANCE.STATE_RATES.APPROVE(String(id)),
      payload,
    );
    return normalizeStateRate(unwrap(res));
  }

  async approveAllStateRates(
    state: StateCode,
    kind: StateRateKind,
    payload: ApprovalPayload,
  ): Promise<void> {
    await apiService.post(
      API_ENDPOINTS.COMPLIANCE.STATE_RATES.APPROVE_ALL,
      payload,
      { params: { state, kind } },
    );
  }

  async deleteStateRate(id: string): Promise<void> {
    await apiService.delete(
      API_ENDPOINTS.COMPLIANCE.STATE_RATES.DELETE(String(id)),
    );
  }

  /* ---------------- PF / ESI ---------------- */
  async getPfEsiDecisions(employeeId?: string): Promise<PfEsiDecision[]> {
    const res = await apiService.get(
      API_ENDPOINTS.COMPLIANCE.PF_ESI.DECISIONS,
      { params: employeeId ? { employeeId } : undefined },
    );
    return asArray<any>(unwrap(res), ["decisions"]).map(
      normalizePfEsiDecision,
    );
  }

  async createPfEsiDecision(
    payload: CreatePfEsiDecisionPayload,
  ): Promise<PfEsiDecision> {
    const res = await apiService.post(
      API_ENDPOINTS.COMPLIANCE.PF_ESI.DECISIONS,
      payload,
    );
    return normalizePfEsiDecision(unwrap(res));
  }

  async deletePfEsiDecision(id: string): Promise<void> {
    await apiService.delete(
      API_ENDPOINTS.COMPLIANCE.PF_ESI.DELETE_DECISION(String(id)),
    );
  }

  /* ---------------- Forms ---------------- */
  async getFormFields(): Promise<FormFieldCatalog> {
    const res = await apiService.get(API_ENDPOINTS.COMPLIANCE.FORMS.FIELDS);
    return normalizeFieldCatalog(unwrap(res));
  }

  async getForms(state?: StateCode): Promise<FormLayout[]> {
    const res = await apiService.get(API_ENDPOINTS.COMPLIANCE.FORMS.LIST, {
      params: state ? { state } : undefined,
    });
    return asArray<any>(unwrap(res), ["forms"]).map(normalizeFormLayout);
  }

  async createForm(
    payload: CreateFormLayoutPayload,
  ): Promise<FormLayout> {
    const res = await apiService.post(
      API_ENDPOINTS.COMPLIANCE.FORMS.CREATE,
      payload,
    );
    return normalizeFormLayout(unwrap(res));
  }

  async updateForm(
    id: string,
    payload: CreateFormLayoutPayload,
  ): Promise<FormLayout> {
    const res = await apiService.put(
      API_ENDPOINTS.COMPLIANCE.FORMS.UPDATE(String(id)),
      payload,
    );
    return normalizeFormLayout(unwrap(res));
  }

  async approveForm(
    id: string,
    payload: ApprovalPayload,
  ): Promise<FormLayout> {
    const res = await apiService.post(
      API_ENDPOINTS.COMPLIANCE.FORMS.APPROVE(String(id)),
      payload,
    );
    return normalizeFormLayout(unwrap(res));
  }

  async deleteForm(id: string): Promise<void> {
    await apiService.delete(
      API_ENDPOINTS.COMPLIANCE.FORMS.DELETE(String(id)),
    );
  }

  async exportForm(params: FormExportParams): Promise<ReportEnvelope> {
    const res = await apiService.get(API_ENDPOINTS.COMPLIANCE.FORMS.EXPORT, {
      params,
    });
    return unwrap<ReportEnvelope>(res);
  }

  /* ---------------- Controls ---------------- */
  async getOtHeadroom(params: HeadroomParams): Promise<HeadroomRow[]> {
    const res = await apiService.get(
      API_ENDPOINTS.COMPLIANCE.CONTROLS.OT_HEADROOM,
      { params },
    );
    return asArray<any>(unwrap(res), ["rows"]).map(normalizeHeadroomRow);
  }

  async getOtPolicyCheck(
    params: { state?: StateCode; asOf?: string } = {},
  ): Promise<OtPolicyFinding[]> {
    const res = await apiService.get(
      API_ENDPOINTS.COMPLIANCE.CONTROLS.OT_POLICY_CHECK,
      { params },
    );
    return toPolicyFindings(unwrap(res));
  }

  async getDashboard(year: number, state?: StateCode): Promise<DashboardData> {
    const res = await apiService.get(
      API_ENDPOINTS.COMPLIANCE.CONTROLS.DASHBOARD,
      { params: { year, ...(state ? { state } : {}) } },
    );
    return unwrap<DashboardData>(res);
  }

  async checkRoster(
    payload: RosterCheckPayload,
    state?: StateCode,
  ): Promise<RosterCheckResult[]> {
    const res = await apiService.post(
      API_ENDPOINTS.COMPLIANCE.CONTROLS.ROSTER_CHECK,
      payload,
      { params: state ? { state } : undefined },
    );
    return asArray<any>(unwrap(res));
  }

  async getWagePaymentStatus(
    year: number,
    month: number,
    state?: StateCode,
  ): Promise<WagePaymentStatusRow[]> {
    const res = await apiService.get(
      API_ENDPOINTS.COMPLIANCE.CONTROLS.WAGE_PAYMENT_STATUS,
      { params: { year, month, ...(state ? { state } : {}) } },
    );
    return toWagePaymentRows(unwrap(res));
  }

  async recordWagePayment(
    year: number,
    month: number,
    payload: RecordWagePaymentPayload,
  ): Promise<WagePaymentStatusRow> {
    const res = await apiService.post(
      API_ENDPOINTS.COMPLIANCE.CONTROLS.WAGE_PAYMENT,
      payload,
      { params: { year, month } },
    );
    return normalizeWagePaymentStatus(unwrap(res));
  }

  /* ---------------- Reports ---------------- */
  async generateReport(
    endpoint: string,
    params: ReportParams = {},
  ): Promise<ReportEnvelope> {
    const res = await apiService.get(endpoint, {
      params: { format: "excel", ...params },
    });
    return unwrap<ReportEnvelope>(res);
  }

  // async downloadFromEnvelope(
  //   envelope: ReportEnvelope,
  //   filename: string,
  // ): Promise<void> {

  //   const fileUrl = envelope?.fileUrl;
  //   if (!fileUrl) throw new Error("Report did not return a file URL");

  //   const response = await apiService.axiosInstance.get(fileUrl, {
  //     responseType: "blob",
  //   });

  //   const blob = response.data as Blob;
  //   await validateBlob(blob, "Failed to download report file.");

  //   const disposition =
  //     (response.headers?.["content-disposition"] as string | undefined) ?? "";
  //   triggerDownload(blob, extractFilename(disposition, filename));
  // }

  async downloadFromEnvelope(
    envelope: ReportEnvelope,
    filename: string,
  ): Promise<void> {
    const fileUrl = envelope?.fileUrl;
    if (!fileUrl) throw new Error("Report did not return a file URL");
    await apiService.downloadFromPath(fileUrl, filename);
  }

  async downloadReport(
    endpoint: string,
    params: ReportParams,
    filename: string,
  ): Promise<void> {
    const envelope = await this.generateReport(endpoint, params);
    await this.downloadFromEnvelope(envelope, filename);
  }
}

export const complianceService = new ComplianceService();