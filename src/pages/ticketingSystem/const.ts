export const OPENED_STATUSES = ["Open", "In Progress", "Resolved"];
export const CLOSED_STATUSES = ["Completed", "Closed"];

export const STATUS_COLORS: Record<string, string> = {
  Open: "#2563eb",
  "In Progress": "#f59e0b",
  Resolved: "#10b981",
  Completed: "#059669",
  Closed: "#6b7280",
};

export const PRIORITY_COLORS: Record<string, string> = {
  Low: "#6b7280",
  Medium: "#2563eb",
  High: "#f59e0b",
  Urgent: "#dc2626",
};