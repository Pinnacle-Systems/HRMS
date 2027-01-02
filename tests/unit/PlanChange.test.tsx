import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readPlanQuote, readPlans, readScheduledCycle } from "../../src/pages/subscription/planLogic";
import SubscriptionBillingPage from "../../src/pages/subscription/SubscriptionBillingPage";
import type { RazorpayOptions } from "../../src/pages/subscription/razorpay";
import { subscriptionBillingService as api } from "../../src/services/modules/subscriptionBilling";
import { renderWithProviders } from "../helpers/render";

vi.mock("../../src/services/modules/branch", () => ({
  branchService: { getBranches: vi.fn().mockResolvedValue({ data: { totalElements: 2 } }) },
}));

const PLANS = {
  plans: [
    { planCode: "BASIC", name: "Basic", monthlyPrice: 500, change: "DOWNGRADE" },
    { planCode: "GROWTH", name: "Growth", monthlyPrice: 1000 },
    {
      planCode: "PRO",
      name: "Pro",
      monthlyPrice: 2000,
      change: "UPGRADE",
      features: [{ key: "branches.max", name: "Branches", type: "LIMIT", limit: 10 }],
    },
  ],
};

const STATUS = {
  status: "ACTIVE",
  planCode: "GROWTH",
  planName: "Growth plan",
  billingCycle: "QUARTERLY",
  periodEnd: "2027-03-31",
  daysLeft: 90,
};

let checkout: RazorpayOptions;
const open = vi.fn();

const openPlans = () =>
  renderWithProviders(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SubscriptionBillingPage />
    </QueryClientProvider>,
    { route: "/subscription-billing?tab=plans" },
  );

const card = async (name: string) => within(await screen.findByRole("article", { name }));

beforeEach(() => {
  sessionStorage.clear();
  window.Razorpay = class {
    constructor(options: RazorpayOptions) {
      checkout = options;
    }
    open = open;
  };
  vi.spyOn(api, "getStatus").mockResolvedValue(STATUS);
  vi.spyOn(api, "getPlans").mockResolvedValue(PLANS);
  vi.spyOn(api, "getDetails").mockResolvedValue({});
  vi.spyOn(api, "getDue").mockResolvedValue({ open: false });
  vi.spyOn(api, "getBillingProfile").mockResolvedValue({});
  vi.spyOn(api, "getPlanQuote").mockImplementation(async (code) =>
    code === "PRO"
      ? { type: "UPGRADE", subtotal: 1500, gstAmount: 270, grandTotal: 1770 }
      : { type: "DOWNGRADE", grandTotal: 0, effectiveFrom: "2027-04-01", blockers: [] },
  );
  vi.spyOn(api, "changePlan").mockResolvedValue({
    orderId: "order_9",
    keyId: "rzp_test_key",
    amount: 177000,
  });
  vi.spyOn(api, "cancelPlanChange").mockResolvedValue({});
  vi.spyOn(api, "changeCycle").mockResolvedValue({});
  vi.spyOn(api, "cancelCycleChange").mockResolvedValue({});
  vi.spyOn(api, "verifyPayment").mockResolvedValue({ success: true });
});

afterEach(() => {
  delete window.Razorpay;
  open.mockReset();
  vi.restoreAllMocks();
});

describe("planLogic", () => {
  it("marks the current plan and reads the scheduled downgrade", () => {
    const view = readPlans({ data: { ...PLANS, scheduledPlanCode: "BASIC" } }, STATUS);
    expect(view.scheduledPlanCode).toBe("BASIC");
    expect(view.plans.map((p) => [p.code, p.current, p.direction])).toEqual([
      ["BASIC", false, "DOWNGRADE"],
      ["GROWTH", true, ""],
      ["PRO", false, "UPGRADE"],
    ]);
    expect(view.plans[2].features).toEqual(["Branches: 10"]);
  });

  it("uses the server's grand total and describes blockers", () => {
    const quote = readPlanQuote({
      type: "DOWNGRADE",
      total: 10,
      grandTotal: 0,
      blockers: [{ name: "Branches", used: 4, limit: 2 }],
    });
    expect(quote.total).toBe(0);
    expect(quote.blockers).toEqual(["Branches: you use 4, the new plan allows 2."]);
  });

  it("ignores a next billing cycle that equals the current one", () => {
    expect(readScheduledCycle({ scheduledBillingCycle: "YEARLY" }, STATUS)).toBe("YEARLY");
    expect(readScheduledCycle({}, { ...STATUS, nextBillingCycle: "QUARTERLY" })).toBe("");
  });
});

describe("changing the plan", () => {
  it("previews an upgrade, then pays and confirms through verify", async () => {
    const user = userEvent.setup();
    openPlans();
    await user.click((await card("Pro")).getByRole("button", { name: "Upgrade" }));
    expect(await screen.findByText("₹1,770.00")).toBeInTheDocument();
    expect(api.changePlan).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Pay and upgrade" }));
    await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    expect(api.changePlan).toHaveBeenCalledWith("PRO", expect.any(String));
    expect(screen.queryByText(/Payment confirmed/)).not.toBeInTheDocument();

    act(() =>
      checkout.handler({
        razorpay_order_id: "order_9",
        razorpay_payment_id: "pay_9",
        razorpay_signature: "sig",
      }),
    );
    expect(await screen.findByText(/Payment confirmed\. The new plan applies/)).toBeInTheDocument();
  });

  it("schedules a downgrade without opening a payment", async () => {
    const user = userEvent.setup();
    openPlans();
    await user.click((await card("Basic")).getByRole("button", { name: "Downgrade" }));
    await user.click(await screen.findByRole("button", { name: "Schedule downgrade" }));
    await waitFor(() => expect(api.changePlan).toHaveBeenCalledWith("BASIC"));
    expect(open).not.toHaveBeenCalled();
  });

  it("blocks a downgrade while usage is above the lower plan", async () => {
    vi.mocked(api.getPlanQuote).mockResolvedValue({
      type: "DOWNGRADE",
      grandTotal: 0,
      blockers: ["3 branches in use, Basic allows 1"],
    });
    const user = userEvent.setup();
    openPlans();
    await user.click((await card("Basic")).getByRole("button", { name: "Downgrade" }));
    expect(await screen.findByText("3 branches in use, Basic allows 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Schedule downgrade" })).toBeDisabled();
  });

  it("shows the server's refusal of a downgrade", async () => {
    vi.mocked(api.changePlan).mockRejectedValue({ status: 409, message: "Usage exceeds plan" });
    const user = userEvent.setup();
    openPlans();
    await user.click((await card("Basic")).getByRole("button", { name: "Downgrade" }));
    await user.click(await screen.findByRole("button", { name: "Schedule downgrade" }));
    expect(await screen.findByText("Usage exceeds plan")).toBeInTheDocument();
  });

  it("shows pending changes and cancels them", async () => {
    vi.mocked(api.getPlans).mockResolvedValue({
      ...PLANS,
      scheduledPlanCode: "BASIC",
      scheduledBillingCycle: "YEARLY",
    });
    const user = userEvent.setup();
    openPlans();
    expect(await screen.findByText(/Moving to the Basic plan/)).toBeInTheDocument();
    expect(screen.getByText(/Switching to yearly payment/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel plan change" }));
    expect(api.cancelPlanChange).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Cancel payment type change" })).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "Cancel payment type change" }));
    expect(api.cancelCycleChange).toHaveBeenCalledTimes(1);
  });

  it("changes the payment type only after confirming", async () => {
    const user = userEvent.setup();
    openPlans();
    await user.click(await screen.findByRole("button", { name: /^Yearly/ }));
    expect(api.changeCycle).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(vi.mocked(api.changeCycle).mock.calls[0]?.[0]).toBe("YEARLY"));
  });
});
