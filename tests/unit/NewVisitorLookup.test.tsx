import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { UIProvider } from "../../src/context/Snackbar";
import type { VisitorRecord } from "../../src/pages/visitor-management/visitorData";
import NewVisitorDialog from "../../src/pages/visitor-management/NewVisitorDialog";

const lookupByMobile = vi.fn();
vi.mock("../../src/services/modules/visitors", () => ({
  visitorService: {
    lookupByMobile: (...a: unknown[]) => lookupByMobile(...a),
    create: vi.fn(),
  },
}));
vi.mock("../../src/components/employees/EmployeeAsyncCombobox", () => ({
  default: ({ label }: { label: string }) => <input aria-label={label} />,
}));

const visit = (over: Partial<VisitorRecord>): VisitorRecord => ({
  id: "1", visitorId: "VIS-20261223-1004", mobile: "9865326598", name: "Rohit", company: "Tiruppur Club",
  idProofType: "Aadhaar Card", idNumber: "123412341234", employeeId: "e1", employeeName: "SATHEESH KUMAR",
  department: "IT", purpose: "talk", hasVehicle: false, vehicleNumber: "", hasExtraMembers: false,
  extraMembers: "", badgeNo: "", remarks: "", checkedInAt: "2026-12-23T11:37:00.000Z",
  staffStatus: "PENDING", gateStatus: "CHECKED IN", ...over,
});

const onViewInside = vi.fn();
const setup = async (mobile = "9865326598") => {
  const user = userEvent.setup();
  render(
    <UIProvider>
      <NewVisitorDialog open onClose={vi.fn()} onSaved={vi.fn()} onCompleted={vi.fn()} onViewInside={onViewInside} />
    </UIProvider>,
  );
  await user.type(screen.getByLabelText(/^Mobile Number/), mobile);
  await user.click(screen.getByRole("button", { name: /lookup/i }));
  return user;
};

beforeEach(() => {
  lookupByMobile.mockReset();
  onViewInside.mockReset();
});

describe("New Visitor – mobile lookup", () => {
  it("new number: no badge, no previous-visit banner, no warning", async () => {
    lookupByMobile.mockResolvedValue({ visits: [] });
    await setup();
    await waitFor(() => expect(lookupByMobile).toHaveBeenCalledWith("9865326598"));
    await screen.findByRole("button", { name: /lookup/i });
    expect(screen.queryByText(/Returning Visitor/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Previous details populated/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Already Checked In/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /check in visitor/i })).toBeEnabled();
  });

  it("returning visitor, no active visit: badge, populated fields, last-visit info, check-in allowed", async () => {
    const last = visit({ checkedOutAt: "2026-12-23T13:00:00.000Z" });
    lookupByMobile.mockResolvedValue({ visits: [last], last, active: undefined });
    await setup();
    expect(await screen.findByText(/Returning Visitor/)).toBeInTheDocument();
    expect(screen.getByText(/Previous details populated — you may update name or company if changed/)).toBeInTheDocument();
    expect(screen.getByText("SATHEESH KUMAR")).toBeInTheDocument();
    expect(screen.getByText("Last ref: VIS-20261223-1004")).toBeInTheDocument();
    expect(screen.getByText(/Last visit on 23 Dec 2026, 05:07 pm/)).toBeInTheDocument();
    expect(screen.getByText(/\(IT\)/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Visitor Name/)).toHaveValue("Rohit");
    expect(screen.getByLabelText(/^Company Name/)).toHaveValue("Tiruppur Club");
    expect(screen.queryByText(/Already Checked In/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /check in visitor/i })).toBeEnabled();
  });

  it("returning visitor with an active visit: warning, blocked check-in, Go to Visitors Inside", async () => {
    const active = visit({});
    lookupByMobile.mockResolvedValue({ visits: [active], last: active, active });
    const user = await setup();
    expect(await screen.findByText("Visitor Already Checked In (VIS-20261223-1004)")).toBeInTheDocument();
    expect(screen.getByText(/to meet SATHEESH KUMAR\. Check out the active visit before registering a new one\./)).toBeInTheDocument();
    expect(screen.getByText("Returning Visitor (1 previous visit)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /check in visitor/i })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: /go to visitors inside/i }));
    expect(onViewInside).toHaveBeenCalledTimes(1);
  });

  it("incomplete previous details show N/A and leave the field empty", async () => {
    const last = visit({ company: "", employeeName: "", checkedOutAt: "2026-12-23T13:00:00.000Z" });
    lookupByMobile.mockResolvedValue({ visits: [last], last });
    await setup();
    await screen.findByText(/Returning Visitor/);
    expect(screen.getByText("N/A")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Company Name/)).toHaveValue("");
  });

  it("hides the banners once the mobile number is edited", async () => {
    const active = visit({});
    lookupByMobile.mockResolvedValue({ visits: [active], last: active, active });
    const user = await setup();
    await screen.findByText(/Returning Visitor/);
    await user.type(screen.getByLabelText(/^Mobile Number/), "{backspace}");
    expect(screen.queryByText(/Returning Visitor/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Already Checked In/)).not.toBeInTheDocument();
  });

  it("shows the real visit count and the latest visit when there are several", async () => {
    const newest = visit({ id: "3", visitorId: "VIS-3", checkedInAt: "2026-12-23T11:37:00.000Z", employeeName: "LATEST HOST", checkedOutAt: "2026-12-23T12:00:00.000Z" });
    const older = visit({ id: "2", visitorId: "VIS-2", checkedInAt: "2026-12-22T11:37:00.000Z", employeeName: "OLD HOST", checkedOutAt: "2026-12-22T12:00:00.000Z" });
    const oldest = visit({ id: "1", visitorId: "VIS-1", checkedInAt: "2026-12-21T11:37:00.000Z", checkedOutAt: "2026-12-21T12:00:00.000Z" });
    lookupByMobile.mockResolvedValue({ visits: [newest, older, oldest], last: newest });
    await setup();
    expect(await screen.findByText("Returning Visitor (3 previous visits)")).toBeInTheDocument();
    expect(screen.getByText("Last ref: VIS-3")).toBeInTheDocument();
    expect(screen.getByText("LATEST HOST")).toBeInTheDocument();
    expect(screen.queryByText("OLD HOST")).not.toBeInTheDocument();
  });

  it("looks up automatically when the 10th digit is typed (no button click)", async () => {
    const last = visit({ checkedOutAt: "2026-12-23T13:00:00.000Z" });
    lookupByMobile.mockResolvedValue({ visits: [last], last });
    const user = userEvent.setup();
    render(
      <UIProvider>
        <NewVisitorDialog open onClose={vi.fn()} onSaved={vi.fn()} onCompleted={vi.fn()} />
      </UIProvider>,
    );
    await user.type(screen.getByLabelText(/^Mobile Number/), "986532659");
    await new Promise((r) => setTimeout(r, 600));
    expect(lookupByMobile).not.toHaveBeenCalled(); // 9 digits: nothing yet
    await user.type(screen.getByLabelText(/^Mobile Number/), "8");
    expect(await screen.findByText(/Returning Visitor \(1 previous visit\)/)).toBeInTheDocument();
    expect(lookupByMobile).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(/^Visitor Name/)).toHaveValue("Rohit");
  });

  it("clears the details Lookup filled in when the number changes, but keeps what was edited", async () => {
    const last = visit({ checkedOutAt: "2026-12-23T13:00:00.000Z" });
    lookupByMobile.mockResolvedValue({ visits: [last], last });
    const user = await setup();
    await screen.findByText(/Returning Visitor/);
    const company = screen.getByLabelText(/^Company Name/);
    await user.clear(company);
    await user.type(company, "Edited Co");
    await user.type(screen.getByLabelText(/^Mobile Number/), "{backspace}");
    expect(screen.queryByText(/Returning Visitor/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Visitor Name/)).toHaveValue("");
    expect(company).toHaveValue("Edited Co");
  });

  it("invalid number is rejected without calling the API; API errors are shown", async () => {
    const user = userEvent.setup();
    render(
      <UIProvider>
        <NewVisitorDialog open onClose={vi.fn()} onSaved={vi.fn()} onCompleted={vi.fn()} />
      </UIProvider>,
    );
    await user.type(screen.getByLabelText(/^Mobile Number/), "98653");
    await user.click(screen.getByRole("button", { name: /lookup/i }));
    expect(await screen.findByText("Enter a valid 10-digit mobile number")).toBeInTheDocument();
    expect(lookupByMobile).not.toHaveBeenCalled();

    lookupByMobile.mockRejectedValue(new Error("Server down"));
    await user.type(screen.getByLabelText(/^Mobile Number/), "12345");
    expect(await screen.findByText("Server down")).toBeInTheDocument();
    expect(screen.queryByText(/Returning Visitor/)).not.toBeInTheDocument();
    expect(lookupByMobile).toHaveBeenCalledTimes(1);
  });
});


