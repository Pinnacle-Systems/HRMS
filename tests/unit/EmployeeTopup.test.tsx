import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isEmployeeLimitError, readTopupQuote } from "../../src/pages/subscription/employeeTopupLogic";
import type { RazorpayOptions } from "../../src/pages/subscription/razorpay";
import { useEmployeeTopup } from "../../src/pages/subscription/useEmployeeTopup";
import { subscriptionBillingService as api } from "../../src/services/modules/subscriptionBilling";
import { renderWithProviders } from "../helpers/render";

let roles = ["ADMIN"];
vi.mock("../../src/auth/authContext", () => ({
  useAuth: () => ({ session: { user: { roles } } }),
}));

let checkout: RazorpayOptions;
const open = vi.fn();
const save = vi.fn();

/** Stands in for the Add Employee form. */
function Form() {
  const topup = useEmployeeTopup();
  const submit = async () => {
    if (!(await topup.beforeAdd(() => void submit()))) return;
    try {
      await save();
      await topup.afterAdd();
    } catch (error) {
      await topup.handleError(error, () => void submit());
    }
  };
  return (
    <>
      <input aria-label="Name" />
      <button onClick={() => void submit()}>Save employee</button>
      {topup.dialog}
    </>
  );
}

const renderForm = () =>
  renderWithProviders(
    <QueryClientProvider client={new QueryClient()}>
      <Form />
    </QueryClientProvider>,
  );

const pay = {
  razorpay_order_id: "order_t",
  razorpay_payment_id: "pay_t",
  razorpay_signature: "sig",
};

beforeEach(() => {
  roles = ["ADMIN"];
  sessionStorage.clear();
  window.Razorpay = class {
    constructor(options: RazorpayOptions) {
      checkout = options;
    }
    open = open;
  };
  save.mockResolvedValue(undefined);
  vi.spyOn(api, "getEmployeeTopupQuote").mockResolvedValue({ grandTotal: 118, extraEmployees: 1 });
  vi.spyOn(api, "getDue").mockResolvedValue({ open: false });
  vi.spyOn(api, "createEmployeeTopupOrder").mockResolvedValue({ orderId: "order_t", keyId: "rzp_test_key" });
  vi.spyOn(api, "createPaymentOrder").mockResolvedValue({ orderId: "order_d", keyId: "rzp_test_key" });
  vi.spyOn(api, "verifyPayment").mockResolvedValue({ success: true });
  vi.spyOn(api, "getPaymentStatus").mockResolvedValue({ status: "PENDING" });
});

afterEach(() => {
  delete window.Razorpay;
  open.mockReset();
  save.mockReset();
  vi.restoreAllMocks();
});

const submit = async () => {
  const user = userEvent.setup();
  renderForm();
  await user.type(screen.getByLabelText("Name"), "Asha");
  await user.click(screen.getByRole("button", { name: "Save employee" }));
  return user;
};

describe("employee top-up readers", () => {
  it("treats a zero quote as nothing to pay", () => {
    expect(readTopupQuote({ grandTotal: 0 })).toBeNull();
    expect(readTopupQuote({ data: { grandTotal: 118 } })?.total).toBe(118);
    expect(readTopupQuote({ required: false, grandTotal: 118 })).toBeNull();
    // Required counts even if the amount arrives under a name not known yet.
    expect(readTopupQuote({ required: true })).toMatchObject({ total: null });
  });

  it("recognises a limit refusal and nothing else", () => {
    expect(isEmployeeLimitError({ status: 409, message: "Employee limit reached" })).toBe(true);
    expect(isEmployeeLimitError({ status: 402, message: "Payment required" })).toBe(true);
    expect(isEmployeeLimitError({ status: 400, message: "Email already exists" })).toBe(false);
    expect(isEmployeeLimitError({ status: 413, message: "File size limit exceeded" })).toBe(false);
  });
});

describe("adding an employee above the free allowance", () => {
  it("saves straight away when there is nothing to pay", async () => {
    vi.mocked(api.getEmployeeTopupQuote).mockResolvedValue({ grandTotal: 0 });
    await submit();
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("leaves the decision to the server when the price can't be read", async () => {
    vi.mocked(api.getEmployeeTopupQuote).mockRejectedValue({ status: 403 });
    await submit();
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  });

  it("saves only after a verified payment, keeping what was typed", async () => {
    const user = await submit();
    expect(await screen.findByText("₹118.00")).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Pay now" }));
    await waitFor(() => expect(open).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Continue adding" })).not.toBeInTheDocument();
    act(() => checkout.handler(pay));

    // The quote still shows the same amount, as if capture were lagging.
    await user.click(await screen.findByRole("button", { name: "Continue adding" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByLabelText("Name")).toHaveValue("Asha");
    expect(api.createEmployeeTopupOrder).toHaveBeenCalledTimes(1);
  });

  it("reuses the idempotency key after a closed payment window", async () => {
    const user = await submit();
    await user.click(await screen.findByRole("button", { name: "Pay now" }));
    await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    act(() => checkout.modal!.ondismiss!());
    await user.click(await screen.findByRole("button", { name: "Pay now" }));
    await waitFor(() => expect(open).toHaveBeenCalledTimes(2));
    const [first, second] = vi.mocked(api.createEmployeeTopupOrder).mock.calls;
    expect(second[0]).toBe(first[0]);
    expect(save).not.toHaveBeenCalled();
  });

  it("settles an open payment request before a new top-up", async () => {
    vi.mocked(api.getDue).mockResolvedValue({
      open: true,
      paymentRequest: { id: 7, requestNumber: "PR-7", totalAmount: 500 },
    });
    const user = await submit();
    expect(await screen.findByText(/unpaid payment request \(PR-7\)/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Pay now" }));
    await waitFor(() => expect(open).toHaveBeenCalled());
    expect(api.createPaymentOrder).toHaveBeenCalledTimes(1);
    expect(api.createEmployeeTopupOrder).not.toHaveBeenCalled();
    act(() => checkout.handler(pay));
    await user.click(await screen.findByRole("button", { name: "Continue adding" }));
    expect(await screen.findByText("₹118.00")).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });

  it("tells a non-admin to ask an admin", async () => {
    roles = ["HR"];
    await submit();
    expect(await screen.findByText(/Ask an admin to pay/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pay now" })).not.toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });

  it("says when a server refusal can't be lifted by paying", async () => {
    vi.mocked(api.getEmployeeTopupQuote).mockResolvedValue({ grandTotal: 0 });
    save.mockRejectedValue({ status: 409, message: "Employee limit reached" });
    await submit();
    expect(await screen.findByText("Employee limit reached")).toBeInTheDocument();
    expect(screen.getByText(/can't lift the limit/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pay now" })).not.toBeInTheDocument();
  });

  it("offers payment when the employee just added is above the allowance", async () => {
    vi.mocked(api.getEmployeeTopupQuote)
      .mockResolvedValueOnce({ grandTotal: 0 })
      .mockResolvedValue({ grandTotal: 118 });
    await submit();
    expect(await screen.findByText("Employee added: extra charge")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pay later" })).toBeInTheDocument();
  });
});
