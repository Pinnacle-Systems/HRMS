import { apiService } from "../../api/api.config";
import { API_ENDPOINTS } from "../../api/endpoints";

// ============ Types ============

export type ArrearStatus = "DRAFT" | "APPROVED" | "PAID" | "PENDING" | string;

export interface ArrearMonthBreakup {
  year: number;
  month: number;
  paid: number;
  revised: number;
  alreadyArrear: number;
  difference: number;
  pfDifference: number;
}

export interface ArrearEntry {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  source: string;
  revisionId: string | null;
  label: string;
  year: number;
  month: number;
  amount: number;
  pfAmount: number;
  tdsAmount: number;
  status: ArrearStatus;
  remarks: string;
  createdBy: string;
  approvedBy: string | null;
  approvedAt: string | null;
  months?: ArrearMonthBreakup[];
}

export interface SkippedArrearEntry {
  id: string;
  employee: string;
  reason: string;
}

export interface ArrearListQuery {
  year: number;
  month: number;
  status?: string;
  departmentId?: string;
}

export interface ArrearListData {
  entries: ArrearEntry[];
  count: number;
  totalAmount: number;
  totalTds: number;
}

export interface PendingArrear {
  queueId: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  revisionId: string;
  revisionCode: string;
  effectiveFrom: string;
  months: ArrearMonthBreakup[];
  amount: number;
  pfAmount: number;
  note: string;
}

export interface CreateManualArrearRequest {
  year: number;
  month: number;
  employeeId: string;
  amount: number;
  pfAmount: number;
  tdsAmount: number;
  reason: string;
}

export interface CalculateArrearsRequest {
  year: number;
  month: number;
  queueIds: string[];
}

export interface CalculateArrearsData {
  done: ArrearEntry[];
  skipped: SkippedArrearEntry[];
}

export interface ApproveArrearRequest {
  ids: string[];
}

export interface ApproveArrearData {
  done: ArrearEntry[];
  skipped: SkippedArrearEntry[];
}

export interface UpdateArrearRequest {
  amount: number;
  tdsAmount: number;
  pfAmount: number;
  remarks: string;
}

// ============ Service ============

export const arrearsService = {
  async getArrears(params: ArrearListQuery) {
    return apiService.get<ArrearListData>(API_ENDPOINTS.PAYROLL.ARREARS.BASE, { params });
  },

  async getPending() {
    return apiService.get<PendingArrear[]>(API_ENDPOINTS.PAYROLL.ARREARS.PENDING);
  },

  async createManual(payload: CreateManualArrearRequest) {
    return apiService.post<ArrearEntry>(
      API_ENDPOINTS.PAYROLL.ARREARS.MANUAL,
      payload,
    );
  },

  async calculate(payload: CalculateArrearsRequest) {
    return apiService.post<CalculateArrearsData>(
      API_ENDPOINTS.PAYROLL.ARREARS.CALCULATE,
      payload,
    );
  },

  async approve(payload: ApproveArrearRequest) {
    return apiService.post<ApproveArrearData>(
      API_ENDPOINTS.PAYROLL.ARREARS.APPROVE,
      payload,
    );
  },

  async update(id: string, payload: UpdateArrearRequest) {
    return apiService.put<ArrearEntry>(
      API_ENDPOINTS.PAYROLL.ARREARS.UPDATE(id),
      payload,
    );
  },

  async delete(id: string) {
    return apiService.delete(API_ENDPOINTS.PAYROLL.ARREARS.DELETE(id));
  },
};