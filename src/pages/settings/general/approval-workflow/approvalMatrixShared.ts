import type { ApprovalMatrixAction } from "../../../../services/modules/approvalWorkflow";

export type MatrixField = "create" | "update" | "delete" | "statusChange";

export interface MatrixRow {
  moduleId: string;
  moduleName: string;
  description: string;
  tableNames: string;
  active: boolean;
  endpointCount: number;
  create: boolean;
  update: boolean;
  delete: boolean;
  statusChange: boolean;
}

/** The four kinds of change, in the order and wording shown to users. */
export const MATRIX_ACTIONS: ReadonlyArray<{
  field: MatrixField;
  action: ApprovalMatrixAction;
  label: string;
  hint: string;
}> = [
  { field: "create", action: "create", label: "Create", hint: "Adding new records" },
  { field: "update", action: "update", label: "Edit", hint: "Changing existing records" },
  { field: "delete", action: "delete", label: "Delete", hint: "Removing records" },
  {
    field: "statusChange",
    action: "status_change",
    label: "Status change",
    hint: "Activating, closing and the like",
  },
];

export const splitTableNames = (tableNames: string | null | undefined) =>
  (tableNames ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

export const getErrorMessage = (error: unknown, fallback: string) => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = error.response;
    if (typeof response === "object" && response !== null && "data" in response) {
      const data = response.data;
      if (
        typeof data === "object" &&
        data !== null &&
        "message" in data &&
        typeof data.message === "string"
      ) {
        return data.message;
      }
    }
  }
  return error instanceof Error ? error.message : fallback;
};
