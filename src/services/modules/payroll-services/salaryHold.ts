import { API_ENDPOINTS, apiService } from "../../index";

export type SalaryHoldStatus = "ACTIVE" | "RELEASED" | "CANCELLED" | string;

export interface SalaryHold {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  mode: string;
  value: number;
  startYear: number;
  startMonth: number;
  endYear: number;
  endMonth: number;
  heldSoFar: number;
  monthsHeld: number;
  status: SalaryHoldStatus;
  due: boolean;
  remarks: string;
}

export interface ProbationEndingRow {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  joiningDate: string;
  probationMonths: number;
  probationEnds: string;
  confirmationDate: string;
  holdId?: string;
  heldSoFar?: number;
}

export interface CreateSalaryHoldPayload {
  employeeId: string;
  mode: string;
  value: number;
  months: number;
  startYear: number;
  startMonth: number;
  remarks?: string;
}

export interface ReleaseHoldPayload {
  year: number;
  month: number;
  queueIds?: string[];
}

export interface ReleaseSkipped {
  id: string;
  employee: string;
  reason: string;
}

export interface ReleaseResult {
  done: any[];
  skipped: ReleaseSkipped[];
}

export const salaryHoldService = {
  getHolds: (status?: string) =>
    apiService.get<SalaryHold[]>(API_ENDPOINTS.PAYROLL.SALARY_HOLD.BASE, {
      params: status ? { status } : undefined,
    }),

  getProbationEnding: (days = 30) =>
    apiService.get<ProbationEndingRow[]>(
      API_ENDPOINTS.PAYROLL.SALARY_HOLD.PROBATION_ENDING,
      { params: { days } },
    ),

  createHold: (payload: CreateSalaryHoldPayload) =>
    apiService.post<SalaryHold>(API_ENDPOINTS.PAYROLL.SALARY_HOLD.BASE, payload),

  release: (payload: ReleaseHoldPayload) =>
    apiService.post<ReleaseResult>(API_ENDPOINTS.PAYROLL.SALARY_HOLD.RELEASE, payload),

  cancelHold: (id: string) =>
    apiService.delete(API_ENDPOINTS.PAYROLL.ARREARS.DELETE(id)),
};