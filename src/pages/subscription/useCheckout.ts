import { useCallback, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { subscriptionBillingService } from "../../services/modules/subscriptionBilling";
import {
  errorMessage,
  isPaidStatus,
  isVerified,
  paymentState,
  readOrder,
  titleCase,
} from "./billingLogic";
import { loadRazorpay, type RazorpayResult } from "./razorpay";

export type Purpose = "due" | "branches" | "plan" | "topup";

export type CheckoutRequest = {
  /** Identifies "the same request", so a retry reuses its Idempotency-Key. */
  requestKey: string;
  purpose: Purpose;
  description: string;
  statusId?: string;
  prefill?: { email?: string; contact?: string };
  createOrder: (idempotencyKey: string) => Promise<unknown>;
};

export type Notice = {
  kind: "success" | "unconfirmed" | "error";
  message: string;
  purpose: Purpose;
  requestKey: string;
  /** Present when the "Already paid?" check can be offered. */
  statusId: string;
};

export type CheckoutPhase = "idle" | "starting" | "open" | "verifying" | "checking";

const storageKey = (requestKey: string) => `billing.idempotency.${requestKey}`;

const idempotencyKey = (requestKey: string) => {
  const stored = sessionStorage.getItem(storageKey(requestKey));
  if (stored) return stored;
  // randomUUID is missing on plain-http LAN addresses.
  const key =
    crypto.randomUUID?.() ??
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  sessionStorage.setItem(storageKey(requestKey), key);
  return key;
};

export function useCheckout() {
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<CheckoutPhase>("idle");
  const [notice, setNotice] = useState<Notice | null>(null);
  // State updates are too late to stop a double click; the ref is not.
  const locked = useRef(false);

  const finish = useCallback((next: Notice) => {
    locked.current = false;
    setPhase("idle");
    setNotice(next);
  }, []);

  const succeed = useCallback(
    (purpose: Purpose, requestKey: string) => {
      sessionStorage.removeItem(storageKey(requestKey));
      finish({
        kind: "success",
        purpose,
        requestKey,
        statusId: "",
        message: {
          due: "Payment confirmed. Thank you.",
          topup: "Payment confirmed. The extra employees are paid for until the period ends.",
          branches: "Payment confirmed. Your extra branch is ready to set up.",
          plan: "Payment confirmed. The new plan applies once the payment is captured; use Refresh if you still see the old one.",
        }[purpose],
      });
      void queryClient.invalidateQueries({ queryKey: ["billing"] });
    },
    [finish, queryClient],
  );

  const start = useCallback(
    async (request: CheckoutRequest) => {
      if (locked.current) return;
      locked.current = true;
      setNotice(null);
      setPhase("starting");

      const { purpose, requestKey } = request;
      let statusId = request.statusId ?? "";
      const stop = (kind: "unconfirmed" | "error", message: string) =>
        finish({ kind, message, purpose, requestKey, statusId });

      try {
        await loadRazorpay();
        const order = readOrder(await request.createOrder(idempotencyKey(requestKey)));
        statusId = order.statusId || statusId;

        let handled = false;
        let failure = "";
        const verify = async (result: RazorpayResult) => {
          handled = true;
          setPhase("verifying");
          try {
            const response = await subscriptionBillingService.verifyPayment({
              orderId: result.razorpay_order_id,
              paymentId: result.razorpay_payment_id,
              signature: result.razorpay_signature,
            });
            if (isVerified(response)) succeed(purpose, requestKey);
            else stop("unconfirmed", "The payment is not confirmed yet.");
          } catch (error) {
            stop(
              "unconfirmed",
              `We could not confirm the payment: ${errorMessage(error, "verification failed")}`,
            );
          }
        };

        const checkout = new window.Razorpay!({
          key: order.keyId,
          order_id: order.orderId,
          ...(order.amount === null ? {} : { amount: order.amount }),
          currency: order.currency,
          name: order.merchantName,
          description: request.description,
          prefill: request.prefill,
          handler: (result) => void verify(result),
          modal: {
            ondismiss: () => {
              if (handled) return;
              stop(
                "unconfirmed",
                failure
                  ? `The payment failed: ${failure}`
                  : "The payment window was closed before the payment was confirmed.",
              );
            },
          },
        });
        checkout.on?.("payment.failed", (response) => {
          failure =
            (response as { error?: { description?: string } })?.error?.description ??
            "it was declined";
        });
        setPhase("open");
        checkout.open();
      } catch (error) {
        stop("error", errorMessage(error, "Unable to start the payment."));
      }
    },
    [finish, succeed],
  );

  /** "Already paid?" check after a closed or failed checkout. */
  const checkStatus = useCallback(
    async (target: Pick<Notice, "statusId" | "purpose" | "requestKey">) => {
      if (locked.current || !target.statusId) return;
      locked.current = true;
      setPhase("checking");
      try {
        const response = await subscriptionBillingService.getPaymentStatus(target.statusId);
        if (isPaidStatus(response)) {
          succeed(target.purpose, target.requestKey);
          return;
        }
        const state = paymentState(response);
        finish({
          ...target,
          kind: "unconfirmed",
          message: `No completed payment found yet${state ? ` (status: ${titleCase(state)})` : ""}.`,
        });
        void queryClient.invalidateQueries({ queryKey: ["billing"] });
      } catch (error) {
        finish({
          ...target,
          kind: "error",
          message: errorMessage(error, "Unable to check the payment status."),
        });
      }
    },
    [finish, succeed, queryClient],
  );

  return { phase, busy: phase !== "idle", notice, start, checkStatus, dismiss: () => setNotice(null) };
}

export type Checkout = ReturnType<typeof useCheckout>;
