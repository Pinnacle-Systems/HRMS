import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import MachineMasterPage from "../../src/pages/insurance/machine-master/MachineMasterPage";
import {
  STORAGE_KEY, addMachine, deleteMachine, emptyMachineForm, getMachines, insuredMachineIds,
  recordToForm, updateMachine, validateMachine,
} from "../../src/pages/insurance/machine-master/machineData";
import type { InsuranceRecord } from "../../src/pages/insurance/insuranceData";
import { renderWithProviders } from "../helpers/render";

vi.mock("../../src/services/modules/department", () => ({
  departmentService: { getActiveDepartments: () => Promise.reject(new Error("offline")) },
}));
vi.mock("../../src/services/modules/branch", () => ({
  branchService: { getDropdownBranches: () => Promise.reject(new Error("offline")) },
}));
vi.mock("../../src/services/modules/category", () => ({
  categoryService: { getActiveCategoryItem: () => Promise.reject(new Error("offline")) },
}));
vi.mock("../../src/services/modules/insurance", () => ({
  insuranceService: { list: () => Promise.resolve([]) },
}));

const newForm = () => ({
  ...emptyMachineForm(),
  machineCode: "TST-001", machineName: "Test Machine", machineCategory: "Utility",
  machineType: "Manual", manufacturer: "Godrej", serialNumber: "SN-TEST-1",
});

beforeEach(() => localStorage.clear());

describe("machine storage", () => {
  it("seeds the samples once, with unique IDs, codes and serial numbers", () => {
    const seeded = getMachines();
    expect(seeded.length).toBeGreaterThanOrEqual(5);
    for (const key of ["machineId", "machineCode", "serialNumber"] as const) {
      expect(new Set(seeded.map((m) => m[key])).size).toBe(seeded.length);
    }
    seeded.forEach((m) => expect(validateMachine(recordToForm(m), seeded, m.machineId)).toEqual({}));
  });

  it("adds, updates and deletes without reseeding or reusing IDs", () => {
    getMachines();
    const added = addMachine(newForm());
    expect(added.machineId).toBe("MAC-0007");
    updateMachine(added.machineId, { ...newForm(), machineName: "Renamed" });
    expect(getMachines()).toHaveLength(7);
    expect(getMachines().find((m) => m.machineId === added.machineId)?.machineName).toBe("Renamed");
    deleteMachine(added.machineId);
    expect(addMachine(newForm()).machineId).toBe("MAC-0008");
    getMachines().forEach((m) => deleteMachine(m.machineId));
    expect(getMachines()).toEqual([]);
  });

  it("never overwrites unreadable data", () => {
    localStorage.setItem(STORAGE_KEY, "{broken");
    expect(() => getMachines()).toThrow(/not readable/);
    expect(() => addMachine(newForm())).toThrow();
    expect(localStorage.getItem(STORAGE_KEY)).toBe("{broken");
  });

  it("validates required, duplicate, numeric, year and date rules", () => {
    const records = getMachines();
    expect(Object.keys(validateMachine(emptyMachineForm(), records)).sort()).toEqual(
      ["machineCategory", "machineCode", "machineName", "machineType", "manufacturer"],
    );
    const errors = validateMachine(
      {
        ...newForm(),
        machineCode: records[0].machineCode.toLowerCase(),
        serialNumber: records[1].serialNumber,
        purchasePrice: ".", manufactureYear: "1800",
        purchaseDate: "2026-05-01", warrantyExpiryDate: "2026-04-01",
        lastMaintenanceDate: "2026-05-01", nextMaintenanceDate: "invalid",
      },
      records,
    );
    expect(Object.keys(errors).sort()).toEqual([
      "machineCode", "manufactureYear", "nextMaintenanceDate", "purchasePrice", "serialNumber",
      "warrantyExpiryDate",
    ]);
  });

  it("counts a machine as insured when an active document selects or quotes it", () => {
    const machines = getMachines();
    const coverage = (values: Partial<InsuranceRecord>) =>
      ({
        item: "Machine", status: "Active", startDate: "2000-01-01", endDate: "2999-01-01",
        fields: [{ key: "k", label: "Serial", type: "text", value: machines[0].serialNumber }],
        ...values,
      }) as InsuranceRecord;
    expect(insuredMachineIds(machines, []).size).toBe(0);
    expect(insuredMachineIds(machines, [coverage({ endDate: "2000-01-02" })]).size).toBe(0);
    expect(insuredMachineIds(machines, [coverage({ item: "Vehicle" })]).size).toBe(0);
    expect([...insuredMachineIds(machines, [coverage({})])]).toEqual([machines[0].machineId]);

    const selected = coverage({ item: "Fire", fields: [], machineMasterId: machines[1].machineId });
    expect([...insuredMachineIds(machines, [selected])]).toEqual([machines[1].machineId]);
    expect(insuredMachineIds(machines, [{ ...selected, endDate: "2000-01-02" }]).size).toBe(0);
  });
});

describe("Machine Master page", () => {
  const bodyRows = () => screen.getAllByRole("row").slice(1);
  const card = (name: string) => screen.getByRole("button", { name });

  it("lists, searches, filters, sorts and paginates the saved machines", async () => {
    const user = userEvent.setup();
    renderWithProviders(<MachineMasterPage />);
    expect(bodyRows()).toHaveLength(6);
    expect(within(card("Total Machines")).getByText("6")).toBeTruthy();
    expect(within(card("Inactive Machines")).getByText("1")).toBeTruthy();

    const search = screen.getByPlaceholderText(/Search by machine ID/);
    fireEvent.change(search, { target: { value: "atlas" } });
    expect(bodyRows()).toHaveLength(1);
    fireEvent.change(search, { target: { value: "" } });

    await user.click(screen.getByRole("button", { name: "Inactive" }));
    expect(bodyRows()).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "All" }));

    await user.click(screen.getByRole("button", { name: "Machine Number" }));
    expect(bodyRows()[0].textContent).toContain("ELE-DG-003");
    await user.click(screen.getByRole("button", { name: "Machine Number" }));
    expect(bodyRows()[0].textContent).toContain("UTL-CMP-002");

    await user.click(screen.getByRole("combobox", { name: /rows per page/i }));
    await user.click(screen.getByRole("option", { name: "5" }));
    expect(bodyRows()).toHaveLength(5);
    await user.click(screen.getByRole("button", { name: /next page/i }));
    expect(bodyRows()).toHaveLength(1);
  });

  it("adds with an attachment-free form, views, edits and deletes", async () => {
    const user = userEvent.setup();
    renderWithProviders(<MachineMasterPage />);

    await user.click(screen.getByRole("button", { name: "Add Machine" }));
    let dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Save Machine" }));
    expect(within(dialog).getByText("Machine Number is required")).toBeTruthy();

    const type = (label: RegExp, value: string) =>
      fireEvent.change(within(dialog).getByRole("textbox", { name: label }), { target: { value } });
    const choose = async (label: RegExp, option: string) => {
      await user.click(within(dialog).getByRole("combobox", { name: label }));
      await user.click(await screen.findByRole("option", { name: option }));
    };
    type(/Machine Number/, "TST-001");
    type(/Machine Name/, "Test Machine");
    await choose(/Machine Category/, "Utility");
    await choose(/Machine Type/, "Manual");
    await choose(/Manufacturer/, "Godrej");
    await user.click(within(dialog).getByRole("button", { name: "Save Machine" }));
    await waitFor(() => expect(getMachines()).toHaveLength(7));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(within(card("Total Machines")).getByText("7")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "View TST-001" }));
    expect(within(screen.getByRole("dialog")).getByText("Test Machine")).toBeTruthy();
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await user.click(screen.getByRole("button", { name: "Edit TST-001" }));
    dialog = screen.getByRole("dialog");
    type(/Machine Name/, "Renamed Machine");
    await user.click(within(dialog).getByRole("button", { name: "Update Machine" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(getMachines()).toHaveLength(7);
    expect(screen.getByText("Renamed Machine")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Delete TST-001" }));
    dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain("TST-001 — Renamed Machine");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(getMachines()).toHaveLength(6);
    expect(screen.queryByText("Renamed Machine")).toBeNull();
  }, 60000);
});
