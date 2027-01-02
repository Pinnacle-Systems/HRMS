import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Chip, IconButton, LinearProgress } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import { Link } from "react-router-dom";
import DataState from "../../components/DataState";
import { branchService } from "../../services/modules/branch";
import { subscriptionBillingService } from "../../services/modules/subscriptionBilling";
import { formatDate } from "../../utils/dateFormatter";
import {
  asRecord,
  errorMessage,
  formatMoney,
  readBreakdown,
  readDue,
  readLimits,
  readStatus,
  readTotal,
  readUsage,
  unwrap,
  titleCase,
} from "./billingLogic";
import { BreakdownTable, Loaded, Panel } from "./parts";
import { cycleLabel, readPlans, readScheduledCycle } from "./planLogic";
import type { Checkout } from "./useCheckout";

const useStatusQuery = () =>
  useQuery({ queryKey: ["billing", "status"], queryFn: subscriptionBillingService.getStatus });

/** Changes waiting for the next renewal, each with a way to cancel it. */
function ScheduledChanges({ busy }: { busy: boolean }) {
  const queryClient = useQueryClient();
  const statusData = useStatusQuery().data;
  const plansQuery = useQuery({
    queryKey: ["billing", "plans"],
    queryFn: subscriptionBillingService.getPlans,
  });
  const details = useQuery({
    queryKey: ["billing", "details"],
    queryFn: subscriptionBillingService.getDetails,
  }).data;
  const status = readStatus(statusData);
  const { plans, scheduledPlanCode } = readPlans(plansQuery.data, statusData, details);
  const cycle = readScheduledCycle(plansQuery.data, statusData, details);
  const cancel = useMutation({
    mutationFn: (kind: "plan" | "cycle") =>
      kind === "plan"
        ? subscriptionBillingService.cancelPlanChange()
        : subscriptionBillingService.cancelCycleChange(),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["billing"] }),
  });
  if (!scheduledPlanCode && !cycle) return null;

  const from = status.periodEnd ? `on ${formatDate(status.periodEnd)}` : "at the next renewal";
  const planName = plans.find((p) => p.code === scheduledPlanCode)?.name ?? scheduledPlanCode;
  const rows = [
    scheduledPlanCode && {
      kind: "plan" as const,
      text: `Moving to the ${planName} plan ${from}.`,
      action: "Cancel plan change",
    },
    cycle && {
      kind: "cycle" as const,
      text: `Switching to ${cycleLabel(cycle).toLowerCase()} payment ${from}.`,
      action: "Cancel payment type change",
    },
  ].filter((row) => !!row);

  return (
    <div className="mt-3 space-y-2">
      {rows.map((row) => (
        <Alert key={row.kind} severity="info">
          {row.text}
          <div>
            <Button
              size="small"
              color="inherit"
              disabled={busy || cancel.isPending}
              onClick={() => cancel.mutate(row.kind)}
            >
              {row.action}
            </Button>
          </div>
        </Alert>
      ))}
      {cancel.isError && (
        <Alert severity="error">
          {errorMessage(cancel.error, "Unable to cancel the scheduled change.")}
        </Alert>
      )}
    </div>
  );
}

export function PlanCard({ busy, onChangePlan }: { busy: boolean; onChangePlan: () => void }) {
  const query = useStatusQuery();
  const status = readStatus(query.data);
  const days = status.daysLeft;
  const tone = {
    success: "text-emerald-700",
    warning: "text-amber-700",
    error: "text-red-700",
  }[status.tone];

  return (
    <Panel title="Your plan">
      <Loaded query={query}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xl font-bold text-gray-900">{status.planName}</span>
          <Chip size="small" color={status.tone} label={status.label} />
        </div>
        {status.billingCycle && (
          <p className="text-xs text-gray-500">{titleCase(status.billingCycle)} billing</p>
        )}
        {days !== null && (
          <p className={`mt-3 ${tone}`}>
            <span className="text-3xl font-bold">{Math.abs(days)}</span>{" "}
            <span className="text-sm">
              {Math.abs(days) === 1 ? "day" : "days"} {days < 0 ? "since it expired" : "left"}
            </span>
          </p>
        )}
        {(status.periodStart || status.periodEnd) && (
          <p className="text-xs text-gray-500 mt-1">
            Current period: {formatDate(status.periodStart)} to {formatDate(status.periodEnd)}
          </p>
        )}
        {(status.blocking || status.expired) && (
          <Alert severity="error" className="!mt-3">
            {status.blocking ? "Access to the app is blocked." : "Your subscription has expired."}{" "}
            Pay the amount due to restore it.
          </Alert>
        )}
        <ScheduledChanges busy={busy} />
        <Button size="small" variant="contained" className="!mt-3 !bg-primary" onClick={onChangePlan}>
          Change plan or payment type
        </Button>
      </Loaded>
    </Panel>
  );
}

export function DueCard({
  checkout,
  prefill,
}: {
  checkout: Checkout;
  prefill: { email?: string; contact?: string };
}) {
  const query = useQuery({ queryKey: ["billing", "due"], queryFn: subscriptionBillingService.getDue });
  const status = readStatus(useStatusQuery().data);
  const due = readDue(query.data);
  const requestKey = due ? `due:${due.id}:${due.total}` : "";

  return (
    <Panel title="Amount due">
      <Loaded query={query}>
        {!due ? (
          <DataState type="empty" compact title="Nothing to pay right now." />
        ) : (
          <div className="space-y-3">
            <div>
              <p className="text-3xl font-bold text-gray-900">
                {formatMoney(due.total, due.currency)}
              </p>
              <p className="text-xs text-gray-500">
                {[due.reference, due.dueDate && `Due by ${formatDate(due.dueDate)}`]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <BreakdownTable value={due} />
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="contained"
                className="!bg-primary"
                disabled={checkout.busy || !status.canPay}
                onClick={() =>
                  void checkout.start({
                    requestKey,
                    purpose: "due",
                    description: "Subscription payment",
                    statusId: due.id,
                    prefill,
                    createOrder: subscriptionBillingService.createPaymentOrder,
                  })
                }
              >
                {checkout.busy ? "Payment in progress…" : "Pay now"}
              </Button>
              {due.id && (
                <Button
                  size="small"
                  disabled={checkout.busy}
                  onClick={() =>
                    void checkout.checkStatus({ statusId: due.id, purpose: "due", requestKey })
                  }
                >
                  Already paid? Check status
                </Button>
              )}
            </div>
            {!status.canPay && (
              <p className="text-xs text-amber-700">
                Online payment is not available for this account right now.
              </p>
            )}
          </div>
        )}
      </Loaded>
    </Panel>
  );
}

export function Meter({
  label,
  used,
  limit,
  note,
}: {
  label: string;
  used: number | null;
  limit: number | null;
  note?: string;
}) {
  const full = used !== null && limit !== null && used >= limit;
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="text-gray-700 text-[12px]">{label}</span>
        <span className="font-semibold text-[12px] text-gray-800">
          {used === null ? "" : `${used} of `}
          {limit === null ? "unlimited" : limit}
        </span>
      </div>
      {used !== null && limit !== null && (
        <LinearProgress
          aria-label={label}
          variant="determinate"
          value={limit > 0 ? Math.min((used / limit) * 100, 100) : used > 0 ? 100 : 0}
          color={full ? "error" : "success"}
          className="!mt-1 !h-1.5 !rounded-full"
        />
      )}
      {note && <p className="text-[12px] text-gray-500 mt-1">{note}</p>}
    </div>
  );
}

export function UsageCard() {
  const usageQuery = useQuery({
    queryKey: ["billing", "usage"],
    queryFn: subscriptionBillingService.getUsage,
  });
  const limitsQuery = useQuery({
    queryKey: ["billing", "entitlements"],
    queryFn: subscriptionBillingService.getEntitlements,
  });
  const branches = useQuery({
    queryKey: ["billing", "branch-count"],
    queryFn: () => branchService.getBranches({ page: 0, size: 100 }),
  });
  const { staff, ess } = readUsage(usageQuery.data);
  const limits = readLimits(limitsQuery.data).filter((l) => !(staff && l.key === "users.max"));
  const branchCount = branches.data === undefined ? null : readTotal(branches.data);

  return (
    <Panel title="Usage against your plan">
      <Loaded query={usageQuery}>
        {!staff && !ess && !limits.length ? (
          <DataState type="empty" compact title="No usage information yet." />
        ) : (
          <div className="space-y-4">
            {staff && (
              <Meter
                label="Staff users"
                used={staff.used}
                limit={staff.limit}
                note={
                  staff.limit === null
                    ? undefined
                    : staff.used < staff.limit
                      ? `${staff.limit - staff.used} seats free`
                      : "All seats are in use"
                }
              />
            )}
            {ess && (
              <Meter
                label="Employee self-service logins (free allowance)"
                used={ess.used}
                limit={ess.free}
                note={
                  ess.billable > 0
                    ? `${ess.billable} above the free allowance${
                        ess.rate === null ? "" : `, at ${formatMoney(ess.rate)} per login per month`
                      }.${
                        ess.expectedCharge === null
                          ? " They are charged at your next renewal."
                          : ` Expected at next renewal: ${formatMoney(ess.expectedCharge)}.`
                      }`
                    : "No extra charge expected at your next renewal."
                }
              />
            )}
            {limits.map((limit) => (
              <Meter
                key={limit.key}
                label={`${limit.name}${limit.unit ? ` (${limit.unit})` : ""}`}
                used={limit.key === "branches.max" ? branchCount : null}
                limit={limit.limit}
              />
            ))}
          </div>
        )}
        {limitsQuery.isError && (
          <p className="text-xs text-amber-700 mt-3">Some plan limits could not be loaded.</p>
        )}
      </Loaded>
    </Panel>
  );
}

const MAX_QUANTITY = 20;

export function BranchAddonCard({
  checkout,
  prefill,
}: {
  checkout: Checkout;
  prefill: { email?: string; contact?: string };
}) {
  const [quantity, setQuantity] = useState(1);
  const quote = useQuery({
    queryKey: ["billing", "branch-quote", quantity],
    queryFn: () => subscriptionBillingService.getBranchQuote(quantity),
    staleTime: 0,
  });
  const price = readBreakdown(asRecord(unwrap(quote.data)));

  return (
    <Panel title="Add more branches" subtitle="Check the price first. Nothing is charged until you pay.">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-[12px] text-gray-700">Extra branches</span>
        <IconButton
          size="small"
          aria-label="Fewer branches"
          disabled={checkout.busy || quantity <= 1}
          onClick={() => setQuantity((q) => q - 1)}
        >
          <RemoveIcon fontSize="small" className="!w-3.5 !text-error"/>
        </IconButton>
        <span className="w-6 text-center text-[12px] font-semibold" aria-live="polite">
          {quantity}
        </span>
        <IconButton
          size="small"
          aria-label="More branches"
          disabled={checkout.busy || quantity >= MAX_QUANTITY}
          onClick={() => setQuantity((q) => q + 1)}
        >
          <AddIcon fontSize="small" className="!w-3.5 !text-green-600" />
        </IconButton>
      </div>
      <Loaded query={quote}>
        <div className="space-y-2">
          <BreakdownTable value={price} />
          {price.total === null ? (
            <p className="text-xs text-gray-500">
              The exact amount is shown in the payment window before you pay.
            </p>
          ) : (
            <p className="text-[12px] text-gray-700">
              Total now:{" "}
              <span className="text-[18px] font-bold text-gray-900">
                {formatMoney(price.total, price.currency)}
              </span>
            </p>
          )}
          <Button
            variant="contained"
            disabled={checkout.busy || quote.isFetching}
            color="success"
            onClick={() =>
              void checkout.start({
                requestKey: `branches:${quantity}`,
                purpose: "branches",
                description: `${quantity} extra ${quantity === 1 ? "branch" : "branches"}`,
                prefill,
                createOrder: (key) => subscriptionBillingService.createBranchOrder(quantity, key),
              })
            }
          >
            Buy {quantity === 1 ? "branch" : `${quantity} branches`}
          </Button>
        </div>
      </Loaded>
      <p className="text-xs text-gray-500 mt-3">
        After payment, create the branch in{" "}
        <Link className="underline text-primary" to="/settings/general/branch-settings">
          Branch Settings
        </Link>
        .
      </p>
    </Panel>
  );
}
