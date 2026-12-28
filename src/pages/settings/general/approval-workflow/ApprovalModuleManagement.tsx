import { useEffect, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
} from "@mui/material";
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Refresh as RefreshIcon,
} from "@mui/icons-material";
import {
  approvalWorkflowService,
  type ApprovalModule,
} from "../../../../services/modules/approvalWorkflow";
import { useUI } from "../../../../context/Snackbar";
import { Toolbar, cardClass, dialogSlotProps, mutedClass } from "./approvalUi";
import { getRowColor } from "../../../const";
import { formatDateTime } from "../../../../utils/dateFormatter";

const getErrorMessage = (error: unknown, fallback: string) => {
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

interface FormState {
  id?: string;
  moduleName: string;
  description: string;
  tableNames: string;
  active: boolean;
}

const EMPTY_FORM: FormState = {
  moduleName: "",
  description: "",
  tableNames: "",
  active: true,
};

export default function ApprovalModuleManagement() {
  const { showSnackbar,showSpinner,hideSpinner,showConfirmDialog } = useUI();
  const [saving, setSaving] = useState(false);
  const [modules, setModules] = useState<ApprovalModule[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  // Debounce search input to avoid firing a request on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const loadModules = async () => {
    showSpinner();
    try {
      const res = await approvalWorkflowService.getModules({
        search: debouncedSearch || undefined,
        size: 100,
      });
      setModules(res.data.content);
    } catch (error) {
      showSnackbar(getErrorMessage(error, "Failed to load modules."), "error");
    } finally {
      hideSpinner();
    }
  };

  useEffect(() => {
    void loadModules();
     
  }, [debouncedSearch]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const openEdit = (m: ApprovalModule) => {
    setForm({
      id: m.id,
      moduleName: m.moduleName,
      description: m.description,
      tableNames: m.tableNames,
      active: m.active,
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    if (saving) return;
    setDialogOpen(false);
  };

  const handleSave = async () => {
    if (!form.moduleName.trim()) {
      showSnackbar("Module name is required.", "warning");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        moduleName: form.moduleName.trim(),
        description: form.description.trim(),
        tableNames: form.tableNames.trim(),
        active: form.active,
      };

      if (form.id) {
        await approvalWorkflowService.updateModule(form.id, payload);
        showSnackbar("Module updated.", "success");
      } else {
        await approvalWorkflowService.createModule(payload);
        showSnackbar("Module created.", "success");
      }
      setDialogOpen(false);
      await loadModules();
    } catch (error) {
      showSnackbar(getErrorMessage(error, "Failed to save module."), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (m: ApprovalModule) => {
    showConfirmDialog({
      title: "Delete Module",
      message: `Are you sure you want to delete ${m.moduleName}?`,
      confirmText: "Delete",
      cancelText: "Cancel",
      onConfirm: async () => {
        showSpinner();
        try {
          await approvalWorkflowService.deleteModule(m.id);
          showSnackbar("Module deleted.", "success");
          await loadModules();
        } catch (error) {
          showSnackbar(getErrorMessage(error, "Failed to delete module."), "error");
        } finally {
          hideSpinner();
        }
      },
    });
  };

  const handleToggle = async (m: ApprovalModule) => {
    try {
      await approvalWorkflowService.toggleModuleActive(m.id);
      showSnackbar(
        `Module ${m.active ? "deactivated" : "activated"}.`,
        "success"
      );
      await loadModules();
    } catch (error) {
      showSnackbar(getErrorMessage(error, "Failed to toggle module."), "error");
    }
  };

  return (
    <div className="space-y-2">
      <Toolbar hint="A module is an area of the system, such as Employee or Leave. Link its database tables so approvals can apply to it.">
        <div className="flex items-center gap-2">
          <TextField
          size="small"
          placeholder="Search modules"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Button
          size="small"
          variant="contained"
          disableElevation
          className="!bg-primary !text-white !whitespace-nowrap !px-8"
          startIcon={<AddIcon />}
          onClick={openCreate}
        >
          New module
        </Button>
        <Tooltip title="Refresh">
          <IconButton size="small" aria-label="Refresh" onClick={loadModules} sx={{ color: "inherit" }}>
            <RefreshIcon fontSize="small" className="!w-4"/>
          </IconButton>
        </Tooltip>
        </div>
      </Toolbar>

      <TableContainer className={`${cardClass} max-h-[calc(100vh-320px)]`}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell>S No</TableCell>
              <TableCell>Module</TableCell>
              <TableCell>Database tables</TableCell>
              <TableCell width={80}>Active</TableCell>
              <TableCell width={96} align="right">
                Actions
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {modules.map((m, idx) => (
              <TableRow key={m.id} sx={getRowColor(idx)}>
                <TableCell>{idx + 1}</TableCell>
                <TableCell title={m.updatedAt ? `Updated ${formatDateTime(m.updatedAt)}` : undefined}>
                  <span className="font-medium">{m.moduleName}</span>
                  {m.description && (
                    <span className={`block text-[11px] ${mutedClass}`}>{m.description}</span>
                  )}
                </TableCell>
                <TableCell>
                  {m.tableNames?.trim() ? (
                    m.tableNames
                  ) : (
                    <span className="text-amber-600">None linked</span>
                  )}
                </TableCell>
                <TableCell>
                  <Switch
                    size="small"
                    checked={m.active}
                    onChange={() => handleToggle(m)}
                    color="success"
                    slotProps={{ input: { "aria-label": `${m.moduleName} active` } }}
                  />
                </TableCell>
                <TableCell align="right" className="whitespace-nowrap">
                  <IconButton size="small" aria-label={`Edit ${m.moduleName}`} onClick={() => openEdit(m)}>
                    <EditIcon className="text-blue-500 !w-3.5" />
                  </IconButton>
                  <IconButton size="small" color="error" aria-label={`Delete ${m.moduleName}`} onClick={() => handleDelete(m)}>
                    <DeleteIcon className="!w-4"/>
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
            {modules.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} align="center" sx={{ py: 4 }}>
                  No modules found. Create your first module to begin.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onClose={closeDialog} fullWidth maxWidth="sm" slotProps={dialogSlotProps}>
        <DialogTitle className="!border-b !border-gray-200 !p-4">
          {form.id ? "Edit module" : "New module"}
        </DialogTitle>
        <DialogContent>
          <div className="space-y-6 pt-6">
            <TextField
              label="Module name"
              required
              fullWidth
              value={form.moduleName}
              onChange={(e) => setForm({ ...form, moduleName: e.target.value })}
            />
            <TextField
              label="Database tables"
              fullWidth
              placeholder="e.g. users, orders, invoices"
              helperText="Separate names with commas. Approvals cannot be turned on without at least one."
              value={form.tableNames}
              onChange={(e) => setForm({ ...form, tableNames: e.target.value })}
            />
            <TextField
              label="Description"
              fullWidth
              multiline
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <FormControlLabel
              control={
                <Switch
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  color="success"
                />
              }
              label={form.active ? "Active" : "Inactive"}
            />
          </div>
        </DialogContent>
        <DialogActions className="!border-t !border-gray-200">
          <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200" onClick={closeDialog} disabled={saving}>
            Cancel
          </Button>
          <Button
            size="small"
            variant="contained"
            disableElevation
            className="!bg-primary !text-white"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save"}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
