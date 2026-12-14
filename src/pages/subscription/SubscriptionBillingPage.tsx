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
      due?.open === false
        ? getRecord(status, "paymentRequest")
        : getRecord(due, "paymentRequest") ?? due;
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
    due?.open === false ? null : getRecord(due, "paymentRequest") ?? due;
  const paymentRequestId = pickString(dueRequest, "id", "paymentRequestId");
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
        (Object.keys(dueRequest).some((key) => key !== "open") || paymentRequestId),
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
    pickString(dueRequest, "currency") || pickString(status, "currency") || "INR";
  const statusName = pickString(status, "status") || "Unknown";
  const statusIsActive =
    statusName.toUpperCase() === "ACTIVE" && status?.blocking !== true;
  const periodStart = pickString(status, "periodStart", "currentPeriodStart");
  const periodEnd = pickString(status, "periodEnd", "currentPeriodEnd", "endDate");
  const planName = pickString(status, "planName", "planCode") || "Subscription";
  const billingCycle = pickString(status, "billingCycle");

  const staffSeats = getRecord(usage, "staffSeats");
  const essPool = getRecord(usage, "essPool");
  const staffSeatLimit = pickNumber(staffSeats, "seatLimit") ?? 0;
  const staffSeatsUsed = pickNumber(staffSeats, "seatsUsed") ?? 0;
  const essFree = pickNumber(essPool, "free") ?? 0;
  const essUsed = pickNumber(essPool, "used") ?? 0;
  const essExtraBillable = pickNumber(essPool, "extraBillable") ?? 0;
  const essPricePerUser = pickNumber(essPool, "pricePerUserPerMonth") ?? 0;
  const essMonthlyEstimate = essExtraBillable * essPricePerUser;
  const essOverLimit = essExtraBillable > 0;

  const entitlementFeatures = asRecordList(entitlements?.features);
  const keyLimits = entitlementFeatures
    .filter((feature) => pickString(feature, "type").toUpperCase() === "LIMIT")
    .filter((feature) =>
      ["users.max", "branches.max", "storage.gb"].includes(pickString(feature, "key")),
    );

  const staffPercent =
    staffSeatLimit > 0 ? Math.min((staffSeatsUsed / staffSeatLimit) * 100, 100) : 0;
  const essPercent = essFree > 0 ? Math.min((essUsed / essFree) * 100, 100) : 0;

  if (loading) {
    return (
      <Box className="flex min-h-[50vh] items-center justify-center">
        <CircularProgress size={30} />
      </Box>
    );
  }

  return (
    <Box className="space-y-3">
      {/* Compact header */}
      <Box className="flex items-center justify-between gap-3">
        <Box>
          <Typography variant="h6" className="!font-bold !text-gray-900">
            Subscription &amp; Billing
          </Typography>
          <Typography variant="caption" className="text-gray-500">
            Manage your plan, payments, and billing details.
          </Typography>
        </Box>
        <Button
          onClick={() => void refresh()}
          startIcon={<RefreshOutlinedIcon />}
          variant="outlined"
          size="small"
        >
          Refresh
        </Button>
      </Box>

      {loadError && <Alert severity="error">{loadError}</Alert>}

      {/* Master 2-column grid */}
      <Box className="grid gap-3 xl:grid-cols-[1.5fr_1fr]">
        {/* LEFT COLUMN */}
        <Box className="space-y-3">
          {/* Plan + usage combined card */}
          <Card variant="outlined" className="border-gray-200 bg-white">
            <CardContent className="!p-4">
              {/* Plan row */}
              <Box className="flex flex-wrap items-center justify-between gap-3">
                <Box className="min-w-0">
                  <Box className="flex items-center gap-2">
                    <Typography variant="h5" className="!font-bold !text-gray-900">
                      {planName}
                    </Typography>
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
                      label={labelForKey(statusName)}
                      className="!font-semibold"
                    />
                  </Box>
                  <Typography variant="caption" className="text-gray-500">
                    {pickString(status, "productCode") || "HRMS"}
                    {billingCycle ? ` · ${labelForKey(billingCycle)}` : ""}
                  </Typography>
                </Box>
                <Box className="flex flex-wrap items-center gap-2">
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`${daysLeft === null ? "—" : Math.max(daysLeft, 0)} days left`}
                    className={
                      daysLeft !== null && daysLeft <= 2
                        ? "!border-amber-400 !text-amber-800"
                        : "!border-gray-300 !text-gray-700"
                    }
                  />
                  <Typography variant="caption" className="text-gray-500">
                    {periodStart ? formatDate(periodStart) : "—"} →{" "}
                    {periodEnd ? formatDate(periodEnd) : "—"}
                  </Typography>
                </Box>
              </Box>

              {status?.blocking === true && (
                <Alert severity="error" className="!mt-3">
                  Subscription access is currently blocked.
                </Alert>
              )}

              <Divider className="!my-3 border-gray-200" />

              {/* Usage inline */}
              <Box className="grid gap-3 sm:grid-cols-2">
                {/* Staff seats */}
                <Box>
                  <Box className="flex items-center justify-between">
                    <Typography variant="body2" className="font-semibold text-gray-700">
                      Users License
                    </Typography>
                    <Typography variant="body2" className="font-bold text-gray-900">
                      {staffSeatsUsed}
                      <span className="font-normal text-gray-500">
                        {" "}
                        / {staffSeatLimit || "—"}
                      </span>
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={staffPercent}
                    color={staffSeatsUsed >= staffSeatLimit ? "warning" : "primary"}
                    className="!mt-1 !h-1.5 !rounded-full"
                  />
                  <Typography variant="caption" className="text-gray-500">
                    {staffSeatLimit - staffSeatsUsed > 0
                      ? `${staffSeatLimit - staffSeatsUsed} remaining`
                      : "All seats in use"}
                  </Typography>
                </Box>

                {/* ESS */}
                <Box>
                  <Box className="flex items-center justify-between">
                    <Typography variant="body2" className="font-semibold text-gray-700">
                      ESS logins
                    </Typography>
                    <Chip
                      size="small"
                      color={essOverLimit ? "warning" : "success"}
                      label={
                        essOverLimit ? `${essExtraBillable} billable` : "Free pool"
                      }
                      className="!h-5 !text-xs"
                    />
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={essPercent}
                    color={essOverLimit ? "warning" : "primary"}
                    className="!mt-1 !h-1.5 !rounded-full"
                  />
                  <Box className="flex justify-between">
                    <Typography variant="caption" className="text-gray-500">
                      {essUsed} / {essFree}
                    </Typography>
                    <Typography variant="caption" className="text-gray-500">
                      {essOverLimit
                        ? `+${formatCurrency(essMonthlyEstimate)}/mo`
                        : "No extra charge"}
                    </Typography>
                  </Box>
                </Box>
              </Box>

              {/* Key limits inline chips */}
              {keyLimits.length > 0 && (
                <Box className="mt-3 flex flex-wrap gap-1.5">
                  {keyLimits.map((feature, index) => {
                    const limit = pickNumber(feature, "limit");
                    const unit = pickString(feature, "unit");
                    return (
                      <Chip
                        key={pickString(feature, "key") || index}
                        size="small"
                        variant="outlined"
                        label={`${pickString(feature, "name", "key")}: ${
                          limit === null ? "Unlimited" : `${limit}${unit ? ` ${unit}` : ""}`
                        }`}
                        className="!text-xs !text-gray-800"
                      />
                    );
                  })}
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Documents compact */}
          <Card variant="outlined" className="border-gray-200 bg-white">
            <CardContent className="!p-4">
              <Typography variant="subtitle2" className="!font-bold text-gray-800">
                Invoices &amp; payment requests
              </Typography>
              {documents.length > 0 ? (
                <Box className="mt-2 divide-y divide-gray-100">
                  {documents.map((document, index) => {
                    const id = pickString(document, "id", "documentId");
                    const title =
                      pickString(
                        document,
                        "documentNumber",
                        "invoiceNumber",
                        "number",
                        "type",
                      ) || `Document ${index + 1}`;
                    const date = pickString(document, "date", "issuedAt", "createdAt");
                    return (
                      <Box
                        key={id || index}
                        className="flex items-center justify-between gap-3 py-1.5"
                      >
                        <Box className="min-w-0">
                          <Typography variant="body2" className="truncate font-semibold text-gray-800">
                            {title}
                          </Typography>
                          <Typography variant="caption" className="text-gray-500">
                            {date ? formatDate(date) : ""}
                            {document.status ? ` · ${displayValue(document.status)}` : ""}
                            {document.amount !== undefined
                              ? ` · ${displayValue(document.amount)}`
                              : ""}
                          </Typography>
                        </Box>
                        <Button
                          size="small"
                          variant="text"
                          startIcon={<DownloadOutlinedIcon />}
                          disabled={!id || downloadingId === id}
                          onClick={() => void downloadDocument(document)}
                          className="!shrink-0"
                        >
                          {downloadingId === id ? "…" : "PDF"}
                        </Button>
                      </Box>
                    );
                  })}
                </Box>
              ) : (
                <Typography variant="caption" className="mt-2 block text-gray-500">
                  No invoices or payment requests yet.
                </Typography>
              )}
            </CardContent>
          </Card>
        </Box>

        {/* RIGHT COLUMN */}
        <Box className="space-y-3">
          {/* Payment compact */}
          <Card variant="outlined" className="border-gray-200 bg-white">
            <CardContent className="!p-4">
              <Typography variant="subtitle2" className="!font-bold text-gray-800">
                Payment
              </Typography>

              {hasPaymentRequest ? (
                <Box className="mt-2 space-y-2">
                  <Box>
                    <Typography variant="caption" className="text-gray-500">
                      Amount due
                    </Typography>
                    <Typography variant="h5" className="!font-bold text-gray-900">
                      {formatCurrency(dueAmount, currentCurrency)}
                    </Typography>
                  </Box>
                  {dueLines.length > 0 && (
                    <Box className="space-y-1">
                      {dueLines.map((line, index) => (
                        <Box
                          key={pickString(line, "id", "code") || index}
                          className="flex justify-between text-xs"
                        >
                          <Typography variant="caption" className="text-gray-600">
                            {pickString(line, "description", "name", "label") ||
                              `Item ${index + 1}`}
                          </Typography>
                          <Typography variant="caption" className="font-semibold">
                            {formatCurrency(
                              pickNumber(line, "amount", "total", "amountDue"),
                              currentCurrency,
                            )}
                          </Typography>
                        </Box>
                      ))}
                    </Box>
                  )}
                  <Box className="flex flex-wrap gap-2 pt-1">
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={checkingPayment || !currentPaymentRequestId}
                      onClick={() => void checkPaymentStatus()}
                    >
                      {checkingPayment ? "Checking…" : "Check status"}
                    </Button>
                    <Button
                      size="small"
                      variant="contained"
                      startIcon={<CreditCardOutlinedIcon />}
                      disabled={paying || !canPay}
                      onClick={() => void startPayment()}
                    >
                      {paying ? "Opening…" : "Pay now"}
                    </Button>
                  </Box>
                </Box>
              ) : (
                <Box className="mt-2 rounded-lg bg-green-50 px-3 py-2">
                  <Typography variant="body2" className="font-semibold text-green-800">
                    No payment due
                  </Typography>
                  <Typography variant="caption" className="text-green-700">
                    Subscription is active and paid for this period.
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Billing profile compact */}
          <Card variant="outlined" className="border-gray-200 bg-white">
            <CardContent className="!p-4">
              <Box
                component="form"
                onSubmit={(event: FormEvent<HTMLFormElement>) =>
                  void saveProfile(event)
                }
              >
                <Typography variant="subtitle2" className="!font-bold text-gray-800">
                  Billing profile
                </Typography>
                <Typography variant="caption" className="text-gray-500">
                  Used on invoices and tax documents.
                </Typography>
                <Box className="mt-2 grid grid-cols-2 gap-2 mt-6">
                  <TextField
                    label="Legal name"
                    required
                    size="small"
                    value={profile.legalName}
                    onChange={(event) =>
                      updateProfileField("legalName", event.target.value)
                    }
                    className="col-span-2"
                  />
                  <TextField
                    label="GSTIN"
                    value={profile.gstin}
                    onChange={(event) => updateProfileField("gstin", event.target.value)}
                  />
                  <TextField
                    label="State code"
                    value={profile.stateCode}
                    onChange={(event) =>
                      updateProfileField("stateCode", event.target.value)
                    }
                  />
                  <TextField
                    label="Billing email"
                    type="email"
                    value={profile.billingEmail}
                    onChange={(event) =>
                      updateProfileField("billingEmail", event.target.value)
                    }
                  />
                  <TextField
                    label="Mobile"
                    value={profile.mobile}
                    onChange={(event) => updateProfileField("mobile", event.target.value)}
                  />
                  <TextField
                    label="Billing address"
                    multiline
                    minRows={2}
                    value={profile.address}
                    onChange={(event) =>
                      updateProfileField("address", event.target.value)
                    }
                    className="col-span-2"
                  />
                </Box>
                <div className="flex items-center">
                   <Button
                  type="submit"
                  variant="contained"
                  size="small"
                  startIcon={<SaveOutlinedIcon />}
                  disabled={savingProfile}
                  className="!mt-2 !bg-primary text-center"
                >
                  {savingProfile ? "Saving…" : "Save"}
                </Button>
                </div>
              </Box>
            </CardContent>
          </Card>
        </Box>
      </Box>
    </Box>
  );
}