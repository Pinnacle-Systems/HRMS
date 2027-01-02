import { beforeEach, describe, expect, it, vi } from "vitest";
import { useEffect, useState } from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import CoverageRecordFields from "../../src/pages/insurance/CoverageRecordFields";
import { EMPTY_INSURANCE_FORM, recordToForm } from "../../src/pages/insurance/insuranceData";
import { SAMPLE_MACHINES } from "../fixtures/machineSamples";
import { insuranceService } from "../../src/services/modules/insurance";
import { renderWithProviders } from "../helpers/render";

vi.mock("../../src/pages/insurance/vehicle-master/vehicleApi", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listVehicles: () => Promise.reject(new Error("offline")),
}));
const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("../../src/services/api/api.config", () => ({ apiService: api }));
/** Machine Master's list; every other request finds nothing. */
const serve = (machines: () => Promise<unknown>) =>
  api.get.mockImplementation((url: string) => (url === "/org/machines" ? machines() : Promise.resolve({ data: [] })));
vi.mock("../../src/pages/insurance/useCoverageOptions", () => ({
  useCoverageOptions: () => ({
    loading: false, error: "", retry: () => {}, coverageNames: [],
    categoriesFor: () => [], categoryName: () => undefined,
  }),
}));

let latest = EMPTY_INSURANCE_FORM;
function Fields({ initial = EMPTY_INSURANCE_FORM }) {
  const [form, setForm] = useState(initial);
  useEffect(() => {
    latest = form;
  }, [form]);
  return (
    <CoverageRecordFields form={form} errors={{}} onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))} />
  );
}

beforeEach(() => localStorage.clear());

describe("Machine field on insurance documents", () => {
  it("offers only active Machine Numbers, stores the machine ID and survives save and edit", async () => {
    const user = userEvent.setup();
    const machines = SAMPLE_MACHINES;
    serve(() => Promise.resolve({ success: true, data: machines }));
    const view = renderWithProviders(<Fields initial={{ ...EMPTY_INSURANCE_FORM, item: "Machine" }} />);

    await user.click(screen.getByRole("combobox", { name: "Machine" }));
    await screen.findByRole("option", { name: machines[0].machineCode });
    const options = within(screen.getByRole("listbox")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(machines.filter((m) => m.activeStatus === "Active").map((m) => m.machineCode));
    await user.click(screen.getByRole("option", { name: machines[0].machineCode }));
    expect(latest.machineMasterId).toBe(machines[0].machineId);
    expect(latest.vehicleMasterId).toBe("");
    view.unmount();

    const saved = await insuranceService.create(latest);
    const stored = (await insuranceService.getById(saved.id))!;
    expect(stored.machineMasterId).toBe(machines[0].machineId);

    renderWithProviders(<Fields initial={recordToForm(stored)} />);
    expect(screen.getByRole<HTMLInputElement>("combobox", { name: "Machine" }).value).toBe(machines[0].machineCode);
  });

  it("says when there are no active machines, or they cannot be loaded", async () => {
    const user = userEvent.setup();
    const blank = { ...EMPTY_INSURANCE_FORM, item: "Machine" };
    serve(() => Promise.resolve({ success: true, data: [] }));
    const view = renderWithProviders(<Fields initial={blank} />);
    await user.click(screen.getByRole("combobox", { name: "Machine" }));
    expect(await screen.findByText("No active machines in Machine Master")).toBeTruthy();
    view.unmount();

    serve(() => Promise.reject(new Error("down")));
    renderWithProviders(<Fields initial={blank} />);
    expect(await screen.findByText(/Could not load Machine Master: down/)).toBeTruthy();
  });
});
