import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import NewVisitorDialog from "../../src/pages/visitor-management/NewVisitorDialog";
import { UIProvider } from "../../src/context/Snackbar";
import { receiveHttpsHandoff, RESUME_CHECK_IN_KEY } from "../../src/utils/httpsHandoff";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => vi.unstubAllGlobals());

const visit = (id: string, name: string) => ({
  id, visitorId: `VIS-${id}`, mobile: "9865326598", name, company: "", idProofType: "Aadhaar Card",
  idNumber: "1", employeeId: "1043", employeeName: "Host", department: "IT", purpose: "talk",
  hasVehicle: false, vehicleNumber: "", hasExtraMembers: false, extraMembers: "", badgeNo: "",
  remarks: "", checkedInAt: "2026-12-24T07:00:00.000Z", staffStatus: "Pending", gateStatus: "Pending",
});

describe("switching from http to https", () => {
  it("restores the login and merges visits, then drops the code from the address", async () => {
    window.history.replaceState({}, "", "/visitor-management?tab=a&__handoff=abc#x");
    localStorage.setItem("hrms-visitors-v1", JSON.stringify([visit("old", "Only here")]));
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        local: { "hrms.auth.session": "S", "hrms-visitors-v1": JSON.stringify([visit("new", "Carried")]) },
        session: { [RESUME_CHECK_IN_KEY]: "new" },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await receiveHttpsHandoff();

    expect(fetchMock.mock.calls[0][0]).toBe("/__https-handoff/redeem");
    expect(localStorage.getItem("hrms.auth.session")).toBe("S");
    expect(JSON.parse(localStorage.getItem("hrms-visitors-v1")!).map((v: { id: string }) => v.id)).toEqual(["new", "old"]);
    expect(sessionStorage.getItem(RESUME_CHECK_IN_KEY)).toBe("new");
    expect(window.location.search + window.location.hash).toBe("?tab=a#x");
  });

  it("an expired code changes nothing", async () => {
    window.history.replaceState({}, "", "/visitor-management?__handoff=abc");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    await receiveHttpsHandoff();
    expect(localStorage.length).toBe(0);
  });

  it("reopens the unfinished check-in on the access pass", async () => {
    localStorage.setItem("hrms-visitors-v1", JSON.stringify([visit("r1", "Seyon")]));
    render(
      <UIProvider>
        <NewVisitorDialog open resumeRecordId="r1" onClose={vi.fn()} onSaved={vi.fn()} onCompleted={vi.fn()} />
      </UIProvider>,
    );
    expect(await screen.findByText("Visitor Photograph")).toBeInTheDocument();
    expect(screen.getByText(/Check-In Recorded — Seyon/)).toBeInTheDocument();
  });
});
