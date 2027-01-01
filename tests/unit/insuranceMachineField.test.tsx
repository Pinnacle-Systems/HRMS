import { beforeEach, describe, expect, it, vi } from "vitest";
import { useEffect, useState } from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import CoverageRecordFields from "../../src/pages/insurance/CoverageRecordFields";
import { EMPTY_INSURANCE_FORM, recordToForm } from "../../src/pages/insurance/insuranceData";
import { STORAGE_KEY, getMachines } from "../../src/pages/insurance/machine-master/machineData";
import { SAMPLE_MACHINES } from "../fixtures/machineSamples";
import { insuranceService } from "../../src/services/modules/insurance";
import { renderWithProviders } from "../helpers/render";

vi.mock("../../src/pages/insurance/vehicle-master/vehicleApi", () => ({
  listVehicles: () => Promise.reject(new Error("offline")),
}));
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
    localStorage.setItem(STORAGE_KEY, JSON.stringify(SAMPLE_MACHINES));
    const machines = getMachines();
    const view = renderWithProviders(<Fields initial={{ ...EMPTY_INSURANCE_FORM, item: "Machine" }} />);

    await user.click(screen.getByRole("combobox", { name: "Machine" }));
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
});
