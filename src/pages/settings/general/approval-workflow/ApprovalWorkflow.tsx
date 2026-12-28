import { useCallback, useEffect, useRef, useState } from "react";
import {
  Autocomplete,
  Button,
  Checkbox,
  CircularProgress,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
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
  ArrowBack as ArrowBackIcon,
  Delete as DeleteIcon,
  Save as SaveIcon,
  Refresh as RefreshIcon,
  Edit,
  CheckCircle,
  RadioButtonUnchecked,
} from "@mui/icons-material";
import { GlobalPagination } from "../../../../components/GlobalPagination";
import {
  approvalWorkflowService,
  type ApprovalConfiguration,
  type ApprovalConfigurationPayload,
  type ApprovalField,
  type ApprovalModule,
  type ApprovalOperator,
  type ApprovalRule,
  type ApprovalLevel,
  type ApprovalApproverType,
  type DbFields,
} from "../../../../services/modules/approvalWorkflow";
import { useUI } from "../../../../context/Snackbar";
import { getRowColor } from "../../../const";
import { employeeService } from "../../../../services/modules/employees";
import { useAuth } from "../../../../auth/authContext";
import { PERMISSION_FIELDS, type PermissionField } from "./ApprovalMatrixConfig";
import { MATRIX_ACTIONS, getErrorMessage } from "./approvalMatrixShared";
import { Segmented, Toolbar, cardClass, mutedClass } from "./approvalUi";

type ApproverOption = {
  id: string;
  name: string;
  code: string;
  desg: string;
};

type DbFieldOption = DbFields & {
  tableName: string;
  columnName: string;
  dataType: string;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const APPROVER_ROLES = ["ADMIN", "ESS", "HR", "MANAGER"] as const;

const prettify = (col: string) =>
  col
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

const COMPARABLE_TYPES_BLOCKLIST = new Set(["ARRAY", "USER-DEFINED"]);

const dbFieldKey = (f: DbFieldOption) => `${f.tableName}.${f.columnName}`;

/** A numbered step of the workflow editor. */
const Step = ({
  number,
  title,
  hint,
  action,
  children,
}: {
  number: number;
  title: string;
  hint: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <section className={`${cardClass} p-3`}>
    <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
      <div className="flex items-start gap-2">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">
          {number}
        </span>
        <div>
          <h3 className="text-[12px] font-semibold">{title}</h3>
          <p className={`text-[10px] ${mutedClass}`}>{hint}</p>
        </div>
      </div>
      {action}
    </div>
    {children}
  </section>
);

const appliesTo = (configuration: ApprovalConfiguration) => {
  const on = MATRIX_ACTIONS.filter((a) => configuration[a.field]).map((a) => a.label);
  if (on.length === 0) return "—";
  return on.length === MATRIX_ACTIONS.length ? "Every change" : on.join(", ");
};

export default function ApprovalWorkflowConfig() {
  const { showSnackbar, showSpinner, hideSpinner, showConfirmDialog } = useUI();

  const initRanRef = useRef(false);
  const prevModuleIdRef = useRef<string>("");
  const skipNextDetailLoadRef = useRef<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [configurationsLoading, setConfigurationsLoading] = useState(false);
  const [screen, setScreen] = useState<"list" | "form">("list");
  const [configurationsPage, setConfigurationsPage] = useState(0);
  const [configurationsLimit, setConfigurationsLimit] = useState(10);
  // const [evaluating, setEvaluating] = useState(false);

  const [modules, setModules] = useState<ApprovalModule[]>([]);
  const [fields, setFields] = useState<ApprovalField[]>([]);
  const [operators, setOperators] = useState<ApprovalOperator[]>([]);
  const [configurations, setConfigurations] = useState<ApprovalConfiguration[]>([]);
  const [approvers, setApprovers] = useState<ApproverOption[]>([]);

  const [selectedConfigId, setSelectedConfigId] = useState<string>("");
  const [workflowName, setWorkflowName] = useState("");
  const [moduleId, setModuleId] = useState("");
  const [filterModuleId, setFilterModuleId] = useState("");
  // const [priorityWeight, setPriorityWeight] = useState(1);
  const [noRulesRequired, setNoRulesRequired] = useState(false);
  const [active, setActive] = useState(true);
  const [rules, setRules] = useState<ApprovalRule[]>([]);
  const [levels, setLevels] = useState<ApprovalLevel[]>([]);
  const { session } = useAuth();

  // const [evalFieldValues, setEvalFieldValues] = useState<Record<string, string>>({});
  // const [evalResult, setEvalResult] = useState<ApprovalEvaluationResult | null>(null);

  const [dbFields, setDbFields] = useState<DbFieldOption[]>([]);

  // Distinct live values per rule-row index (dynamic value picker)
  const [valueOptionsByRule, setValueOptionsByRule] = useState<
    Record<number, string[]>
  >({});

  const [permissions, setPermissions] = useState<Record<PermissionField, boolean>>({
    create: false, update: false, delete: false, statusChange: false,
  });
  const [endpoints, setEndpoints] = useState("");
  const [baselinePermissions, setBaselinePermissions] = useState(permissions);
  const [baselineEndpoints, setBaselineEndpoints] = useState("");

  const handleResetForm = useCallback(() => {
    setSelectedConfigId("");
    setWorkflowName("");
    setNoRulesRequired(false);
    setActive(true);
    setRules([]);
    setLevels([]);
    setValueOptionsByRule({});

    // matrix reset
    const empty = { create: false, update: false, delete: false, statusChange: false };
    setPermissions(empty);
    setEndpoints("");
    setBaselinePermissions(empty);
    setBaselineEndpoints("");
  }, []);

  const seedApprovalMatrix = (data: ApprovalConfiguration) => {
    const matrix = {
      create: data.approvalMatrix?.create ?? data.create ?? false,
      update: data.approvalMatrix?.update ?? data.update ?? false,
      delete: data.approvalMatrix?.delete ?? data.delete ?? false,
      statusChange: data.approvalMatrix?.statusChange ?? data.statusChange ?? false,
    };
    const matrixEndpoints = data.approvalMatrix?.endpoints ?? data.endpoints ?? "";

    setPermissions(matrix);
    setBaselinePermissions(matrix);
    setEndpoints(matrixEndpoints);
    setBaselineEndpoints(matrixEndpoints);
  };

  const togglePermission = (field: PermissionField) =>
    setPermissions((p) => ({ ...p, [field]: !p[field] }));

  const setAllPermissions = (value: boolean) =>
    setPermissions({ create: value, update: value, delete: value, statusChange: value });

  const permissionsDirty =
    PERMISSION_FIELDS.some((f) => permissions[f] !== baselinePermissions[f]) ||
    endpoints !== baselineEndpoints;

  const paginatedConfigurations = configurations.slice(
    configurationsPage * configurationsLimit,
    (configurationsPage + 1) * configurationsLimit
  );

  useEffect(() => {
    const lastPage = Math.max(0, Math.ceil(configurations.length / configurationsLimit) - 1);
    if (configurationsPage > lastPage) setConfigurationsPage(lastPage);
  }, [configurations.length, configurationsLimit, configurationsPage]);

  // ---- Initial load (modules, operators, employees) ----
  useEffect(() => {
    if (initRanRef.current) return;
    initRanRef.current = true;

    const init = async () => {
      showSpinner();
      try {
        const [modRes, opRes, empRes] = await Promise.all([
          approvalWorkflowService.getModules({ size: 100 }),
          approvalWorkflowService.getOperators({ activeOnly: true }),
          employeeService.getEmployees({ includeActive: true, branch: session?.branchId || undefined,sort: "employeeId,ASC" }),
        ]);
        setModules(modRes.data.content);
        setOperators(opRes.data);

        const employeeList: ApproverOption[] = (
          empRes.data?.content ??
          empRes.data ??
          []
        ).map((e: any) => ({
          id: e.id,
          name: e.employeeName ?? e.name ?? e.fullName ?? "",
          code: e.employeeId ?? e.code ?? "",
          desg: e.designation ?? "",
        }));
        setApprovers(employeeList);
      } catch (error) {
        showSnackbar(getErrorMessage(error, "Failed to load initial data."), "error");
      } finally {
        hideSpinner();
      }
    };
    void init();
  }, [showSnackbar, showSpinner, hideSpinner]);

  // ---- Load fields when module changes ----
  useEffect(() => {
    if (!moduleId) {
      setFields([]);
      return;
    }
    let cancelled = false;
    approvalWorkflowService
      .getFields({ moduleId })
      .then((res) => {
        if (!cancelled) setFields(res.data);
      })
      .catch((err) => {
        if (!cancelled) showSnackbar(getErrorMessage(err, "Failed to load fields."), "error");
      });
    return () => {
      cancelled = true;
    };
  }, [moduleId, showSnackbar]);

  // ---- Load configurations when the module filter changes ----
  useEffect(() => {
    let cancelled = false;
    setConfigurationsLoading(true);
    approvalWorkflowService
      .getConfigurations({ moduleId: filterModuleId || undefined, size: 100 })
      .then((res) => {
        if (cancelled) return;
        setConfigurations(res.data.content);
      })
      .catch((err) => {
        if (!cancelled)
          showSnackbar(getErrorMessage(err, "Failed to load configurations."), "error");
      })
      .finally(() => {
        if (!cancelled) setConfigurationsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filterModuleId, showSnackbar]);

  // ---- Load configuration details when selection changes ----
  useEffect(() => {
    if (!selectedConfigId) return;

    if (skipNextDetailLoadRef.current === selectedConfigId) {
      skipNextDetailLoadRef.current = null;
      return;
    }

    let cancelled = false;
    approvalWorkflowService
      .getConfigurationById(selectedConfigId)
      .then((res) => {
        if (cancelled) return;
        const data = res.data;
        setModuleId(data.moduleId);
        setWorkflowName(data.workflowName);
        // setPriorityWeight(data.priorityWeight ?? 1);
        setNoRulesRequired(data.noRulesRequired);
        setActive(data.active);
        seedApprovalMatrix(data);
        setRules(data.rules || []);
        setLevels(
          (data.levels || []).map((level) => ({
            ...level,
            approverType: level.approverType ?? "user",
            approvers: level.approvers ?? [],
            approverRoles: level.approverRoles ?? [],
          }))
        );
        // setEvalResult(null);
        setValueOptionsByRule({});
      })
      .catch((err) => {
        if (!cancelled)
          showSnackbar(getErrorMessage(err, "Failed to load configuration details."), "error");
      });
    return () => {
      cancelled = true;
    };
  }, [selectedConfigId, showSnackbar]);

  // ---- Load DB fields when module changes (only for "Compare Field" picker) ----
  useEffect(() => {
    if (!moduleId) {
      setDbFields([]);
      return;
    }
    let cancelled = false;
    approvalWorkflowService
      .getDbFieldsByModule(moduleId)
      .then((res) => {
        if (cancelled) return;
        const raw: any[] = res.data ?? [];
        const normalized: DbFieldOption[] = raw
          .filter(
            (f) =>
              f &&
              typeof f.tableName === "string" &&
              typeof f.columnName === "string" &&
              typeof f.dataType === "string" &&
              !COMPARABLE_TYPES_BLOCKLIST.has(f.dataType.toUpperCase())
          )
          .map((f) => ({
            tableName: f.tableName,
            columnName: f.columnName,
            dataType: f.dataType,
          }));
        setDbFields(normalized);
      })
      .catch((err) => {
        if (!cancelled)
          showSnackbar(getErrorMessage(err, "Failed to load DB fields."), "error");
      });
    return () => {
      cancelled = true;
    };
  }, [moduleId, showSnackbar]);

  // ---- Clear builder ONLY when the module actually changes ----
  useEffect(() => {
    if (prevModuleIdRef.current !== moduleId) {
      prevModuleIdRef.current = moduleId;
      // The name is kept: it is often typed before the module is chosen.
      setNoRulesRequired(false);
      setActive(true);
      setRules([]);
      setLevels([]);
      // setEvalResult(null);
      // setEvalFieldValues({});
      setValueOptionsByRule({});
      // Keep selectedConfigId — the configurations effect sets it.
    }
  }, [moduleId]);

  const addRule = () => {
    setRules([...rules, { fieldId: "", operatorId: "", valueType: "static", value: "" }]);
  };

  // Synchronous rule setter — never fires network calls
  const updateRule = (
    index: number,
    field: keyof ApprovalRule,
    value: any
  ) => {
    setRules((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      if (field === "fieldId") {
        next[index].value = "";
      }
      if (field === "valueType") {
        next[index].value = "";
      }
      return next;
    });
  };

  // Dynamic value picker loader — called ONLY when a Field is picked
  const loadRuleValueOptions = async (
    index: number,
    field: ApprovalField | null
  ) => {
    if (!field?.dbVariableName) {
      setValueOptionsByRule((prev) => ({ ...prev, [index]: [] }));
      return;
    }
    try {
      const res = await approvalWorkflowService.getValuesByField(
        field.dbVariableName,
        // moduleId || undefined
      );
      setValueOptionsByRule((prev) => ({ ...prev, [index]: res.data ?? [] }));
    } catch {
      setValueOptionsByRule((prev) => ({ ...prev, [index]: [] }));
    }
  };

  const removeRule = (index: number) => {
    setRules((prev) => prev.filter((_, i) => i !== index));
    setValueOptionsByRule((prev) => {
      const next: Record<number, string[]> = {};
      Object.entries(prev).forEach(([k, v]) => {
        const n = Number(k);
        if (n < index) next[n] = v;
        else if (n > index) next[n - 1] = v;
      });
      return next;
    });
  };

  const addLevel = () => {
    setLevels([
      ...levels,
      {
        levelTitle: `Level ${levels.length + 1} Approval`,
        approvalCondition: "any",
        approverType: "user",
        approvers: [],
        approverRoles: [],
      },
    ]);
  };

  const updateLevel = (index: number, field: keyof ApprovalLevel, value: any) => {
    const updated = [...levels];
    updated[index] = { ...updated[index], [field]: value };
    setLevels(updated);
  };

  const removeLevel = (index: number) => {
    setLevels(levels.filter((_, i) => i !== index));
  };

  const handleApproversChange = (index: number, selectedIds: string[]) => {
    const selectedEmployees = selectedIds.map((id) => {
      const emp = approvers.find((e) => e.id === id);
      return {
        employeeId: id,
        employeeCode: emp?.code || "",
        employeeName: emp?.name || "",
      };
    });
    updateLevel(index, "approvers", selectedEmployees);
  };

  const handleApproverTypeChange = (index: number, approverType: ApprovalApproverType) => {
    const updated = [...levels];
    updated[index] = {
      ...updated[index],
      approverType,
      approvers: [],
      approverRoles: [],
    };
    setLevels(updated);
  };

  // const selectedModuleName = useMemo(
  //   () => modules.find((m) => m.id === moduleId)?.moduleName || "",
  //   [modules, moduleId]
  // );
  const handleSave = async () => {
    // ---- 1. Header validation ----
    if (!moduleId || !workflowName) {
      showSnackbar("Please fill in all required fields.", "warning");
      return;
    }

    // ---- 2. Rule validation ----
    if (!noRulesRequired) {
      const incomplete = rules.find(
        (r) =>
          !r.fieldId ||
          !r.operatorId ||
          (r.valueType === "static" && !String(r.value ?? "").trim())
      );
      if (incomplete) {
        showSnackbar(
          "Complete every rule (field, operator, value) before saving.",
          "warning"
        );
        return;
      }
    }

    // ---- 3. Approval Matrix validation ----
    const anyPermissionOn = PERMISSION_FIELDS.some((f) => permissions[f]);
    if (!anyPermissionOn && !noRulesRequired) {
      showSnackbar(
        "Enable at least one action (Create / Update / Delete / Status change) in the Approval Matrix.",
        "warning"
      );
      return;
    }

    // ---- 4. Level validation ----
    const missingApprover = levels.find((level) =>
      level.approverType === "role"
        ? level.approverRoles.length === 0
        : level.approvers.length === 0
    );

    if (missingApprover) {
      showSnackbar(
        `Select at least one ${missingApprover.approverType === "role" ? "role" : "employee"
        } for "${missingApprover.levelTitle}".`,
        "warning"
      );
      return;
    }

    const invalidApprover = levels
      .filter((level) => level.approverType === "user")
      .flatMap((l) => l.approvers)
      .find((a) => !UUID_RE.test(a.employeeId));

    if (invalidApprover) {
      showSnackbar(
        `Approver "${invalidApprover.employeeName || invalidApprover.employeeId
        }" has an invalid ID. Please re-select approvers.`,
        "error"
      );
      return;
    }

    // ---- 5. Build payload (now includes matrix flags + endpoints) ----
    const payload: ApprovalConfigurationPayload = {
      workflowName,
      moduleId,
      noRulesRequired,
      active,
      priorityWeight: 1,
      endpoints,
      create: permissions.create,
      update: permissions.update,
      delete: permissions.delete,
      statusChange: permissions.statusChange,
      rules: noRulesRequired
        ? []
        : rules.map((r) => ({
          fieldId: r.fieldId,
          operatorId: r.operatorId,
          valueType: r.valueType,
          value: r.value,
        })),
      levels: levels.map((l) => ({
        levelTitle: l.levelTitle,
        approvalCondition: l.approvalCondition,
        approverType: l.approverType,
        approverEmployeeIds:
          l.approverType === "user" ? l.approvers.map((a) => a.employeeId) : [],
        approverRoles: l.approverType === "role" ? l.approverRoles : [],
      })),
    };

    // ---- 6. Snapshot form BEFORE save (to re-seed after, no refetch race) ----
    const savedWorkflowName = workflowName;
    const savedRules = rules;
    const savedLevels = levels;
    const savedPermissions = { ...permissions };
    const savedEndpoints = endpoints;
    const savedNoRulesRequired = payload.noRulesRequired;
    const savedActive = payload.active;

    setSaving(true);
    try {
      let savedId = selectedConfigId;

      if (selectedConfigId) {
        await approvalWorkflowService.updateConfiguration(selectedConfigId, payload);
        showSnackbar("Configuration updated successfully.", "success");
      } else {
        const res = await approvalWorkflowService.createConfiguration(payload);
        savedId = res.data.id;
        showSnackbar("Configuration created successfully.", "success");
      }

      // ---- 7. Refresh the list only (not the details) ----
      const listRes = await approvalWorkflowService.getConfigurations(
        { moduleId: filterModuleId || undefined, size: 100 }
      );
      setConfigurations(listRes.data.content);

      // ---- 8. Re-seed form + matrix from what we just saved ----
      skipNextDetailLoadRef.current = savedId;
      setSelectedConfigId(savedId);
      setWorkflowName(savedWorkflowName);
      setRules(savedRules);
      setLevels(savedLevels);
      setNoRulesRequired(savedNoRulesRequired);
      setActive(savedActive);

      // Matrix re-seed + baseline commit (clears "matrix unsaved" chip)
      setPermissions(savedPermissions);
      setEndpoints(savedEndpoints);
      setBaselinePermissions(savedPermissions);
      setBaselineEndpoints(savedEndpoints);
      setScreen("list");
    } catch (error) {
      showSnackbar(getErrorMessage(error, "Failed to save configuration."), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfiguration = async (id: string) => {
    showConfirmDialog({
      title: "Delete Configuration",
      message: `Delete this configuration? This cannot be undone.`,
      confirmText: "Delete",
      cancelText: "Cancel",
      onConfirm: async () => {
        showSpinner();
        try {
          await approvalWorkflowService.deleteConfiguration(id);
          showSnackbar("Configuration deleted.", "success");
          const res = await approvalWorkflowService.getConfigurations(
            { moduleId: filterModuleId || undefined, size: 100 }
          );
          setConfigurations(res.data.content);
          if (id === selectedConfigId) {
            handleResetForm();
          }
        } catch (error) {
          showSnackbar(getErrorMessage(error, "Failed to delete configuration."), "error");
        } finally {
          hideSpinner();
        }
      },
    });
  };

  const handleToggleActive = async (id: string) => {
    try {
      const res = await approvalWorkflowService.toggleConfigurationActive(id);
      showSnackbar(
        `Configuration ${res.data.active ? "activated" : "deactivated"}.`,
        "success"
      );
      const listRes = await approvalWorkflowService.getConfigurations(
        { moduleId: filterModuleId || undefined, size: 100 }
      );
      setConfigurations(listRes.data.content);
      if (id === selectedConfigId) {
        setActive(res.data.active);
      }
    } catch (error) {
      showSnackbar(getErrorMessage(error, "Failed to toggle status."), "error");
    }
  };

  const handleReload = () => {
    if (!selectedConfigId) {
      handleResetForm();
      return;
    }
    approvalWorkflowService
      .getConfigurationById(selectedConfigId)
      .then((res) => {
        const data = res.data;
        setWorkflowName(data.workflowName);
        // setPriorityWeight(data.priorityWeight ?? 1);
        setNoRulesRequired(data.noRulesRequired);
        setActive(data.active);
        seedApprovalMatrix(data);
        setRules(data.rules || []);
        setLevels(
          (data.levels || []).map((level) => ({
            ...level,
            approverType: level.approverType ?? "user",
            approvers: level.approvers ?? [],
            approverRoles: level.approverRoles ?? [],
          }))
        );
        setValueOptionsByRule({});
      })
      .catch((err) =>
        showSnackbar(getErrorMessage(err, "Failed to reload."), "error")
      );
  };

  // const handleEvaluate = async () => {
  //   if (!moduleId) {
  //     showSnackbar("Select a module first.", "warning");
  //     return;
  //   }
  //   setEvaluating(true);
  //   try {
  //     const res = await approvalWorkflowService.evaluateConfiguration({
  //       moduleName: selectedModuleName,
  //       fieldValues: evalFieldValues,
  //     });
  //     setEvalResult(res.data);
  //     showSnackbar(
  //       res.data.approvalRequired
  //         ? `Approval required via "${res.data.workflowName}".`
  //         : "No approval required for these values.",
  //       res.data.approvalRequired ? "success" : "info"
  //     );
  //   } catch (error) {
  //     showSnackbar(getErrorMessage(error, "Evaluation failed."), "error");
  //     setEvalResult(null);
  //   } finally {
  //     setEvaluating(false);
  //   }
  // };

  const isNewConfig = !selectedConfigId;

  const startNewConfiguration = () => {
    handleResetForm();
    setModuleId(filterModuleId);
    setScreen("form");
  };

  const editConfiguration = (configuration: ApprovalConfiguration) => {
    skipNextDetailLoadRef.current = null;
    setModuleId(configuration.moduleId);
    setSelectedConfigId(configuration.id);
    setScreen("form");
  };

  const returnToConfigurationList = () => {
    handleResetForm();
    setScreen("list");
  };

  const menuProps = { slotProps: { paper: { sx: { maxHeight: 320 } } } };

  if (screen === "list") {
    return (
      <div className="space-y-2">
        <Toolbar hint="A workflow says who approves a change, and in what order.">
          <FormControl sx={{ width: 200 }}>
            <InputLabel id="approval-module-filter-label">Module</InputLabel>
            <Select
              labelId="approval-module-filter-label"
              value={filterModuleId}
              label="Module"
              onChange={(event) => {
                setFilterModuleId(event.target.value);
                setConfigurationsPage(0);
              }}
            >
              <MenuItem value="">All modules</MenuItem>
              {modules.map((module) => (
                <MenuItem key={module.id} value={module.id}>
                  {module.moduleName}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <Button
            size="small"
            variant="contained"
            disableElevation
            startIcon={<AddIcon />}
            onClick={startNewConfiguration}
            className="!bg-primary !text-white"
          >
            New workflow
          </Button>
        </Toolbar>

        <TableContainer className={cardClass}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Workflow</TableCell>
                <TableCell>Applies to</TableCell>
                <TableCell width={80}>Active</TableCell>
                <TableCell width={96} align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {configurationsLoading ? (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    <CircularProgress size={22} sx={{ my: 2 }} />
                  </TableCell>
                </TableRow>
              ) : configurations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center" sx={{ py: 4 }}>
                    <div className="py-6">No workflows yet. Create one to choose who approves.</div>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedConfigurations.map((configuration, i) => (
                  <TableRow key={configuration.id} sx={getRowColor(i)}>
                    <TableCell>
                      <span className="font-medium">{configuration.workflowName}</span>
                      <span className={`block text-[11px] ${mutedClass}`}>
                        {configuration.moduleName || "—"}
                      </span>
                    </TableCell>
                    <TableCell>{appliesTo(configuration)}</TableCell>
                    <TableCell>
                      <Switch
                        size="small"
                        color="success"
                        checked={configuration.active}
                        onChange={() => void handleToggleActive(configuration.id)}
                        slotProps={{ input: { "aria-label": `${configuration.workflowName} active` } }}
                      />
                    </TableCell>
                    <TableCell align="right" className="whitespace-nowrap">
                      <IconButton
                        size="small"
                        aria-label={`Edit ${configuration.workflowName}`}
                        onClick={() => editConfiguration(configuration)}
                      >
                        <Edit sx={{ fontSize: 16 }} className="text-blue-500" />
                      </IconButton>
                      <IconButton
                        size="small"
                        color="error"
                        aria-label={`Delete ${configuration.workflowName}`}
                        onClick={() => void handleDeleteConfiguration(configuration.id)}
                      >
                        <DeleteIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <GlobalPagination
          total={configurations.length}
          page={configurationsPage + 1}
          limit={configurationsLimit}
          onPageChange={(page) => setConfigurationsPage(page - 1)}
          onLimitChange={(limit) => {
            setConfigurationsLimit(limit);
            setConfigurationsPage(0);
          }}
          pageSizeOptions={[10, 20, 50, 100]}
          showTotal
        />
      </div>
    );
  }

  return (
    <div className="space-y-2 pb-20">
      <div className="flex items-center gap-2">
        <IconButton
          size="small"
          aria-label="Back to workflows"
          onClick={returnToConfigurationList}
          disabled={saving}
          sx={{ color: "inherit" }}
        >
          <ArrowBackIcon fontSize="small" />
        </IconButton>
        <h2 className="text-[12px] font-bold">{isNewConfig ? "New workflow" : "Edit workflow"}</h2>
      </div>

      <Step number={1} title="Name it" hint="Choose the module this workflow belongs to.">
        <div className="flex flex-wrap items-center gap-3">
          <TextField
            label="Workflow name"
            required
            value={workflowName}
            onChange={(e) => setWorkflowName(e.target.value)}
            placeholder="e.g. Purchase order approval"
            sx={{ flex: "1 1 260px", width: "auto" }}
          />
          <FormControl required sx={{ flex: "1 1 220px", width: "auto" }}>
            <InputLabel id="wf-module">Module</InputLabel>
            <Select labelId="wf-module" value={moduleId} label="Module" onChange={(e) => setModuleId(e.target.value)}>
              {modules.map((m) => (
                <MenuItem key={m.id} value={m.id}>
                  {m.moduleName}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                color="success"
              />
            }
            label={<span className="text-[10px]">{active ? "Active" : "Inactive"}</span>}
          />
        </div>
      </Step>

      <Step
        number={2}
        title="Which actions need approval?"
        hint={permissionsDirty ? "Changed, not saved yet." : "Pick the kinds of change this workflow covers."}
        action={
          <div className="flex gap-1">
            <Button size="small" onClick={() => setAllPermissions(true)}>All</Button>
            <Button size="small" onClick={() => setAllPermissions(false)}>None</Button>
          </div>
        }
      >
        <div className="flex flex-wrap gap-2">
          {MATRIX_ACTIONS.map((a) => {
            const on = permissions[a.field];
            const Icon = on ? CheckCircle : RadioButtonUnchecked;
            return (
              <button
                key={a.field}
                type="button"
                role="switch"
                aria-checked={on}
                title={a.hint}
                onClick={() => togglePermission(a.field)}
                className={`flex items-center gap-1 rounded-full border px-3 py-1 text-[10px] ${
                  on
                    ? "border-primary bg-[color-mix(in_srgb,var(--color-primary)_14%,transparent)] font-semibold"
                    : "border-[var(--border-color)]"
                }`}
              >
                <Icon sx={{ fontSize: 15 }} className={on ? "text-primary" : mutedClass} />
                {a.label}
              </button>
            );
          })}
        </div>
      </Step>

      <Step
        number={3}
        title="When does it apply?"
        hint={
          noRulesRequired
            ? "Every record of this module goes through this workflow."
            : "Only records that match your conditions go through this workflow."
        }
        action={
          <Segmented
            label="When the workflow applies"
            value={noRulesRequired ? "always" : "conditions"}
            onChange={(v) => setNoRulesRequired(v === "always")}
            options={[
              { value: "always", label: "Every record" },
              { value: "conditions", label: "Only when…" },
            ]}
          />
        }
      >
        {!noRulesRequired && (
          <div className="space-y-2">
            {rules.map((rule, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-2">
                {/* Field — sourced from Field Dictionary for this module */}
                <Autocomplete
                  size="small"
                  options={fields}
                  getOptionLabel={(opt) => opt.uiLabel || opt.dbVariableName}
                  isOptionEqualToValue={(opt, val) => opt.id === val.id}
                  value={fields.find((f) => f.id === rule.fieldId) || null}
                  onChange={(_e, newVal) => {
                    updateRule(idx, "fieldId", newVal ? newVal.id : "");
                    void loadRuleValueOptions(idx, newVal);
                  }}
                  renderOption={(props, opt) => (
                    <li {...props} key={opt.id}>
                      <span className="text-[10px]">{opt.uiLabel || opt.dbVariableName}</span>
                    </li>
                  )}
                  renderInput={(params) => <TextField {...params} label="Field" />}
                  noOptionsText={
                    fields.length === 0 ? "No fields configured for this module" : "No matching fields"
                  }
                  sx={{ flex: "1 1 180px" }}
                />
                <FormControl sx={{ width: 190, flex: "none" }}>
                  <InputLabel id={`wf-op-${idx}`}>Is</InputLabel>
                  <Select
                    labelId={`wf-op-${idx}`}
                    label="Is"
                    value={rule.operatorId}
                    onChange={(e) => updateRule(idx, "operatorId", e.target.value)}
                  >
                    {operators.map((o) => (
                      <MenuItem key={o.id} value={o.id}>
                        {o.label ? `${o.label} (${o.symbol})` : o.symbol}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl sx={{ width: 160, flex: "none" }}>
                  <Select
                    value={rule.valueType}
                    onChange={(e) => updateRule(idx, "valueType", e.target.value)}
                    inputProps={{ "aria-label": "Compare with" }}
                  >
                    <MenuItem value="static">this value</MenuItem>
                    <MenuItem value="field">another field</MenuItem>
                  </Select>
                </FormControl>
                {rule.valueType === "field" ? (
                  <Autocomplete
                    options={dbFields}
                    getOptionLabel={(opt) =>
                      `${prettify(opt.columnName)} (${opt.tableName}.${opt.columnName})`
                    }
                    isOptionEqualToValue={(opt, val) =>
                      opt.tableName === val.tableName && opt.columnName === val.columnName
                    }
                    value={dbFields.find((f) => dbFieldKey(f) === rule.value) || null}
                    onChange={(_e, newVal) =>
                      updateRule(idx, "value", newVal ? dbFieldKey(newVal) : "")
                    }
                    renderOption={(props, opt) => (
                      <li {...props} key={dbFieldKey(opt)}>
                        <div className="flex w-full flex-col">
                          <span className="text-[10px] font-medium">{prettify(opt.columnName)}</span>
                          <span className="text-[10px] opacity-60">
                            {opt.tableName}.{opt.columnName} · {opt.dataType}
                          </span>
                        </div>
                      </li>
                    )}
                    renderInput={(params) => <TextField {...params} label="Other field" />}
                    noOptionsText="No matching fields"
                    sx={{ flex: "1 1 200px",height: "20px" }}
                  />
                ) : (
                  <Autocomplete
                    freeSolo
                    size="small"
                    options={valueOptionsByRule[idx] ?? []}
                    value={rule.value}
                    onChange={(_e, newVal) => updateRule(idx, "value", newVal ?? "")}
                    onInputChange={(_e, newInput, reason) => {
                      if (reason === "input") updateRule(idx, "value", newInput);
                    }}
                    renderInput={(params) => <TextField {...params} label="Value" />}
                    noOptionsText="Type a value or pick from the list"
                    sx={{ flex: "1 1 200px" }}
                  />
                )}
                <Tooltip title="Remove condition">
                  <IconButton color="error" size="small" onClick={() => removeRule(idx)}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </div>
            ))}
            <Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={addRule}>
              Add condition
            </Button>
          </div>
        )}
      </Step>

      <Step number={4} title="Who approves?" hint="Steps run one after another, from top to bottom.">
        <div className="space-y-2">
          {levels.map((level, idx) => (
            <div
              key={idx}
              className="flex flex-wrap items-center gap-2 rounded-md p-2"
            >
              <span className={`w-12 text-[10px] font-semibold ${mutedClass}`}>Step {idx + 1}</span>
              <TextField
                label="Step name"
                value={level.levelTitle}
                onChange={(e) => updateLevel(idx, "levelTitle", e.target.value)}
                sx={{ flex: "1 1 180px", width: "auto" }}
              />
              <FormControl sx={{ width: 140, flex: "none" }}>
                <InputLabel id={`wf-type-${idx}`}>Approver is</InputLabel>
                <Select
                  labelId={`wf-type-${idx}`}
                  label="Approver is"
                  value={level.approverType}
                  onChange={(e) =>
                    handleApproverTypeChange(idx, e.target.value as ApprovalApproverType)
                  }
                >
                  <MenuItem value="user">A person</MenuItem>
                  <MenuItem value="role">A role</MenuItem>
                </Select>
              </FormControl>
              <FormControl sx={{ flex: "2 1 220px", width: "auto" }}>
                <InputLabel id={`wf-who-${idx}`}>{level.approverType === "user" ? "People" : "Roles"}</InputLabel>
                <Select
                  labelId={`wf-who-${idx}`}
                  multiple
                  label={level.approverType === "user" ? "People" : "Roles"}
                  MenuProps={menuProps}
                  value={
                    level.approverType === "user"
                      ? level.approvers.map((a) => a.employeeId)
                      : level.approverRoles
                  }
                  onChange={(e) => {
                    const selectedValues = e.target.value as string[];
                    if (level.approverType === "user") {
                      handleApproversChange(idx, selectedValues);
                    } else {
                      updateLevel(idx, "approverRoles", selectedValues);
                    }
                  }}
                  renderValue={(selected) =>
                    selected
                      .map((value) =>
                        level.approverType === "user"
                          ? approvers.find((a) => a.id === value)?.name || value
                          : value
                      )
                      .join(", ")
                  }
                >
                  {level.approverType === "user" ? (
                    approvers.length === 0 ? (
                      <MenuItem value="" disabled>
                        No employees available
                      </MenuItem>
                    ) : (
                      approvers.map((approver) => (
                        <MenuItem key={approver.id} value={approver.id} dense>
                          <Checkbox
                            size="small"
                            checked={level.approvers.some((a) => a.employeeId === approver.id)}
                          />
                          <div className="text-[10px]">
                            {approver.name}
                            {approver.code ? ` (${approver.code})` : ""}
                            <div className="text-[10px] opacity-60">{approver.desg}</div>
                          </div>
                        </MenuItem>
                      ))
                    )
                  ) : (
                    APPROVER_ROLES.map((role) => (
                      <MenuItem key={role} value={role} dense>
                        <Checkbox size="small" checked={level.approverRoles.includes(role)} />
                        <span className="text-[10px]">{role}</span>
                      </MenuItem>
                    ))
                  )}
                </Select>
              </FormControl>
              <FormControl sx={{ width: 180, flex: "none" }}>
                <InputLabel id={`wf-need-${idx}`}>Who must approve</InputLabel>
                <Select
                  labelId={`wf-need-${idx}`}
                  label="Who must approve"
                  value={level.approvalCondition}
                  onChange={(e) => updateLevel(idx, "approvalCondition", e.target.value)}
                >
                  <MenuItem value="any">Any one of them</MenuItem>
                  <MenuItem value="all">All of them</MenuItem>
                </Select>
              </FormControl>
              <Tooltip title="Remove step">
                <IconButton color="error" size="small" onClick={() => removeLevel(idx)}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </div>
          ))}
          <Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={addLevel}>
            Add step
          </Button>
        </div>
      </Step>

      {/* Floats: the page layout defeats `sticky`. */}
      <div className={`${cardClass} fixed bottom-4 right-4 z-20 flex gap-2 px-3 py-2 shadow-lg`}>
        <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200" onClick={returnToConfigurationList} disabled={saving}>
          Cancel
        </Button>
        <Button size="small" variant="outlined" startIcon={<RefreshIcon />} onClick={handleReload} disabled={saving}>
          Reload
        </Button>
        <Button
          size="small"
          variant="contained"
          disableElevation
          startIcon={saving ? <CircularProgress size={14} color="inherit" /> : <SaveIcon />}
          onClick={handleSave}
          disabled={saving}
          className="!bg-primary !text-white"
        >
          {saving ? "Saving..." : isNewConfig ? "Create workflow" : "Save changes"}
        </Button>
      </div>
    </div>
  );
}
