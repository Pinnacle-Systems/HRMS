import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Checkbox, Chip, FormControlLabel, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from "@mui/material";
import { Link } from "react-router-dom";
import DataState from "../../components/DataState";
import { subscriptionBillingService } from "../../services/modules/subscriptionBilling";
import { formatDate } from "../../utils/dateFormatter";
import { formatMoney, titleCase } from "./billingLogic";
import { plainRows, readDetails, readExtraEmployees } from "./detailsLogic";
import { Meter } from "./OverviewSections";
import { Loaded, Panel } from "./parts";
import { useEmployeeTopup } from "./useEmployeeTopup";
import { getRowColor } from "../const";

const HOW_IT_WORKS = [
  "Your plan includes a number of free employees, counted oldest joiner first.",
  "Every employee above that is an extra. Extras are paid for until the current period ends.",
  "Upgrades start as soon as the payment is captured; you pay the difference for the days left.",
  "Downgrades and payment type changes start at the next renewal. Nothing is charged now.",
];

function Fields({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl className="text-[12px] divide-y divide-gray-200">
      {rows.map((row) => (
        <div key={row.label} className="flex justify-between gap-3 py-1.5">
          <dt className="text-gray-500">{row.label}</dt>
          <dd className="font-medium text-gray-900 text-right">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function PlanDetails() {
  const query = useQuery({
    queryKey: ["billing", "details"],
    queryFn: subscriptionBillingService.getDetails,
  });
  const details = readDetails(query.data);
  const rows = [
    { label: "Plan", value: details.planName },
    {
      label: "Price",
      value:
        details.monthlyPrice !== null
          ? `${formatMoney(details.monthlyPrice, details.currency)} per month`
          : details.price !== null
            ? formatMoney(details.price, details.currency)
            : "",
    },
    {
      label: "Payment type",
      value:
        details.billingCycle &&
        `${titleCase(details.billingCycle)}${details.discountPct ? ` (${details.discountPct}% discount)` : ""}`,
    },
    {
      label: "Period",
      value:
        details.periodStart || details.periodEnd
          ? `${formatDate(details.periodStart)} to ${formatDate(details.periodEnd)}`
          : "",
    },
    {
      label: "Auto-renew",
      value: details.autoRenew === null ? "" : details.autoRenew ? "On" : "Off",
    },
  ].filter((row) => row.value);
  const recognised = rows.length || details.limits.length || details.addOns.length;
  const other = recognised ? [] : plainRows(query.data);

  return (
    <Panel title="Plan details">
      <Loaded query={query}>
        {!recognised && !other.length ? (
          <DataState type="empty" compact title="No plan details to show." />
        ) : (
          <div className="space-y-4">
            <Fields rows={recognised ? rows : other} />
            {details.limits.map((limit) => (
              <Meter
                key={limit.name}
                label={limit.name}
                used={limit.used}
                limit={limit.limit}
                note={
                  limit.used !== null && limit.limit !== null && limit.used > limit.limit
                    ? `${limit.used - limit.limit} more than your plan allows.`
                    : limit.bought
                      ? `Includes ${limit.bought} bought extra.`
                      : undefined
                }
              />
            ))}
            {details.addOns.length > 0 && (
              <div>
                <h3 className="text-[12px] font-semibold text-gray-900">Add-ons</h3>
                <Fields
                  rows={details.addOns.map((addOn) => ({
                    label: addOn.quantity === null ? addOn.name : `${addOn.name} × ${addOn.quantity}`,
                    value: addOn.price === null ? "Active" : formatMoney(addOn.price, details.currency),
                  }))}
                />
              </div>
            )}
          </div>
        )}
      </Loaded>
    </Panel>
  );
}

function ExtraEmployees() {
  const [includeAll, setIncludeAll] = useState(false);
  const topup = useEmployeeTopup();
  const query = useQuery({
    queryKey: ["billing", "extra-employees", includeAll],
    queryFn: () => subscriptionBillingService.getExtraEmployees(includeAll),
  });
  const view = readExtraEmployees(query.data, includeAll);
  const counts = [
    { label: "Employees", value: view.total },
    { label: "Free", value: view.free },
    { label: "Extra", value: view.extra },
    { label: "Paid", value: view.paid },
    { label: "Unpaid", value: view.unpaid },
  ].filter((count) => count.value !== null);
  const other = counts.length || view.employees.length ? [] : plainRows(query.data);

  return (
    <Panel title="Employees and extra users">
      <Loaded query={query}>
        {counts.length > 0 && (
          <dl className="flex flex-wrap gap-2 mb-3">
            {counts.map((count) => (
              <div key={count.label} className="rounded-md border border-gray-200 px-3 py-2">
                <dt className="text-[10px] text-gray-500">{count.label}</dt>
                <dd
                  className={`text-lg font-bold ${count.label === "Unpaid" && count.value ? "text-amber-700" : "text-gray-900"
                    }`}
                >
                  {count.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {view.price !== null && (
          <p className="text-[12px] text-gray-700 mb-3">
            Each extra employee: {formatMoney(view.price, view.currency)}
            {" per month"}
          </p>
        )}
        {view.free !== null && view.total !== null && view.total < view.free && (
          <p className="text-[12px] text-emerald-700 mb-3">
            You can add {view.free - view.total} more employees at no extra charge.
          </p>
        )}
        {view.extra !== null && view.extra > 0 && (
          <Fields
            rows={[
              ["Extra charge per month", view.extraPerMonth],
              ["Extras at next renewal, before tax", view.nextRenewalExtra],
            ].flatMap(([label, amount]) =>
              typeof amount === "number"
                ? [{ label: String(label), value: formatMoney(amount, view.currency) }]
                : [],
            )}
          />
        )}
        {view.paid !== null && view.paid > 0 && view.validTill && (
          <p className="text-[12px] text-gray-500 mb-3">
            Paid extras are covered until {formatDate(view.validTill)}.
          </p>
        )}
        <Fields rows={other} />
        <div className="flex flex-wrap gap-2">
          <Button size="small" variant="contained" className="!bg-primary" component={Link} to="/employees">
            Add employee
          </Button>
          {(view.payNow || view.unpaid !== 0) && (
            <Button
              size="small"
              variant="contained"
              color="success"
              onClick={() => void topup.openPayment()}
            >
              Pay for extra employees
            </Button>
          )}
        </div>
        <FormControlLabel
          className="!mt-2"
          control={
            <Checkbox
              size="small"
              checked={includeAll}
              onChange={(event) => setIncludeAll(event.target.checked)}
            />
          }
          label={<span className="text-[12px] text-gray-700">Show free employees too</span>}
        />
        {!view.employees.length ? (
          <p className="text-[12px] text-gray-500">
            {includeAll ? "No employees to show." : "Nobody is above the free allowance."}
          </p>
        ) : (
          <TableContainer className="w-full max-h-[250px] overflow-auto border border-gray-200">
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell className="!font-bold">Employee</TableCell>
                  <TableCell className="!font-bold">Joined</TableCell>
                  <TableCell className="!font-bold">Billing</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {view.employees.map((employee, index) => (
                  <TableRow key={employee.code || index} sx={getRowColor(index)}>
                    <TableCell>
                      <span className="text-gray-800">{employee.name}</span>
                      {employee.code && <span className="block text-gray-500">{employee.code}</span>}
                    </TableCell>
                    <TableCell className=" whitespace-nowrap">{formatDate(employee.joined)}</TableCell>
                    <TableCell className="py-1.5">
                      {employee.state ? (
                        <Chip
                          size="small"
                          // className="!text-gray-800 !bg-gray-100"
                          color={
                            employee.state === "Unpaid"
                              ? "warning"
                              : employee.state === "Paid"
                                ? "success"
                                : "primary"
                          }
                          label={employee.state}
                        />
                      ) : (
                        "—"
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Loaded>
      {topup.dialog}
    </Panel>
  );
}

export default function CurrentPlanSection() {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-2 items-start">
        <PlanDetails />
        <ExtraEmployees />
      </div>
      <Panel title="How your plan works">
        <ul className="list-disc pl-4 text-[12px] text-gray-700 space-y-1">
          {HOW_IT_WORKS.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
