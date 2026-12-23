import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiService } from "../../src/services/api/api.config";
import { API_ENDPOINTS } from "../../src/services/api/endpoints";
import { payrollRunsService } from "../../src/services/modules/payroll-services/payrollRuns";

vi.mock("../../src/services/api/api.config", () => ({
  apiService: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe("payrollRunsService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends the reversal reason in the request body", async () => {
    vi.mocked(apiService.post).mockResolvedValueOnce({});

    await payrollRunsService.reversePayrollRun("run-123", { reason: "Incorrect calculation" });

    expect(apiService.post).toHaveBeenCalledWith(
      API_ENDPOINTS.PAYROLL.PAYROLLRUNS.REVERSE("run-123"),
      { reason: "Incorrect calculation" },
    );
  });
});
