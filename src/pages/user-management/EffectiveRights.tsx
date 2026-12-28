import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Collapse,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Edit as EditIcon,
  Save as SaveIcon,
  Cancel as CancelIcon,
  Refresh as RefreshIcon,
  ExpandLess,
  ExpandMore,
} from "@mui/icons-material";
import { useUI } from "../../context/Snackbar";
import {
  roleAdminService,
  type UserRoleGrantRecord,
} from "../../services/modules/roleAdmin";
import {
  accessService,
  accessErrorMessage,
  rightsKey,
  type AccessGrant,
  type AccessModuleGroup,
  type AccessRole,
  type ResourceType,
} from "../../services/modules/access";
import { normalizeTree } from "../../utils/normalizeResources";
import type { SelectedUser } from "./RoleAdminPage";
import { getRowColor } from "../const";

type ActionMap = Map<string, Set<string>>; // resourceCode -> Set<action>

const FULL_ACCESS_ROLES = new Set(["ADMIN", "SUPER_USER"]);
const EDITABLE_FIXED = new Set(["HR", "MANAGER", "ESS"]); // reset-able fixed roles

const TYPE_COLOR: Record<
  ResourceType,
  "primary" | "secondary" | "success" | "warning" | "error"
> = {
  TRANSACTION: "primary",
  MASTER: "secondary",
  REPORT: "success",
  DASHBOARD: "warning",
  PRIVILEGE: "error",
};

function actionColor(a: string) {
  if (["DELETE", "REJECT", "CANCEL", "UNLOCK"].includes(a))
    return "error" as const;
  if (["EDIT", "LOCK"].includes(a)) return "warning" as const;
  if (["APPROVE", "PROCESS", "NEW", "RUN"].includes(a))
    return "success" as const;
  if (["UPLOAD"].includes(a)) return "secondary" as const;
  if (["PRINT"].includes(a)) return "info" as const;
  return "info" as const;
}

const RES_W = 200;
const TYPE_W = 130;

export function EffectiveRights({ user }: { user: SelectedUser }) {
  const { showSnackbar } = useUI();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tree, setTree] = useState<AccessModuleGroup[]>([]);
  const [allowed, setAllowed] = useState<ActionMap>(new Map());
  const [roleNames, setRoleNames] = useState<string[]>([]);
  const [isFull, setIsFull] = useState(false);

  const [allRoles, setAllRoles] = useState<AccessRole[]>([]);
  const [targetRoleId, setTargetRoleId] = useState<string>("");
  const [roleGrid, setRoleGrid] = useState<ActionMap>(new Map());
  const [roleGridInitial, setRoleGridInitial] = useState<ActionMap>(new Map());

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");

  /* ---- module expand/collapse state (new) ---- */
  const [open, setOpen] = useState<Record<string, boolean>>({});

  /* --------------------------------------------------------- */
  /* 1. Load user's effective rights (union across roles)      */
  /* --------------------------------------------------------- */
  const loadEffective = async () => {
    setLoading(true);
    setError(null);
    try {
      const grantsRes: any = await roleAdminService.getUserRoleGrants(user.id);
      const grants: UserRoleGrantRecord[] = Array.isArray(grantsRes?.data)
        ? grantsRes.data
        : Array.isArray(grantsRes?.data?.data)
        ? grantsRes.data.data
        : [];
      const names = [...new Set(grants.map((g) => g.roleName))];
      setRoleNames(names);

      const full = names.some((n) => FULL_ACCESS_ROLES.has(n));
      setIsFull(full);

      const baseRes: any = await accessService.getResources();
      const baseTree = normalizeTree(baseRes?.data);
      setTree(baseTree);

      /* open the first module by default (like RoleRightsGrid) */
      const initOpen: Record<string, boolean> = {};
      baseTree.forEach((g, i) => {
        initOpen[g.module] = i === 0;
      });
      setOpen(initOpen);

      if (full) {
        const map: ActionMap = new Map();
        baseTree.forEach((g) =>
          g.resources.forEach((r) => {
            map.set(rightsKey(r.code), new Set(r.actions.map((a) => a.code)));
          })
        );
        setAllowed(map);
        return;
      }

      const rolesRes: any = await accessService.listRoles();
      const roles: AccessRole[] = Array.isArray(rolesRes?.data)
        ? rolesRes.data
        : [];
      setAllRoles(roles);

      const roleIds = names
        .map((n) => roles.find((r) => r.name === n)?.id)
        .filter(Boolean) as string[];

      const union: ActionMap = new Map();
      await Promise.all(
        roleIds.map(async (rid) => {
          const res: any = await accessService.getResources({ roleId: rid });
          const groups = normalizeTree(res?.data);
          groups.forEach((g) =>
            g.resources.forEach((r) => {
              r.actions.forEach((a) => {
                if (!a.granted) return;
                const key = rightsKey(r.code);
                if (!union.has(key)) union.set(key, new Set());
                union.get(key)!.add(a.code);
              });
            })
          );
        })
      );
      setAllowed(union);

      const editable = roles.find(
        (r) =>
          names.includes(r.name) &&
          r.name !== "ADMIN" &&
          r.name !== "SUPER_USER"
      );
      if (editable) {
        setTargetRoleId(editable.id);
      }
    } catch (e: any) {
      const msg = accessErrorMessage(e);
      setError(msg);
      showSnackbar(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEffective();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  /* --------------------------------------------------------- */
  /* 2. When a target role is selected, load its rights grid   */
  /* --------------------------------------------------------- */
  useEffect(() => {
    if (!targetRoleId) {
      setRoleGrid(new Map());
      setRoleGridInitial(new Map());
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res: any = await accessService.getResources({
          roleId: targetRoleId,
        });
        const groups = normalizeTree(res?.data);
        const map: ActionMap = new Map();
        groups.forEach((g) =>
          g.resources.forEach((r) => {
            r.actions.forEach((a) => {
              if (!a.granted) return;
              const key = rightsKey(r.code);
              if (!map.has(key)) map.set(key, new Set());
              map.get(key)!.add(a.code);
            });
          })
        );
        if (!cancelled) {
          setRoleGrid(new Map(map));
          setRoleGridInitial(new Map(map));
        }
      } catch (e: any) {
        if (!cancelled)
          showSnackbar(accessErrorMessage(e), "error");
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetRoleId]);

  /* --------------------------------------------------------- */
  /* derived                                                   */
  /* --------------------------------------------------------- */
  const totalResources = useMemo(
    () => tree.reduce((acc, g) => acc + g.resources.length, 0),
    [tree]
  );
  const grantedResources = useMemo(() => {
    let n = 0;
    allowed.forEach((s) => {
      if (s.size) n++;
    });
    return n;
  }, [allowed]);

  const targetRole = useMemo(
    () => allRoles.find((r) => r.id === targetRoleId) ?? null,
    [allRoles, targetRoleId]
  );

  const editableRoles = useMemo(
    () =>
      allRoles.filter(
        (r) =>
          roleNames.includes(r.name) &&
          r.name !== "ADMIN" &&
          r.name !== "SUPER_USER"
      ),
    [allRoles, roleNames]
  );

  const canEdit = !isFull && !!targetRole && editing && !saving;

  const dirtyRole = useMemo(() => {
    if (roleGrid.size !== roleGridInitial.size) return true;
    for (const [k, v] of roleGrid) {
      const iv = roleGridInitial.get(k);
      if (!iv || iv.size !== v.size) return true;
      for (const a of v) if (!iv.has(a)) return true;
    }
    return false;
  }, [roleGrid, roleGridInitial]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tree
      .map((g) => ({
        module: g.module,
        resources: g.resources.filter((r) => {
          if (!q) return true;
          return (
            r.name.toLowerCase().includes(q) ||
            r.code.toLowerCase().includes(q) ||
            g.module.toLowerCase().includes(q)
          );
        }),
      }))
      .filter((g) => g.resources.length > 0);
  }, [tree, query]);

  /* --------------------------------------------------------- */
  /* toggle (only mutates the target role's grid)              */
  /* --------------------------------------------------------- */
  const toggleAction = (resourceCode: string, action: string) => {
    if (!canEdit) return;
    setRoleGrid((prev) => {
      const next = new Map(prev);
      const set = new Set(next.get(resourceCode) ?? []);
      set.has(action) ? set.delete(action) : set.add(action);
      if (set.size) next.set(resourceCode, set);
      else next.delete(resourceCode);
      return next;
    });
  };

  /* --------------------------------------------------------- */
  /* save → PUT /admin/access/roles/{targetRoleId}/rights      */
  /* --------------------------------------------------------- */
  const save = async () => {
    if (!targetRole) {
      showSnackbar("Select a role to update", "warning");
      return;
    }
    if (!EDITABLE_FIXED.has(targetRole.name) && targetRole.system) {
      showSnackbar(`Fixed role ${targetRole.name} cannot be edited`, "warning");
      return;
    }
    setSaving(true);
    try {
      const grants: AccessGrant[] = [];
      roleGrid.forEach((set, resource) => {
        set.forEach((action) => grants.push({ resource, action }));
      });
      await accessService.saveRights(targetRole.id, grants);
      setRoleGridInitial(new Map(roleGrid));
      setEditing(false);
      showSnackbar(
        `Role ${targetRole.name} rights updated — applies to all users with this role`,
        "success"
      );
      await loadEffective();
    } catch (e: any) {
      showSnackbar(accessErrorMessage(e), "error");
    } finally {
      setSaving(false);
    }
  };

  const cancel = () => {
    setRoleGrid(new Map(roleGridInitial));
    setEditing(false);
  };

  /* --------------------------------------------------------- */
  /* render states                                             */
  /* --------------------------------------------------------- */
  if (loading) {
    return (
      <div className="p-8 text-center border border-gray-200">
        <CircularProgress size={26} />
        <Typography variant="body2" className="text-gray-500 mt-2">
          Computing effective rights for {user.name}…
        </Typography>
      </div>
    );
  }
  if (error) {
    return (
      <div className="p-4 border border-gray-200">
        <Alert severity="error">{error}</Alert>
      </div>
    );
  }
  if (tree.length === 0) {
    return (
      <div className="p-8 text-center text-gray-500 border border-gray-200">
        No resources returned by the server.
      </div>
    );
  }

  return (
    <div className="space-y-3 !mb-3">
      {/* ---------------- Header card ---------------- */}
      <div className="border border-gray-200 !rounded-none">
        <div className="p-4 flex items-start justify-between gap-3 flex-wrap">
          <div>
            <Typography className="font-semibold">
              Effective rights - {user.name}
            </Typography>
            <Typography variant="caption" className="text-gray-500">
              {user.emailAddress ? `${user.emailAddress} · ` : ""}
              Roles:{" "}
              {roleNames.length
                ? roleNames.map((r) => (
                    <Chip
                      key={r}
                      label={r}
                      size="small"
                      sx={{ mr: 0.5, ml: 0.5 }}
                      color={FULL_ACCESS_ROLES.has(r) ? "error" : "primary"}
                      className="!h-5"
                    />
                  ))
                : "none"}
            </Typography>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {isFull && <Chip label="Full access" size="small" color="error" />}
            <Chip
              label={`${grantedResources} / ${totalResources} resources`}
              size="small"
              variant="outlined"
              className="!text-gray-800"
            />
            {!isFull && (
              editing ? (
                <>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<CancelIcon fontSize="small" className="!w-4"/>}
                    onClick={cancel}
                    disabled={saving}
                    color="error"
                  >
                    Cancel
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    className="!bg-primary"
                    startIcon={
                      saving ? (
                        <CircularProgress size={14} />
                      ) : (
                        <SaveIcon fontSize="small"  className="!w-3"/>
                      )
                    }
                    onClick={save}
                    disabled={saving || !dirtyRole || !targetRole}
                  >
                    Save
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<RefreshIcon fontSize="small" className="!w-4"/>}
                    onClick={loadEffective}
                  >
                    Reload
                  </Button>
                  <Tooltip
                    title={
                      editableRoles.length === 0
                        ? "No editable role to modify (ADMIN/SUPER_USER are locked)"
                        : "Edit the rights of the selected role — affects ALL users with that role"
                    }
                  >
                    <span>
                      <Button
                        size="small"
                        variant="contained"
                        className="!bg-primary"
                        startIcon={<EditIcon fontSize="small" className="!w-3"/>}
                        onClick={() => setEditing(true)}
                        disabled={editableRoles.length === 0}
                      >
                        Edit
                      </Button>
                    </span>
                  </Tooltip>
                </>
              )
            )}
          </div>
        </div>

        {editableRoles.length > 0 && (
          <div className="px-4 pb-3 flex items-center gap-2 flex-wrap">
            <FormControl size="small" sx={{ minWidth: 260 }}>
              <InputLabel>Editing role</InputLabel>
              <Select
                value={targetRoleId}
                label="Editing role"
                onChange={(e) => {
                  setTargetRoleId(e.target.value);
                  setEditing(false);
                }}
                disabled={saving || editing}
              >
                {editableRoles.map((r) => (
                  <MenuItem key={r.id} value={r.id}>
                    {r.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {targetRole && (
              <Alert severity="warning" className="!py-1 !text-[11px] flex-1">
                Saving will update the <b>{targetRole.name}</b> role's rights for{" "}
                <b>every user</b> that holds it, not just {user.name}. 
                There is no per-user override endpoint.
              </Alert>
            )}
          </div>
        )}

        {isFull && (
          <div className="px-4 pb-3">
            <Alert severity="info" className="!py-1 !text-[11px]">
              {user.name} has an ADMIN/SUPER_USER role — all rights are granted
              and cannot be edited here.
            </Alert>
          </div>
        )}
      </div>

      {/* ---------------- Search ---------------- */}
      <div className="flex items-center gap-2 flex-wrap">
        <input
          className="border border-gray-200 bg-white rounded px-2 py-1 text-[12px] w-64"
          placeholder="Search module / resource…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <span className="text-[11px] text-gray-500">
          {filtered.length} module(s)
        </span>
      </div>

      {/* ---------------- Table ---------------- */}
      <div className="border border-gray-200">
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow className="bg-gray-50">
              <TableCell
                sx={{
                  fontWeight: 600,
                  width: RES_W,
                  minWidth: RES_W,
                  position: "sticky",
                  left: 0,
                  zIndex: 3,
                  p: 0.5,
                }}
                className="bg-gray-50"
              >
                Resource
              </TableCell>
              <TableCell
                sx={{
                  fontWeight: 600,
                  width: TYPE_W,
                  minWidth: TYPE_W,
                  position: "sticky",
                  left: RES_W,
                  zIndex: 3,
                  p: 0.5,
                }}
                className="bg-gray-50"
              >
                Type
              </TableCell>
              <TableCell sx={{ fontWeight: 600, p: 0.5 }} className="bg-gray-50">
                {editing && targetRole
                  ? `Actions (editing role: ${targetRole.name})`
                  : "Allowed actions"}
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} align="center" className="py-8 text-gray-500">
                  No resources match the search.
                </TableCell>
              </TableRow>
            )}
            {filtered.map((g) => (
              <ModuleGroup
                key={g.module}
                group={g}
                allowed={allowed}
                roleGrid={roleGrid}
                editing={editing}
                canEdit={canEdit}
                onToggle={toggleAction}
                isOpen={open[g.module] ?? false}
                onToggleOpen={() =>
                  setOpen((o) => ({ ...o, [g.module]: !o[g.module] }))
                }
              />
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

/* ================================================================== */
/* Module group renderer (now collapsible)                            */
/* ================================================================== */

function ModuleGroup({
  group,
  allowed,
  roleGrid,
  editing,
  canEdit,
  onToggle,
  isOpen,
  onToggleOpen,
}: {
  group: AccessModuleGroup;
  allowed: ActionMap;
  roleGrid: ActionMap;
  editing: boolean;
  canEdit: boolean;
  onToggle: (resourceCode: string, action: string) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
}) {
  return (
    <>
      {/* ---------- module header row (clickable) ---------- */}
      <TableRow
        className="bg-gray-200"
        onClick={onToggleOpen}
        sx={{ cursor: "pointer" }}
      >
        <TableCell colSpan={3} sx={{ py: 0.5 }}>
          <div className="flex items-center gap-1">
            {isOpen ? <ExpandLess /> : <ExpandMore />}
            <Typography variant="body2">
              {group.module}
              <span className="text-[11px] text-gray-500 ml-2">
                ({group.resources.length})
              </span>
            </Typography>
          </div>
        </TableCell>
      </TableRow>

      {/* ---------- collapsible resource rows ---------- */}
      <TableRow>
        <TableCell colSpan={3} sx={{ p: 0 }}>
          <Collapse in={isOpen}>
            <Table size="small">
              <TableBody>
                {group.resources.map((r, i) => {
                  const key = rightsKey(r.code);
                  const effective = allowed.get(key);
                  const roleSet = roleGrid.get(key);

                  const codesToShow = editing
                    ? r.actions.map((a) => a.code)
                    : [...(effective ?? new Set<string>())];

                  return (
                    <TableRow key={key} sx={getRowColor(i)}>
                      <TableCell
                        sx={{
                          position: "sticky",
                          left: 0,
                          zIndex: 2,
                          width: RES_W,
                          minWidth: RES_W,
                          maxWidth: RES_W,
                          p: 0.5,
                        }}
                        className="text-[12px]"
                      >
                        <span className="font-medium truncate block">
                          {r.name}
                        </span>
                      </TableCell>

                      <TableCell
                        sx={{
                          position: "sticky",
                          left: RES_W,
                          zIndex: 2,
                          width: TYPE_W,
                          minWidth: TYPE_W,
                          maxWidth: TYPE_W,
                          p: 0.5,
                        }}
                      >
                        <Chip
                          size="small"
                          label={r.type}
                          color={TYPE_COLOR[r.type] ?? "primary"}
                          className="!h-5 !text-[10px]"
                        />
                      </TableCell>

                      <TableCell sx={{ p: 0.5 }}>
                        {codesToShow.length === 0 ? (
                          <span className="text-gray-400 text-[11px]">
                            No access
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {codesToShow.map((code) => {
                              const actionMeta = r.actions.find(
                                (a) => a.code === code
                              );
                              const label = actionMeta?.label ?? code;

                              if (editing) {
                                const granted = roleSet?.has(code) ?? false;
                                const disabled = !canEdit;
                                return (
                                  <Tooltip
                                    key={code}
                                    title={
                                      granted
                                        ? "Click to revoke"
                                        : "Click to grant"
                                    }
                                  >
                                    <span>
                                      <Chip
                                        label={label}
                                        size="small"
                                        clickable={!disabled}
                                        disabled={disabled}
                                        icon={
                                          <Checkbox
                                            size="small"
                                            checked={granted}
                                            disabled={disabled}
                                            sx={{
                                              p: 0,
                                              ml: 0.5,
                                              "& .MuiSvgIcon-root": {
                                                fontSize: 14,
                                              },
                                            }}
                                          />
                                        }
                                        onClick={() =>
                                          !disabled &&
                                          onToggle(r.code, code)
                                        }
                                        className={`!h-5 !text-[10px] text-gray-800 ${
                                          granted ? "" : "!opacity-50"
                                        }`}
                                        color={
                                          granted ? actionColor(code) : "default"
                                        }
                                        variant={granted ? "filled" : "outlined"}
                                      />
                                    </span>
                                  </Tooltip>
                                );
                              }

                              return (
                                <Chip
                                  key={code}
                                  label={label}
                                  size="small"
                                  disabled
                                  className="!h-5 !text-[10px] !opacity-90"
                                  color={actionColor(code)}
                                />
                              );
                            })}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Collapse>
        </TableCell>
      </TableRow>
    </>
  );
}