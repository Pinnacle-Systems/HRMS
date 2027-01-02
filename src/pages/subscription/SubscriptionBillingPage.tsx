import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Tab, Tabs } from "@mui/material";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import { Link, useSearchParams } from "react-router-dom";
import { subscriptionBillingService } from "../../services/modules/subscriptionBilling";
import BillingDetailsSection from "./BillingDetailsSection";
import { readProfile } from "./billingLogic";
import CurrentPlanSection from "./CurrentPlanSection";
import DocumentsSection from "./DocumentsSection";
import { BranchAddonCard, DueCard, PlanCard, UsageCard } from "./OverviewSections";
import PlanChangeSection from "./PlanChangeSection";
import { useCheckout, type Checkout } from "./useCheckout";

const TABS = [
  { id: "current", label: "Current plan & employees" },
  { id: "usage", label: "Usage & branches" },
  { id: "plans", label: "Change plan" },
  { id: "invoices", label: "Invoices" },
  { id: "details", label: "Billing details" },
];

function PaymentNotice({ checkout }: { checkout: Checkout }) {
  const { notice, phase } = checkout;
  if (phase === "verifying" || phase === "checking") {
    return <Alert severity="info">Confirming your payment. Please don't pay again.</Alert>;
  }
  if (!notice) return null;

  return (
    <Alert
      severity={{ success: "success", unconfirmed: "warning", error: "error" }[notice.kind] as "success"}
      onClose={checkout.dismiss}
    >
      {notice.message}
      {notice.kind === "unconfirmed" && " If money left your account, check before paying again."}
      <div className="flex flex-wrap gap-2 mt-1">
        {notice.kind !== "success" && notice.statusId && (
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={() => void checkout.checkStatus(notice)}
          >
            Already paid?
          </Button>
        )}
        {notice.kind === "success" && notice.purpose === "branches" && (
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            component={Link}
            to="/settings/general/branch-settings"
          >
            Set up the new branch
          </Button>
        )}
      </div>
    </Alert>
  );
}

export default function SubscriptionBillingPage() {
  const queryClient = useQueryClient();
  const checkout = useCheckout();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get("tab")) ? params.get("tab")! : "current";
  const profileQuery = useQuery({
    queryKey: ["billing", "profile"],
    queryFn: subscriptionBillingService.getBillingProfile,
  });
  const profile = readProfile(profileQuery.data);
  const prefill = {
    email: profile.billingEmail || undefined,
    contact: profile.mobile || undefined,
  };

  return (
    <div className="space-y-3 mb-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-bold text-gray-900">Subscription &amp; Billing</div>
          <div className="text-[12px] text-gray-500">Your plan, payments, invoices and billing details.</div>
        </div>
        <Button
          size="small"
          variant="outlined"
          startIcon={<RefreshOutlinedIcon />}
          onClick={() => void queryClient.invalidateQueries({ queryKey: ["billing"] })}
        >
          Refresh
        </Button>
      </div>

      <PaymentNotice checkout={checkout} />

      <div className="grid gap-3 lg:grid-cols-2 items-start">
        <PlanCard
          busy={checkout.busy}
          onChangePlan={() => setParams({ tab: "plans" }, { replace: true })}
        />
        <DueCard checkout={checkout} prefill={prefill} />
      </div>

      <Tabs
        value={tab}
        onChange={(_, next: string) => setParams({ tab: next }, { replace: true })}
        variant="scrollable"
        allowScrollButtonsMobile
        className="border-b border-gray-200"
        sx={{
          "& .MuiTabs-indicator": {
            backgroundColor: "var(--color-primary)",
            height: 3,
            borderRadius: "3px 3px 0 0",
          },
        }}
      >
        {TABS.map((t) => (
          <Tab key={t.id} value={t.id} label={t.label} className="!text-gray-800" />
        ))}
      </Tabs>

      {tab === "current" && <CurrentPlanSection />}
      {tab === "usage" && (
        <div className="grid gap-3 lg:grid-cols-2 items-start">
          <UsageCard />
          <BranchAddonCard checkout={checkout} prefill={prefill} />
        </div>
      )}
      {tab === "plans" && <PlanChangeSection checkout={checkout} prefill={prefill} />}
      {tab === "invoices" && <DocumentsSection />}
      {tab === "details" && <BillingDetailsSection query={profileQuery} />}
    </div>
  );
}
