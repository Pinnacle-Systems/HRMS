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

export const subscriptionBillingService = {
  getStatus: () =>
    apiService.get<SubscriptionStatus>(API_ENDPOINTS.SUBSCRIPTION.STATUS),

  getEntitlements: () =>
    apiService.get<Record<string, unknown>>(
      API_ENDPOINTS.SUBSCRIPTION.ENTITLEMENTS,
    ),

  getUsage: () =>
    apiService.get<Record<string, unknown>>(API_ENDPOINTS.SUBSCRIPTION.USAGE),

  getBillingProfile: () =>
    apiService.get<BillingProfile>(API_ENDPOINTS.BILLING.PROFILE),

  saveBillingProfile: (profile: BillingProfile) =>
    apiService.put<BillingProfile>(API_ENDPOINTS.BILLING.PROFILE, profile),

  getDue: () =>
    apiService.get<Record<string, unknown>>(API_ENDPOINTS.BILLING.DUE),

  createPaymentOrder: (idempotencyKey: string) =>
    apiService.post<Record<string, unknown>>(
      API_ENDPOINTS.BILLING.PAY,
      undefined,
      { headers: { "Idempotency-Key": idempotencyKey } },
    ),

  verifyPayment: (payload: Record<string, string>) =>
    apiService.post<Record<string, unknown>>(
      API_ENDPOINTS.BILLING.VERIFY_PAYMENT,
      payload,
    ),

  getPaymentStatus: (id: string | number) =>
    apiService.get<Record<string, unknown>>(
      API_ENDPOINTS.BILLING.PAYMENT_STATUS(id),
    ),

  getDocuments: (page = 0, size = 10) =>
    apiService.get<unknown>(API_ENDPOINTS.BILLING.DOCUMENTS, {
      params: { page, size },
    }),

  downloadDocument: (id: string | number) =>
    apiService.download(
      API_ENDPOINTS.BILLING.DOCUMENT_PDF(id),
      `billing-document-${id}.pdf`,
    ),
};
