import type { AuthSession } from "./authTypes";
import { logger } from "../utils/logger";

const AUTH_STORAGE_KEY = "hrms.auth.session";
const AUTH_COMPANY_KEY = "hrms.company.details";
const PAGE_HISTORY_KEY_PREFIX = "hrms-page-history-";

export function saveSession(session: AuthSession): void {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  logger.debug("Saved auth session", {
    userId: session.user.userId,
    tenantId: session.user.tenantId,
    roles: session.user.roles,
    expiresAt: session.expiresAt,
  });
}

// export function loadSession(): AuthSession | null {
//   const raw = localStorage.getItem(AUTH_STORAGE_KEY);

//   if (!raw) {
//     logger.debug("No stored auth session found");
//     return null;
//   }

//   try {
//     const session = JSON.parse(raw) as AuthSession;
//     if (!session.accessToken || !session.refreshToken || !session.user) {
//       logger.warn("Stored auth session is incomplete; clearing it");
//       clearSession();
//       return null;
//     }

//     if (session.expiresAt && session.expiresAt < Date.now()) {
//       logger.debug("Access token expired; retaining session for refresh");
//     }

//     logger.debug("Loaded auth session", {
//       userId: session.user.userId,
//       tenantId: session.user.tenantId,
//       roles: session.user.roles,
//       expiresAt: session.expiresAt,
//     });
//     return session;
//   } catch {
//     logger.warn("Stored auth session could not be parsed; clearing it");
//     clearSession();
//     return null;
//   }
// }

export function loadSession(): AuthSession | null {
  const raw = localStorage.getItem(AUTH_STORAGE_KEY);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw) as AuthSession;
    if (!session.accessToken || !session.refreshToken || !session.user) {
      clearSession();
      return null;
    }
    // Normalize missing fields from older sessions
    session.user.permissions = session.user.permissions ?? [];
    session.user.roles = session.user.roles ?? [];
    session.user.rawRoles = session.user.rawRoles ?? session.user.roles;
    session.user.profilePic = session.user.profilePic ?? "";
    session.user.employeeId = session.user.employeeId ?? "";
    session.company = session.company ?? { companyId: "", companyName: "", logoUrl: "" };
    return session;
  } catch {
    clearSession();
    return null;
  }
}

export function shouldRefreshSession(session: AuthSession | null): boolean {
  if (!session) return false;
  
  const timeUntilExpiry = session.expiresAt - Date.now();
  const fiveMinutes = 5 * 60 * 1000;
  
  // Refresh if less than 5 minutes remaining
  return timeUntilExpiry < fiveMinutes;
}

export function clearSession(): void {
  localStorage.removeItem(AUTH_STORAGE_KEY);
  localStorage.removeItem(AUTH_COMPANY_KEY);
  clearPageHistories();
  logger.debug("Cleared auth session");
}

export function clearPageHistories(): void {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PAGE_HISTORY_KEY_PREFIX))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // Session cleanup should still complete if page-history storage is unavailable.
  }
}

export function getAccessToken(): string | null {
  return loadSession()?.accessToken ?? null;
}

export function getRefreshToken(): string | null {
  return loadSession()?.refreshToken ?? null;
}

export function updateAccessToken(
  accessToken: string,
  expiresIn?: number,
   additionalData?: Partial<Omit<AuthSession, 'accessToken' | 'expiresIn' | 'expiresAt'>>
): AuthSession | null {
  const session = loadSession();

  if (!session) {
    return null;
  }

  const updatedSession: AuthSession = {
    ...session,
    ...additionalData, 
    accessToken,
    expiresIn: expiresIn ?? session.expiresIn,
    expiresAt: expiresIn ? Date.now() + expiresIn * 1000 : session.expiresAt,
  };

  saveSession(updatedSession);
  return updatedSession;
}

export function isTokenExpiringSoon(session: AuthSession | null, bufferSeconds: number = 120): boolean {
  if (!session) return false;
  
  const timeUntilExpiry = session.expiresAt - Date.now();
  const bufferMs = bufferSeconds * 1000;
  
  return timeUntilExpiry < bufferMs;
}

export function getTimeUntilExpiry(session: AuthSession | null): number {
  if (!session) return 0;
  return Math.max(0, session.expiresAt - Date.now());
}