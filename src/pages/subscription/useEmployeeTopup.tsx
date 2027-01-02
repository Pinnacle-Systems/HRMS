import { useRef, useState } from "react";
import { useAuth } from "../../auth/authContext";
import { subscriptionBillingService } from "../../services/modules/subscriptionBilling";
import { errorMessage } from "./billingLogic";
import EmployeeTopupDialog, { type TopupStage } from "./EmployeeTopupDialog";
import { isEmployeeLimitError, readTopupInfo, type TopupInfo } from "./employeeTopupLogic";

type Open = {
  stage: TopupStage;
  info: TopupInfo;
  serverMessage: string;
  onContinue?: () => void;
};

const NOTHING: TopupInfo = { quote: null, due: null };

/**
 * Charges for employees above the free allowance around any action that adds an
 * active employee. The server remains the authority: when the price can't be
 * read (for example a non-admin), the action goes ahead.
 */
export function useEmployeeTopup() {
  const { session } = useAuth();
  const isAdmin = Boolean(session?.user?.roles?.includes("ADMIN"));
  const [open, setOpen] = useState<Open | null>(null);
  const checking = useRef(false);
  const justPaid = useRef(false);
  const paidTotal = useRef<number | null>(null);

  const load = async (): Promise<TopupInfo> => {
    const [quote, due] = await Promise.allSettled([
      subscriptionBillingService.getEmployeeTopupQuote(),
      subscriptionBillingService.getDue(),
    ]);
    return readTopupInfo(
      quote.status === "fulfilled" ? quote.value : null,
      due.status === "fulfilled" ? due.value : null,
    );
  };

  /** True when the add may go ahead; otherwise the payment step is shown. */
  const beforeAdd = async (retry: () => void) => {
    if (checking.current) return false;
    // Continuing after a confirmed payment: don't ask for it again.
    if (justPaid.current) {
      justPaid.current = false;
      return true;
    }
    checking.current = true;
    paidTotal.current = null;
    try {
      const info = await load();
      if (!info.quote) return true;
      setOpen({ stage: "before", info, serverMessage: "", onContinue: retry });
      return false;
    } finally {
      checking.current = false;
    }
  };

  /** Offers payment when the employee just added is above the allowance. */
  const afterAdd = async () => {
    const info = await load();
    // The same total just paid means the server has not caught up yet.
    const lagging = paidTotal.current !== null && info.quote?.total === paidTotal.current;
    if (info.quote && !lagging) {
      setOpen({ stage: "after", info, serverMessage: "" });
    }
  };

  /** Pays for extra employees on request, outside any add. */
  const openPayment = async () => {
    if (checking.current) return;
    checking.current = true;
    try {
      setOpen({ stage: "manage", info: await load(), serverMessage: "" });
    } finally {
      checking.current = false;
    }
  };

  /** True when the error was the employee limit and is now being handled. */
  const handleError = async (error: unknown, retry: () => void) => {
    if (!isEmployeeLimitError(error)) return false;
    const info = await load();
    const alreadyPaid =
      paidTotal.current !== null && info.quote?.total === paidTotal.current;
    setOpen({
      stage: "refused",
      info: alreadyPaid ? NOTHING : info,
      serverMessage: errorMessage(error, "The server did not allow another employee."),
      onContinue: retry,
    });
    return true;
  };

  const dialog = open && (
    <EmployeeTopupDialog
      {...open}
      isAdmin={isAdmin}
      onPaid={(total) => {
        justPaid.current = Boolean(open.onContinue);
        paidTotal.current = total;
      }}
      onContinue={
        open.onContinue &&
        (() => {
          setOpen(null);
          open.onContinue?.();
        })
      }
      onClose={() => setOpen(null)}
    />
  );

  return { beforeAdd, afterAdd, handleError, openPayment, dialog, isOpen: open !== null };
}
