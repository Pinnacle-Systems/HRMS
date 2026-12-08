import { apiService } from "../api/api.config";
import { API_ENDPOINTS } from "../api/endpoints";

export interface GetDepartmentParams {
  page?: number;
  size?: number;
  sort?: string;
  search?: string;
  isActive?: boolean;
  branchId?: string;
  departmentHeadId?: string;
}

export interface SubDepartment {
  id: string;
  departmentId: string;
  departmentName: string;
  subDepartmentName: string;
  subDepartmentCode: string;
  createdAt: string;
  updatedAt: string;
  active: boolean;
}

export interface SubDepartmentPayload {
  subDepartmentName: string;
  subDepartmentCode: string;
}

export interface GetSubDepartmentsParams {
  departmentId?: string;
  activeOnly?: boolean;
  search?: string;
  page?: number;
  size?: number;
  sort?: string | string[];
}

export interface SubDepartmentApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

export interface PaginatedSubDepartments {
  totalElements: number;
  totalPages: number;
  content: SubDepartment[];
}

class DepartmentService {
  async getDepartments(params?: GetDepartmentParams | Record<string, unknown>) {
    return apiService.get(API_ENDPOINTS.DEPARTMENT.BASE, { params });
  }

  async deleteDepartmentById(id: any) {
    return apiService.delete(API_ENDPOINTS.DEPARTMENT.DELETE(id));
  }

  async getDepartmentById(id: any) {
    return apiService.get(API_ENDPOINTS.DEPARTMENT.GET_BY_ID(id));
  }

  async getDepartmentByBranchId(bid: any) {
    return apiService.get(API_ENDPOINTS.DEPARTMENT.GET_BY_BRANCHID(bid));
  }

  async getActiveDepartments(params?: any) {
    return apiService.get(API_ENDPOINTS.DEPARTMENT.GET_ACTIVE, { params });
  }

  async toggleDepartmentById(id: any) {
    return apiService.patch(API_ENDPOINTS.DEPARTMENT.PATCH(id));
  }

  async createDepartment(payload: any) {
    return apiService.post(API_ENDPOINTS.DEPARTMENT.CREATE, payload);
  }

  async updateDepartment(id: any, payload:any) {
    return apiService.put(API_ENDPOINTS.DEPARTMENT.UPDATE(id), payload);
  }

  async getSubDepartments(params?: GetSubDepartmentsParams) {
    return apiService.get<
      SubDepartmentApiResponse<PaginatedSubDepartments | SubDepartment[]>
    >(API_ENDPOINTS.SUB_DEPARTMENT.BASE, { params });
  }

  async getSubDepartmentsByDepartmentId(
    departmentId: string,
    activeOnly?: boolean,
  ) {
    return apiService.get<SubDepartmentApiResponse<SubDepartment[]>>(
      API_ENDPOINTS.SUB_DEPARTMENT.GET_BY_DEPARTMENT_ID(departmentId),
      { params: activeOnly === undefined ? undefined : { activeOnly } },
    );
  }

  async getSubDepartmentById(id: string) {
    return apiService.get<SubDepartmentApiResponse<SubDepartment>>(
      API_ENDPOINTS.SUB_DEPARTMENT.GET_BY_ID(id),
    );
  }

  async createSubDepartment(
    departmentId: string,
    payload: SubDepartmentPayload,
  ) {
    return apiService.post<SubDepartmentApiResponse<SubDepartment>>(
      API_ENDPOINTS.SUB_DEPARTMENT.CREATE_BY_DEPARTMENT_ID(departmentId),
      payload,
    );
  }

  async updateSubDepartment(id: string, payload: SubDepartmentPayload) {
    return apiService.put<SubDepartmentApiResponse<SubDepartment>>(
      API_ENDPOINTS.SUB_DEPARTMENT.UPDATE(id),
      payload,
    );
  }

  async deleteSubDepartment(id: string) {
    return apiService.delete<SubDepartmentApiResponse<Record<string, never>>>(
      API_ENDPOINTS.SUB_DEPARTMENT.DELETE(id),
    );
  }

  async toggleSubDepartmentActive(id: string) {
    return apiService.patch<SubDepartmentApiResponse<SubDepartment>>(
      API_ENDPOINTS.SUB_DEPARTMENT.TOGGLE_ACTIVE(id),
    );
  }
}
export const departmentService = new DepartmentService();
