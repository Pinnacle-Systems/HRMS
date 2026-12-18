import { API_ENDPOINTS, apiService } from "../index";

export interface LeaveDelegation {
    id: string;
    delegatorEmployeeId: string;
    delegatorName: string;
    delegateEmployeeId: string;
    delegateName: string;
    fromDate: string; // YYYY-MM-DD
    toDate: string;   // YYYY-MM-DD
    reason: string;
    status: string;
}

export interface CreateLeaveDelegationPayload {
    delegatorEmployeeId: string;
    delegateEmployeeId: string;
    fromDate: string;
    toDate: string;
    reason: string;
}

export const leaveDelegationService = {
    getAll: () =>
        apiService.get<LeaveDelegation[]>(API_ENDPOINTS.LEAVE.LEAVE_DELEGATION.GET_ALL),

    create: (payload: CreateLeaveDelegationPayload) =>
        apiService.post<LeaveDelegation>(
            API_ENDPOINTS.LEAVE.LEAVE_DELEGATION.CREATE,
            payload,
        ),

    revoke: (id: string) =>
        apiService.delete(API_ENDPOINTS.LEAVE.LEAVE_DELEGATION.REVOKE(id)),
};