import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Menu,
  MenuItem,
  Skeleton,
  Switch,
  Tooltip,
} from "@mui/material";
import {
  CheckCircle as CheckCircleIcon,
  KeyboardArrowDown as ArrowDownIcon,
  RadioButtonUnchecked as UncheckedIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
  Visibility as ViewIcon,
} from "@mui/icons-material";
import {
  approvalWorkflowService,
  type ApprovalMatrix,
  type ApprovalMatrixModule,
} from "../../../../services/modules/approvalWorkflow";
import { useUI } from "../../../../context/Snackbar";
import ApprovalEndpointsDrawer from "./ApprovalEndpointsDrawer";
import { Segmented, cardClass, dialogSlotProps, mutedClass } from "./approvalUi";
import {
  MATRIX_ACTIONS,
  getErrorMessage,
  splitTableNames,
  type MatrixField,
  type MatrixRow,
} from "./approvalMatrixShared";

export type PermissionField = MatrixField;

// Also used by the Configurations tab.
// eslint-disable-next-line react-refresh/only-export-components
export const PERMISSION_FIELDS: PermissionField[] = MATRIX_ACTIONS.map((a) => a.field);

type ViewFilter = "all" | "on" | "off" | "setup";

const toRow = (m: ApprovalMatrixModule): MatrixRow => ({
  moduleId: m.id,
  moduleName: m.moduleName,
  description: m.description,
  tableNames: m.tableNames,
  active: m.active,
  endpointCount: m.endpointCount,
  create: m.create,
  update: m.update,
  delete: m.delete,
  statusChange: m.statusChange,
});

const hasTables = (row: MatrixRow) => splitTableNames(row.tableNames).length > 0;
const hasAnyRule = (row: MatrixRow) => PERMISSION_FIELDS.some((f) => row[f]);

/** Turning a toggle on needs table names; turning it off is always allowed. */
const withFields = (
  row: MatrixRow,
  fields: PermissionField[],
  value: boolean
): MatrixRow => {
  if (value && !hasTables(row)) return row;
  const next = { ...row };
  fields.forEach((f) => {
    next[f] = value;
  });
  return next;
};

const summarise = (row: MatrixRow) => {
  const on = MATRIX_ACTIONS.filter((a) => row[a.field]).map((a) => a.label);
  if (on.length === 0) return "No approval needed";
  if (on.length === MATRIX_ACTIONS.length) return "Every change needs approval";
  return `Approval needed for: ${on.join(", ")}`;
};

interface Props {
  /** Opens the Modules tab, where table names are set up. */
  onOpenModules?: () => void;
}

export default function ApprovalMatrixConfig({ onOpenModules }: Props) {
  const { showSnackbar, showSpinner, hideSpinner, showConfirmDialog } = useUI();
  const initRanRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [requireApprovals, setRequireApprovals] = useState(true);
  const [baselineRequireApprovals, setBaselineRequireApprovals] = useState(true);

  const [rows, setRows] = useState<MatrixRow[]>([]);
  const [baselineRows, setBaselineRows] = useState<MatrixRow[]>([]);

  const [search, setSearch] = useState("");
  const [viewFilter, setViewFilter] = useState<ViewFilter>("all");
  const [bulkAnchor, setBulkAnchor] = useState<HTMLElement | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [endpointModuleId, setEndpointModuleId] = useState<string | null>(null);

  // ---------- Derived ----------
  const baselineById = useMemo(
    () => new Map(baselineRows.map((r) => [r.moduleId, r] as const)),
    [baselineRows]
  );

  /** Every unsaved toggle, grouped by module. */
  const changes = useMemo(
    () =>
      rows.flatMap((row) => {
        const before = baselineById.get(row.moduleId);
        const items = MATRIX_ACTIONS.filter(
          (a) => !before || before[a.field] !== row[a.field]
        ).map((a) => ({ label: a.label, field: a.field, on: row[a.field] }));
        return items.length ? [{ row, items }] : [];
      }),
    [rows, baselineById]
  );

  const masterChanged = requireApprovals !== baselineRequireApprovals;
  const changeCount =
    changes.reduce((n, c) => n + c.items.length, 0) + (masterChanged ? 1 : 0);
  const isDirty = changeCount > 0;

  const counts = useMemo(
    () => ({
      all: rows.length,
      on: rows.filter(hasAnyRule).length,
      off: rows.filter((r) => hasTables(r) && !hasAnyRule(r)).length,
      setup: rows.filter((r) => !hasTables(r)).length,
    }),
    [rows]
  );

  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (viewFilter === "on" && !hasAnyRule(r)) return false;
      if (viewFilter === "off" && (!hasTables(r) || hasAnyRule(r))) return false;
      if (viewFilter === "setup" && hasTables(r)) return false;
      return (
        !term ||
        `${r.moduleName} ${r.description ?? ""}`.toLowerCase().includes(term)
      );
    });
  }, [rows, search, viewFilter]);

  const endpointModule = rows.find((r) => r.moduleId === endpointModuleId) ?? null;

  // ---------- Load ----------
  const loadMatrix = async (opts?: { silent?: boolean }) => {
    setLoadError(null);
    setLoading(true);
    if (!opts?.silent) showSpinner();
    try {
      const res = await approvalWorkflowService.getApprovalMatrix();
      const data: ApprovalMatrix | undefined = res.data;
      const nextRows: MatrixRow[] = (data?.modules ?? []).map(toRow);
      const nextRequire = data?.requireApprovals ?? true;

      setRows(nextRows);
      setBaselineRows(nextRows.map((r) => ({ ...r })));
      setRequireApprovals(nextRequire);
      setBaselineRequireApprovals(nextRequire);
    } catch (error) {
      setLoadError(
        getErrorMessage(error, "Failed to load approval matrix. Please retry.")
      );
      showSnackbar(
        getErrorMessage(error, "Failed to load approval matrix."),
        "error"
      );
    } finally {
      if (!opts?.silent) hideSpinner();
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initRanRef.current) return;
    initRanRef.current = true;
    void loadMatrix();
  }, []);

  // ---------- Mutations (local) ----------
  const updateRows = (
    fields: PermissionField[],
    value: boolean,
    moduleId?: string
  ) => {
    setRows((prev) =>
      prev.map((r) =>
        !moduleId || r.moduleId === moduleId ? withFields(r, fields, value) : r
      )
    );
  };

  const applyToAll = (fields: PermissionField[], value: boolean) => {
    updateRows(fields, value);
    setBulkAnchor(null);
  };

  const confirmIfDirty = (
    message: string,
    confirmText: string,
    proceed: () => void
  ) => {
    if (!isDirty) {
      proceed();
      return;
    }
    showConfirmDialog({
      title: "Discard changes?",
      message,
      confirmText,
      cancelText: "Keep editing",
      onConfirm: proceed,
    });
  };

  const handleReset = () =>
    confirmIfDirty(
      "This will revert all pending toggles back to the last saved matrix.",
      "Discard",
      () => {
        setRows(baselineRows.map((r) => ({ ...r })));
        setRequireApprovals(baselineRequireApprovals);
      }
    );

  // ---------- Save ----------
  const handleSave = async () => {
    setSaving(true);
    try {
      await approvalWorkflowService.saveApprovalMatrix({
        requireApprovals,
        modules: changes.map(({ row }) => ({
          id: row.moduleId,
          create: row.create,
          update: row.update,
          delete: row.delete,
          statusChange: row.statusChange,
        })),
      });

      setBaselineRows(rows.map((r) => ({ ...r })));
      setBaselineRequireApprovals(requireApprovals);
      setReviewOpen(false);

      showSnackbar("Approval matrix saved successfully.", "success");

      void loadMatrix({ silent: true });
    } catch (error) {
      showSnackbar(getErrorMessage(error, "Failed to save matrix."), "error");
    } finally {
      setSaving(false);
    }
  };

  const busy = loading || saving;
  const loadFailed = !!loadError && rows.length === 0;

  const filters: Array<{ key: ViewFilter; label: string }> = [
    { key: "all", label: "All" },
    { key: "on", label: "Need approval" },
    { key: "off", label: "No approval" },
    { key: "setup", label: "Not set up" },
  ];

  // ---------- Render ----------
  return (
    <div className={`space-y-3 pt-1 text-[var(--text-primary)] ${isDirty ? "pb-16" : ""}`}>
      {/* ============ MASTER SWITCH ============ */}
      <div className={`${cardClass} px-4 py-2`}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-[12px] font-bold">Require approvals</div>
            <div className={`text-[10px] ${mutedClass}`}>
              {requireApprovals
                ? "On. Changes you select below are held, and applied only after the final approver approves them."
                : "Off. Every change is applied immediately."}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <span className="text-[10px] font-semibold">
              {requireApprovals ? "On" : "Off"}
            </span>
            <Switch
              checked={requireApprovals}
              onChange={(e) => setRequireApprovals(e.target.checked)}
              disabled={busy || loadFailed}
              slotProps={{ input: { role: "switch", "aria-label": "Require approvals" } }}
            />
          </div>
        </div>
        {!requireApprovals && !loading && (
          <Alert severity="warning" variant="outlined" className="mt-3">
            <span className="text-[var(--text-primary)]">
              Nothing is being held for any module. Your choices below are kept and
              apply again when you turn approvals back on.
            </span>
          </Alert>
        )}
      </div>

      {loadError && !loading && (
        <Alert
          severity="error"
          variant="outlined"
          action={
            <Button color="inherit" size="small" onClick={() => void loadMatrix()}>
              Retry
            </Button>
          }
        >
          {loadError}
        </Alert>
      )}

      {/* ============ TOOLBAR ============ */}
      <div className="flex flex-wrap items-center gap-2">
        <label className={`${cardClass} flex items-center gap-1.5 px-2 py-1.5`}>
          <SearchIcon fontSize="small" className={mutedClass} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search modules"
            aria-label="Search modules"
            className="w-44 bg-transparent text-[10px] outline-none"
          />
        </label>

        <Segmented
          label="Filter modules"
          value={viewFilter}
          onChange={setViewFilter}
          options={filters.map((x) => ({
            value: x.key,
            label: `${x.label} (${counts[x.key]})`,
          }))}
        />

        <div className="ml-auto flex items-center gap-1">
          <Button
            size="small"
            variant="contained"
            color="success"
            endIcon={<ArrowDownIcon />}
            onClick={(e) => setBulkAnchor(e.currentTarget)}
            disabled={busy || rows.length === 0 || !requireApprovals}
          >
            Set all modules
          </Button>
          <Tooltip title="Reload from server">
            <span>
              <IconButton
                size="small"
                aria-label="Reload from server"
                onClick={() =>
                  confirmIfDirty(
                    "Reloading replaces your unsaved toggles with the saved matrix.",
                    "Reload",
                    () => void loadMatrix()
                  )
                }
                disabled={busy}
                
                sx={{ color: "var(--text-primary)" }}
              >
                <RefreshIcon  className="!w-4"/>
              </IconButton>
            </span>
          </Tooltip>
        </div>

        <Menu
          anchorEl={bulkAnchor}
          open={!!bulkAnchor}
          onClose={() => setBulkAnchor(null)}
          slotProps={dialogSlotProps}
        >
          <MenuItem dense onClick={() => applyToAll(PERMISSION_FIELDS, true)}>
            Require approval for every change
          </MenuItem>
          {MATRIX_ACTIONS.map((a) => (
            <MenuItem dense key={a.field} onClick={() => applyToAll([a.field], true)}>
              Require approval for: {a.label}
            </MenuItem>
          ))}
          <MenuItem dense onClick={() => applyToAll(PERMISSION_FIELDS, false)}>
            <span className="text-red-500">Remove all approval requirements</span>
          </MenuItem>
        </Menu>
      </div>

      {/* ============ MODULE LIST ============ */}
      {loading &&
        Array.from({ length: 4 }).map((_, i) => (
          <div key={`skel-${i}`} className={`${cardClass} px-4 py-2`}>
            <Skeleton variant="text" width="60%" height={32} />
          </div>
        ))}

      {!loading && !loadError && visibleRows.length === 0 && (
        <div className={`${cardClass} py-10 text-center text-[10px] ${mutedClass}`}>
          {rows.length === 0
            ? 'No modules found. Please add modules in the "Modules" tab first.'
            : "No modules match your search or filter."}
        </div>
      )}

      {!loading && visibleRows.length > 0 && (
        <div className={`${cardClass} divide-y divide-[var(--border-color)]`}>
          {visibleRows.map((row) => {
            const ready = hasTables(row);
            const before = baselineById.get(row.moduleId);
            const changed =
              !!before && PERMISSION_FIELDS.some((f) => before[f] !== row[f]);
            const allOn = PERMISSION_FIELDS.every((f) => row[f]);
            return (
              <section
                key={row.moduleId}
                aria-label={row.moduleName}
                className={`flex flex-wrap items-center gap-x-4 gap-y-2 border-l-4 px-3 py-2 ${
                  changed ? "!border-l-amber-500" : "!border-l-transparent"
                }`}
              >
                <div className="min-w-[180px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[12px] font-semibold" title={row.description}>
                      {row.moduleName}
                    </h3>
                    {!row.active && (
                      <span className={`text-[11px] ${mutedClass}`}>(inactive)</span>
                    )}
                    {changed && (
                      <span className="text-[11px] text-amber-600">Not saved</span>
                    )}
                  </div>
                  {ready ? (
                    <div className={`text-[11px] ${mutedClass}`}>
                      {!requireApprovals && hasAnyRule(row) ? "Saved for later. " : ""}
                      {summarise(row)}
                    </div>
                  ) : (
                    <div className="text-[11px] text-amber-600">
                      Not set up: no database tables are linked, so approvals cannot
                      be turned on.{" "}
                      {onOpenModules && (
                        <button
                          type="button"
                          className="font-semibold underline"
                          onClick={() =>
                            confirmIfDirty(
                              "Leaving this tab discards your unsaved toggles.",
                              "Discard and open Modules",
                              onOpenModules
                            )
                          }
                        >
                          Add table names
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {MATRIX_ACTIONS.map((a) => {
                    const on = row[a.field];
                    const disabled = saving || !requireApprovals || (!ready && !on);
                    const Icon = on ? CheckCircleIcon : UncheckedIcon;
                    return (
                      <button
                        key={a.field}
                        type="button"
                        role="switch"
                        aria-checked={on}
                        aria-label={`${row.moduleName}: ${a.label} needs approval`}
                        title={`${a.hint}: ${on ? "needs approval" : "no approval"}`}
                        disabled={disabled}
                        onClick={() => updateRows([a.field], !on, row.moduleId)}
                        className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 ${
                          on
                            ? "border-primary bg-[color-mix(in_srgb,var(--color-primary)_14%,transparent)] font-semibold"
                            : "border-[var(--border-color)] enabled:hover:border-primary"
                        }`}
                      >
                        <Icon
                          sx={{ fontSize: 15 }}
                          className={on ? "text-primary" : mutedClass}
                        />
                        {a.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex w-[104px] items-center justify-end gap-1">
                  {ready && (
                    <>
                      <Button
                        size="small"
                        sx={{ minWidth: 48, fontSize: 11 }}
                        onClick={() =>
                          updateRows(PERMISSION_FIELDS, !allOn, row.moduleId)
                        }
                        className="!text-green-500"
                        disabled={saving || !requireApprovals}
                        aria-label={`${allOn ? "Clear all" : "Select all"} for ${row.moduleName}`}
                      >
                        {allOn ? "None" : "All"}
                      </Button>
                      <Tooltip title="See what's affected">
                        <IconButton
                          size="small"
                          onClick={() => setEndpointModuleId(row.moduleId)}
                          aria-label={`See what ${row.moduleName} approvals affect`}
                          sx={{ color: "var(--text-primary)" }}
                        >
                          <ViewIcon fontSize="small" className="!w-4 !text-blue-500"/>
                        </IconButton>
                      </Tooltip>
                    </>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* ============ ACTION BAR ============ */}
      {/* Floats while there are unsaved changes: the page layout defeats `sticky`. */}
      <div
        className={`${cardClass} flex flex-wrap items-center justify-between gap-4 px-4 py-2 ${
          isDirty ? "fixed bottom-4 right-4 z-20 !border-amber-500 shadow-lg" : ""
        }`}
      >
        <span className="text-[10px] font-medium" role="status">
          {isDirty
            ? `${changeCount} unsaved ${changeCount === 1 ? "change" : "changes"}`
            : loadFailed
              ? "Nothing to save"
              : "All changes saved"}
        </span>
        <div className="flex gap-2">
          <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200" onClick={handleReset} disabled={!isDirty || saving}>
            Discard
          </Button>
          <Button
            size="small"
            variant="contained"
            disableElevation
            className="!bg-primary !text-white disabled:!opacity-50"
            onClick={() => setReviewOpen(true)}
            disabled={busy || !isDirty}
          >
            Review and save
          </Button>
        </div>
      </div>

      {/* ============ REVIEW DIALOG ============ */}
      <Dialog
        open={reviewOpen}
        onClose={() => !saving && setReviewOpen(false)}
        fullWidth
        maxWidth="sm"
        slotProps={dialogSlotProps}
      >
        <DialogTitle className="!text-[12px] !font-bold">Review your changes</DialogTitle>
        <DialogContent dividers sx={{ borderColor: "var(--border-color)" }}>
          <div className="space-y-3 text-[10px]">
            {!requireApprovals && (
              <Alert severity="warning" variant="outlined">
                <span className="text-[var(--text-primary)]">
                  Approvals are off. Your rules are kept, but no new changes will be
                  held for approval.
                </span>
              </Alert>
            )}
            {masterChanged && (
              <div className="">
                Require approvals: {baselineRequireApprovals ? "On" : "Off"} →{" "}
                {requireApprovals ? "On" : "Off"}
              </div>
            )}
            {changes.map(({ row, items }) => (
              <div key={row.moduleId}>
                <div className="font-semibold">{row.moduleName}</div>
                <ul className="mt-1 space-y-1">
                  {items.map((item) => (
                    <li key={item.field} className="flex justify-between gap-3">
                      <span>{item.label}</span>
                      <span className={item.on ? "font-medium text-primary" : mutedClass}>
                        {item.on ? "Will need approval" : "Will no longer need approval"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </DialogContent>
        <DialogActions>
          <Button size="small" onClick={() => setReviewOpen(false)} disabled={saving} variant="outlined"
            className="text-gray-800 border-gray-200">
            Keep editing
          </Button>
          <Button
            size="small"
            variant="contained"
            disableElevation
            className="!bg-primary !text-white"
            onClick={() => void handleSave()}
            disabled={saving}
            startIcon={saving ? <CircularProgress size={14} color="inherit" /> : undefined}
          >
            {saving
              ? "Saving..."
              : requireApprovals
                ? "Save changes"
                : "Save with approvals off"}
          </Button>
        </DialogActions>
      </Dialog>

      <ApprovalEndpointsDrawer
        module={endpointModule}
        saved={endpointModule ? baselineById.get(endpointModule.moduleId) : undefined}
        requireApprovals={requireApprovals}
        onClose={() => setEndpointModuleId(null)}
      />
    </div>
  );
}
