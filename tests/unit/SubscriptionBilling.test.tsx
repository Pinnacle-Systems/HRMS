import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SubscriptionBillingPage from "../../src/pages/subscription/SubscriptionBillingPage";
import type { RazorpayOptions } from "../../src/pages/subscription/razorpay";
import { subscriptionBillingService as api } from "../../src/services/modules/subscriptionBilling";
import { renderWithProviders } from "../helpers/render";

vi.mock("../../src/services/modules/branch", () => ({
  branchService: { getBranches: vi.fn().mockResolvedValue({ data: { totalElements: 2 } }) },
}));

let checkout: RazorpayOptions;
const open = vi.fn();

const open_ = (route = "/subscription-billing?tab=usage") =>
  renderWithProviders(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SubscriptionBillingPage />
    </QueryClientProvider>,
    { route },
  );

beforeEach(() => {
  window.Razorpay = class {
    constructor(options: RazorpayOptions) {
      checkout = options;
    }
    open = open;
  };
  vi.spyOn(api, "getStatus").mockResolvedValue({ status: "EXPIRED", daysLeft: -3, planName: "Growth" });
  vi.spyOn(api, "getDue").mockResolvedValue({
    open: true,
    paymentRequest: { id: 7, totalAmount: 1180, lines: [{ description: "Plan renewal", amount: 1000 }] },
  });
  vi.spyOn(api, "getBillingProfile").mockResolvedValue({ legalName: "Acme" });
  vi.spyOn(api, "getPlans").mockResolvedValue({ plans: [] });
  vi.spyOn(api, "getDetails").mockResolvedValue({});
  vi.spyOn(api, "getUsage").mockResolvedValue({ staffSeats: { seatsUsed: 4, seatLimit: 5 } });
  vi.spyOn(api, "getEntitlements").mockResolvedValue({
    features: [{ key: "branches.max", name: "Branches", type: "LIMIT", limit: 3 }],
  });
  vi.spyOn(api, "getBranchQuote").mockResolvedValue({ totalAmount: 590 });
  vi.spyOn(api, "getDocuments").mockResolvedValue({ content: [] });
  vi.spyOn(api, "createPaymentOrder").mockResolvedValue({
    orderId: "order_1",
    keyId: "rzp_test_key",
    amount: 118000,
  });
  vi.spyOn(api, "createBranchOrder").mockResolvedValue({ orderId: "order_2", keyId: "rzp_test_key" });
  vi.spyOn(api, "verifyPayment").mockResolvedValue({ success: true });
  vi.spyOn(api, "getPaymentStatus").mockResolvedValue({ status: "PENDING" });
});

afterEach(() => {
  delete window.Razorpay;
  vi.restoreAllMocks();
});

const payButton = () => screen.findByRole("button", { name: "Pay now" });

const paymentResult = {
  razorpay_order_id: "order_1",
  razorpay_payment_id: "pay_1",
  razorpay_signature: "sig",
};

describe("SubscriptionBillingPage", () => {
  it("shows the expired plan, the amount due and usage", async () => {
    open_();
    expect(await screen.findByText("Growth")).toBeInTheDocument();
    expect(screen.getByText("days since it expired")).toBeInTheDocument();
    expect(await screen.findByText("₹1,180.00")).toBeInTheDocument();
    expect(screen.getByText("Plan renewal")).toBeInTheDocument();
    expect(await screen.findByText("4 of 5")).toBeInTheDocument();
    expect(await screen.findByText("2 of 3")).toBeInTheDocument();
    expect(await screen.findByText("₹590.00")).toBeInTheDocument();
  });

  it("confirms a payment only after verify, sending the documented fields", async () => {
    const user = userEvent.setup();
    open_();
    await user.click(await payButton());
    await waitFor(() => expect(open).toHaveBeenCalled());
    expect(screen.getByRole("button", { name: "Payment in progress…" })).toBeDisabled();
    expect(checkout.amount).toBe(118000);
    expect(screen.queryByText(/Payment confirmed/)).not.toBeInTheDocument();

    act(() => checkout.handler(paymentResult));
    expect(await screen.findByText("Payment confirmed. Thank you.")).toBeInTheDocument();
    expect(api.verifyPayment).toHaveBeenCalledWith({ orderId: "order_1", paymentId: "pay_1", signature: "sig" });
  });

  it("reuses the idempotency key on retry and offers the paid check after closing", async () => {
    const user = userEvent.setup();
    open_();
    await user.click(await payButton());
    await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    act(() => checkout.modal!.ondismiss!());

    await user.click(await screen.findByRole("button", { name: "Already paid?" }));
    expect(api.getPaymentStatus).toHaveBeenCalledWith("7");
    expect(await screen.findByText(/No completed payment found yet/)).toBeInTheDocument();

    await user.click(await payButton());
    await waitFor(() => expect(open).toHaveBeenCalledTimes(2));
    const [first, second] = vi.mocked(api.createPaymentOrder).mock.calls;
    expect(second[0]).toBe(first[0]);
    act(() => checkout.modal!.ondismiss!());

    vi.mocked(api.getPaymentStatus).mockResolvedValue({ status: "PAID" });
    await user.click(await screen.findByRole("button", { name: "Already paid?" }));
    expect(await screen.findByText("Payment confirmed. Thank you.")).toBeInTheDocument();
  });

  it("does not claim success when verify fails", async () => {
    vi.mocked(api.verifyPayment).mockRejectedValue({ status: 400, message: "Bad signature" });
    const user = userEvent.setup();
    open_();
    await user.click(await payButton());
    await waitFor(() => expect(open).toHaveBeenCalled());
    act(() => checkout.handler(paymentResult));
    expect(await screen.findByText(/Bad signature/)).toBeInTheDocument();
    expect(screen.queryByText(/Payment confirmed/)).not.toBeInTheDocument();
  });

  it("buys an extra branch and points to Branch Settings once verified", async () => {
    const user = userEvent.setup();
    open_();
    await user.click(await screen.findByRole("button", { name: "Buy branch" }));
    await waitFor(() => expect(open).toHaveBeenCalled());
    expect(api.createBranchOrder).toHaveBeenCalledWith(1, expect.any(String));
    act(() => checkout.handler({ ...paymentResult, razorpay_order_id: "order_2" }));
    expect(await screen.findByRole("link", { name: "Set up the new branch" })).toHaveAttribute(
      "href",
      "/settings/general/branch-settings",
    );
  });

  it("shows an error with retry for one section without hiding the rest", async () => {
    vi.mocked(api.getDue).mockRejectedValue({ status: 500, message: "Server unavailable" });
    open_();
    expect(await screen.findByText("Server unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(await screen.findByText("Growth")).toBeInTheDocument();
  });

  it("shows empty states for invoices and nothing due", async () => {
    vi.mocked(api.getDue).mockResolvedValue({ open: false });
    open_("/subscription-billing?tab=invoices");
    expect(await screen.findByText("Nothing to pay right now.")).toBeInTheDocument();
    expect(await screen.findByText("No invoices or payment requests yet.")).toBeInTheDocument();
  });
});
