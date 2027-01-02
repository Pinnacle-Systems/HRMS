import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readExtraEmployees } from "../../src/pages/subscription/detailsLogic";
import SubscriptionBillingPage from "../../src/pages/subscription/SubscriptionBillingPage";
import { subscriptionBillingService as api } from "../../src/services/modules/subscriptionBilling";
import { renderWithProviders } from "../helpers/render";

vi.mock("../../src/auth/authContext", () => ({
  useAuth: () => ({ session: { user: { roles: ["ADMIN"] } } }),
}));

/** As the backend sent them. */
const TOPUP = {
  required: false,
  activeEmployees: 24,
  freeEmployees: 50,
  paidExtraEmployees: 0,
  unpaidExtraEmployees: 0,
};

const DETAILS = {
  subscription: {
    planCode: "STANDARD",
    planName: "Standard",
    monthlyPrice: 2999,
    currency: "INR",
    billingCycle: "YEARLY",
    cycleDiscountPct: 15,
    status: "ACTIVE",
    periodStart: "2026-12-07",
    periodEnd: "2027-12-06",
    daysLeft: 339,
    trialEnd: null,
    autoRenew: false,
  },
  scheduledChanges: { planCode: null, billingCycle: null, effectiveFrom: "2027-12-07" },
  limits: [
    { name: "Employees", key: "employees.max", planLimit: null, boughtExtra: 0, totalAllowed: null, used: 24 },
    { name: "Admin / HR users", key: "users.max", planLimit: 2, boughtExtra: 0, totalAllowed: 2, used: 3 },
    { name: "Branches", key: "branches.max", planLimit: 2, boughtExtra: 0, totalAllowed: 2, used: 2 },
  ],
  addons: [],
  extraEmployees: TOPUP,
  amountDue: null,
  paymentRequest: null,
};

const EXTRA = {
  planName: "Standard",
  activeEmployees: 24,
  freeEmployees: 50,
  extraEmployees: 0,
  paidExtraEmployees: 0,
  unpaidExtraEmployees: 0,
  pricePerEmployeePerMonth: 50,
  currency: "INR",
  billingCycle: "YEARLY",
  cycleDiscountPct: 15,
  extraAmountPerMonth: 0,
  nextRenewalExtraBeforeTax: 0,
  validTill: "2027-12-06",
  payNow: TOPUP,
  employees: [],
};

/** Made up: the real list was empty. */
const ABOVE = {
  ...EXTRA,
  activeEmployees: 52,
  extraEmployees: 2,
  paidExtraEmployees: 1,
  unpaidExtraEmployees: 1,
  employees: [{ name: "Asha" }, { name: "Bala" }],
};

const renderPage = () =>
  renderWithProviders(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SubscriptionBillingPage />
    </QueryClientProvider>,
    { route: "/subscription-billing" },
  );

beforeEach(() => {
  vi.spyOn(api, "getStatus").mockResolvedValue({ status: "ACTIVE" });
  vi.spyOn(api, "getPlans").mockResolvedValue({ plans: [] });
  vi.spyOn(api, "getDue").mockResolvedValue({ open: false });
  vi.spyOn(api, "getBillingProfile").mockResolvedValue({});
  vi.spyOn(api, "getDetails").mockResolvedValue(DETAILS);
  vi.spyOn(api, "getExtraEmployees").mockResolvedValue(EXTRA);
  vi.spyOn(api, "getEmployeeTopupQuote").mockResolvedValue(TOPUP);
});

afterEach(() => vi.restoreAllMocks());

describe("readExtraEmployees", () => {
  it("follows the documented order: free, then paid, then unpaid", () => {
    const all = readExtraEmployees(
      { freeEmployees: 1, paidExtraEmployees: 1, employees: [{}, {}, {}] },
      true,
    );
    expect(all.employees.map((e) => e.state)).toEqual(["Free", "Paid", "Unpaid"]);
  });

  it("claims no billing state it can't tell", () => {
    expect(readExtraEmployees({ employees: [{}] }).employees[0].state).toBe("");
  });
});

describe("current plan tab", () => {
  it("shows the backend's plan, limits and free places", async () => {
    renderPage();
    expect(await screen.findByText("₹2,999.00 per month")).toBeInTheDocument();
    expect(screen.getByText("Yearly (15% discount)")).toBeInTheDocument();
    expect(screen.getByText("24 of unlimited")).toBeInTheDocument();
    expect(screen.getByText("3 of 2")).toBeInTheDocument();
    expect(screen.getByText("1 more than your plan allows.")).toBeInTheDocument();
    expect(await screen.findByText("You can add 26 more employees at no extra charge.")).toBeInTheDocument();
    expect(screen.getByText("Each extra employee: ₹50.00 per month")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add employee" })).toHaveAttribute("href", "/employees");
    expect(screen.queryByRole("button", { name: "Pay for extra employees" })).not.toBeInTheDocument();
  });

  it("lists extras and opens the payment when one is unpaid", async () => {
    vi.mocked(api.getExtraEmployees).mockResolvedValue(ABOVE);
    vi.mocked(api.getEmployeeTopupQuote).mockResolvedValue({ ...TOPUP, required: true, grandTotal: 118 });
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByText("Asha")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Show free employees too" }));
    await waitFor(() => expect(api.getExtraEmployees).toHaveBeenCalledWith(true));
    await user.click(await screen.findByRole("button", { name: "Pay for extra employees" }));
    expect(await screen.findByText("₹118.00")).toBeInTheDocument();
    expect(screen.queryByText("What you typed is kept.")).not.toBeInTheDocument();
  });

  it("shows a change scheduled for the next renewal", async () => {
    vi.mocked(api.getDetails).mockResolvedValue({
      ...DETAILS,
      scheduledChanges: { planCode: null, billingCycle: "QUARTERLY" },
    });
    renderPage();
    expect(await screen.findByText(/Switching to quarterly payment/)).toBeInTheDocument();
  });

  it("still shows a response with unfamiliar field names", async () => {
    vi.mocked(api.getDetails).mockResolvedValue({ tier: "Gold", seats: 4 });
    renderPage();
    expect(await screen.findByText("Gold")).toBeInTheDocument();
    expect(screen.getByText("Tier")).toBeInTheDocument();
  });
});
