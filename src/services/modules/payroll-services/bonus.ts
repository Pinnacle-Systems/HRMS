

// ============ Types ============

import { apiService } from "../../api/api.config";
import { API_ENDPOINTS } from "../../api/endpoints";

export type BonusStatus = "DRAFT" | "APPROVED" | "PAID" | string;

export interface BonusEntry {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  bonusTypeId: string;
  bonusType: string;
  year: number;
  month: number;
  amount: number;
  tdsAmount: number;
  status: BonusStatus;
  remarks: string;
  createdBy: string;
  approvedBy: string | null;
  approvedAt: string | null;
}

export interface BonusType {
  id: string;
  name: string;
}

export interface SkippedBonusEntry {
  id: string;
  employee: string;
  reason: string;
}

// GET /api/v1/payroll/bonuses
export interface BonusListQuery {
  year: number;
  month: number;
  status?: string;
  departmentId?: string;
}

export interface BonusListData {
  entries: BonusEntry[];
  count: number;
  totalAmount: number;
  totalTds: number;
}

// POST /api/v1/payroll/bonuses
export interface CreateBonusRequest {
  year: number;
  month: number;
  bonusTypeId: string;
  employeeIds?: string[];
  departmentId?: string;
  employeeGroupId?: string;
  allEmployees?: boolean;
  mode: string;
  value: number;
  remarks?: string;
}

export interface CreateBonusData {
  done: BonusEntry[];
  skipped: SkippedBonusEntry[];
}

// POST /api/v1/payroll/bonuses/approve
export interface ApproveBonusRequest {
  ids: string[];
}

export interface ApproveBonusData {
  done: BonusEntry[];
  skipped: SkippedBonusEntry[];
}

// PUT /api/v1/payroll/bonuses/{id}
export interface UpdateBonusRequest {
  amount: number;
  tdsAmount: number;
  pfAmount: number;
  remarks: string;
}

// ============ Service ============

export const bonusService = {
  async getBonuses(params: BonusListQuery) {
    return apiService.get<BonusListData>(API_ENDPOINTS.PAYROLL.BONUS.BASE, { params });
  },

  async getBonusTypes() {
    return apiService.get<BonusType[]>(API_ENDPOINTS.PAYROLL.BONUS.TYPES);
  },

  async createBonus(payload: CreateBonusRequest) {
    return apiService.post<CreateBonusData>(
      API_ENDPOINTS.PAYROLL.BONUS.CREATE,
      payload,
    );
  },

  async approveBonuses(payload: ApproveBonusRequest) {
    return apiService.post<ApproveBonusData>(
      API_ENDPOINTS.PAYROLL.BONUS.APPROVE,
      payload,
    );
  },

  async updateBonus(id: string, payload: UpdateBonusRequest) {
    return apiService.put<BonusEntry>(API_ENDPOINTS.PAYROLL.BONUS.UPDATE(id), payload);
  },

  async deleteBonus(id: string) {
    return apiService.delete(API_ENDPOINTS.PAYROLL.BONUS.DELETE(id));
  },
};