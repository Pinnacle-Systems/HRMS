import { apiService } from "../services/api/api.config";
import { API_ENDPOINTS } from "../services/api/endpoints";
import { logger } from "../utils/logger";
import { mapAuthResponseToSession, mapLoginResponseToOutcome } from "./authMapper";
import { companyService } from "../services/modules/company";
import { saveCompanyDetails } from "../utils/companyDetails";
import {
  clearSession,
  getRefreshToken,
  loadSession,
  saveSession,
  updateAccessToken,
} from "./authSession";
import type {
  ActivateInviteRequest,
  ApiResponse,
  AuthResponse,
  AuthSession,
  LoginApiResponse,
  LoginOutcome,
  LoginRequest,
  MfaEnableRequest,
  MfaSetupRequest,
  MfaSetupResponse,
  MfaVerifyRequest,
  PasswordChangeRequest,
  ProfilePictureResponse,
  SelectSessionContextResponse,
  SelectTenantRequest,
  SessionContextResponse,
  SessionContextSelection,
  SetPasswordRequest,
  SignupRequest,
  UserProfile,
  VerifyOtpRequest,
} from "./authTypes";

async function loadAndSaveCompanyDetails(session: AuthSession): Promise<void> {
  try {
    const roles = session.user.roles ?? [];
    if (!session.company.companyId || (
      roles.includes("EMPLOYEE") && !roles.includes("ADMIN") &&
      !roles.includes("MANAGER") && !roles.includes("HR")
    )) {
      saveCompanyDetails({ stateId: "", cityId: "", companyAddress: "", gstNo: "", cityName: "", phone: "", stateName: "", pincode: "" });
      return;
    }

    const response: any = await companyService.getCompanyById(session.company.companyId);
    const company = response?.data ?? response;

    saveCompanyDetails({
      stateId: company?.stateId ?? "",
      cityId: company?.cityId ?? "",
      companyAddress: company?.companyAddress ?? "",
      gstNo: company?.gstNo ?? "",
      cityName: company?.cityName ?? "",
      phone: company?.phone ?? "",
      stateName: company?.stateName ?? "",
      pincode: company?.pincode ?? ""
    });
  } catch (error) {
    saveCompanyDetails({ stateId: "", cityId: "", companyAddress: "", gstNo: "", cityName: "", phone: "", stateName: "", pincode: "" });
  }
}

export function buildLoginRequest(params: {
  loginId?: string;
  password?: string;
  mobileNumber?: string;
  mobileOtp?: string;
  tenantId?: string;
}): LoginRequest {
  const request: LoginRequest = {};
  request.forceLogin = true;
  if (params.tenantId) {
    request.tenantId = params.tenantId;
  }

  if (params.loginId) {
    request.loginId = params.loginId;
  }

  if (params.password) {
    request.password = params.password;
  }

  if (params.mobileNumber) {
    request.mobileNumber = params.mobileNumber;
  }

  if (params.mobileOtp) {
    request.mobileOtp = params.mobileOtp;
  }

  return request;
}

export async function login(request: LoginRequest): Promise<LoginOutcome> {
  const response = (await apiService.post(
    API_ENDPOINTS.AUTH.LOGIN,
    request,
  )) as LoginApiResponse;
  const outcome: any = mapLoginResponseToOutcome(response, request.loginId);

  if (outcome.type === "authenticated") {
    saveSession(outcome.session);
    await loadAndSaveCompanyDetails(outcome.session);
  }

  if (outcome.type === "mustChangePassword" && outcome.session) {
    saveSession(outcome.session);
    await loadAndSaveCompanyDetails(outcome.session);
  }

  return outcome;
}

export async function selectTenant(
  request: SelectTenantRequest,
): Promise<LoginOutcome> {
  const headers: Record<string, string> = {};
  if (request.sessionToken) {
    headers.Authorization = `Bearer ${request.sessionToken}`;
  }

  const response = (await apiService.post(
    API_ENDPOINTS.AUTH.SELECT_TENANT,
    {
      email: request.email,
      tenantId: request.tenantId,
    },
    { headers }
  )) as LoginApiResponse;

  const outcome: any = mapLoginResponseToOutcome(response, request.email);

  if (outcome.type === "authenticated" ||
    (outcome.type === "mustChangePassword" && outcome.session)) {
    saveSession(outcome.session);
    await loadAndSaveCompanyDetails(outcome.session);
  }

  return outcome;
}

let refreshPromise: Promise<AuthSession | null> | null = null;

export async function refreshSession(): Promise<AuthSession | null> {
  // If refresh is already in progress, return that promise
  if (refreshPromise) {
    logger.debug("Refresh already in progress, returning existing promise");
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const refreshToken = getRefreshToken();

      if (!refreshToken) {
        logger.warn("No refresh token available");
        return null;
      }

      logger.info("Refreshing session with refresh token");
      const response = (await apiService.post(API_ENDPOINTS.AUTH.REFRESH, {
        refreshToken,
      })) as ApiResponse<AuthResponse>;

      if (!response.success || !response.data?.accessToken) {
        logger.warn("Refresh response invalid", {
          success: response.success,
          hasAccessToken: Boolean(response.data?.accessToken)
        });
        return null;
      }

      // Load current session to preserve context
      const currentSession = loadSession();

      // FIX: Always preserve branch and fiscal year context from current session
      // Create session data with preserved context
      const sessionData = {
        ...response.data,
        refreshToken: response.data.refreshToken || refreshToken,
        // Preserve branch and fiscal year context
        branchId: response.data.branchId ?? currentSession?.branchId ?? null,
        branchName: response.data.branchName ?? currentSession?.branchName ?? null,
        branchScoped: response.data.branchScoped ?? currentSession?.branchScoped,
        fiscalYearId: response.data.fiscalYearId ?? currentSession?.fiscalYearId,
        fiscalYearLabel: response.data.fiscalYearLabel ?? currentSession?.fiscalYearLabel,
        subdomain: response.data.subdomain ?? currentSession?.user.subdomain,
        access: response.data.access ?? currentSession?.access,
      };

      // Create the session using the preserved data
      let session: AuthSession | null = null;

      // If we have user data, map full session
      if (response.data.userId || response.data.roles?.length) {
        session = mapAuthResponseToSession(sessionData);
      } else {
        // Otherwise just update the access token
        session = updateAccessToken(
          response.data.accessToken,
          response.data.expiresIn,
          {
            // Preserve context when updating access token
            branchId: currentSession?.branchId,
            branchName: currentSession?.branchName,
            branchScoped: currentSession?.branchScoped,
            fiscalYearId: currentSession?.fiscalYearId,
            fiscalYearLabel: currentSession?.fiscalYearLabel,
            access: response.data.access ?? currentSession?.access,
            user: currentSession?.user,
            company: currentSession?.company,
          }
        );
      }

      // Fallback: if session creation failed but we have current session, update token
      if (!session && currentSession) {
        logger.info("Using existing session with new access token");
        session = updateAccessToken(
          response.data.accessToken,
          response.data.expiresIn,
          {
            branchId: currentSession.branchId,
            branchName: currentSession.branchName,
            branchScoped: currentSession.branchScoped,
            fiscalYearId: currentSession.fiscalYearId,
            fiscalYearLabel: currentSession.fiscalYearLabel,
          }
        );
      }

      if (!session) {
        logger.warn("Failed to create session from refresh response");
        return null;
      }

      logger.info("Session refreshed successfully", {
        userId: session.user?.userId,
        expiresIn: session.expiresIn,
        branchId: session.branchId,
        fiscalYearId: session.fiscalYearId,
        hasWorkspaceContext: !!(session.branchId || session.fiscalYearId),
      });

      saveSession(session);
      return session;
    } catch (error) {
      logger.error("Refresh session failed", { error });
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function logout(): Promise<void> {
  try {
    await apiService.delete(API_ENDPOINTS.AUTH.LOGOUT);
  } finally {
    clearSession();
    apiService.setAuthToken(null);
  }
}

export async function forgotPassword(loginId: string): Promise<ApiResponse<void>> {
  return (await apiService.post(API_ENDPOINTS.AUTH.FORGOT_PASSWORD, {
    loginId,
  })) as ApiResponse<void>;
}

export async function resendSignupOTP(
  request: { email: string },
): Promise<ApiResponse<void>> {
  return (await apiService.post(API_ENDPOINTS.AUTH.RESEND_OTP, request)) as ApiResponse<void>;
}

export async function verifyOtp(
  request: VerifyOtpRequest,
): Promise<ApiResponse<void>> {
  return (await apiService.post(API_ENDPOINTS.AUTH.VERIFY_OTP, request)) as ApiResponse<void>;
}

export async function mfaVerify(
  request: MfaVerifyRequest,
): Promise<ApiResponse<AuthResponse>> {
  return (await apiService.post(API_ENDPOINTS.AUTH.MFA_VERIFY, request)) as ApiResponse<AuthResponse>;
}

export async function mfaSetup(
  request: MfaSetupRequest,
): Promise<ApiResponse<MfaSetupResponse>> {
  return (await apiService.post(API_ENDPOINTS.AUTH.MFA_SETUP, request)) as ApiResponse<MfaSetupResponse>;
}

export async function mfaResendOtp(): Promise<ApiResponse<void>> {
  return (await apiService.post(API_ENDPOINTS.AUTH.MFA_RESENDOTP, {})) as ApiResponse<void>;
}

export async function mfaEnable(
  request: MfaEnableRequest,
): Promise<ApiResponse<void>> {
  return (await apiService.post(API_ENDPOINTS.AUTH.MFA_ENABLE, undefined, {
    params: {
      code: request.code,
      mfaType: request.mfaType,
    },
  })) as ApiResponse<void>;
}

export async function changePassword(
  request: PasswordChangeRequest,
): Promise<ApiResponse<void>> {
  return (await apiService.post(API_ENDPOINTS.AUTH.CHANGE_PASSWORD, request)) as ApiResponse<void>;
}

export async function setPassword(
  request: SetPasswordRequest,
): Promise<ApiResponse<void>> {
  return (await apiService.post(API_ENDPOINTS.AUTH.SET_PASSWORD, request)) as ApiResponse<void>;
}

export async function getPermissions(): Promise<ApiResponse<Record<string, unknown>>> {
  return (await apiService.get(API_ENDPOINTS.AUTH.PERMISSIONS)) as ApiResponse<Record<string, unknown>>;
}

export async function uploadProfilePicture(
  file: File,
): Promise<ApiResponse<ProfilePictureResponse>> {
  const formData = new FormData();
  formData.append("file", file);
  return (await apiService.post(API_ENDPOINTS.AUTH.PHOTO, formData)) as ApiResponse<ProfilePictureResponse>;
}

export async function verifyInvite(token: string): Promise<ApiResponse<Record<string, unknown>>> {
  return (await apiService.get(API_ENDPOINTS.AUTH.VERIFY_INVITE(token))) as ApiResponse<Record<string, unknown>>;
}

export async function signup(request: SignupRequest): Promise<ApiResponse<void>> {
  return (await apiService.post(API_ENDPOINTS.AUTH.SIGNUP, request)) as ApiResponse<void>;
}

export async function activateInvite(
  request: ActivateInviteRequest,
): Promise<ApiResponse<AuthResponse>> {
  return (await apiService.post(API_ENDPOINTS.AUTH.ACTIVATE_INVITE, request)) as ApiResponse<AuthResponse>;
}

export async function updateProfile(payload: Record<string, unknown>): Promise<ApiResponse<UserProfile>> {
  return (await apiService.put(API_ENDPOINTS.AUTH.PROFILE, payload)) as ApiResponse<UserProfile>;
}

export async function sendMobileOtp(mobileNumber: string): Promise<LoginOutcome> {
  try {
    const response = (await apiService.post(
      API_ENDPOINTS.AUTH.LOGIN,
      { mobileNumber }
    )) as LoginApiResponse;

    return mapLoginResponseToOutcome(response);
  } catch (error) {
    return {
      type: "failed",
      message: error instanceof Error ? error.message : "Failed to send OTP",
    };
  }
}

export async function verifyMobileOtp(mobileNumber: string, otp: string): Promise<LoginOutcome> {
  const response = (await apiService.post(
    API_ENDPOINTS.AUTH.LOGIN,
    { mobileNumber, mobileOtp: otp }
  )) as LoginApiResponse;

  const outcome: any = mapLoginResponseToOutcome(response);

  if (outcome.type === "authenticated") {
    saveSession(outcome.session);
  }

  if (outcome.type === "mustChangePassword" && outcome.session) {
    saveSession(outcome.session);
  }

  return outcome;
}

export async function getSessionContext(): Promise<SessionContextResponse> {
  return await apiService.get(API_ENDPOINTS.AUTH.GET_SESSION_CONTEXT);
}

export async function selectSessionContext(payload: SessionContextSelection): Promise<SelectSessionContextResponse> {
  const response = await apiService.post(API_ENDPOINTS.AUTH.SELECT_SESSION_CONTEXT, payload);
  return response as SelectSessionContextResponse;
}

export async function silentRefresh(): Promise<AuthSession | null> {
  try {
    const refreshToken = getRefreshToken();

    if (!refreshToken) {
      logger.debug("No refresh token available for silent refresh");
      return null;
    }

    logger.debug("Performing silent token refresh");
    const response = (await apiService.post(API_ENDPOINTS.AUTH.REFRESH, {
      refreshToken,
    })) as ApiResponse<AuthResponse>;

    if (!response.success || !response.data?.accessToken) {
      logger.debug("Silent refresh failed - invalid response");
      return null;
    }

    const currentSession = loadSession();

    // Preserve context for silent refresh too
    const sessionData = {
      ...response.data,
      refreshToken: response.data.refreshToken || refreshToken,
      branchId: response.data.branchId ?? currentSession?.branchId ?? null,
      branchName: response.data.branchName ?? currentSession?.branchName ?? null,
      branchScoped: response.data.branchScoped ?? currentSession?.branchScoped,
      fiscalYearId: response.data.fiscalYearId ?? currentSession?.fiscalYearId,
      fiscalYearLabel: response.data.fiscalYearLabel ?? currentSession?.fiscalYearLabel,
      access: response.data.access ?? currentSession?.access,
    };

    let session = response.data.userId || response.data.roles?.length
      ? mapAuthResponseToSession(sessionData)
      : updateAccessToken(
        response.data.accessToken,
        response.data.expiresIn,
        {
          branchId: currentSession?.branchId,
          branchName: currentSession?.branchName,
          branchScoped: currentSession?.branchScoped,
          fiscalYearId: currentSession?.fiscalYearId,
          fiscalYearLabel: currentSession?.fiscalYearLabel,
        }
      );

    if (!session && currentSession) {
      session = updateAccessToken(
        response.data.accessToken,
        response.data.expiresIn,
        {
          branchId: currentSession.branchId,
          branchName: currentSession.branchName,
          branchScoped: currentSession.branchScoped,
          fiscalYearId: currentSession.fiscalYearId,
          fiscalYearLabel: currentSession.fiscalYearLabel,
        }
      );
    }

    if (!session) {
      return null;
    }

    saveSession(session);
    return session;
  } catch (error) {
    logger.debug("Silent refresh failed", { error });
    return null;
  }
}

export async function loginWithTenant(request: {
  loginId: string;
  password: string;
  tenantId: string;
  forceLogin?: boolean;
}): Promise<LoginOutcome> {
  const response = (await apiService.post(API_ENDPOINTS.AUTH.LOGIN, {
    forceLogin: request.forceLogin ?? true,
    tenantId: request.tenantId,
    loginId: request.loginId,
    password: request.password,
  })) as LoginApiResponse;

  const outcome: any = mapLoginResponseToOutcome(response, request.loginId);

  if (outcome.type === "authenticated" || outcome.type === "mustChangePassword") {
    if (outcome.session) {
      saveSession(outcome.session);
      await loadAndSaveCompanyDetails(outcome.session);
    }
  }

  return outcome;
}