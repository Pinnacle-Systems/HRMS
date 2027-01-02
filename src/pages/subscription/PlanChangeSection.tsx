import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import DataState from "../../components/DataState";
import { subscriptionBillingService } from "../../services/modules/subscriptionBilling";
import { formatDate } from "../../utils/dateFormatter";
import { errorMessage, formatMoney, readStatus } from "./billingLogic";
import { BreakdownTable, Loaded, Panel } from "./parts";
import {
  CYCLES,
  cycleLabel,
  readPlanQuote,
  readPlans,
  readScheduledCycle,
  type Plan,
} from "./planLogic";
import type { Checkout } from "./useCheckout";
import { Close } from "@mui/icons-material";

type Props = {
  checkout: Checkout;
  prefill: { email?: string; contact?: string };
};

const useStatusData = () =>
  useQuery({ queryKey: ["billing", "status"], queryFn: subscriptionBillingService.getStatus }).data;

const useDetailsData = () =>
  useQuery({ queryKey: ["billing", "details"], queryFn: subscriptionBillingService.getDetails })
    .data;

const usePlansQuery = () =>
  useQuery({ queryKey: ["billing", "plans"], queryFn: subscriptionBillingService.getPlans });

/** Preview of one plan change. Nothing happens until the confirm button. */
function PlanQuoteDialog({
  plan,
  checkout,
  prefill,
  onClose,
}: Props & { plan: Plan; onClose: () => void }) {
  const queryClient = useQueryClient();
  const status = readStatus(useStatusData());
  const query = useQuery({
    queryKey: ["billing", "plan-quote", plan.code],
    queryFn: () => subscriptionBillingService.getPlanQuote(plan.code),
    staleTime: 0,
    gcTime: 0,
  });
  const quote = readPlanQuote(query.data);
  const direction = quote.direction || plan.direction;
  const from = quote.effectiveFrom || status.periodEnd;

  const schedule = useMutation({
    mutationFn: () => subscriptionBillingService.changePlan(plan.code),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["billing"] });
      onClose();
    },
    // The usage may have changed since the preview (409 USAGE_EXCEEDS_PLAN).
    onError: () => void query.refetch(),
  });

  const upgrade = () => {
    // The dialog closes first, or its focus trap would block the payment window.
    onClose();
    void checkout.start({
      requestKey: `plan:${plan.code}:${quote.total}`,
      purpose: "plan",
      description: `Upgrade to ${plan.name}`,
      prefill,
      createOrder: (key) => subscriptionBillingService.changePlan(plan.code, key),
    });
  };

  const waiting = checkout.busy || query.isFetching || query.isError || schedule.isPending;

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle className="flex items-center justify-between !border-b !border-gray-200 !p-2">
        <div>
          {direction === "DOWNGRADE" ? "Downgrade" : direction === "UPGRADE" ? "Upgrade" : "Change"}{" "}
          to {plan.name}
        </div>
        <IconButton onClick={onClose}>
          <Close className="!w-4 text-gray-800" />
        </IconButton>
      </DialogTitle>
      <DialogContent className="!pt-5">
        <Loaded query={query}>
          <div className="space-y-3 text-[12px] text-gray-700">
            {direction === "UPGRADE" && (
              <>
                <p>
                  The new plan starts as soon as the payment is captured. You pay only the
                  difference for the rest of this period.
                </p>
                <BreakdownTable value={quote} />
                {quote.total === null ? (
                  <p>The exact amount is shown in the payment window before you pay.</p>
                ) : (
                  <p>
                    Pay now:{" "}
                    <span className="text-[18px] font-bold text-gray-900">
                      {formatMoney(quote.total, quote.currency)}
                    </span>
                  </p>
                )}
                {!status.canPay && (
                  <Alert severity="warning">
                    Online payment is not available for this account right now.
                  </Alert>
                )}
              </>
            )}
            {direction === "DOWNGRADE" && (
              <>
                <p>
                  Nothing is charged now. The plan changes{" "}
                  {from ? `on ${formatDate(from)}` : "at the next renewal"}, and you keep your
                  current plan until then.
                </p>
                {quote.blockers.length > 0 && (
                  <Alert severity="warning">
                    Reduce your usage first. It does not fit the {plan.name} plan:
                    <ul className="list-disc pl-4 mt-1">
                      {quote.blockers.map((blocker) => (
                        <li key={blocker}>{blocker}</li>
                      ))}
                    </ul>
                  </Alert>
                )}
              </>
            )}
            {!direction && <p>This change can't be previewed right now.</p>}
          </div>
        </Loaded>
        {schedule.isError && (
          <Alert severity="error" className="!mt-3">
            {errorMessage(schedule.error, "Unable to schedule the plan change.")}
          </Alert>
        )}
      </DialogContent>
      <DialogActions className="!border-t !border-gray-200">
        <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200" onClick={onClose}>
          Close
        </Button>
        {direction === "UPGRADE" && (
          <Button
            variant="contained"
            color="success"
            disabled={waiting || !status.canPay}
            onClick={upgrade}
          >
            Pay and upgrade
          </Button>
        )}
        {direction === "DOWNGRADE" && (
          <Button
            variant="contained"
            disabled={waiting || quote.blockers.length > 0}
            onClick={() => schedule.mutate()}
          >
            Schedule downgrade
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

function PaymentTypePanel({ busy }: { busy: boolean }) {
  const queryClient = useQueryClient();
  const statusData = useStatusData();
  const status = readStatus(statusData);
  const current = status.billingCycle.toUpperCase();
  const scheduled = readScheduledCycle(usePlansQuery().data, statusData, useDetailsData());
  const effective = scheduled || current;
  const [picked, setPicked] = useState("");
  const selected = picked || effective;

  const change = useMutation({
    mutationFn: subscriptionBillingService.changeCycle,
    onSuccess: () => setPicked(""),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["billing"] }),
  });
  const from = status.periodEnd ? `on ${formatDate(status.periodEnd)}` : "at the next renewal";

  return (
    <Panel
      title="Payment type"
      subtitle="How often you pay. Nothing is charged now; a change applies from the next renewal."
    >
      <ToggleButtonGroup
        exclusive
        size="small"
        aria-label="Payment type"
        value={selected}
        disabled={busy || change.isPending}
        onChange={(_, next: string | null) => {
          if (!next) return;
          change.reset();
          setPicked(next);
        }}
        className="flex-wrap"
      >
        {CYCLES.map((cycle) => (
          <ToggleButton key={cycle.id} value={cycle.id} className="!normal-case !text-[12px] border-gray-200 bg-gray-50">
            <span className="text-left">
              <span className="block font-semibold text-gray-800">{cycle.label}</span>
              <span className="block text-[10px] text-gray-500">
                {cycle.discount}
                {cycle.id === current ? " · Current" : ""}
              </span>
            </span>
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {selected !== effective && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-gray-700">
          <span>
            {selected === current
              ? `Stay on ${cycleLabel(current).toLowerCase()} payment and drop the scheduled change.`
              : `${cycleLabel(selected)} payment starts ${from}.`}
          </span>
          <Button
            size="small"
            variant="contained"
            className="!bg-primary"
            disabled={busy || change.isPending}
            onClick={() => change.mutate(selected)}
          >
            Confirm
          </Button>
          <Button size="small" className="!text-gray-800" disabled={change.isPending} onClick={() => setPicked("")}>
            Undo
          </Button>
        </div>
      )}
      {change.isError && (
        <Alert severity="error" className="!mt-3">
          {errorMessage(change.error, "Unable to change the payment type.")}
        </Alert>
      )}
    </Panel>
  );
}

export default function PlanChangeSection({ checkout, prefill }: Props) {
  const query = usePlansQuery();
  const { plans, scheduledPlanCode } = readPlans(
    query.data,
    useStatusData(),
    useDetailsData(),
  );
  const [selected, setSelected] = useState<Plan | null>(null);

  return (
    <div className="space-y-3">
      <Panel
        title="Plans"
        subtitle="Upgrades start now. Downgrades start at the next renewal."
      >
        <Loaded query={query}>
          {!plans.length ? (
            <DataState type="empty" compact title="No plans are available right now." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {plans.map((plan) => (
                <article
                  key={plan.code}
                  aria-label={plan.name}
                  className={`flex flex-col rounded-lg border p-3 ${plan.current ? "border-emerald-500 bg-emerald-50/40" : "border-gray-200"
                    }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-gray-900">{plan.name}</h3>
                    {plan.current && <Chip size="small" color="success" label="Current plan" />}
                    {plan.code === scheduledPlanCode && (
                      <Chip size="small" color="info" label="From next renewal" />
                    )}
                  </div>
                  {plan.monthlyPrice !== null && (
                    <p className="mt-1 text-gray-900">
                      <span className="text-xl font-bold">
                        {formatMoney(plan.monthlyPrice, plan.currency)}
                      </span>
                      <span className="text-[12px] text-gray-500"> per month</span>
                    </p>
                  )}
                  <ul className="list-disc pl-4 mt-2 mb-3 text-[12px] text-gray-700 space-y-0.5">
                    {plan.features.map((feature) => (
                      <li key={feature}>{feature}</li>
                    ))}
                  </ul>
                  {!plan.current && plan.code !== scheduledPlanCode && (
                    <Button
                      size="small"
                      className={`!mt-auto ${plan.direction === "UPGRADE" ? "!bg-green-800" : "!text-primary !border-primary"}`}
                      variant={plan.direction === "UPGRADE" ? "contained" : "outlined"}
                      disabled={checkout.busy}
                      onClick={() => setSelected(plan)}
                    >
                      {plan.direction === "UPGRADE"
                        ? "Upgrade"
                        : plan.direction === "DOWNGRADE"
                          ? "Downgrade"
                          : "Choose"}
                    </Button>
                  )}
                </article>
              ))}
            </div>
          )}
        </Loaded>
      </Panel>
      <PaymentTypePanel busy={checkout.busy} />
      {selected && (
        <PlanQuoteDialog
          plan={selected}
          checkout={checkout}
          prefill={prefill}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
