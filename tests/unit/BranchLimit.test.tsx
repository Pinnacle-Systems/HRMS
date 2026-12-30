import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BranchSettings from "../../src/pages/settings/general/BranchSettings";
import { branchService } from "../../src/services/modules/branch";
import { subscriptionBillingService } from "../../src/services/modules/subscriptionBilling";
import { renderWithProviders } from "../helpers/render";

vi.mock("../../src/services/modules/branch", () => ({
  branchService: { getBranches: vi.fn() },
}));
vi.mock("../../src/services/modules/subscriptionBilling", () => ({
  subscriptionBillingService: { getEntitlements: vi.fn() },
}));
vi.mock("../../src/services/modules/company", () => ({
  companyService: { getCompanyProfile: vi.fn().mockResolvedValue({}) },
}));
vi.mock("../../src/services/modules/bank", () => ({
  bankService: { getBanks: vi.fn().mockResolvedValue({ data: [] }) },
}));

const withBranches = (totalElements: number) =>
  vi.mocked(branchService.getBranches).mockResolvedValue({
    success: true,
    data: { content: [], totalElements },
  });

const withLimit = (limit: number | null) =>
  vi.mocked(subscriptionBillingService.getEntitlements).mockResolvedValue({
    features: [{ key: "branches.max", type: "LIMIT", limit }],
  });

const addButton = () => screen.getByRole("button", { name: "Add New Branch" });

describe("Branch Settings plan limit", () => {
  beforeEach(() => withBranches(2));

  it("blocks adding once the plan's limit is used and links to billing", async () => {
    withLimit(2);
    renderWithProviders(<BranchSettings />);
    expect(await screen.findByText(/Your plan allows 2 branches/)).toBeInTheDocument();
    expect(addButton()).toBeDisabled();
    expect(screen.getByRole("button", { name: "buy more branches" })).toBeInTheDocument();
  });

  it.each([3, null])("allows adding when the limit is %s", async (limit) => {
    withLimit(limit);
    renderWithProviders(<BranchSettings />);
    await waitFor(() => expect(subscriptionBillingService.getEntitlements).toHaveBeenCalled());
    expect(addButton()).toBeEnabled();
    expect(screen.queryByText(/Branch Limit Reached/)).not.toBeInTheDocument();
  });

  it("leaves the decision to the server when the limit cannot be read", async () => {
    vi.mocked(subscriptionBillingService.getEntitlements).mockRejectedValue(new Error("down"));
    renderWithProviders(<BranchSettings />);
    await waitFor(() => expect(subscriptionBillingService.getEntitlements).toHaveBeenCalled());
    expect(addButton()).toBeEnabled();
  });
});
