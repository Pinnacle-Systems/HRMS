import { useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import { Link } from "react-router-dom";
import { subscriptionBillingService } from "../../services/modules/subscriptionBilling";
import { formatDate } from "../../utils/dateFormatter";
import { formatMoney } from "./billingLogic";
import { readTopupQuote, type TopupInfo } from "./employeeTopupLogic";
import { BreakdownTable } from "./parts";
import { useCheckout } from "./useCheckout";

/**
 * before: nothing is saved yet. after: the employee was just added.
 * refused: the server would not add the employee.
 * manage: paying from Subscription & Billing, not while adding.
 */
export type TopupStage = "before" | "after" | "refused" | "manage";

type Props = {
  stage: TopupStage;
  info: TopupInfo;
  serverMessage: string;
  isAdmin: boolean;
  /** Called with the total paid, once the payment is confirmed. */
  onPaid: (total: number | null) => void;
  onContinue?: () => void;
  onClose: () => void;
};

export default function EmployeeTopupDialog({
  stage,
  info: initial,
  serverMessage,
  isAdmin,
  onPaid,
  onContinue,
  onClose,
}: Props) {
  const checkout = useCheckout();
  const [info, setInfo] = useState(initial);
  const { quote, due } = info;
  const { notice } = checkout;
  const paid = notice?.kind === "success";
  // One payment at a time: an open request is settled before a new top-up.
  const amount = due ?? quote;
  const requestKey = due ? `due:${due.id}:${due.total}` : `topup:${quote?.total ?? quote?.extra}`;

  const pay = () =>
    void checkout.start({
      requestKey,
      purpose: due ? "due" : "topup",
      description: due ? "Open payment request" : "Extra employees",
      statusId: due?.id,
      createOrder: due
        ? subscriptionBillingService.createPaymentOrder
        : subscriptionBillingService.createEmployeeTopupOrder,
    });

  // After paying an open request there may still be a top-up left to pay.
  const proceed = async () => {
    if (due && quote) {
      try {
        const next = readTopupQuote(await subscriptionBillingService.getEmployeeTopupQuote());
        if (next) {
          checkout.dismiss();
          setInfo({ quote: next, due: null });
          return;
        }
      } catch {
        // The server still has the last word when the employee is saved.
      }
    }
    onPaid(amount?.total ?? null);
    if (onContinue) onContinue();
    else onClose();
  };

  return (
    <Dialog
      open
      onClose={() => !checkout.busy && onClose()}
      // The payment window has to be able to take the focus.
      disableEnforceFocus
      fullWidth
      maxWidth="xs"
    >
      <DialogTitle className="!text-sm !font-semibold">
        {stage === "after"
          ? "Employee added: extra charge"
          : stage === "manage"
            ? "Pay for extra employees"
            : "Extra employee charge"}
      </DialogTitle>
      <DialogContent>
        <div className="space-y-3 text-[12px] text-gray-700">
          {stage === "refused" && serverMessage && <Alert severity="error">{serverMessage}</Alert>}

          {!isAdmin ? (
            <p>
              {stage === "after"
                ? "This is above your plan's free allowance."
                : "Your plan's free allowance of employees is used up."}{" "}
              Ask an admin to pay for extra employees under Subscription &amp; Billing.
            </p>
          ) : paid ? (
            <Alert severity="success">{notice.message}</Alert>
          ) : !amount && stage === "manage" ? (
            <p>There is nothing to pay for extra employees right now.</p>
          ) : !amount ? (
            <p>
              There is no extra-employee charge to pay from here, so this screen can't lift the
              limit. Check your plan under{" "}
              <Link className="underline text-primary" to="/subscription-billing">
                Subscription &amp; Billing
              </Link>{" "}
              or contact support.
            </p>
          ) : (
            <>
              {due ? (
                <Alert severity="warning">
                  There is an unpaid payment request
                  {due.reference ? ` (${due.reference})` : ""}
                  {due.dueDate ? `, due by ${formatDate(due.dueDate)}` : ""}. Pay it first
                  {quote ? "; any remaining charge for extra employees is shown next." : "."}
                </Alert>
              ) : (
                <p>
                  {quote?.extra ? `${quote.extra} above the free allowance. ` : ""}Pay for extra
                  employees until the current period ends.
                </p>
              )}
              <BreakdownTable value={amount} />
              {amount.total === null && (
                <p>The exact amount is shown in the payment window before you pay.</p>
              )}
              {amount.total !== null && (
                <p>
                  Pay now:{" "}
                  <span className="text-[18px] font-bold text-gray-900">
                    {formatMoney(amount.total, amount.currency)}
                  </span>
                </p>
              )}
              {notice && (
                <Alert severity={notice.kind === "error" ? "error" : "warning"}>
                  {notice.message}
                  {notice.kind === "unconfirmed" &&
                    " If money left your account, check before paying again."}
                </Alert>
              )}
              {(stage === "before" || stage === "refused") && <p className="text-gray-500">What you typed is kept.</p>}
            </>
          )}
        </div>
      </DialogContent>
      <DialogActions>
        <Button size="small" disabled={checkout.busy} onClick={onClose}>
          {stage === "after" && !paid && amount ? "Pay later" : "Close"}
        </Button>
        {isAdmin && paid && (
          <Button variant="contained" color="success" onClick={() => void proceed()}>
            {onContinue ? "Continue adding" : "Done"}
          </Button>
        )}
        {isAdmin && !paid && amount && (
          <>
            {notice?.statusId && (
              <Button
                size="small"
                variant="outlined"
                disabled={checkout.busy}
                onClick={() => void checkout.checkStatus(notice)}
              >
                Already paid?
              </Button>
            )}
            <Button variant="contained" color="success" disabled={checkout.busy} onClick={pay}>
              {checkout.busy ? "Payment in progress…" : "Pay now"}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
