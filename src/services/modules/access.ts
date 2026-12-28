import { apiService } from "../api/api.config";
import { API_ENDPOINTS } from "../api/endpoints";

/* ------------------------------------------------------------------ */
/* Types — aligned to Access Control.txt Swagger                      */
/* ------------------------------------------------------------------ */

export type ResourceType = "TRANSACTION" | "MASTER" | "REPORT" | "DASHBOARD" | "PRIVILEGE";

export interface ResourceAction {
  code: string;
  label: string;
  granted?: boolean;
}

export interface AccessResource {
  code: string;
  name: string;
  type: ResourceType;
  actions: ResourceAction[];
}

export interface AccessModuleGroup {
  module: string;
  resources: AccessResource[];
}

/** Swagger returns rights as a NUMBER (count), not array */
export interface AccessRole {
  id: string;
  name: string;         // CAPS, used in tokens & approval settings
  label: string;
  description?: string;
  system: boolean;      // ADMIN, HR, MANAGER, ESS
  status: "ACTIVE" | "INACTIVE" | string;
  users: number;
  rights: number;       // count of rights (per Swagger)
}

export interface AccessGrant {
  resource: string;     // "aadhaar" (resourceCode) — confirmed by /me/rights
  action: string;       // "VIEW"
}

export interface MyRights {
  roles: string[];
  admin: boolean;
  rights: Record<string, string[]>; // resourceCode -> [actions]
}

export interface EnforcementStatus {
  mode: "LOG_ONLY" | "ENFORCE" | string;
  callsChecked: number;
  wouldRefuse: number;
  refused?: Array<{ resource: string; action: string; at?: string }>;
  last200?: Array<{ resource: string; action: string; at?: string }>;
}

export interface CreateRolePayload {
  label: string;
  description?: string;
  status?: string;          // present in Swagger create body
  copyFromRoleId?: string;
}

export interface UpdateRolePayload {
  label?: string;
  description?: string;
  status?: "ACTIVE" | "INACTIVE" | string;
  copyFromRoleId?: string;  // present in Swagger edit body (rarely used)
}

export interface CloneRolePayload { label?: string; }

export interface GetResourcesParams { roleId?: string; }
export interface GetEnforcementParams { clear?: boolean; }

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

const RESERVED_NAMES = ["ADMIN", "HR", "MANAGER", "ESS", "SUPER_USER"];

export const isReservedName = (label: string) =>
  RESERVED_NAMES.includes(label.trim().toUpperCase());

/**
 * `/me/rights` keys rights by resourceCode only (`"aadhaar"`).
 * Use this for matching effective rights; use `module:code` only as a UI key.
 */
export const rightsKey = (resourceCode: string) => resourceCode;

export const uiKey = (module: string, code: string) => `${module}:${code}`;

export function accessErrorMessage(e: any): string {
  const status = e?.response?.status;
  const body = e?.response?.data;
  if (status === 409) return body?.message || "A role with that name already exists";
  if (status === 400) return body?.message || "Reserved or invalid role name";
  if (status === 403) return body?.message || "Access denied (enforcement mode)";
  return body?.message || e?.message || "Request failed";
}

/* ------------------------------------------------------------------ */
/* Service                                                            */
/* ------------------------------------------------------------------ */

class AccessService {
  /* ---- Roles ---- */

  async listRoles() {
    return apiService.get(API_ENDPOINTS.ACCESS.ROLES);
  }

  async createRole(payload: CreateRolePayload) {
    return apiService.post(API_ENDPOINTS.ACCESS.ROLES, payload);
  }

  async getRole(id: string) {
    return apiService.get(API_ENDPOINTS.ACCESS.ROLE(id));
  }

  async updateRole(id: string, payload: UpdateRolePayload) {
    return apiService.put(API_ENDPOINTS.ACCESS.ROLE(id), payload);
  }

  async cloneRole(id: string, payload: CloneRolePayload = {}) {
    return apiService.post(API_ENDPOINTS.ACCESS.CLONE(id), payload);
  }

  async deleteRole(id: string) {
    return apiService.delete(API_ENDPOINTS.ACCESS.ROLE(id));
  }

  /* ---- Rights grid ---- */

  async getResources(params?: GetResourcesParams) {
    return apiService.get(API_ENDPOINTS.ACCESS.RESOURCES, { params });
  }

  async saveRights(roleId: string, grants: AccessGrant[]) {
    return apiService.put(API_ENDPOINTS.ACCESS.RIGHTS(roleId), { grants });
  }

  async resetRights(roleId: string) {
    return apiService.post(API_ENDPOINTS.ACCESS.RESET(roleId));
  }

  /* ---- Enforcement diagnostics ---- */

  async getEnforcement(params?: GetEnforcementParams) {
    return apiService.get(API_ENDPOINTS.ACCESS.ENFORCEMENT, { params });
  }

  /* ---- My effective rights ---- */

  async getMyRights() {
    return apiService.get(API_ENDPOINTS.ME.RIGHTS);
  }
}

export const accessService = new AccessService();