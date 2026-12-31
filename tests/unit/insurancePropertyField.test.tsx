import { beforeEach, describe, expect, it, vi } from "vitest";
import { useEffect, useState } from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import CoverageRecordFields from "../../src/pages/insurance/CoverageRecordFields";
import { EMPTY_INSURANCE_FORM, recordToForm, validateInsuranceForm } from "../../src/pages/insurance/insuranceData";
import {
  STORAGE_KEY, getProperties, insuredPropertyIds,
} from "../../src/pages/insurance/property-master/propertyData";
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

describe("Property field on insurance documents", () => {
  it("is required, stores the Property ID, survives save and edit and counts as insured", async () => {
    const blank = { ...EMPTY_INSURANCE_FORM, item: "Property" };
    expect(validateInsuranceForm(blank).propertyMasterId).toBe("Select a property");
    expect(validateInsuranceForm(blank).vehicleMasterId).toBeUndefined();

    const user = userEvent.setup();
    const properties = getProperties();
    const view = renderWithProviders(<Fields initial={blank} />);

    await user.click(screen.getByRole("combobox", { name: "Property" }));
    const options = within(screen.getByRole("listbox")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(
      properties.filter((p) => !["Inactive", "Sold"].includes(p.propertyStatus)).map((p) => p.propertyName),
    );
    await user.click(screen.getByRole("option", { name: properties[0].propertyName }));
    expect(latest.propertyMasterId).toBe(properties[0].propertyId);
    view.unmount();

    const saved = await insuranceService.create({
      ...latest, status: "Active", startDate: "2000-01-01", endDate: "2999-01-01",
    });
    const stored = (await insuranceService.getById(saved.id))!;
    expect(stored.propertyMasterId).toBe(properties[0].propertyId);
    expect([...insuredPropertyIds(properties, [stored])]).toEqual([properties[0].propertyId]);

    renderWithProviders(<Fields initial={recordToForm(stored)} />);
    expect(screen.getByRole<HTMLInputElement>("combobox", { name: "Property" }).value).toBe(
      properties[0].propertyName,
    );
  });

  it("says when there are no properties", async () => {
    localStorage.setItem(STORAGE_KEY, "[]");
    renderWithProviders(<Fields initial={{ ...EMPTY_INSURANCE_FORM, item: "Property" }} />);
    await userEvent.setup().click(screen.getByRole("combobox", { name: "Property" }));
    expect(screen.getByText("No properties available")).toBeInTheDocument();
  });

  it("shows only the dropdown of the chosen coverage and saves only that selection", async () => {
    const shown = () =>
      ["Vehicle", "Machine", "Property"].filter((name) => screen.queryByRole("combobox", { name }));
    for (const [item, expected] of [["", []], ["Vehicle", ["Vehicle"]], ["Machine", ["Machine"]], ["Property", ["Property"]]] as const) {
      const view = renderWithProviders(<Fields initial={{ ...EMPTY_INSURANCE_FORM, item }} />);
      expect(shown()).toEqual(expected);
      view.unmount();
    }
    const saved = await insuranceService.create({
      ...EMPTY_INSURANCE_FORM, item: "Machine",
      vehicleMasterId: "v1", machineMasterId: "m1", propertyMasterId: "p1",
    });
    expect([saved.vehicleMasterId, saved.machineMasterId, saved.propertyMasterId]).toEqual(["", "m1", ""]);
  });
});
