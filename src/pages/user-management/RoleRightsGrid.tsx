import { useEffect, useMemo, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Collapse,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import { ExpandLess, ExpandMore, Lock as LockIcon } from "@mui/icons-material";
import {
  accessService,
  accessErrorMessage,
  type AccessGrant,
  type AccessModuleGroup,
  type AccessRole,
  type ResourceType,
} from "../../services/modules/access";
import { normalizeTree } from "../../utils/normalizeResources";
import { useUI } from "../../context/Snackbar";
import { getRowColor } from "../const";

const TYPE_COLOR: Record<
  ResourceType,
  "primary" | "secondary" | "success" | "warning" | "error" | "default"
> = {
  TRANSACTION: "primary",
  MASTER: "secondary",
  REPORT: "success",
  DASHBOARD: "warning",
  PRIVILEGE: "error",
};

const RESETTABLE = new Set(["HR", "MANAGER", "ESS"]);

const keyOf = (mod: string, code: string, action: string) =>
  `${mod}|${code}|${action}`;

/* The only actions the grid shows, in column order. Rights held for any other
   action stay in `selected`, so saving sends them back unchanged. */
const VISIBLE_ACTIONS = ["VIEW", "EDIT", "DELETE", "NEW"];

/* keys a row's checkboxes and bulk buttons may change */
const visibleKeys = (
  mod: string,
  r: AccessModuleGroup["resources"][number]
) =>
  r.actions
    .filter((a) => VISIBLE_ACTIONS.includes(a.code))
    .map((a) => keyOf(mod, r.code, a.code));

/* sticky column widths — used for `left` offsets */
const RESOURCE_COL_W = 180;
const TYPE_COL_W = 84;
const ACTION_COL_W = 56;

export function RoleRightsGrid({
  role,
  onSaved,
}: {
  role: AccessRole;
  onSaved: () => Promise<void> | void;
}) {
  const { showSnackbar, showConfirmDialog } = useUI();
  const readOnly = role.name === "ADMIN";

  const [tree, setTree] = useState<AccessModuleGroup[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [initial, setInitial] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [typeFilter, setTypeFilter] = useState<ResourceType | "ALL">("ALL");
  const [query, setQuery] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const res: any = await accessService.getResources({ roleId: role.id });
      const groups = normalizeTree(res?.data);
      setTree(groups);

      const seeded = new Set<string>();
      groups.forEach((g) =>
        g.resources.forEach((r) =>
          r.actions.forEach((a) => {
            if (a.granted) seeded.add(keyOf(g.module, r.code, a.code));
          })
        )
      );
      setSelected(new Set(seeded));
      setInitial(new Set(seeded));

      const initOpen: Record<string, boolean> = {};
      groups.forEach((g, i) => {
        initOpen[g.module] = i === 0;
      });
      setOpen(initOpen);
    } catch (e: any) {
      showSnackbar(accessErrorMessage(e), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [role.id]);

  const visibleSelected = useMemo(
    () =>
      [...selected].filter((k) => VISIBLE_ACTIONS.includes(k.split("|")[2]))
        .length,
    [selected]
  );

  const dirty = useMemo(() => {
    if (selected.size !== initial.size) return true;
    for (const k of selected) if (!initial.has(k)) return true;
    return false;
  }, [selected, initial]);

  const toggle = (k: string) => {
    if (readOnly) return;
    setSelected((prev) => {
      const n = new Set(prev);
      if (!n.delete(k)) n.add(k);
      return n;
    });
  };

  const toggleResource = (
    g: AccessModuleGroup,
    r: AccessModuleGroup["resources"][number]
  ) => {
    if (readOnly) return;
    const keys = visibleKeys(g.module, r);
    const allOn = keys.every((k) => selected.has(k));
    setSelected((prev) => {
      const n = new Set(prev);
      keys.forEach((k) => (allOn ? n.delete(k) : n.add(k)));
      return n;
    });
  };

  const toggleModule = (g: AccessModuleGroup) => {
    if (readOnly) return;
    const keys = g.resources.flatMap((r) => visibleKeys(g.module, r));
    const allOn = keys.every((k) => selected.has(k));
    setSelected((prev) => {
      const n = new Set(prev);
      keys.forEach((k) => (allOn ? n.delete(k) : n.add(k)));
      return n;
    });
  };

  const toggleModuleAction = (g: AccessModuleGroup, actionCode: string) => {
    if (readOnly) return;
    const keys: string[] = [];
    g.resources.forEach((r) =>
      r.actions.forEach((a) => {
        if (a.code === actionCode) {
          keys.push(keyOf(g.module, r.code, a.code));
        }
      })
    );
    if (keys.length === 0) return;
    const allOn = keys.every((k) => selected.has(k));
    setSelected((prev) => {
      const n = new Set(prev);
      keys.forEach((k) => (allOn ? n.delete(k) : n.add(k)));
      return n;
    });
  };

  const save = async () => {
    if (readOnly) {
      showSnackbar("ADMIN rights cannot be edited", "warning");
      return;
    }
    setSaving(true);
    try {
      const grants: AccessGrant[] = [];
      selected.forEach((k) => {
        const [, code, action] = k.split("|");
        grants.push({ resource: code, action });
      });
      await accessService.saveRights(role.id, grants);
      setInitial(new Set(selected));
      showSnackbar("Rights saved", "success");
      await onSaved();
    } catch (e: any) {
      showSnackbar(accessErrorMessage(e), "error");
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    if (!RESETTABLE.has(role.name)) {
      showSnackbar("Reset is only for HR, MANAGER, ESS", "warning");
      return;
    }
    showConfirmDialog({
      title: "Reset rights",
      message: `Restore "${role.name}" to its shipped default rights?`,
      confirmText: "Reset",
      cancelText: "Cancel",
      onConfirm: async () => {
        setSaving(true);
        try {
          await accessService.resetRights(role.id);
          showSnackbar("Rights reset to defaults", "success");
          await load();
          await onSaved();
        } catch (e: any) {
          showSnackbar(accessErrorMessage(e), "error");
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tree
      .map((g) => ({
        module: g.module,
        resources: g.resources.filter((r) => {
          if (typeFilter !== "ALL" && r.type !== typeFilter) return false;
          if (!q) return true;
          return (
            r.name.toLowerCase().includes(q) ||
            r.code.toLowerCase().includes(q) ||
            g.module.toLowerCase().includes(q)
          );
        }),
      }))
      .filter((g) => g.resources.length > 0);
  }, [tree, typeFilter, query]);

  if (loading) {
    return (
      <div className="p-8 text-center border border-gray-200">
        <CircularProgress size={26} />
      </div>
    );
  }

  return (
    <div className="border border-gray-200 !mb-5">
      {/* ---- header bar ---- */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200 flex-wrap gap-2">
        <div>
          <Typography>
            Rights - {role.name}
            {readOnly && (
              <LockIcon sx={{ fontSize: 16, ml: 1, color: "#9ca3af" }} />
            )}
          </Typography>
          <Typography variant="caption" className="text-gray-500">
            {role.label} · {visibleSelected} action(s) selected
          </Typography>
        </div>
        <div className="flex gap-2">
          <Button size="small" variant="outlined" onClick={load} disabled={saving}>
            Reload
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={reset}
            disabled={!RESETTABLE.has(role.name) || saving}
            className={`${!RESETTABLE.has(role.name) || saving ? "!bg-gray-100" : ""}`}
            title={
              RESETTABLE.has(role.name)
                ? "Reset to shipped rights"
                : "Reset is only for HR, MANAGER, ESS"
            }
          >
            Reset to defaults
          </Button>
          <Button
            size="small"
            variant="contained"
            className="!bg-primary"
            onClick={save}
            disabled={readOnly || saving || !dirty}
          >
            {saving ? <CircularProgress size={16} /> : "Save changes"}
          </Button>
        </div>
      </div>

      {/* ---- filter bar ---- */}
      <div className="flex flex-wrap gap-2 items-center px-4 py-3 border-b border-gray-200 bg-gray-50">
        <input
          className="border border-gray-200 bg-white rounded px-2 py-1 text-[12px] w-64"
          placeholder="Search module / resource…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="flex gap-1">
          {(
            [
              "ALL",
              "TRANSACTION",
              "MASTER",
              "REPORT",
              "DASHBOARD",
              "PRIVILEGE",
            ] as const
          ).map((t) => (
            <Chip
              key={t}
              label={t === "ALL" ? "All" : t}
              size="small"
              onClick={() => setTypeFilter(t)}
              color={typeFilter === t ? "primary" : "default"}
              variant={typeFilter === t ? "filled" : "outlined"}
              className="text-gray-800 !text-[10px] !h-5"
            />
          ))}
        </div>
      </div>

      {/* ---- MODULES ---- */}
      <div>
        {filtered.length === 0 && (
          <div className="py-8 text-center text-gray-500">
            No resources match the filter.
          </div>
        )}

        {filtered.map((g) => {
          const isOpen = open[g.module] ?? false;

          const actionColumns = VISIBLE_ACTIONS.flatMap((code) => {
            const found = g.resources
              .flatMap((r) => r.actions)
              .find((a) => a.code === code);
            return found ? [{ code, label: found.label }] : [];
          });

          const allKeys = g.resources.flatMap((r) => visibleKeys(g.module, r));
          const allOn =
            allKeys.length > 0 && allKeys.every((k) => selected.has(k));
          const someOn = allKeys.some((k) => selected.has(k));

          return (
            <div key={g.module} className="border-b border-gray-200">
              {/* ---------- module header bar ---------- */}
              <div
                className="flex items-center gap-2 px-4 py-1 bg-gray-200 cursor-pointer"
                onClick={() => setOpen((o) => ({ ...o, [g.module]: !isOpen }))}
              >
                {isOpen ? <ExpandLess /> : <ExpandMore />}
                <Typography>{g.module}</Typography>
                <Chip
                  size="small"
                  label={`${g.resources.length} resources`}
                  color="warning"
                />
                <Box sx={{ ml: "auto" }}>
                  <Button
                    size="small"
                    disabled={readOnly || allKeys.length === 0}
                    className={`${allOn ? "!text-error" : "!text-green-700"}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleModule(g);
                    }}
                  >
                    {allOn
                      ? "Clear module"
                      : someOn
                      ? "Select all in module"
                      : "Select module"}
                  </Button>
                </Box>
              </div>

              {/* ---------- WIDE TABLE ---------- */}
              <Collapse in={isOpen}>
                <div className="overflow-x-auto max-h-[300px]">
                  <Table
                    size="small"
                    stickyHeader
                    sx={{
                      tableLayout: "fixed", // ← guarantees fixed widths
                      minWidth: 0,
                    }}
                  >
                    <TableHead>
                      <TableRow className="bg-gray-100">
                        {/* -------- sticky Resource header -------- */}
                        <TableCell
                          className="bg-gray-100"
                          sx={{
                            fontWeight: 600,
                            width: RESOURCE_COL_W,
                            minWidth: RESOURCE_COL_W,
                            maxWidth: RESOURCE_COL_W,
                            position: "sticky",
                            left: 0,
                            zIndex: 3,
                            p: 1
                          }}
                        >
                          Resource
                        </TableCell>

                        {/* -------- sticky Type header -------- */}
                        <TableCell
                          className="bg-gray-100"
                          sx={{
                            fontWeight: 600,
                            width: TYPE_COL_W,
                            minWidth: TYPE_COL_W,
                            maxWidth: TYPE_COL_W,
                            position: "sticky",
                            left: RESOURCE_COL_W,
                            zIndex: 3,
                            
                          }}
                        >
                          Type
                        </TableCell>

                        {/* -------- action columns (compact) -------- */}
                        {actionColumns.map((a) => {
                          const keys = g.resources
                            .map((r) => {
                              const act = r.actions.find(
                                (x) => x.code === a.code
                              );
                              return act
                                ? keyOf(g.module, r.code, act.code)
                                : null;
                            })
                            .filter(Boolean) as string[];
                          const onAll =
                            keys.length > 0 && keys.every((k) => selected.has(k));
                          const onSome = keys.some((k) => selected.has(k));
                          return (
                            <TableCell
                              key={a.code}
                              align="center"
                              className="bg-gray-100"
                              sx={{
                                // fontWeight: 600,
                                width: ACTION_COL_W,
                                minWidth: ACTION_COL_W,
                                maxWidth: ACTION_COL_W,
                                p: 0
                              }}
                            >
                              <Tooltip
                                // title={`Toggle ${a.label} for every resource in ${g.module}`}
                                title={` ${a.label}`}
                              >
                                <label className="flex flex-col items-center cursor-pointer leading-none">
                                  <div className="text-[10px] font-bold mb-0.5 max-w-[100%]">
                                    {a.label}
                                  </div>
                                  <Checkbox
                                    size="small"
                                    checked={onAll}
                                    color="success"
                                    indeterminate={onSome && !onAll}
                                    disabled={readOnly}
                                    className="text-gray-800"
                                    onChange={() => toggleModuleAction(g, a.code)}
                                    sx={{ p: 0 }}
                                  />
                                </label>
                              </Tooltip>
                            </TableCell>
                          );
                        })}

                        {/* -------- All column (not sticky, right side) -------- */}
                        <TableCell
                          align="right"
                          className="bg-gray-100"
                          sx={{
                            fontWeight: 600,
                            width: 72,
                            minWidth: 72,
                            p: 0.25,
                          }}
                        >
                          {/* All */}
                        </TableCell>
                      </TableRow>
                    </TableHead>

                    <TableBody>
                      {g.resources.map((r, i) => {
                        const rowKeys = visibleKeys(g.module, r);
                        const rowAllOn =
                          rowKeys.length > 0 &&
                          rowKeys.every((k) => selected.has(k));

                        // The row background needs to be opaque for sticky cells.
                        // getRowColor(i) returns a sx object like { bgcolor: ... }
                        // so we merge it into each sticky cell too.
                        const rowBg = getRowColor(i);

                        return (
                          <TableRow key={r.code} sx={rowBg}>
                            {/* -------- sticky Resource cell -------- */}
                            <TableCell
                              className="text-[12px]"
                              sx={{
                                ...(rowBg as any),
                                position: "sticky",
                                left: 0,
                                zIndex: 2,
                                width: RESOURCE_COL_W,
                                minWidth: RESOURCE_COL_W,
                                maxWidth: RESOURCE_COL_W,
                                
                              }}
                            >
                              <span className="font-medium text-[12px] truncate block">
                                {r.name}
                              </span>
                            </TableCell>

                            {/* -------- sticky Type cell -------- */}
                            <TableCell
                              sx={{
                                ...(rowBg as any),
                                position: "sticky",
                                left: RESOURCE_COL_W,
                                zIndex: 2,
                                width: TYPE_COL_W,
                                minWidth: TYPE_COL_W,
                                maxWidth: TYPE_COL_W,
                                
                              }}
                            >
                              <Chip
                                size="small"
                                label={r.type}
                                color={TYPE_COLOR[r.type] ?? "default"}
                                className="!text-[9px] !h-[18px]"
                              />
                            </TableCell>

                            {/* -------- action cells (compact) -------- */}
                            {actionColumns.map((col) => {
                              const action = r.actions.find(
                                (x) => x.code === col.code
                              );
                              if (!action) {
                                return (
                                  <TableCell
                                    key={col.code}
                                    align="center"
                                    className="text-gray-300"
                                    sx={{
                                      width: ACTION_COL_W,
                                      minWidth: ACTION_COL_W,
                                      maxWidth: ACTION_COL_W,
                                    }}
                                  >
                                    -
                                  </TableCell>
                                );
                              }
                              const k = keyOf(g.module, r.code, action.code);
                              return (
                                <TableCell
                                  key={col.code}
                                  align="center"
                                  sx={{
                                    width: ACTION_COL_W,
                                    minWidth: ACTION_COL_W,
                                    maxWidth: ACTION_COL_W,
                                  }}
                                >
                                  <Checkbox
                                    size="small"
                                    checked={selected.has(k)}
                                    disabled={readOnly}
                                    onChange={() => toggle(k)}
                                    className="text-gray-800"
                                    sx={{ p: 0.5 }}
                                  />
                                </TableCell>
                              );
                            })}

                            {/* -------- All button -------- */}
                            <TableCell
                              align="right"
                              sx={{ width: 72, minWidth: 72}}
                            >
                              <Button
                                size="small"
                                disabled={readOnly || rowKeys.length === 0}
                                onClick={() => toggleResource(g, r)}
                                className={`${
                                  rowAllOn ? "!text-error" : "!text-blue-700"
                                }`}
                                sx={{ minWidth: 0, px: 1, py: 0, fontSize: 11 }}
                              >
                                {rowAllOn ? "Clear" : "Select"}
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </Collapse>
            </div>
          );
        })}
      </div>
    </div>
  );
}