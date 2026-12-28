import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  CircularProgress,
  Drawer,
  FormControlLabel,
  IconButton,
  Switch,
  Tooltip,
} from "@mui/material";
import { Close as CloseIcon, Refresh as RefreshIcon } from "@mui/icons-material";
import {
  approvalWorkflowService,
  type ApprovalEndpoint,
} from "../../../../services/modules/approvalWorkflow";
import {
  MATRIX_ACTIONS,
  getErrorMessage,
  type MatrixField,
  type MatrixRow,
} from "./approvalMatrixShared";

interface Props {
  /** The module being inspected, with any unsaved toggles. Null closes the drawer. */
  module: MatrixRow | null;
  /** The same module as last saved. */
  saved: MatrixRow | undefined;
  requireApprovals: boolean;
  onClose: () => void;
}

const METHODS = ["POST", "PUT", "PATCH", "DELETE"] as const;

const splitWords = (value: string) =>
  value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase();

/** Turns a handler such as `createEmployee` into "Create employee". */
const describeEndpoint = (ep: ApprovalEndpoint) => {
  let text = splitWords(ep.handler ?? "");
  if (!text.includes(" ")) {
    const subject = splitWords((ep.controller ?? "").replace(/Controller$/, ""));
    text = `${text} ${subject}`.trim();
  }
  if (!text) return ep.path;
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export default function ApprovalEndpointsDrawer({ module, ...rest }: Props) {
  return (
    <Drawer
      anchor="right"
      open={!!module}
      onClose={rest.onClose}
      // Above the app header, which otherwise covers the title and close button.
      sx={{ zIndex: (theme) => theme.zIndex.drawer + 50 }}
      slotProps={{
        paper: {
          sx: {
            width: { xs: "100%", sm: 560 },
            backgroundColor: "var(--bg-primary)",
            color: "var(--text-primary)",
          },
        },
      }}
    >
      {module && <DrawerBody key={module.moduleId} module={module} {...rest} />}
    </Drawer>
  );
}

function DrawerBody({
  module,
  saved,
  requireApprovals,
  onClose,
}: Props & { module: MatrixRow }) {
  const [endpoints, setEndpoints] = useState<ApprovalEndpoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [technical, setTechnical] = useState(false);
  const [method, setMethod] = useState<"" | (typeof METHODS)[number]>("");

  useEffect(() => {
    let cancelled = false;
    approvalWorkflowService
      .getModuleEndpoints(module.moduleId)
      .then((res) => {
        if (cancelled) return;
        setEndpoints(res.data ?? []);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setEndpoints([]);
        setError(getErrorMessage(err, "Failed to load what this module affects."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [module.moduleId, reloadKey]);

  const reload = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  const shown = method ? endpoints.filter((ep) => ep.method === method) : endpoints;
  const known = new Set<string>(MATRIX_ACTIONS.map((a) => a.action));

  const groups: Array<{
    key: string;
    title: string;
    field?: MatrixField;
    items: ApprovalEndpoint[];
  }> = [
    ...MATRIX_ACTIONS.map((a) => ({
      key: a.action,
      title: a.label,
      field: a.field,
      items: shown.filter((ep) => ep.action === a.action),
    })),
    { key: "other", title: "Other", items: shown.filter((ep) => !known.has(ep.action)) },
  ].filter((g) => g.items.length > 0);

  const statusOf = (field: MatrixField | undefined, items: ApprovalEndpoint[]) => {
    const held = field ? module[field] : items.some((ep) => ep.governed);
    const unsaved = !!field && !!saved && saved[field] !== module[field];
    if (!requireApprovals) {
      return { held: false, text: "Not held: approvals are off", unsaved };
    }
    return {
      held,
      text: held ? "Waits for approval" : "Applied immediately",
      unsaved,
    };
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border-color)] p-4">
        <div>
          <div className="text-[12px] font-bold">What {module.moduleName} approvals affect</div>
          <p className="mt-1 text-[10px] text-[var(--text-secondary)]">
            These are the actions in the system that change this module's data. A change
            that waits for approval is applied only after the final approver approves it.
          </p>
        </div>
        <IconButton onClick={onClose} aria-label="Close" sx={{ color: "inherit" }}>
          <CloseIcon />
        </IconButton>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-b border-[var(--border-color)] px-4 py-2">
        <FormControlLabel
          control={
            <Switch
              size="small"
              checked={technical}
              onChange={(e) => {
                setTechnical(e.target.checked);
                if (!e.target.checked) setMethod("");
              }}
            />
          }
          label={<span className="text-[10px]">Show technical details</span>}
        />
        {technical && (
          <label className="flex items-center gap-1 text-[10px]">
            Method
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as typeof method)}
              className="rounded border border-[var(--border-color)] bg-[var(--bg-primary)] px-2 py-1"
            >
              <option value="">All</option>
              {METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
        )}
        <Tooltip title="Reload">
          <span className="ml-auto">
            <IconButton
              size="small"
              onClick={reload}
              disabled={loading}
              aria-label="Reload"
              sx={{ color: "inherit" }}
            >
              <RefreshIcon fontSize="small" className="!w-4"/>
            </IconButton>
          </span>
        </Tooltip>
      </div>

      <div className="flex-1 space-y-4 overflow-auto p-4">
        {loading ? (
          <div className="flex justify-center py-16">
            <CircularProgress size={28} aria-label="Loading" />
          </div>
        ) : error ? (
          <Alert
            severity="error"
            variant="outlined"
            action={
              <Button color="inherit" size="small" onClick={reload}>
                Retry
              </Button>
            }
          >
            {error}
          </Alert>
        ) : groups.length === 0 ? (
          <p className="py-16 text-center text-[10px] text-[var(--text-secondary)]">
            {method
              ? "Nothing matches this method."
              : "No actions were found for this module's tables."}
          </p>
        ) : (
          groups.map((group) => {
            const status = statusOf(group.field, group.items);
            return (
              <section
                key={group.key}
                className="overflow-hidden rounded-lg border border-[var(--border-color)]"
              >
                <header className="flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-secondary)] px-3 py-2">
                  <div className="text-[12px] font-semibold">
                    {group.title}{" "}
                    <span className="font-normal text-[var(--text-secondary)]">
                      ({group.items.length})
                    </span>
                  </div>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                      status.held
                        ? "border-primary text-primary"
                        : "border-[var(--border-color)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {status.text}
                    {status.unsaved ? " (after you save)" : ""}
                  </span>
                </header>
                <ul>
                  {group.items.map((ep) => (
                    <li
                      key={`${ep.method}-${ep.path}`}
                      className="border-t border-[var(--border-color)] px-3 py-2"
                    >
                      <p className="text-[12px]">{describeEndpoint(ep)}</p>
                      {technical && (
                        <div className="mt-1 break-all text-[11px] text-[var(--text-secondary)]">
                          <code>
                            {ep.method} {ep.path}
                          </code>
                          <div>
                            {ep.controller}.{ep.handler}
                            {ep.tables?.length > 0 && ` · tables: ${ep.tables.join(", ")}`}
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
