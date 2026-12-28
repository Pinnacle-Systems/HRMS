import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import * as authApi from "../../auth/authApi";
import { useAuth } from "../../auth/authContext";
import { redirectAfterAuth } from "../../auth/authMapper";
import type { TenantInfo } from "../../auth/authTypes";

interface TenantSelectLocationState {
  tenants?: TenantInfo[];
  email?: string;
  loginId?: string;
  password?: string;
  mobileNumber?: string;
  mobileOtp?: string;
  sessionToken?: string;
  isMobileLogin?: boolean;
}

export default function TenantSelectPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setSessionCall } = useAuth();

  const state = (location.state ?? {}) as TenantSelectLocationState;
  const {
    tenants = [],
    email = "",
    loginId = "",
    password = "",
    mobileNumber = "",
    mobileOtp = "",
    isMobileLogin = false,
  } = state;

  const [selectedTenantId, setSelectedTenantId] = useState<string>(
    tenants[0]?.id ?? "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tenants.length) {
      const timer = setTimeout(() => navigate("/login", { replace: true }), 1500);
      return () => clearTimeout(timer);
    }
  }, [tenants, navigate]);

  const handleContinue = async () => {
    if (!selectedTenantId || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      // Backend requires the password (or mobileOtp for mobile flow) on the
      // tenant-selected POST /api/auth/login. Without it the backend throws
      // INTERNAL_ERROR ("Cannot read properties of undefined" on the password).
      const resolvedLoginId = isMobileLogin
        ? `+91${mobileNumber}` // matches what Login.tsx sends as mobileNumber
        : loginId || email;

      const resolvedPassword = isMobileLogin ? mobileOtp : password;

      const outcome = await authApi.loginWithTenant({
        loginId: resolvedLoginId,
        password: resolvedPassword,
        tenantId: selectedTenantId,
        forceLogin: true,
      });

      if (outcome.type === "authenticated") {
        if (outcome.mfaSetupRequired) {
          navigate("/mfa-setup", {
            replace: true,
            state: {
              email,
              sessionToken: outcome.sessionToken,
              mfaType: outcome.mfaType,
            },
          });
          return;
        }

        // authApi.loginWithTenant already wrote the session to localStorage.
        // Sync AuthProvider's React state so ProtectedRoute on
        // /admin/dashboard sees a non-null session.
        setSessionCall(outcome.session ?? null);

        redirectAfterAuth(outcome.session ?? null, navigate);
        return;
      }

      if (outcome.type === "mfaRequired") {
        navigate("/mfa", {
          replace: true,
          state: {
            sessionToken: outcome.sessionToken,
            mfaType: outcome.mfaType,
          },
        });
        return;
      }

      if (outcome.type === "mustChangePassword") {
        setSessionCall(outcome.session ?? null);
        navigate("/reset-password", {
          replace: true,
          state: { email: outcome.email ?? email },
        });
        return;
      }

      setError(outcome.message ?? "Unable to select company. Please try again.");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Unable to select company. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!tenants.length) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
        <div className="max-w-md w-full bg-white shadow rounded-lg p-6 text-center">
          <h1 className="text-lg font-semibold mb-2">No companies available</h1>
          <p className="text-sm text-gray-600 mb-4">
            We couldn&apos;t find any companies for your account. Redirecting to
            login…
          </p>
          <Link to="/login" className="text-sm text-blue-600 underline">
            Back to login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
      <div className="max-w-md w-full bg-white shadow rounded-lg p-6">
        <div className="text-center">
          <h1 className="!text-[22px] font-semibold mb-1">Select Company</h1>
          <p className="text-sm text-gray-600 mb-2">
            Choose the company workspace to continue signing in.
          </p>

          {email || mobileNumber ? (
            <p className="text-xs text-gray-500 mb-4">
              Signing in as{" "}
              <span className="font-medium">{email || mobileNumber}</span>
            </p>
          ) : null}
        </div>

        <label
          htmlFor="tenant-select"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Company
        </label>
        <select
          id="tenant-select"
          aria-label="Company"
          className="w-full border border-gray-300 bg-white rounded px-3 py-2 text-sm mb-4"
          value={selectedTenantId}
          onChange={(e) => setSelectedTenantId(e.target.value)}
          disabled={submitting}
        >
          {tenants.map((tenant) => (
            <option key={tenant.id} value={tenant.id}>
              {tenant.name}
            </option>
          ))}
        </select>

        {error ? (
          <p role="alert" className="text-sm text-red-600 mb-3">
            {error}
          </p>
        ) : null}

        <button
          type="button"
          onClick={handleContinue}
          disabled={submitting || !selectedTenantId}
          className="w-full bg-primary text-white rounded px-4 py-2 text-sm font-medium disabled:opacity-60"
        >
          {submitting ? "Continuing…" : "Continue"}
        </button>

        <div className="mt-4 text-center">
          <Link to="/login" className="text-xs text-gray-500 underline">
            Use a different account
          </Link>
        </div>
      </div>
    </div>
  );
}