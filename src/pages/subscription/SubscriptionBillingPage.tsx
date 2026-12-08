import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  LinearProgress,
  TextField,
  Typography,
} from "@mui/material";
import CreditCardOutlinedIcon from "@mui/icons-material/CreditCardOutlined";
import CheckCircleOutlineOutlinedIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import { useUI } from "../../context/Snackbar";
import {
  subscriptionBillingService,
  type BillingProfile,
  type SubscriptionStatus,
} from "../../services/modules/subscriptionBilling";

type JsonRecord = Record<string, unknown>;

interface RazorpayCheckoutResult {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name?: string;
  description?: string;
  order_id: string;
  handler: (result: RazorpayCheckoutResult) => void | Promise<void>;
  modal?: { ondismiss?: () => void };
}

interface RazorpayCheckout {
  open: () => void;
}

interface RazorpayConstructor {
  new (options: RazorpayCheckoutOptions): RazorpayCheckout;
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

const emptyProfile: BillingProfile = {
  legalName: "",
  gstin: "",
  stateCode: "",
  address: "",
  billingEmail: "",
  mobile: "",
};

const asRecord = (value: unknown): JsonRecord | null =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;

const payloadRecord = (value: unknown): JsonRecord | null => {
  const record = asRecord(value);
  const nested = record ? asRecord(record.data) : null;
  return nested ?? record;
};

const pickString = (record: JsonRecord | null, ...keys: string[]) => {
  for (const key of keys) {
    const value = record?.[key];
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }
  return "";
};

const pickNumber = (record: JsonRecord | null, ...keys: string[]) => {
  for (const key of keys) {
    const value = record?.[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim()) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
};

const asRecordList = (value: unknown): JsonRecord[] => {
  if (Array.isArray(value)) {
    return value.map(asRecord).filter((record): record is JsonRecord => record !== null);
  }
  const record = asRecord(value);
  if (!record) return [];
  for (const key of ["content", "items", "documents", "results", "data"]) {
    if (Array.isArray(record[key])) return asRecordList(record[key]);
  }
  return [];
};

const labelForKey = (key: string) =>
  key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const displayValue = (value: unknown): string => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

const getRecord = (record: JsonRecord | null, key: string) =>
  asRecord(record?.[key]);

const formatCurrency = (value: number | null, currency = "INR") =>
  value === null
    ? "—"
    : new Intl.NumberFormat(undefined, {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(value);

const loadRazorpay = async () => {
  if (window.Razorpay) return;
  const existingScript = document.querySelector<HTMLScriptElement>(
    'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
  );
  if (existingScript) {
    await new Promise<void>((resolve, reject) => {
      existingScript.addEventListener("load", () => resolve(), { once: true });
      existingScript.addEventListener(
        "error",
        () => reject(new Error("Unable to load the payment checkout.")),
        { once: true },
      );
    });
    if (window.Razorpay) return;
    throw new Error("Payment checkout did not initialize.");
  }

  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Unable to load the payment checkout."));
    document.body.appendChild(script);
  });
  if (!window.Razorpay) throw new Error("Payment checkout did not initialize.");
};

const readBillingProfile = (value: unknown): BillingProfile => {
  const record = payloadRecord(value);
  return {
    legalName: pickString(record, "legalName"),
    gstin: pickString(record, "gstin"),
    stateCode: pickString(record, "stateCode"),
    address: pickString(record, "address"),
    billingEmail: pickString(record, "billingEmail"),
    mobile: pickString(record, "mobile"),
  };
};

const formatDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
};

export default function SubscriptionBillingPage() {
  const { showSnackbar } = useUI();
  const [status, setStatus] = useState<SubscriptionStatus | null>(null);
  const [entitlements, setEntitlements] = useState<JsonRecord | null>(null);
  const [usage, setUsage] = useState<JsonRecord | null>(null);
  const [due, setDue] = useState<JsonRecord | null>(null);
  const [documents, setDocuments] = useState<JsonRecord[]>([]);
  const [profile, setProfile] = useState<BillingProfile>(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [paying, setPaying] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | number | null>(null);
  const [loadError, setLoadError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [
        statusResult,
        entitlementResult,
        usageResult,
        dueResult,
        profileResult,
        documentsResult,
      ] = await Promise.all([
        subscriptionBillingService.getStatus(),
        subscriptionBillingService.getEntitlements(),
        subscriptionBillingService.getUsage(),
        subscriptionBillingService.getDue(),
        subscriptionBillingService.getBillingProfile(),
        subscriptionBillingService.getDocuments(),
      ]);
      setStatus(payloadRecord(statusResult) as SubscriptionStatus | null);
      setEntitlements(payloadRecord(entitlementResult));
      setUsage(payloadRecord(usageResult));
      setDue(payloadRecord(dueResult));
      setProfile(readBillingProfile(profileResult));
      setDocuments(asRecordList(documentsResult));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to load subscription and billing details.";
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const updateProfileField = (field: keyof BillingProfile, value: string) => {
    setProfile((current) => ({ ...current, [field]: value }));
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingProfile(true);
    try {
      const result = await subscriptionBillingService.saveBillingProfile(profile);
      setProfile(readBillingProfile(result));
      showSnackbar("Billing profile saved.", "success");
    } catch (error) {
      showSnackbar(
        error instanceof Error ? error.message : "Unable to save billing profile.",
        "error",
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const startPayment = async () => {
    setPaying(true);
    try {
      const request =
        due?.open === false ? null : getRecord(due, "paymentRequest") ?? due;
      await loadRazorpay();
      const order = payloadRecord(
        await subscriptionBillingService.createPaymentOrder(crypto.randomUUID()),
      );
      const orderId = pickString(order, "orderId", "razorpayOrderId", "id");
      const key = pickString(order, "keyId", "razorpayKeyId", "key");
      const amount =
        pickNumber(order, "amount", "amountInPaise") ??
        pickNumber(request, "amountDue", "totalAmount", "amount") ??
        pickNumber(status, "amountDue");
      if (!orderId || !key || amount === null) {
        throw new Error("The payment order response is missing checkout details.");
      }

      const Razorpay = window.Razorpay;
      if (!Razorpay) throw new Error("Payment checkout did not initialize.");
      const checkout = new Razorpay({
        key,
        amount,
        currency:
          pickString(order, "currency") ||
          pickString(request, "currency") ||
          pickString(status, "currency") ||
          "INR",
        name: pickString(order, "merchantName", "name") || "HRMS",
        description: "Subscription payment",
        order_id: orderId,
        handler: async (result) => {
          try {
            await subscriptionBillingService.verifyPayment({
              razorpayOrderId: result.razorpay_order_id,
              razorpayPaymentId: result.razorpay_payment_id,
              razorpaySignature: result.razorpay_signature,
            });
            showSnackbar("Payment verified successfully.", "success");
            await refresh();
          } catch (error) {
            showSnackbar(
              error instanceof Error ? error.message : "Unable to verify payment.",
              "error",
            );
          } finally {
            setPaying(false);
          }
        },
        modal: { ondismiss: () => setPaying(false) },
      });
      checkout.open();
    } catch (error) {
      setPaying(false);
      showSnackbar(
        error instanceof Error ? error.message : "Unable to start payment.",
        "error",
      );
    }
  };

  const checkPaymentStatus = async () => {
    const request =
      due?.open === false ? getRecord(status, "paymentRequest") : getRecord(due, "paymentRequest") ?? due;
    const paymentRequestId = pickString(request, "id", "paymentRequestId");
    if (!paymentRequestId) {
      showSnackbar("The payment request is missing its identifier.", "error");
      return;
    }

    setCheckingPayment(true);
    try {
      const result = payloadRecord(
        await subscriptionBillingService.getPaymentStatus(paymentRequestId),
      );
      const paymentStatus = pickString(result, "status", "paymentStatus");
      showSnackbar(
        paymentStatus
          ? `Payment status: ${labelForKey(paymentStatus)}.`
          : "Payment status checked.",
        paymentStatus?.toLowerCase() === "paid" ? "success" : "info",
      );
      await refresh();
    } catch (error) {
      showSnackbar(
        error instanceof Error ? error.message : "Unable to check payment status.",
        "error",
      );
    } finally {
      setCheckingPayment(false);
    }
  };

  const downloadDocument = async (document: JsonRecord) => {
    const id = pickString(document, "id", "documentId");
    if (!id) {
      showSnackbar("This billing document is missing its identifier.", "error");
      return;
    }
    setDownloadingId(id);
    try {
      await subscriptionBillingService.downloadDocument(id);
    } catch (error) {
      showSnackbar(
        error instanceof Error ? error.message : "Unable to download document.",
        "error",
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const daysLeft =
    pickNumber(status, "daysLeft", "daysRemaining") ??
    (() => {
      const periodEnd = pickString(status, "periodEnd", "currentPeriodEnd", "endDate");
      if (!periodEnd) return null;
      const parsed = new Date(periodEnd);
      return Number.isNaN(parsed.getTime())
        ? null
        : Math.ceil((parsed.getTime() - Date.now()) / 86400000);
    })();

  const dueRequest =
    due?.open === false
      ? null
      : getRecord(due, "paymentRequest") ?? due;
  const paymentRequestId = pickString(
    dueRequest,
    "id",
    "paymentRequestId",
  );
  const dueLines = asRecordList(
    dueRequest?.lines ?? dueRequest?.lineItems ?? dueRequest?.items,
  );
  const dueAmount =
    pickNumber(dueRequest, "amountDue", "totalAmount", "amount") ??
    pickNumber(status, "amountDue");
  const hasPaymentRequest =
    due?.open === true ||
    Boolean(
      due?.open !== false &&
        dueRequest &&
        (Object.keys(dueRequest).some((key) => key !== "open") ||
          paymentRequestId),
    );
  const canPay = status?.canPay !== false && hasPaymentRequest;
  const statusPaymentRequest = getRecord(status, "paymentRequest");
  const currentPaymentRequest = dueRequest ?? statusPaymentRequest;
  const currentPaymentRequestId = pickString(
    currentPaymentRequest,
    "id",
    "paymentRequestId",
  );
  const currentCurrency =
    pickString(dueRequest, "currency") ||
    pickString(status, "currency") ||
    "INR";
  const statusName = pickString(status, "status") || "Unknown";
  const statusIsActive =
    statusName.toUpperCase() === "ACTIVE" && status?.blocking !== true;
  const periodStart = pickString(status, "periodStart", "currentPeriodStart");
  const periodEnd = pickString(
    status,
    "periodEnd",
    "currentPeriodEnd",
    "endDate",
  );
  const planName = pickString(status, "planName", "planCode") || "Subscription";
  const billingCycle = pickString(status, "billingCycle");
  const staffSeats = getRecord(usage, "staffSeats");
  const essPool = getRecord(usage, "essPool");
  const entitlementFeatures = asRecordList(entitlements?.features);
  const limitFeatures = entitlementFeatures.filter(
    (feature) => pickString(feature, "type").toUpperCase() === "LIMIT",
  );
  const moduleFeatures = entitlementFeatures.filter(
    (feature) => pickString(feature, "type").toUpperCase() !== "LIMIT",
  );
  const staffSeatLimit = pickNumber(staffSeats, "seatLimit") ?? 0;
  const staffSeatsUsed = pickNumber(staffSeats, "seatsUsed") ?? 0;
  const essFree = pickNumber(essPool, "free") ?? 0;
  const essUsed = pickNumber(essPool, "used") ?? 0;
  const essExtraBillable = pickNumber(essPool, "extraBillable") ?? 0;
  const essPricePerUser = pickNumber(essPool, "pricePerUserPerMonth") ?? 0;
  const essMonthlyEstimate = essExtraBillable * essPricePerUser;

  if (loading) {
    return (
      <Box className="flex min-h-[50vh] items-center justify-center">
        <CircularProgress size={30} />
      </Box>
    );
  }

  return (
    <Box className="space-y-3">
      <Box className="flex flex-wrap items-center justify-between gap-3">
        <Box>
          <Typography variant="h5">
            Subscription &amp; Billing
          </Typography>
          <Typography className="text-gray-500" variant="body2">
            Manage your plan, payment requests, invoices, and billing details.
          </Typography>
        </Box>
        <Button
          onClick={() => void refresh()}
          startIcon={<RefreshOutlinedIcon />}
          variant="outlined"
        >
          Refresh
        </Button>
      </Box>

      {loadError && (
        <Alert severity="error">
          {loadError} You can refresh to try loading the information again.
        </Alert>
      )}

      <Box className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card variant="outlined" className="overflow-hidden bg-white border-gray-200">
          <CardContent className="space-y-5 !p-5 md:!p-6">
            <Box className="flex flex-wrap items-start justify-between gap-4">
              <Box>
                <Typography variant="overline" className="!font-bold !tracking-widest text-gray-500">
                  Current plan
                </Typography>
                <Typography variant="h4" className="!font-bold !text-gray-900">
                  {planName}
                </Typography>
                <Typography variant="body2" className="mt-1 text-gray-500">
                  {pickString(status, "productCode") || "HRMS"} subscription
                  {billingCycle ? ` · ${labelForKey(billingCycle)} billing` : ""}
                  {pickString(status, "planCode")
                    ? ` · ${labelForKey(pickString(status, "planCode"))} plan`
                    : ""}
                </Typography>
              </Box>
              <Chip
                size="small"
                color={statusIsActive ? "success" : "default"}
                icon={
                  statusIsActive ? (
                    <CheckCircleOutlineOutlinedIcon />
                  ) : (
                    <BlockOutlinedIcon />
                  )
                }
                label={statusName}
                className="!font-semibold"
              />
            </Box>

            {status?.blocking === true && (
              <Alert severity="error">
                Subscription access is currently blocked. Review billing to restore access.
              </Alert>
            )}

            <Divider />

            <Box className="grid gap-4 sm:grid-cols-3">
              <Box>
                <Typography variant="caption" className="font-semibold text-gray-500">
                  Period starts
                </Typography>
                <Typography variant="body1" className="mt-1 font-semibold text-gray-800">
                  {periodStart ? formatDate(periodStart) : "—"}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" className="font-semibold text-gray-500">
                  Period ends
                </Typography>
                <Typography variant="body1" className="mt-1 font-semibold text-gray-800">
                  {periodEnd ? formatDate(periodEnd) : "—"}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" className="font-semibold text-gray-500">
                  Days remaining
                </Typography>
                <Typography
                  variant="body1"
                  className={`mt-1 font-bold ${daysLeft !== null && daysLeft <= 2 ? "text-amber-700" : "text-gray-800"}`}
                >
                  {daysLeft === null ? "—" : Math.max(daysLeft, 0)}
                </Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>

        <Card variant="outlined" className="border-gray-200 bg-white">
          <CardContent className="flex h-full flex-col gap-4 !p-5">
            <Box>
              <Typography variant="h6" className="!font-bold text-gray-800">
                Payment request
              </Typography>
              <Typography variant="body2" className="text-gray-500">
                Current amount due and checkout status
              </Typography>
            </Box>
            {hasPaymentRequest ? (
              <>
                <Box>
                  <Typography variant="caption" className="font-semibold text-gray-500">
                    Amount due
                  </Typography>
                  <Typography variant="h4" className="!font-bold text-gray-900">
                    {formatCurrency(dueAmount, currentCurrency)}
                  </Typography>
                </Box>
                {dueLines.length > 0 && (
                  <Box className="space-y-2">
                    {dueLines.map((line, index) => (
                      <Box
                        key={pickString(line, "id", "code") || index}
                        className="flex justify-between gap-3 border-t border-gray-100 pt-2"
                      >
                        <Typography variant="body2">
                          {pickString(line, "description", "name", "label") ||
                            `Item ${index + 1}`}
                        </Typography>
                        <Typography variant="body2" className="font-semibold">
                          {formatCurrency(
                            pickNumber(line, "amount", "total", "amountDue"),
                            currentCurrency,
                          )}
                        </Typography>
                      </Box>
                    ))}
                  </Box>
                )}
                <Box className="mt-auto flex flex-wrap gap-2">
                  <Button
                    variant="outlined"
                    disabled={checkingPayment || !currentPaymentRequestId}
                    onClick={() => void checkPaymentStatus()}
                  >
                    {checkingPayment ? "Checking…" : "Check payment status"}
                  </Button>
                  <Button
                    variant="contained"
                    startIcon={<CreditCardOutlinedIcon />}
                    disabled={paying || !canPay}
                    onClick={() => void startPayment()}
                  >
                    {paying ? "Opening checkout…" : "Pay now"}
                  </Button>
                </Box>
              </>
            ) : (
              <Box className="flex flex-1 items-center rounded-lg bg-gray-50 p-4">
                <Box>
                  <Typography variant="body1" className="font-semibold text-gray-800">
                    No payment due
                  </Typography>
                  <Typography variant="body2" className="mt-1 text-gray-500">
                    There is no open payment request for this subscription.
                  </Typography>
                </Box>
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>

      <Box className="grid gap-4 lg:grid-cols-2">
        <Card variant="outlined" className="border-gray-200 bg-white">
          <CardContent className="space-y-5 !p-5">
            <Box>
              <Typography variant="h6" className="!font-bold text-gray-800">
                Seat usage
              </Typography>
              <Typography variant="body2" className="text-gray-500">
                Active users compared with the seats included in your plan
              </Typography>
            </Box>

            {staffSeats ? (
              <Box className="space-y-3">
                <Box className="flex items-start justify-between gap-3">
                  <Box>
                    <Typography variant="subtitle1" className="font-semibold text-gray-800">
                      Staff logins
                    </Typography>
                    <Typography variant="body2" className="text-gray-500">
                      Admin and HR seats
                    </Typography>
                  </Box>
                  <Typography variant="h6" className="font-bold text-gray-900">
                    {pickNumber(staffSeats, "seatsUsed") ?? 0}
                    <Typography component="span" variant="body2" className="font-normal text-gray-500">
                      {" "}/ {pickNumber(staffSeats, "seatLimit") ?? "—"}
                    </Typography>
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={
                    staffSeatLimit > 0
                      ? Math.min((staffSeatsUsed / staffSeatLimit) * 100, 100)
                      : 0
                  }
                  className="!h-2 !rounded-full"
                />
                <Box className="flex flex-wrap justify-between gap-2 text-sm text-gray-500">
                  <span>{pickNumber(staffSeats, "holders") ?? staffSeatsUsed} seat holders</span>
                  <span>{pickNumber(staffSeats, "overflowToEss") ?? 0} overflow to ESS</span>
                </Box>
                <Typography variant="caption" className="block text-gray-500">
                  {pickString(staffSeats, "counts")}
                </Typography>
              </Box>
            ) : (
              <Typography variant="body2" className="text-gray-500">
                Staff seat usage is not available.
              </Typography>
            )}

            <Divider />

            {essPool ? (
              <Box className="space-y-3">
                <Box className="flex items-start justify-between gap-3">
                  <Box>
                    <Typography variant="subtitle1" className="font-semibold text-gray-800">
                      ESS pool
                    </Typography>
                    <Typography variant="body2" className="text-gray-500">
                      Employee, manager, and additional HR logins
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    color={essExtraBillable > 0 ? "warning" : "success"}
                    label={
                      essExtraBillable > 0
                        ? `${essExtraBillable} billable`
                        : "Within free pool"
                    }
                  />
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={
                    essFree > 0 ? Math.min((essUsed / essFree) * 100, 100) : 0
                  }
                  color={essExtraBillable > 0 ? "warning" : "primary"}
                  className="!h-2 !rounded-full"
                />
                <Box className="grid grid-cols-2 gap-3">
                  <Box>
                    <Typography variant="caption" className="text-gray-500">
                      Active logins
                    </Typography>
                    <Typography variant="body1" className="font-semibold text-gray-800">
                      {essUsed}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" className="text-gray-500">
                      Free logins included
                    </Typography>
                    <Typography variant="body1" className="font-semibold text-gray-800">
                      {essFree}
                    </Typography>
                  </Box>
                </Box>
                <Box className="rounded-lg bg-amber-50 p-3">
                  <Typography variant="body2" className="font-semibold text-amber-900">
                    Estimated metered ESS charge: {formatCurrency(essMonthlyEstimate)}
                  </Typography>
                  <Typography variant="caption" className="text-amber-800">
                    Expected at next renewal. Based on {essExtraBillable} extra users at{" "}
                    {formatCurrency(essPricePerUser)} per user/month.
                  </Typography>
                </Box>
                <Typography variant="caption" className="block text-gray-500">
                  {pickString(essPool, "counts")}
                </Typography>
              </Box>
            ) : (
              <Typography variant="body2" className="text-gray-500">
                ESS usage is not available.
              </Typography>
            )}
          </CardContent>
        </Card>

        <Card variant="outlined" className="border-gray-200">
          <CardContent className="space-y-5 bg-white !p-5">
            <Box className="flex flex-wrap items-start justify-between gap-3">
              <Box>
                <Typography variant="h6" className="!font-bold text-gray-800">
                  Plan entitlements
                </Typography>
                <Typography variant="body2" className="text-gray-500">
                  Limits and product features included with {planName}
                </Typography>
              </Box>
              {entitlements && (
                <Chip
                  size="small"
                  variant="outlined"
                  className="!text-gray-800"
                  label={`${pickString(entitlements, "planCode") || pickString(status, "planCode")} plan`}
                />
              )}
            </Box>

            {limitFeatures.length > 0 && (
              <Box className="space-y-2">
                <Typography variant="subtitle2" className="font-semibold text-gray-700">
                  Plan limits
                </Typography>
                <Box className="grid gap-2 sm:grid-cols-2">
                  {limitFeatures.map((feature, index) => {
                    const limit = pickNumber(feature, "limit");
                    const unit = pickString(feature, "unit");
                    return (
                      <Box
                        key={pickString(feature, "key") || index}
                        className="flex min-h-16 items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2"
                      >
                        <Typography variant="body2" className="text-gray-700">
                          {pickString(feature, "name", "key") || "Plan limit"}
                        </Typography>
                        <Typography variant="body1" className="shrink-0 font-bold text-gray-900">
                          {limit === null ? "—" : `${limit}${unit ? ` ${unit}` : ""}`}
                        </Typography>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            )}

            {moduleFeatures.length > 0 && (
              <Box className="space-y-2">
                <Typography variant="subtitle2" className="font-semibold text-gray-700">
                  Features
                </Typography>
                <Box className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                  {moduleFeatures.map((feature, index) => {
                    const enabled = feature.enabled === true;
                    const type = pickString(feature, "type").toUpperCase();
                    const value =
                      type === "ENUM"
                        ? labelForKey(pickString(feature, "enumValue") || "Configured")
                        : enabled
                          ? "Included"
                          : "Not included";
                    return (
                      <Box
                        key={pickString(feature, "key") || index}
                        className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2"
                      >
                        <Box className="flex min-w-0 items-center gap-2">
                          {enabled ? (
                            <CheckCircleOutlineOutlinedIcon className="!text-green-600" fontSize="small" />
                          ) : (
                            <BlockOutlinedIcon className="!text-gray-400" fontSize="small" />
                          )}
                          <Typography variant="body2" className="text-gray-700">
                            {pickString(feature, "name", "key") || "Feature"}
                          </Typography>
                        </Box>
                        <Typography variant="caption" className="shrink-0 font-semibold text-gray-500">
                          {value}
                        </Typography>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            )}

            {entitlementFeatures.length === 0 && (
              <Typography variant="body2" className="text-gray-500">
                Plan entitlements are not available.
              </Typography>
            )}
          </CardContent>
        </Card>
      </Box>

      <Card variant="outlined" className="border-gray-200">
        <CardContent className="space-y-3 bg-white">
          <Typography variant="h6" className="mb-3 text-gray-800 font-bold">
            Payment requests &amp; tax invoices
          </Typography>
          {documents.length > 0 ? (
            <Box className="space-y-2">
              {documents.map((document, index) => {
                const id = pickString(document, "id", "documentId");
                const title =
                  pickString(document, "documentNumber", "invoiceNumber", "number", "type") ||
                  `Billing document ${index + 1}`;
                const date = pickString(document, "date", "issuedAt", "createdAt");
                return (
                  <Box key={id || index}>
                    {index > 0 && <Divider className="!my-2" />}
                    <Box className="flex flex-wrap items-center justify-between gap-3">
                      <Box>
                        <Typography variant="body2">
                          {title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {date ? formatDate(date) : ""}
                          {document.status ? ` · ${displayValue(document.status)}` : ""}
                          {document.amount !== undefined
                            ? ` · ${displayValue(document.amount)}`
                            : ""}
                        </Typography>
                      </Box>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<DownloadOutlinedIcon />}
                        disabled={!id || downloadingId === id}
                        onClick={() => void downloadDocument(document)}
                      >
                        {downloadingId === id ? "Downloading…" : "Download PDF"}
                      </Button>
                    </Box>
                  </Box>
                );
              })}
            </Box>
          ) : (
            <Typography className="text-gray-500">
              No billing documents are available.
            </Typography>
          )}
        </CardContent>
      </Card>

      <Card variant="outlined" className="border-gray-200 !mb-4">
        <CardContent className="space-y-3 bg-white">
          <Box
            component="form"
            onSubmit={(event: FormEvent<HTMLFormElement>) => void saveProfile(event)}
            className="space-y-4"
          >
            <Box>
              <Typography variant="h6" className="mb-1 text-gray-800 font-bold">
                Billing profile
              </Typography>
              <Typography className="text-gray-500 !mb-8" variant="body2">
                These details are used on payment requests and tax invoices.
              </Typography>
            </Box>
            <Box className="grid gap-4 md:grid-cols-2">
              <TextField
                label="Legal name"
                required
                value={profile.legalName}
                onChange={(event) => updateProfileField("legalName", event.target.value)}
                fullWidth
              />
              <TextField
                label="GSTIN"
                value={profile.gstin}
                onChange={(event) => updateProfileField("gstin", event.target.value)}
                fullWidth
              />
              <TextField
                label="State code"
                value={profile.stateCode}
                onChange={(event) => updateProfileField("stateCode", event.target.value)}
                fullWidth
              />
              <TextField
                label="Billing email"
                type="email"
                value={profile.billingEmail}
                onChange={(event) => updateProfileField("billingEmail", event.target.value)}
                fullWidth
              />
              <TextField
                label="Mobile"
                value={profile.mobile}
                onChange={(event) => updateProfileField("mobile", event.target.value)}
                fullWidth
              />
              <TextField
                label="Billing address"
                value={profile.address}
                onChange={(event) => updateProfileField("address", event.target.value)}
                fullWidth
                multiline
                minRows={2}
              />
            </Box>
            <Button
              type="submit"
              variant="contained"
              startIcon={<SaveOutlinedIcon />}
              disabled={savingProfile}
              className="!bg-primary"
            >
              {savingProfile ? "Saving…" : "Save billing profile"}
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
