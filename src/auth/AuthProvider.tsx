import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { apiService } from "../services/api/api.config";
import { logger } from "../utils/logger";
import * as authApi from "./authApi";
import { clearSession, loadSession, saveSession } from "./authSession";
import { AuthContext } from "./authContext";
import type {
  AppRole,
  AuthContextValue,
  AuthSession,
  LoginOutcome,
  LoginRequest,
  Permission,
  SelectTenantRequest,
} from "./authTypes";

export const TOKEN_EXPIRY_EVENT = 'token-expiry-warning';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => loadSession());
  const isLoading = false;

  useEffect(() => {
    apiService.setAuthToken(session?.accessToken ?? null);
    logger.debug("Auth token updated on API service", {
      isAuthenticated: Boolean(session),
      userId: session?.user.userId,
      tenantId: session?.user.tenantId,
      roles: session?.user.roles,
    });
  }, [session]);

  const login = useCallback(
    async (request: LoginRequest): Promise<LoginOutcome> => {
      logger.info("Login started", {
        loginId: request.loginId,
        hasMobileNumber: Boolean(request.mobileNumber),
        tenantId: request.tenantId,
      });

      const outcome = await authApi.login(request);

      logger.info("Login completed", {
        outcome: outcome.type,
        userId: outcome.type === "authenticated" ? outcome.session?.user.userId : undefined,
        roles: outcome.type === "authenticated" ? outcome.session?.user.roles : undefined,
      });

      if (outcome.type === "authenticated" && outcome.session) {
        setSession(outcome.session);
        apiService.setAuthToken(outcome.session.accessToken);
      } else if (outcome.type === "mustChangePassword" && outcome.session) {
        setSession(outcome.session);
        apiService.setAuthToken(outcome.session.accessToken);
      }

      return outcome;
    },
    [],
  );

  const selectTenant = useCallback(
    async (request: SelectTenantRequest): Promise<LoginOutcome> => {
      logger.info("Tenant selection started", { tenantId: request.tenantId });
      const previewOutcome: any = await authApi.selectTenant(request);
      logger.info("Tenant selection completed", {
        tenantId: request.tenantId,
        outcome: previewOutcome.type,
        userId: previewOutcome.type === "authenticated" ? previewOutcome.session.user.userId : undefined,
      });
      // if (previewOutcome.type === 'failed') {
      //   return previewOutcome;
      // }
      // return previewOutcome;
      if (
        previewOutcome.type === "authenticated" &&
        previewOutcome.session
      ) {
        setSession(previewOutcome.session);
        saveSession(previewOutcome.session);
        apiService.setAuthToken(previewOutcome.session.accessToken);
      }

      return previewOutcome;
    },
    [],
  );

  const logout = useCallback(async () => {
    logger.info("Logout started", { userId: session?.user.userId });
    await authApi.logout();
    setSession(null);
    logger.info("Logout completed");
  }, [session?.user.userId]);

  const refreshSession = useCallback(async () => {
    logger.info("Session refresh started");
    const refreshedSession = await authApi.refreshSession();

    if (refreshedSession) {
      setSession(refreshedSession);
      apiService.setAuthToken(refreshedSession.accessToken);
      logger.info("Session refresh completed", {
        userId: refreshedSession.user.userId,
        tenantId: refreshedSession.user.tenantId,
        roles: refreshedSession.user.roles,
      });
      return refreshedSession;
    }

    logger.warn("Session refresh returned no session");
    return null;
  }, []);

  const sendMobileOtp = useCallback(
    async (mobileNumber: string): Promise<LoginOutcome> => {
      logger.info("Sending mobile OTP", { mobileNumber });
      return authApi.sendMobileOtp(mobileNumber);
    },
    []
  );

  const verifyMobileOtp = useCallback(
    async (mobileNumber: string, otp: string): Promise<LoginOutcome> => {
      logger.info("Verifying mobile OTP", { mobileNumber });
      const outcome: any = await authApi.verifyMobileOtp(mobileNumber, otp);

      if (outcome.type === "authenticated" ||
        (outcome.type === "mustChangePassword" && outcome.session)) {
        setSession(outcome.session);
        apiService.setAuthToken(outcome.session.accessToken);
      }

      return outcome;
    },
    []
  );

  const hasPermission = useCallback(
    (permission: Permission): boolean => {
      return session?.user?.permissions?.includes(permission) ?? false;
    },
    [session]
  );

  const hasAnyPermission = useCallback(
    (permissions: Permission[]): boolean => {
      const userPermissions = session?.user?.permissions ?? [];
      return permissions.some(permission => userPermissions.includes(permission));
    },
    [session]
  );

  const hasAllPermissions = useCallback(
    (permissions: Permission[]): boolean => {
      const userPermissions = session?.user?.permissions ?? [];
      return permissions.every(permission => userPermissions.includes(permission));
    },
    [session]
  );

  const hasRole = useCallback((role: AppRole): boolean => {
    if (!session?.user) return false;
    return session.user.roles.includes(role);
  }, [session]);

  const hasAnyRole = useCallback((roles: AppRole[]): boolean => {
    if (!session?.user) return false;
    return roles.some(role => session.user.roles.includes(role));
  }, [session]);

  const setSessionCall = useCallback((newSession: AuthSession | null) => {
    setSession(newSession);
    if (newSession) {
      saveSession(newSession);
      apiService.setAuthToken(newSession.accessToken);
    } else {
      clearSession();
      apiService.setAuthToken(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isLoading,
      isAuthenticated: Boolean(session),
      login,
      selectTenant,
      logout,
      refreshSession,
      sendMobileOtp,
      verifyMobileOtp,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
      hasRole,
      hasAnyRole,
      setSessionCall
    }),
    [isLoading, login, logout, refreshSession, selectTenant, session, hasPermission, hasAnyPermission, hasAllPermissions, hasRole, hasAnyRole, setSessionCall],
  );

  // Auto-refresh timer - refresh 2 minutes before expiry
  useEffect(() => {
    let refreshTimer: any | null = null;
    let isMounted = true;

    const scheduleRefresh = (expiresInSeconds: number) => {
      if (refreshTimer) {
        clearTimeout(refreshTimer);
        refreshTimer = null;
      }

      // Refresh 2 minutes (120 seconds) before expiry
      const refreshBuffer = 120;
      const refreshMs = Math.max((expiresInSeconds - refreshBuffer) * 1000, 5000);

      logger.debug(`Scheduling auto-refresh in ${Math.round(refreshMs / 1000)}s`);

      refreshTimer = setTimeout(async () => {
        if (!isMounted) return;

        logger.info("Auto-refreshing session before expiry");
        try {
          const newSession = await refreshSession();

          if (newSession && isMounted) {
            setSession(newSession);
            apiService.setAuthToken(newSession.accessToken);
            // Re-schedule for next cycle
            scheduleRefresh(newSession.expiresIn);
          } else if (isMounted) {
            logger.warn("Auto-refresh failed - session is null");
            // Don't logout, let the interceptor handle it
          }
        } catch (error) {
          logger.error("Auto-refresh error", { error });
          // Don't logout, let the interceptor handle it
        }
      }, refreshMs);
    };

    if (session) {
      const timeUntilExpiry = session.expiresAt - Date.now();
      if (timeUntilExpiry > 0) {
        const expiresInSeconds = Math.floor(timeUntilExpiry / 1000);
        scheduleRefresh(expiresInSeconds);
      } else {
        // Already expired - refresh immediately
        logger.warn("Session already expired, attempting immediate refresh");
        refreshSession().then(newSession => {
          if (newSession && isMounted) {
            setSession(newSession);
            apiService.setAuthToken(newSession.accessToken);
          }
        });
      }
    }

    return () => {
      isMounted = false;
      if (refreshTimer) {
        clearTimeout(refreshTimer);
        refreshTimer = null;
      }
    };
  }, [session, refreshSession]);

  // Dispatch token expiry events
  useEffect(() => {
    let checkInterval: any | null = null;

    if (session) {
      const checkTokenExpiry = () => {
        const timeUntilExpiry = session.expiresAt - Date.now();
        const secondsUntilExpiry = Math.floor(timeUntilExpiry / 1000);

        // Emit event at specific thresholds
        const thresholds = [300, 240, 180, 120, 60, 30, 15, 10, 5];
        thresholds.forEach(threshold => {
          if (secondsUntilExpiry <= threshold && secondsUntilExpiry > threshold - 2) {
            const event = new CustomEvent(TOKEN_EXPIRY_EVENT, {
              detail: {
                timeRemaining: secondsUntilExpiry,
                threshold,
                isCritical: threshold <= 60,
              }
            });
            window.dispatchEvent(event);

            logger.debug(`Token expiry event: ${secondsUntilExpiry}s remaining`);
          }
        });
      };

      checkInterval = setInterval(checkTokenExpiry, 1000);
    }

    return () => {
      if (checkInterval) {
        clearInterval(checkInterval);
      }
    };
  }, [session]);

  // Bootstrap - load session on mount
  useEffect(() => {
    let isMounted = true;

    const bootstrap = async () => {
      try {
        const storedSession = loadSession();
        if (storedSession && isMounted) {
          const timeUntilExpiry = storedSession.expiresAt - Date.now();
          const fiveMinutes = 5 * 60 * 1000;

          if (timeUntilExpiry < fiveMinutes) {
            logger.info("Token close to expiry on bootstrap, refreshing");
            const newSession = await refreshSession();
            if (newSession && isMounted) {
              setSession(newSession);
              apiService.setAuthToken(newSession.accessToken);
            } else if (isMounted) {
              // Don't clear session, let it expire naturally
              setSession(storedSession);
              apiService.setAuthToken(storedSession.accessToken);
            }
          } else if (isMounted) {
            setSession(storedSession);
            apiService.setAuthToken(storedSession.accessToken);
          }
        }
      } catch (error) {
        logger.error("Bootstrap auth failed", { error });
      }
    };

    bootstrap();

    return () => {
      isMounted = false;
    };
  }, [refreshSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}