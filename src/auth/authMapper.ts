import type { NavigateFunction } from "react-router-dom";
import type {
  AppRole,
  AuthResponse,
  AuthSession,
  AuthUser,
  CompanyDetails,
  LoginApiResponse,
  LoginOutcome,
  NavItem,
  Permission,
  UserAccess,
} from "./authTypes";

type JwtPayload = {
  roles?: string[];
  permissions?: string[];
  exp?: number;
};

function decodeJwtPayload(token: string): JwtPayload {
  try {
    const payload = token.split(".")[1];
    if (!payload) {
      return {};
    }

    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(
      normalized.length + ((4 - (normalized.length % 4)) % 4),
      "=",
    );

    return JSON.parse(window.atob(padded)) as JwtPayload;
  } catch {
    return {};
  }
}

export function parseJwtPermissions(token: string): Permission[] {
  const payload = decodeJwtPayload(token);
  const raw = Array.isArray(payload.permissions) ? payload.permissions : [];
  return raw.map((p) => String(p).toUpperCase()) as Permission[];
}

export function parseJwtRoles(token: string): string[] {
  const payload = decodeJwtPayload(token);
  return Array.isArray(payload.roles) ? payload.roles : [];
}

export function mapApiRoleToAppRole(role: string): AppRole {
  const normalized = role.toUpperCase();
  switch (normalized) {
    case "ADMIN": return "ADMIN";
    case "HR": return "HR";
    case "MANAGER": return "MANAGER";
    case "EMPLOYEE":
    case "ESS": return "EMPLOYEE";
    default: return normalized as AppRole;
  }
}

function uniqueRoles(roles: AppRole[]): AppRole[] {
  return Array.from(new Set(roles));
}

export function mapAuthResponseToSession(data: AuthResponse): AuthSession {
  // if (!data.accessToken || !data.refreshToken) {
  //   throw new Error("Token response is incomplete");
  // }
  if (!data.accessToken) {
    throw new Error("Token response is incomplete");
  }
  const refreshToken = data.refreshToken ?? "";

  const rawRoles = data.roles?.length
    ? data.roles
    : parseJwtRoles(data.accessToken);
  const roles = uniqueRoles(rawRoles.map(mapApiRoleToAppRole));
  const permissions = parseJwtPermissions(data.accessToken) as Permission[];

  const user: AuthUser = {
    userId: data.userId ?? "",
    tenantId: data.tenantId ?? "",
    subdomain: data.subdomain,
    email: data.email ?? "",
    roles,
    rawRoles,
    permissions,
    profilePic: data.profile?.profilePicUrl ?? "",
    employeeId: data.profile?.employeeId ?? ""
  };

  const company: CompanyDetails = {
    companyId: data.companyId ?? "",
    companyName: data.companyName ?? "",
    logoUrl: data.logoUrl ?? "",
  };

  return {
    accessToken: data.accessToken,
    refreshToken,
    tokenType: data.tokenType === "Bearer" ? "Bearer" : "Bearer",
    expiresIn: data.expiresIn ?? 0,
    expiresAt: Date.now() + (data.expiresIn ?? 0) * 1000,
    daysUntilPasswordExpiry: data.daysUntilPasswordExpiry,
    user,
    company,
    branchId: data.branchId ?? null,
    branchName: data.branchName ?? null,
    branchCode: data.branchCode ?? null,
    branchScoped: data.branchScoped,
    fiscalYearId: data.fiscalYearId,
    fiscalYearLabel: data.fiscalYearLabel,
    access: data.access,
  };
}

export function mapLoginResponseToOutcome(
  response: LoginApiResponse,
  loginId?: string,
): LoginOutcome {
  if (!response.success) {
    return {
      type: "failed",
      message: response.message || "Login failed",
    };
  }

  const data = response.data;
  if (!data) {
    return {
      type: "failed",
      message: "No data received from server",
    };
  }

  // Check for MFA setup required (even if authenticated)
  if (data.mfaSetupRequired && data.accessToken) {
    const session = mapAuthResponseToSession({
      ...data,
      refreshToken: data.refreshToken || "",
    });
    return {
      type: "authenticated",
      session,
      mfaSetupRequired: true,
    };
  }

  // Check for Multi-tenant selection
  if (data.multiTenant && data.tenants?.length) {
    return {
      type: "tenantSelection",
      tenants: data.tenants,
      email: data.email || loginId,
      sessionToken: data.sessionToken,
    };
  }

  // Check for MFA required
  if (data.mfaRequired) {
    return {
      type: "mfaRequired",
      sessionToken: data.sessionToken,
      mfaType: data.mfaType || "TOTP",
    };
  }

  // Check for must change password (even if authenticated)
  if (data.mustChangePassword && data.accessToken) {
    const session = mapAuthResponseToSession({
      ...data,
      refreshToken: data.refreshToken || "",
    });
    return {
      type: "mustChangePassword",
      session,
      email: data.email || loginId,
    };
  }

  // Check for successful authentication
  if (data.accessToken) {
    const session = mapAuthResponseToSession({
      ...data,
      refreshToken: data.refreshToken || "",
    });
    return {
      type: "authenticated",
      session,
    };
  }

  // Fallback for any other case
  return {
    type: "failed",
    message: response.message || "Login failed",
  };
}

// export function mapLoginResponseToOutcome(
//   response: LoginApiResponse,
//   loginId?: string,
// ): LoginOutcome {
//   const data = response.data;

//   if (!response.success || !data) {
//     return {
//       type: "failed",
//       message: response.message || "Login failed",
//     };
//   }

//   if (data.multiTenant && data.tenants?.length) {
//     return {
//       type: "tenantSelection",
//       tenants: data.tenants,
//       email: data.email || loginId || "",
//       sessionToken: data.sessionToken,
//     };
//   }

//   if (data.mfaRequired && data.sessionToken) {
//     return {
//       type: "mfaRequired",
//       sessionToken: data.sessionToken,
//       mfaType: data.mfaType,
//     };
//   }

//   if (data.accessToken) {
//     const session = mapAuthResponseToSession(data);

//     if (data.mfaSetupRequired) {
//       return {
//         type: "authenticated",
//         session,
//         mfaSetupRequired: true
//       }
//     }

//     if (data.mustChangePassword) {
//       return {
//         type: "mustChangePassword",
//         session,
//         email: data.email || loginId,
//       };
//     }

//     return {
//       type: "authenticated",
//       session,
//     };
//   }

//   if (data.mustChangePassword) {
//     return {
//       type: "mustChangePassword",
//       email: data.email || loginId,
//     };
//   }

//   // if(response.success && response.message == "Tenant selected") {
//   //   return {
//   //     type:"tenantSelected",
//   //     user: response?.data as TenantUser,
//   //     message: response.message
//   //   }
//   // }

//   return {
//     type: "failed",
//     message: response.message || "Unable to start your session",
//   };
// }

export function getDefaultRoute(user: AuthUser): string {
  if (user.roles.includes("ADMIN")) return "/admin/dashboard";
  if (user.roles.includes("HR")) return "/hr/dashboard";
  if (user.roles.includes("MANAGER")) return "/manager/dashboard";
  if (user.roles.includes("EMPLOYEE") || user.roles.includes("ESS")) return "/employee/dashboard";
  return "/unauthorized";
}

export function getWorkspaceLabel(user: AuthUser): string {
  if (user.roles.includes("ADMIN")) return "Admin Console";
  if (user.roles.includes("HR")) return "HR Workspace";
  if (user.roles.includes("MANAGER")) return "Manager Workspace";

  return "Employee Portal";
}

export function canShowNavItem(user: AuthUser, item: NavItem): boolean {
  const roleAllowed = item.roles.some((role) => user.roles.includes(role));
  const permissionAllowed =
    !item.permissions?.length ||
    item.permissions.every((permission) =>
      user.permissions.includes(permission),
    );

  return roleAllowed && permissionAllowed;
}

export function redirectAfterAuth(
  session: AuthSession | null,
  navigate: NavigateFunction,
) {
  if (!session) {
    navigate("/login", { replace: true });
    return;
  }
  if (hasWorkspaceContext(session)) {
    navigate(getDefaultRoute(session.user), { replace: true });
  } else {
    navigate("/branch-fiscal-year", {
      replace: true,
      state: { fromLogin: true },
    });
  }
}

export function hasWorkspaceContext(session: AuthSession | null): boolean {
  if (!session) return false;
  if (session.branchId) return true;
  if (session.fiscalYearId) return true;
  if (session.branchScoped === false) return true;
  return false;
}

export function redirectAfterSelect() {
  return "/settings/general/company-settings";
}

export function getAccessCodes(access?: UserAccess): Set<string> {
  const set = new Set<string>();
  if (!access) return set;
  if (access.admin) {
    return set;
  }
  (access.menu || []).forEach((mod) =>
    (mod.items || []).forEach((it) => set.add(it.code))
  );
  return set;
}

export function hasMenuAccess(access: UserAccess | undefined, code: string): boolean {
  if (!access) return false;
  if (access.admin) return true;
  return (access.menu || []).some((mod) =>
    (mod.items || []).some((it) => it.code === code)
  );
}

export function hasResourceAction(
  access: UserAccess | undefined,
  code: string,
  action: string
): boolean {
  if (!access) return false;
  if (access.admin) return true;
  const list = access.rights?.[code];
  return Array.isArray(list) && list.includes(action);
}

export function getResourceActions(
  access: UserAccess | undefined,
  code: string
): string[] {
  if (!access) return [];
  if (access.admin) return ["VIEW", "NEW", "EDIT", "DELETE", "EXPORT", "UPLOAD", "PROCESS", "APPROVE", "REJECT", "PRINT"];
  return access.rights?.[code] ?? [];
}