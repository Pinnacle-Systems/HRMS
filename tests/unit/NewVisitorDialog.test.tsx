import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { UIProvider } from "../../src/context/Snackbar";
import NewVisitorDialog from "../../src/pages/visitor-management/NewVisitorDialog";

// The real combobox loads employees from the API and needs the auth provider.
vi.mock("../../src/components/employees/EmployeeAsyncCombobox", () => ({
  default: ({ label }: { label: string }) => <input aria-label={label} />,
  EmployeeAsyncCombobox: ({ label }: { label: string }) => <input aria-label={label} />,
}));

const renderDialog = () =>
  render(
    <UIProvider>
      <NewVisitorDialog open onClose={vi.fn()} onSaved={vi.fn()} onCompleted={vi.fn()} />
    </UIProvider>,
  );

/** Labels of the Visit Details fields, in DOM (= grid flow) order. */
const visitFieldOrder = () => {
  const labels = [
    "Person to Meet",
    "Department",
    "Purpose of Visit",
    "Visitor ID / Badge No",
    "Vehicle Coming?",
    "Vehicle Number",
    "Extra Members?",
    "Number of Extra Members",
    "Remarks",
  ];
  const found = labels
    .map((label) => {
      const el = screen.queryByLabelText(new RegExp(`^${label.replace(/[?/]/g, "\\$&")}`));
      return el ? { label, el } : null;
    })
    .filter((x): x is { label: string; el: HTMLElement } => x !== null);
  found.sort((a, b) =>
    a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
  return found.map((f) => f.label);
};

const choose = async (user: ReturnType<typeof userEvent.setup>, field: RegExp, option: string) => {
  await user.click(screen.getByLabelText(field));
  const list = await screen.findByRole("listbox");
  await user.click(within(list).getByText(option));
};

describe("NewVisitorDialog – Visit Details grid", () => {
  const BASE = [
    "Person to Meet",
    "Department",
    "Purpose of Visit",
    "Visitor ID / Badge No",
    "Vehicle Coming?",
    "Extra Members?",
    "Remarks",
  ];

  it("Vehicle: No, Extra Members: No → no conditional fields are rendered", () => {
    renderDialog();
    expect(visitFieldOrder()).toEqual(BASE);
    expect(screen.queryByLabelText(/^Vehicle Number/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Number of Extra Members/)).not.toBeInTheDocument();
  });

  it("Vehicle: Yes, Extra Members: No → vehicle number follows Vehicle Coming?", async () => {
    const user = userEvent.setup();
    renderDialog();
    await choose(user, /^Vehicle Coming\?/, "Yes");
    expect(visitFieldOrder()).toEqual([
      "Person to Meet",
      "Department",
      "Purpose of Visit",
      "Visitor ID / Badge No",
      "Vehicle Coming?",
      "Vehicle Number",
      "Extra Members?",
      "Remarks",
    ]);
  });

  it("Vehicle: No, Extra Members: Yes → extra count follows Extra Members?", async () => {
    const user = userEvent.setup();
    renderDialog();
    await choose(user, /^Extra Members\?/, "Yes");
    expect(visitFieldOrder()).toEqual([
      "Person to Meet",
      "Department",
      "Purpose of Visit",
      "Visitor ID / Badge No",
      "Vehicle Coming?",
      "Extra Members?",
      "Number of Extra Members",
      "Remarks",
    ]);
  });

  it("Vehicle: Yes, Extra Members: Yes → both conditional fields render in order", async () => {
    const user = userEvent.setup();
    renderDialog();
    await choose(user, /^Vehicle Coming\?/, "Yes");
    await choose(user, /^Extra Members\?/, "Yes");
    expect(visitFieldOrder()).toEqual([
      "Person to Meet",
      "Department",
      "Purpose of Visit",
      "Visitor ID / Badge No",
      "Vehicle Coming?",
      "Vehicle Number",
      "Extra Members?",
      "Number of Extra Members",
      "Remarks",
    ]);
  });

  it("switching back to No removes the conditional field from the DOM", async () => {
    const user = userEvent.setup();
    renderDialog();
    await choose(user, /^Vehicle Coming\?/, "Yes");
    expect(screen.getByLabelText(/^Vehicle Number/)).toBeInTheDocument();
    await choose(user, /^Vehicle Coming\?/, "No");
    expect(screen.queryByLabelText(/^Vehicle Number/)).not.toBeInTheDocument();
  });
});
