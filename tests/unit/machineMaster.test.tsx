import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import MachineMasterPage from "../../src/pages/insurance/machine-master/MachineMasterPage";
import {
  STORAGE_KEY, emptyMachineForm, getMachines, insuredMachineIds, validateMachine,
} from "../../src/pages/insurance/machine-master/machineData";
import type { InsuranceRecord } from "../../src/pages/insurance/insuranceData";
import { SAMPLE_MACHINES } from "../fixtures/machineSamples";
import { renderWithProviders } from "../helpers/render";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));
vi.mock("../../src/services/api/api.config", () => ({ apiService: api }));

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

const seed = (records = SAMPLE_MACHINES) => localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
const rows = (data: unknown[]) => ({ success: true, data });

beforeEach(() => {
  localStorage.clear();
  seed();
  vi.clearAllMocks();
  api.get.mockResolvedValue(rows(SAMPLE_MACHINES));
});

describe("machine storage", () => {
  it("starts empty, and removes only the samples nobody edited", () => {
    localStorage.clear();
    expect(getMachines()).toEqual([]);
    const stamp = "2026-01-01T09:00:00.000Z";
    const untouched = { ...SAMPLE_MACHINES[0], createdAt: stamp, updatedAt: stamp };
    const edited = { ...SAMPLE_MACHINES[1], createdAt: "2026-01-02T09:00:00.000Z" };
    seed([untouched, edited]);
    expect(getMachines().map((m) => m.machineId)).toEqual(["MAC-0002"]);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toHaveLength(1);
  });

  it("never overwrites unreadable data", () => {
    localStorage.setItem(STORAGE_KEY, "{broken");
    expect(() => getMachines()).toThrow(/not readable/);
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

  it("lists, searches, filters, sorts and paginates the server's machines", async () => {
    const user = userEvent.setup();
    renderWithProviders(<MachineMasterPage />);
    await screen.findByText("MAC-0001");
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

  it("adds, views, edits and deletes through the API, ignoring browser records", async () => {
    const user = userEvent.setup();
    let saved: Record<string, unknown>[] = [];
    api.get.mockImplementation(() => Promise.resolve(rows(saved)));
    api.post.mockImplementation((_url: string, body: object) => {
      saved = [{ ...body, id: "srv-1", machineId: "MAC-0001" }];
      return Promise.resolve({ success: true, data: saved[0] });
    });
    const listed = api.get.getMockImplementation()!;
    api.get.mockImplementation((url: string) =>
      url === "/org/machines/MAC-0001"
        ? Promise.resolve({ success: true, data: { ...saved[0], remarks: "From the detail API" } })
        : listed(url),
    );
    api.put.mockImplementation((_url: string, body: object) => {
      saved = [{ ...saved[0], ...body }];
      return Promise.resolve({ success: true });
    });
    api.delete.mockImplementation(() => {
      saved = [];
      return Promise.resolve({ success: true });
    });
    renderWithProviders(<MachineMasterPage />);
    // The samples in localStorage are not listed.
    expect(await screen.findByText("No machines found")).toBeTruthy();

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
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByRole("button", { name: "View TST-001" })).toBeTruthy();
    expect(within(card("Total Machines")).getByText("1")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "View TST-001" }));
    expect(within(screen.getByRole("dialog")).getByText("Test Machine")).toBeTruthy();
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await user.click(screen.getByRole("button", { name: "Edit TST-001" }));
    dialog = await screen.findByRole("dialog");
    expect(api.get).toHaveBeenCalledWith("/org/machines/MAC-0001");
    expect(within(dialog).getByRole<HTMLTextAreaElement>("textbox", { name: "Remarks" }).value).toBe("From the detail API");
    type(/Machine Name/, "Renamed Machine");
    await user.click(within(dialog).getByRole("button", { name: "Update Machine" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByText("Renamed Machine")).toBeTruthy();
    const [url, body] = api.put.mock.calls[0];
    expect(url).toBe("/org/machines/MAC-0001");
    expect(body.machineName).toBe("Renamed Machine");
    // Every field is replaced, and unchanged files are left out.
    expect(body.modelNumber).toBe("");
    expect(body).not.toHaveProperty("attachments");

    await user.click(screen.getByRole("button", { name: "Delete TST-001" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("No machines found")).toBeTruthy();
    expect(api.delete).toHaveBeenCalledWith("/org/machines/MAC-0001");
  }, 60000);

  it("shows loading, then the error, and reads again on Retry", async () => {
    const user = userEvent.setup();
    api.get.mockRejectedValueOnce(new Error("down"));
    renderWithProviders(<MachineMasterPage />);
    expect(screen.getByText("Loading machines...")).toBeTruthy();
    expect(await screen.findByText("Could not load machines: down")).toBeTruthy();
    api.get.mockResolvedValue(rows([{ id: "srv-2", machineCode: "SRV-9" }]));
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findAllByText("SRV-9")).toBeTruthy();
  }, 60000);

  it.each([
    ["camelCase", { manufacturer: "Ace", modelNumber: "M-1", serialNumber: "S-1", purchaseDate: "2026-12-31", insurableValue: "25000.00" }],
    ["snake_case", { manufacturer: "Ace", model_number: "M-1", serial_number: "S-1", purchase_date: "2026-12-31", insurable_value: 25000 }],
  ])("fills the five columns when the list returns them in %s", async (_, fields) => {
    api.get.mockResolvedValue(rows([{ id: "srv-4", machineCode: "SRV-4", ...fields }]));
    renderWithProviders(<MachineMasterPage />);
    const row = (await screen.findByText("SRV-4")).closest("tr")!;
    for (const text of ["Ace", "M-1", "S-1", "31-12-2026", "25,000"]) {
      expect(within(row).getByText(text)).toBeTruthy();
    }
  }, 60000);

  const fillWithFiles = async (user: ReturnType<typeof userEvent.setup>) => {
    renderWithProviders(<MachineMasterPage />);
    await screen.findByText("No machines found");
    await user.click(screen.getByRole("button", { name: "Add Machine" }));
    const dialog = screen.getByRole("dialog");
    for (const [label, value] of [[/Machine Number/, "TST-009"], [/Machine Name/, "With files"]] as const) {
      fireEvent.change(within(dialog).getByRole("textbox", { name: label }), { target: { value } });
    }
    for (const [label, option] of [[/Machine Category/, "Utility"], [/Machine Type/, "Manual"], [/Manufacturer/, "Godrej"]] as const) {
      await user.click(within(dialog).getByRole("combobox", { name: label }));
      await user.click(await screen.findByRole("option", { name: option }));
    }
    const files = ["a.pdf", "b.png"].map((name) => new File(["x"], name, { type: name.endsWith("pdf") ? "application/pdf" : "image/png" }));
    fireEvent.change(within(dialog).getByLabelText("Supporting Documents", { selector: "input" }), { target: { files } });
    return dialog;
  };
  it("sends the files with the machine, as base64", async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValue(rows([]));
    api.post.mockResolvedValue({ success: true });
    const dialog = await fillWithFiles(user);
    await user.click(within(dialog).getByRole("button", { name: "Save Machine" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.post).toHaveBeenCalledTimes(1);
    const [url, body] = api.post.mock.calls[0];
    expect(url).toBe("/org/machines");
    expect(body.attachments).toEqual([
      { name: "a.pdf", type: "application/pdf", size: 1, content: "eA==" },
      { name: "b.png", type: "image/png", size: 1, content: "eA==" },
    ]);
  }, 60000);

  it("keeps the form and its files when the server refuses", async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValue(rows([]));
    api.post.mockResolvedValue({ success: false, message: "Validation failed", errors: { attachments: "Too large" } });
    const dialog = await fillWithFiles(user);
    await user.click(within(dialog).getByRole("button", { name: "Save Machine" }));
    expect(await screen.findByText("Could not save machine: Validation failed: Too large")).toBeTruthy();
    expect(within(dialog).getByText("2 files selected")).toBeTruthy();
  }, 60000);

  it("lists the server's files, keeps them on edit and adds new ones", async () => {
    const user = userEvent.setup();
    const machine = {
      machineId: "MAC-0002", machineCode: "SRV-2", machineName: "Held", machineCategory: "Utility",
      machineType: "Manual", manufacturer: "Godrej", attachments: [{ id: "f-1", file_name: "old.pdf", url: "x" }],
    };
    api.get.mockImplementation((url: string) =>
      Promise.resolve(url === "/org/machines" ? rows([machine]) : { success: true, data: machine }),
    );
    api.put.mockResolvedValue({ success: true });
    renderWithProviders(<MachineMasterPage />);
    await user.click(await screen.findByRole("button", { name: "Edit SRV-2" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("old.pdf")).toBeTruthy();
    const file = new File(["x"], "new.png", { type: "image/png" });
    fireEvent.change(within(dialog).getByLabelText("Supporting Documents", { selector: "input" }), { target: { files: [file] } });
    await user.click(within(dialog).getByRole("button", { name: "Update Machine" }));
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    expect(api.put.mock.calls[0][1].attachments).toEqual([
      { id: "f-1" },
      { name: "new.png", type: "image/png", size: 1, content: "eA==" },
    ]);
  }, 60000);

  it("does not open the form when the details cannot be loaded", async () => {
    const user = userEvent.setup();
    api.get.mockImplementation((url: string) =>
      url === "/org/machines"
        ? Promise.resolve(rows([{ id: "srv-3", machineId: "MAC-0003", machineCode: "SRV-3" }]))
        : Promise.reject(new Error("gone")),
    );
    renderWithProviders(<MachineMasterPage />);
    await user.click(await screen.findByRole("button", { name: "Edit SRV-3" }));
    expect(await screen.findByText("Could not load machine details: gone")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  }, 60000);

  it("keeps a server machine when its delete is refused", async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValue(rows([{ id: "srv-2", machineCode: "SRV-9", activeStatus: "Active" }]));
    api.delete.mockRejectedValue(new Error("nope"));
    renderWithProviders(<MachineMasterPage />);
    await user.click(await screen.findByRole("button", { name: "Delete SRV-9" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Could not delete machine: nope")).toBeTruthy();
    await waitFor(() => expect(screen.getByRole("button", { name: "Delete SRV-9" })).toBeTruthy());
  }, 60000);
});
