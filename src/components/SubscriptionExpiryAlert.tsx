import { useEffect, useState } from "react";
import { Alert, Button } from "@mui/material";
import { useNavigate } from "react-router-dom";
import {
  subscriptionBillingService,
  type SubscriptionStatus,
} from "../services/modules/subscriptionBilling";

const getDaysRemaining = (status: SubscriptionStatus) => {
  const days = status.daysLeft ?? status.daysRemaining;
  if (typeof days === "number" && Number.isFinite(days)) return days;

  const periodEnd =
    status.periodEnd ?? status.currentPeriodEnd ?? status.endDate;
  if (typeof periodEnd !== "string") return null;
  const endDate = new Date(periodEnd);
  if (Number.isNaN(endDate.getTime())) return null;
  return Math.ceil((endDate.getTime() - Date.now()) / 86400000);
};

export function SubscriptionExpiryAlert() {
  const navigate = useNavigate();
  const [daysRemaining, setDaysRemaining] = useState<number | null>(null);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    let active = true;
    subscriptionBillingService
      .getStatus()
      .then((response) => {
        if (!active) return;
        const status =
          response && typeof response === "object" && "data" in response
            ? response.data
            : response;
        if (status && typeof status === "object") {
          const subscriptionStatus = status as SubscriptionStatus;
          setDaysRemaining(getDaysRemaining(subscriptionStatus));
          setShowBanner(subscriptionStatus.showBanner === true);
        }
      })
      .catch((error: unknown) => {
        console.error("Unable to check subscription expiry:", error);
      });

    return () => {
      active = false;
    };
  }, []);

  if (!showBanner && (daysRemaining === null || daysRemaining > 2)) return null;

  return (
    <Alert
      severity={daysRemaining !== null && daysRemaining <= 0 ? "error" : "warning"}
      className="!mb-4"
      action={
        <Button
          color="inherit"
          size="small"
          onClick={() => navigate("/subscription-billing")}
        >
          View billing
        </Button>
      }
    >
      {daysRemaining !== null && daysRemaining <= 0
        ? "Your subscription period has ended. Review billing to restore uninterrupted access."
        : daysRemaining !== null && daysRemaining <= 2
          ? `Your subscription expires in ${daysRemaining} ${daysRemaining === 1 ? "day" : "days"}. Please review billing to renew.`
          : "Your subscription requires attention. Review billing for details."}
    </Alert>
  );
}
