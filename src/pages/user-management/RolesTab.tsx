import { useState } from "react";
import {
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  ContentCopy as CloneIcon,
  Close,
  Delete as DeleteIcon,
  Edit,
  LockOutlined,
} from "@mui/icons-material";
import {
  accessService,
  accessErrorMessage,
  isReservedName,
  type AccessRole,
} from "../../services/modules/access";
import { useUI } from "../../context/Snackbar";
import { getRowColor } from "../const";

const RESETTABLE = new Set(["HR", "MANAGER", "ESS"]);

export function RolesTab({
  roles,
  loading,
  onReload,
  onSelect,
  onChanged,
}: {
  roles: AccessRole[];
  loading: boolean;
  onReload: () => Promise<void>;
  onSelect: (r: AccessRole) => void;
  onChanged: () => Promise<void>;
}) {
  const { showSnackbar, showConfirmDialog } = useUI();

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    label: "",
    description: "",
    copyFromRoleId: "",
  });

  const resetForm = () =>
    setForm({ label: "", description: "", copyFromRoleId: "" });

  const create = async () => {
    const label = form.label.trim();
    if (!label) {
      showSnackbar("Label is required", "warning");
      return;
    }
    if (isReservedName(label)) {
      showSnackbar("Reserved role name", "error");
      return;
    }
    setBusy(true);
    try {
      await accessService.createRole({
        label,
        description: form.description || undefined,
        status: "ACTIVE",
        copyFromRoleId: form.copyFromRoleId || undefined,
      });
      showSnackbar("Role created", "success");
      setOpen(false);
      resetForm();
      await onChanged();
    } catch (e: any) {
      showSnackbar(accessErrorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const clone = async (r: AccessRole) => {
    setBusy(true);
    try {
      await accessService.cloneRole(r.id, { label: `${r.label} Copy` });
      showSnackbar("Role cloned", "success");
      await onChanged();
    } catch (e: any) {
      showSnackbar(accessErrorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const reset = (r: AccessRole) => {
    if (!RESETTABLE.has(r.name)) {
      showSnackbar("Reset is only for HR, MANAGER, ESS", "warning");
      return;
    }
    showConfirmDialog({
      title: "Reset rights",
      message: `Restore "${r.name}" to shipped default rights?`,
      confirmText: "Reset",
      cancelText: "Cancel",
      onConfirm: async () => {
        setBusy(true);
        try {
          await accessService.resetRights(r.id);
          showSnackbar("Rights reset to defaults", "success");
          await onChanged();
        } catch (e: any) {
          showSnackbar(accessErrorMessage(e), "error");
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const remove = (r: AccessRole) => {
    if (r.system) {
      showSnackbar("Fixed roles cannot be deleted", "warning");
      return;
    }
    if (r.users > 0) {
      showSnackbar(`${r.users} user(s) still hold this role`, "warning");
      return;
    }
    showConfirmDialog({
      title: "Delete role",
      message: `Delete "${r.label}"? This cannot be undone.`,
      confirmText: "Delete",
      cancelText: "Cancel",
      onConfirm: async () => {
        setBusy(true);
        try {
          await accessService.deleteRole(r.id);
          showSnackbar("Role deleted", "success");
          await onChanged();
        } catch (e: any) {
          showSnackbar(accessErrorMessage(e), "error");
        } finally {
          setBusy(false);
        }
      },
    });
  };

  return (
    <div className="border border-gray-200">
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200">
        <Typography>Roles</Typography>
        <div className="flex gap-2">
          <Button
            size="small"
            variant="outlined"
            onClick={onReload}
            disabled={loading || busy}
            // className="!text-gray-800 !border-gray-200"
          >
            Refresh
          </Button>
          <Button
            size="small"
            variant="contained"
            className="!bg-primary"
            onClick={() => setOpen(true)}
            disabled={busy}
          >
            + New Role
          </Button>
        </div>
      </div>

     <TableContainer>
       <Table stickyHeader>
        <TableHead>
          <TableRow className="bg-gray-50">
            <TableCell className="!font-bold">S No</TableCell>
            <TableCell className="!font-bold">Name</TableCell>
            <TableCell className="!font-bold">Label</TableCell>
            <TableCell className="!font-bold">Description</TableCell>
            <TableCell className="!font-bold">Status</TableCell>
            <TableCell className="!font-bold">Users</TableCell>
            <TableCell className="!font-bold">Rights</TableCell>
            <TableCell className="!font-bold" align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {loading && (
            <TableRow>
              <TableCell colSpan={7} align="center" className="py-8">
                <CircularProgress size={24} />
              </TableCell>
            </TableRow>
          )}
          {!loading &&
            roles.map((r, i) => (
              <TableRow key={r.id} sx={getRowColor(i)}>
                <TableCell>{i+1}</TableCell>
                <TableCell>
                  <span className="font-semibold">{r.name}</span>
                  {r.system && (
                    <LockOutlined
                      className="!w-4 text-red-600 !ml-2"
                    />
                  )}
                </TableCell>
                <TableCell>{r.label}</TableCell>
                <TableCell className="text-gray-500">
                  {r.description ?? "—"}
                </TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    label={r.status}
                    color={r.status === "ACTIVE" ? "success" : "default"}
                    className="!h-5 !text-[10px]"
                  />
                </TableCell>
                <TableCell>{r.users}</TableCell>
                <TableCell>
                  <Chip size="small" label={`${r.rights ?? 0} rights`} color="info" className="!h-5 !text-[10px]"/>
                </TableCell>
                <TableCell align="right">
                  <IconButton onClick={() => onSelect(r)} title="Edit Rights">
                    <Edit className="text-blue-500 !w-3" />
                  </IconButton>
                  <IconButton
                    size="small"
                    onClick={() => clone(r)}
                    disabled={busy}
                    title="Clone role"
                  >
                    <CloneIcon className="!w-3 text-green-700" />
                  </IconButton>
                  <Tooltip title={
                    RESETTABLE.has(r.name)
                      ? "Reset to shipped rights"
                      : "Reset is only for HR, MANAGER, ESS"
                  }>
                    <span>
                      <IconButton
                        size="small"
                        color="warning"
                        disabled={busy || !RESETTABLE.has(r.name)}
                        onClick={() => reset(r)}
                      >
                        ↺
                      </IconButton>
                    </span>
                  </Tooltip>  
                  <Tooltip title={
                    r.system
                      ? "Fixed roles cannot be deleted"
                      : r.users > 0
                        ? `${r.users} user(s) still hold this role`
                        : "Delete role"
                  }>
                    <span>
                      <IconButton
                        size="small"
                        color="error"
                        disabled={busy || r.system || r.users > 0}
                        onClick={() => remove(r)}
                      >
                        <DeleteIcon className="!w-3.5 !text-error" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
        </TableBody>
      </Table>

     </TableContainer>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle className="flex items-center justify-between !border-b border-gray-200 !p-2">
          <div className="ml-4">Create Role</div>
          <IconButton onClick={() => setOpen(false)}>
            <Close className="!w-4 text-gray-800" />
          </IconButton>
        </DialogTitle>
        <DialogContent className="space-y-5 !p-4 !pt-6">
          <TextField
            label="Label"
            fullWidth
            value={form.label}
            onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
            helperText="Becomes ROLE_NAME in tokens (uppercased, spaces → underscores)"
          />
          <TextField
            label="Description"
            fullWidth
            multiline
            rows={3}
            value={form.description}
            onChange={(e) =>
              setForm((f) => ({ ...f, description: e.target.value }))
            }
          />
          <FormControl fullWidth>
            <InputLabel>Copy rights from (optional)</InputLabel>
            <Select
              value={form.copyFromRoleId}
              label="Copy rights from (optional)"
              onChange={(e) =>
                setForm((f) => ({ ...f, copyFromRoleId: e.target.value }))
              }
            >
              <MenuItem value="">None</MenuItem>
              {roles
                .filter((r) => r.name !== "ADMIN")
                .map((r) => (
                  <MenuItem key={r.id} value={r.id}>
                    {r.name} — {r.label}
                  </MenuItem>
                ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions className="!border-t !border-gray-200 !p-4">
          <Button onClick={() => setOpen(false)} disabled={busy} variant="outlined" className="!text-gray-800 !border-gray-200">
            Cancel
          </Button>
          <Button
            variant="contained"
            className="!bg-primary"
            onClick={create}
            disabled={busy}
          >
            {busy ? <CircularProgress size={18} /> : "Create"}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}