import { apiService } from "../api/api.config";
import { API_ENDPOINTS } from "../api/endpoints";

export type BillingProfile = {
  legalName: string;
  gstin: string;
  stateCode: string;
  address: string;
  billingEmail: string;
  mobile: string;
};

export type SubscriptionStatus = Record<string, unknown> & {
  daysLeft?: number;
  daysRemaining?: number;
  periodEnd?: string;
  currentPeriodEnd?: string;
  endDate?: string;
  canPay?: boolean;
  showBanner?: boolean;
};

export type VerifyPaymentRequest = {
  orderId: string;
  paymentId: string;
  signature: string;
};

// Most billing responses are not described in Swagger, so they are returned as
// `unknown` and read by pages/subscription/billingLogic.ts.
const idempotent = (key: string) => ({ headers: { "Idempotency-Key": key } });

export const subscriptionBillingService = {
  getStatus: () =>
    apiService.get<SubscriptionStatus>(API_ENDPOINTS.SUBSCRIPTION.STATUS),

  getEntitlements: () =>
    apiService.get<unknown>(API_ENDPOINTS.SUBSCRIPTION.ENTITLEMENTS),

  getUsage: () => apiService.get<unknown>(API_ENDPOINTS.SUBSCRIPTION.USAGE),

  getPlans: () => apiService.get<unknown>(API_ENDPOINTS.SUBSCRIPTION.PLANS),

  getPlanQuote: (planCode: string) =>
    apiService.get<unknown>(API_ENDPOINTS.SUBSCRIPTION.CHANGE_PLAN_QUOTE, {
      params: { planCode },
    }),

  /** Upgrade returns a Razorpay order; downgrade only schedules the change. */
  changePlan: (planCode: string, idempotencyKey?: string) =>
    apiService.post<unknown>(
      API_ENDPOINTS.SUBSCRIPTION.CHANGE_PLAN,
      { planCode },
      idempotencyKey ? idempotent(idempotencyKey) : undefined,
    ),

  cancelPlanChange: () =>
    apiService.delete<unknown>(API_ENDPOINTS.SUBSCRIPTION.CHANGE_PLAN_PENDING),

  changeCycle: (billingCycle: string) =>
    apiService.post<unknown>(API_ENDPOINTS.SUBSCRIPTION.CHANGE_CYCLE, { billingCycle }),

  cancelCycleChange: () =>
    apiService.delete<unknown>(API_ENDPOINTS.SUBSCRIPTION.CHANGE_CYCLE_PENDING),

  getBillingProfile: () =>
    apiService.get<unknown>(API_ENDPOINTS.BILLING.PROFILE),

  saveBillingProfile: (profile: BillingProfile) =>
    apiService.put<unknown>(API_ENDPOINTS.BILLING.PROFILE, profile),

  getDue: () => apiService.get<unknown>(API_ENDPOINTS.BILLING.DUE),

  createPaymentOrder: (idempotencyKey: string) =>
    apiService.post<unknown>(
      API_ENDPOINTS.BILLING.PAY,
      undefined,
      idempotent(idempotencyKey),
    ),

  verifyPayment: (payload: VerifyPaymentRequest) =>
    apiService.post<unknown>(API_ENDPOINTS.BILLING.VERIFY_PAYMENT, payload),

  getPaymentStatus: (id: string | number) =>
    apiService.get<unknown>(API_ENDPOINTS.BILLING.PAYMENT_STATUS(id)),

  getDocuments: (page = 0, size = 20) =>
    apiService.get<unknown>(API_ENDPOINTS.BILLING.DOCUMENTS, {
      params: { page, size },
    }),

  downloadDocument: (id: string | number) =>
    apiService.download(
      API_ENDPOINTS.BILLING.DOCUMENT_PDF(id),
      `billing-document-${id}.pdf`,
    ),

  getBranchQuote: (quantity: number) =>
    apiService.get<unknown>(API_ENDPOINTS.BILLING.BRANCH_QUOTE, {
      params: { quantity },
    }),

  createBranchOrder: (quantity: number, idempotencyKey: string) =>
    apiService.post<unknown>(
      API_ENDPOINTS.BILLING.BRANCH_ADDON,
      { quantity },
      idempotent(idempotencyKey),
    ),
};
