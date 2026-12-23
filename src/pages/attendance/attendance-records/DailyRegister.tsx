import { useState, useEffect, useCallback, useRef } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  IconButton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Checkbox,
  Alert,
  Chip,
  Box,
  LinearProgress,
  Autocomplete,
  CircularProgress,
  ToggleButton,
  ToggleButtonGroup,
  Menu,
} from "@mui/material";
import {
  LoginOutlined,
  LogoutOutlined,
  RefreshOutlined,
  CheckCircleOutlined,
  FilterListOutlined,
  GroupOutlined,
  EventNoteOutlined,
  CloseOutlined,
  InfoOutlined,
  CloudUploadOutlined,
  PunchClockOutlined,
  InsertDriveFileOutlined,
  Add,
  PlaylistAddCheckCircleOutlined,
  DownloadOutlined,
  ErrorOutlined,
  WarningAmberOutlined,
  PendingActionsOutlined,
  PlayArrowOutlined,
  ViewColumnOutlined,
  SwapHorizOutlined,
  DeleteOutlined,
  OpenInNewOutlined,
  ChevronLeftOutlined,
  ChevronRightOutlined,
  FileDownloadOutlined,
  LockOutlined,
  LockOpenOutlined,
} from "@mui/icons-material";
import { useUI } from "../../../context/Snackbar";
import { attendanceService } from "../../../services/modules/attendance";
import type { AttendanceLock, CorrectionRequestPayload } from "../../../services/modules/attendanceTypes";
import {
  // ATTENDANCE_STATUS_LABELS,
  // ATTENDANCE_STATUS_BG,
  // type InlineDisplayProps,
  type RegisterEmployee,
  type TodaySummary,
  type Holiday,
  STATUS_CHIP_OPTIONS,
  // inlineInputSx,
  // punchTimeColor,
  expandStatusFilter,
  dedupeMovements,
} from "../const";
import { departmentService } from "../../../services/modules/department";
import type { Department, Employee } from "../../employees/type";
import dayjs from "dayjs";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
// import { TimePicker } from "@mui/x-date-pickers/TimePicker";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { selectSx } from "../../../const";
import { getRowColor } from "../../const";
import { DateTimePicker } from "@mui/x-date-pickers";
import { useAuth } from "../../../auth/authContext";
import { EmployeeSelector } from "../../../components/policy-management/common/EmployeeSelector";
import { NotificationsActiveOutlined } from "@mui/icons-material";
import { biometricService, type BiometricDevice, type MovementRow, type StagedPunch } from "../../../services/modules/biometricDevice";
import { formatDateTime, formatMinutes } from "../../../utils/dateFormatter";
import { employeeService } from "../../../services/modules/employees";
import { useNavigate } from "react-router-dom";
import { shiftService } from "../../../services/modules/shifts";
import { pairMovements } from "../movement";
import { permissionRequestService } from "../../../services/modules/permissionRequests";
import { apiService } from "../../../services";
import { RegisterRowCells } from "./RegisterRowCells";

// ── Module-scope helpers ─────────────────────────────────────────────────
type ShiftOption = { name: string; code: string; start: string; end: string; color?: string };
const SHIFT_MASTER_ROUTE = "/attendance/shifts";

const buildStatusParam = (statusFilter: string): string[] | undefined => {
  if (!statusFilter) return undefined;
  const expanded = expandStatusFilter(statusFilter);
  if (expanded == null || expanded === "") return undefined;
  const arr = Array.isArray(expanded)
    ? (expanded as string[])
    : String(expanded)
      .split(",")
      .map((s) => s.trim());
  const cleaned = arr.filter(Boolean);
  return cleaned.length > 0 ? cleaned : undefined;
};

const unitParam = (timeUnit: "min" | "hrs"): "minutes" | "hours" =>
  timeUnit === "hrs" ? "hours" : "minutes";

type RegisterExportFormat = "excel" | "pdf" | "csv" | "html";

const displayUnitValue = (
  value: number | null | undefined,
): string | number => (value == null || (value as any) === "" ? "-" : value);

const toHHmm = (v: unknown): string => {
  if (v == null || v === "") return "";
  const s = String(v);
  const d = dayjs(s, "HH:mm");
  if (d.isValid()) return d.format("HH:mm");
  const d2 = dayjs(s);
  return d2.isValid() ? d2.format("HH:mm") : s;
};

const isShiftMissing = (emp: RegisterEmployee): boolean => {
  const hasPunch = !!(emp.checkInTime || emp.checkOutTime);
  const hasShiftCode = !!emp.shiftCode && String(emp.shiftCode).trim() !== "";
  const hasStart =
    !!emp.shiftStart &&
    String(emp.shiftStart).trim() !== "" &&
    String(emp.shiftStart) !== "-";
  const hasEnd =
    !!emp.shiftEnd &&
    String(emp.shiftEnd).trim() !== "" &&
    String(emp.shiftEnd) !== "-";
  return hasPunch && !(hasShiftCode && hasStart && hasEnd);
};

const REAL_MOVEMENT_PERMISSIONS = new Set(["OFFICIAL_WORK", "PERSONAL_WORK"]);

const getMovementPermissionType = (row: any): string | null => {
  if (!row) return null;
  const candidates = [
    row.permissionType,
    row.outMovement?.permissionType,
    row.inMovement?.permissionType,
  ];
  for (const pt of candidates) {
    if (!pt) continue;
    const upper = String(pt).toUpperCase();
    if (REAL_MOVEMENT_PERMISSIONS.has(upper)) return upper;
  }
  return null;
};

// function InlineDisplay({
//   value,
//   placeholder = "-",
//   className = "",
//   onClick,
//   disabled = false,
// }: InlineDisplayProps) {
//   return (
//     <div
//       onClick={disabled ? undefined : onClick}
//       title={disabled ? undefined : "Click to edit"}
//       tabIndex={disabled ? -1 : 0}
//       onKeyDown={(e) => {
//         if (disabled) return;
//         if (e.key === "Enter" || e.key === " ") {
//           e.preventDefault();
//           onClick();
//         }
//       }}
//       className={`min-w-[70px] text-[12px] p-1.5 text-center rounded-sm transition-colors ${disabled
//         ? ""
//         : "cursor-pointer hover:bg-blue-50 hover:ring-1 hover:ring-blue-300"
//         } ${className}`}
//     >
//       {value || <span className="text-gray-400">{placeholder}</span>}
//     </div>
//   );
// }

type EditableField =
  | "checkInDate"
  | "checkInTime"
  | "checkOutDate"
  | "checkOutTime"
  | "shiftCode"
  | "shiftStart"
  | "shiftEnd";

type ColumnKey =
  | "department"
  | "shift"
  | "checkInDate"
  | "checkInTime"
  | "checkOutDate"
  | "checkOutTime"
  | "earlyOut"
  | "late"
  | "overtime"
  | "worked"
  | "status"
  | "movement";

const COLUMN_CONFIG: { key: ColumnKey; label: string }[] = [
  { key: "department", label: "Department" },
  { key: "shift", label: "Shift" },
  { key: "checkInDate", label: "Check In Date" },
  { key: "checkInTime", label: "Check In Time" },
  { key: "checkOutDate", label: "Check Out Date" },
  { key: "checkOutTime", label: "Check Out Time" },
  { key: "earlyOut", label: "Early Out (min)" },
  { key: "late", label: "Late (min)" },
  { key: "overtime", label: "Overtime (min)" },
  { key: "worked", label: "Worked (min)" },
  { key: "status", label: "Status" },
  { key: "movement", label: "Movement" },
];

const COLUMN_STORAGE_KEY = "dailyRegisterVisibleColumns";

const DEFAULT_VISIBLE_COLUMNS: Record<ColumnKey, boolean> = COLUMN_CONFIG.reduce(
  (acc, c) => ({ ...acc, [c.key]: true }),
  {} as Record<ColumnKey, boolean>,
);

const loadVisibleColumns = (): Record<ColumnKey, boolean> => {
  try {
    const raw = localStorage.getItem(COLUMN_STORAGE_KEY);
    if (!raw) return DEFAULT_VISIBLE_COLUMNS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_VISIBLE_COLUMNS, ...parsed };
  } catch {
    return DEFAULT_VISIBLE_COLUMNS;
  }
};

export function DailyRegister() {
  const { showSnackbar, showSpinner, hideSpinner, showConfirmDialog } = useUI();
  const getInitialRegisterDate = () =>
    sessionStorage.getItem("dailyRegisterDate") ?? dayjs().format("YYYY-MM-DD");
  const [date, setDate] = useState(getInitialRegisterDate);
  const [departmentId, setDepartmentId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [employees, setEmployees] = useState<RegisterEmployee[]>([]);
  const [todaySummary, setTodaySummary] = useState<TodaySummary | null>(null);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const { session } = useAuth();
  const navigate = useNavigate();
  const [timeUnit, setTimeUnit] = useState<"min" | "hrs">(
    (sessionStorage.getItem("dailyRegisterTimeUnit") as "min" | "hrs") ?? "min",
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // ── NEW: per-date edit flags shared with ProcessAttendance ──
  const [hasEditsSinceProcess, setHasEditsSinceProcess] = useState(false);
  const [hasPendingCorrections, setHasPendingCorrections] = useState(false);

  const [inlineEditInProgress, _setInlineEditInProgress] = useState<string | null>(null);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [draftDateTime, setDraftDateTime] = useState<any | null>(null);

  const [midNoWarningDialog, setMidNoWarningDialog] = useState(false);
  const [employeesWithoutMidNo, setEmployeesWithoutMidNo] = useState<Employee[]>([]);
  const [pendingFetchParams, setPendingFetchParams] = useState<{
    fromDate: string;
    toDate: string;
    deviceIps: string[];
    networkType: "lan" | "other";
  } | null>(null);

  // Staged punches state
  const [stagedPunches, setStagedPunches] = useState<StagedPunch[]>([]);
  const [hasStagedPunches, setHasStagedPunches] = useState(false);
  const [loadingStagedPunches, setLoadingStagedPunches] = useState(true);
  const [stagedPunchCheckFailed, setStagedPunchCheckFailed] = useState(false);
  const [stagingPunches, setStagingPunches] = useState(false);
  const canEditPunchTimes =
    hasStagedPunches && !loadingStagedPunches && !stagedPunchCheckFailed;
  const [shiftColorMap, setShiftColorMap] = useState<Record<string, string>>({});
  const [shiftList, setShiftList] = useState<ShiftOption[]>([]);
  const [_draftShiftCode, setDraftShiftCode] = useState<string | null>(null);

  // Column visibility
  const [visibleColumns, setVisibleColumns] =
    useState<Record<ColumnKey, boolean>>(loadVisibleColumns);
  const [columnMenuAnchor, setColumnMenuAnchor] = useState<null | HTMLElement>(null);
  const [exportMenuAnchor, setExportMenuAnchor] = useState<null | HTMLElement>(null);
  const [exporting, setExporting] = useState(false);

  const [movementDialogOpen, setMovementDialogOpen] = useState(false);
  const [movementEmployee, setMovementEmployee] = useState<RegisterEmployee | null>(null);
  const [movementRows, setMovementRows] = useState<MovementRow[]>([]);
  const [movementSavingIdx, setMovementSavingIdx] = useState<number | null>(null);
  const [refreshingMovementFor, setRefreshingMovementFor] = useState<string | null>(null);

  const [groupByDepartment, setGroupByDepartment] = useState<boolean>(
    () => sessionStorage.getItem("dailyRegisterGroupByDept") === "true",
  );

  useEffect(() => {
    sessionStorage.setItem("dailyRegisterGroupByDept", String(groupByDepartment));
  }, [groupByDepartment]);

  useEffect(() => {
    try {
      localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(visibleColumns));
    } catch { }
  }, [visibleColumns]);

  // ── NEW: persist edit flags per-date so ProcessAttendance can read them ──
  useEffect(() => {
    try {
      localStorage.setItem(
        `attendanceEdits:${date}`,
        JSON.stringify({ hasEditsSinceProcess, hasPendingCorrections }),
      );
    } catch { }
  }, [date, hasEditsSinceProcess, hasPendingCorrections]);

  // ── NEW: hydrate edit flags from localStorage on date change ──
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`attendanceEdits:${date}`);
      const parsed = raw ? JSON.parse(raw) : {};
      setHasEditsSinceProcess(Boolean(parsed.hasEditsSinceProcess));
      setHasPendingCorrections(Boolean(parsed.hasPendingCorrections));
    } catch {
      setHasEditsSinceProcess(false);
      setHasPendingCorrections(false);
    }
  }, [date]);

  useEffect(() => {
    shiftService
      .getShifts({ page: 0, size: 1000, sort: "shiftCode,ASC" })
      .then((res: any) => {
        const list = res?.content ?? res?.data?.content ?? res?.data ?? [];
        const arr = Array.isArray(list) ? list : [];

        const map: Record<string, string> = {};
        const opts: ShiftOption[] = [];
        arr.forEach((s: any) => {
          if (!s.shiftCode) return;
          map[s.shiftCode] = s.color || "#3b82f6";
          opts.push({
            code: s.shiftCode,
            name: s.shiftName,
            start: toHHmm(s.startTime ?? s.shiftStart ?? ""),
            end: toHHmm(s.endTime ?? s.shiftEnd ?? ""),
            color: s.color,
          });
        });
        setShiftColorMap(map);
        setShiftList(opts);
      })
      .catch(() => { });
  }, []);

  const toggleColumn = (key: ColumnKey) => {
    setVisibleColumns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const showColumn = (key: ColumnKey) => visibleColumns[key] !== false;

  const editKey = (employeeId: string, field: string) => `${employeeId}:${field}`;
  const isEditingField = (employeeId: string, field: string) =>
    editingField === editKey(employeeId, field);

  const openField = (
    employeeId: string,
    field: string,
    initial?: dayjs.Dayjs | string | null,
  ) => {
    if (field === "shiftCode") {
      if (processStatus.locked) return;
      setEditingField(editKey(employeeId, field));
      setDraftShiftCode(typeof initial === "string" ? initial : null);
      setDraftDateTime(null);
      return;
    }
    if (field === "checkInDate" || field === "checkOutDate") {
      if (!canEditPunchTimes || processStatus?.locked) return;
    } else if (!canEditPunchTimeFields) {
      return;
    }
    setEditingField(editKey(employeeId, field));
    setDraftDateTime(dayjs.isDayjs(initial) ? initial : null);
  };

  const closeField = () => {
    setEditingField(null);
    setDraftDateTime(null);
    setDraftShiftCode(null);
  };

  const goToShiftMaster = () => {
    sessionStorage.setItem("dailyRegisterDate", date);
    navigate(SHIFT_MASTER_ROUTE);
  };

  const openCorrectionRequest = (
    emp: RegisterEmployee,
    field: EditableField,
    value: dayjs.Dayjs,
  ) => {
    if (processStatus?.locked) {
      showSnackbar("Attendance is closed and finalized; punch times cannot be edited", "warning");
      return;
    }
    if (field !== "checkInTime" && field !== "checkOutTime") return;

    setPendingCorrection({
      employeeId: emp.employeeId,
      attendanceDate: date,
      currentCheckIn: emp.checkInTime,
      currentCheckOut: emp.checkOutTime,
      requestedCheckIn:
        field === "checkInTime"
          ? value.toISOString()
          : emp.checkInTime ?? "",
      requestedCheckOut:
        field === "checkOutTime"
          ? value.toISOString()
          : emp.checkOutTime ?? "",
      reason: "",
    });
    setCorrectionReason("");
    setCorrectionRequestOpen(true);
  };

  const submitCorrectionRequest = async () => {
    if (!pendingCorrection) return;
    if (!correctionReason.trim()) {
      showSnackbar("Please enter a reason for the correction request", "warning");
      return;
    }
    if (processStatus?.locked) {
      showSnackbar("Attendance is closed and finalized; punch times cannot be edited", "warning");
      setCorrectionRequestOpen(false);
      return;
    }

    setSubmittingCorrection(true);
    try {
      await attendanceService.requestCorrection({
        ...pendingCorrection,
        reason: correctionReason.trim(),
      });
      setEmployees((current) =>
        current.map((employee) =>
          employee.employeeId === pendingCorrection.employeeId
            ? { ...employee, correctionPending: true }
            : employee,
        ),
      );
      // ── NEW: pending corrections block processing ──
      setHasPendingCorrections(true);
      showSnackbar("Correction request submitted for approval", "success");
      setCorrectionRequestOpen(false);
      setPendingCorrection(null);
    } catch (error: any) {
      showSnackbar(
        error?.response?.data?.message ?? error?.message ?? "Failed to submit correction request",
        "error",
      );
    } finally {
      setSubmittingCorrection(false);
    }
  };

  // ── Punch-only update ────────────────────────────────────────────────────
  const updateStagedPunchAPI = async (
    emp: RegisterEmployee,
    field: EditableField,
    value: dayjs.Dayjs,
  ) => {
    if (processStatus?.locked) {
      showSnackbar("Attendance is closed and finalized; punch times cannot be edited", "warning");
      return;
    }
    if (canEditProcessedPunchTimes) {
      openCorrectionRequest(emp, field, value);
      return;
    }
    if (!canEditPunchTimes) {
      showSnackbar("Punch details can only be edited while staged punches exist", "warning");
      return;
    }

    const formattedValue = value.format("YYYY-MM-DDTHH:mm:ss");

    let checkInTime: string | null | undefined = undefined;
    let checkOutTime: string | null | undefined = undefined;

    if (field === "checkInDate" || field === "checkInTime") {
      checkInTime = formattedValue;
    } else {
      checkOutTime = formattedValue;
    }
    showSpinner();
    try {
      const res: any = await biometricService.updateStagedPunch(
        emp.employeeId,
        dayjs(value).format("YYYY-MM-DD"),
        {
          checkInTime: checkInTime ?? null,
          checkOutTime: checkOutTime ?? null,
          remarks: null,
        },
      );

      const updated = res?.data?.data ?? res?.data ?? res;

      setEmployees((prev) =>
        prev.map((e): RegisterEmployee => {
          if (e.employeeId !== emp.employeeId) return e;

          return {
            ...e,
            checkInTime: updated.checkInTime ?? e.checkInTime ?? null,
            checkOutTime: updated.checkOutTime ?? e.checkOutTime ?? null,
            checkInDate:
              updated.checkInDate ??
              (updated.checkInTime
                ? dayjs(updated.checkInTime).format("YYYY-MM-DD")
                : e.checkInDate),
            checkOutDate:
              updated.checkOutDate ??
              (updated.checkOutTime
                ? dayjs(updated.checkOutTime).format("YYYY-MM-DD")
                : e.checkOutDate),
            employeeName: updated.employeeName ?? e.employeeName,
            employeeCode: updated.employeeCode ?? e.employeeCode,
            department: updated.department ?? e.department,
            designation: updated.designation ?? e.designation,
            template: updated.template ?? e.template,
            shiftCode: updated.shiftCode ?? e.shiftCode,
            shiftStart: toHHmm(updated.shiftStart ?? e.shiftStart),
            shiftEnd: toHHmm(updated.shiftEnd ?? e.shiftEnd),
            status: (updated.status ?? e.status) as any,
            workedMinutes: updated.workedMinutes ?? e.workedMinutes,
            lateMinutes: updated.lateMinutes ?? e.lateMinutes,
            earlyOutMinutes: updated.earlyOutMinutes ?? e.earlyOutMinutes,
            overtimeMinutes: updated.overtimeMinutes ?? e.overtimeMinutes,
            movement: updated.movement ?? e.movement,
          };
        }),
      );

      showSnackbar("Punch updated", "success");
      // ── NEW: mark the date as edited ──
      setHasEditsSinceProcess(true);
      loadTodaySummary();
    } catch (err: any) {
      showSnackbar(
        err?.response?.data?.message ?? err?.message ?? "Failed to update staged punch",
        "error",
      );
    } finally {
      hideSpinner();
    }
  };

  const updateShiftAPI = async (
    emp: RegisterEmployee,
    payload: { shiftCode: string; shiftStart: string; shiftEnd: string },
  ) => {
    if (processStatus.locked) {
      showSnackbar("Attendance is locked for this date", "warning");
      return;
    }

    showSpinner();
    try {
      const res: any = await biometricService.updateStagedPunch(
        emp.employeeId,
        dayjs(emp.checkInDate || emp.checkOutDate || date).format("YYYY-MM-DD"),
        {
          checkInTime: emp.checkInTime
            ? dayjs(emp.checkInTime).format("YYYY-MM-DDTHH:mm:ss")
            : null,
          checkOutTime: emp.checkOutTime
            ? dayjs(emp.checkOutTime).format("YYYY-MM-DDTHH:mm:ss")
            : null,
          remarks: null,
          shiftCode: payload.shiftCode,
          shiftStart: payload.shiftStart,
          shiftEnd: payload.shiftEnd,
        },
      );

      const updated = res?.data?.data ?? res?.data ?? res;

      setEmployees((prev) =>
        prev.map((e): RegisterEmployee => {
          if (e.employeeId !== emp.employeeId) return e;
          return {
            ...e,
            shiftCode: updated.shiftCode ?? payload.shiftCode,
            shiftStart: toHHmm(updated.shiftStart ?? payload.shiftStart),
            shiftEnd: toHHmm(updated.shiftEnd ?? payload.shiftEnd),
            status: (updated.status ?? e.status) as any,
            workedMinutes: updated.workedMinutes ?? e.workedMinutes,
            lateMinutes: updated.lateMinutes ?? e.lateMinutes,
            earlyOutMinutes: updated.earlyOutMinutes ?? e.earlyOutMinutes,
            overtimeMinutes: updated.overtimeMinutes ?? e.overtimeMinutes,
          };
        }),
      );

      showSnackbar("Shift updated", "success");
      // ── NEW: shift change invalidates the processed result ──
      setHasEditsSinceProcess(true);
    } catch (err: any) {
      showSnackbar(
        err?.response?.data?.message ?? err?.message ?? "Failed to update shift",
        "error",
      );
    } finally {
      hideSpinner();
    }
  };

  const commitShiftCode = (emp: RegisterEmployee, code: string) => {
    const shift = shiftList.find((s) => s.code === code);
    closeField();
    updateShiftAPI(emp, {
      shiftCode: code,
      shiftStart: shift?.start ?? "",
      shiftEnd: shift?.end ?? "",
    });
  };

  const validateDraft = (
    emp: RegisterEmployee,
    field: EditableField,
    value: dayjs.Dayjs,
    showToasts: boolean,
  ): boolean => {
    if (value.isAfter(dayjs())) {
      if (showToasts) showSnackbar("Attendance time cannot be in the future", "warning");
      return false;
    }
    if (field.startsWith("checkOut")) {
      if (!emp.checkInTime) {
        if (showToasts) showSnackbar("Please mark check-in first", "warning");
        return false;
      }
      if (value.isBefore(dayjs(emp.checkInTime))) {
        if (showToasts) showSnackbar("Check-out cannot be before check-in", "warning");
        return false;
      }
    }
    return true;
  };

  const buildFieldValue = (emp: RegisterEmployee, field: EditableField) => {
    if (
      field !== "checkInDate" &&
      field !== "checkInTime" &&
      field !== "checkOutDate" &&
      field !== "checkOutTime"
    ) {
      return null;
    }
    const selected = dayjs(draftDateTime);
    if (!selected.isValid()) return null;
    if (field.endsWith("Time")) {
      const baseDate =
        field === "checkInTime"
          ? emp.checkInTime || emp.checkInDate || date
          : emp.checkOutTime || emp.checkOutDate || date;
      return dayjs(`${dayjs(baseDate).format("YYYY-MM-DD")}T${selected.format("HH:mm:ss")}`);
    }
    return selected;
  };

  const getInitialForField = (
    emp: RegisterEmployee,
    field: EditableField,
  ): dayjs.Dayjs | null => {
    switch (field) {
      case "checkInDate":
        return dayjs(emp.checkInTime || emp.checkInDate || date);
      case "checkInTime":
        return emp.checkInTime ? dayjs(emp.checkInTime) : null;
      case "checkOutDate":
        return dayjs(emp.checkOutTime || emp.checkOutDate || date);
      case "checkOutTime":
        return emp.checkOutTime ? dayjs(emp.checkOutTime) : null;
      case "shiftCode":
      case "shiftStart":
      case "shiftEnd":
        return null;
    }
  };

  const getEditableFieldsForEmployee = (emp: RegisterEmployee): EditableField[] => {
    const fields: EditableField[] = [];
    const hasCheckInDate = !!emp.checkInDate;
    const hasCheckOutDate = !!emp.checkOutDate;
    const hasCheckInTime = !!emp.checkInTime;

    if (!hasCheckInDate) fields.push("checkInDate");
    fields.push("checkInTime");
    if (hasCheckInTime && !hasCheckOutDate) fields.push("checkOutDate");
    if (hasCheckInTime) fields.push("checkOutTime");

    return fields;
  };

  const getFirstEditableField = (emp: RegisterEmployee): EditableField | null => {
    const fields = getEditableFieldsForEmployee(emp);
    return fields[0] ?? null;
  };

  const handleFieldBlur = (
    e: React.FocusEvent<HTMLDivElement>,
    emp: RegisterEmployee,
    field: EditableField,
  ) => {
    const next = e.relatedTarget as HTMLElement | null;

    if (
      next &&
      (next.closest(".MuiPickersPopper-root") ||
        next.closest(".MuiDialog-root") ||
        next.closest(".MuiPickersInputBase-root") ||
        next.closest(".MuiPickersSectionList-root") ||
        next.getAttribute("role") === "dialog" ||
        next.getAttribute("aria-label")?.toLowerCase().includes("choose"))
    ) {
      return;
    }

    if (!next) return;

    commitOnBlur(emp, field);
  };

  const commitAndMoveNext = (emp: RegisterEmployee, field: EditableField) => {
    const value = buildFieldValue(emp, field);
    if (value) {
      if (!validateDraft(emp, field, value, true)) return;
      updateStagedPunchAPI(emp, field, value);
    }

    closeField();
    if (canEditProcessedPunchTimes) return;

    const editableFields = getEditableFieldsForEmployee(emp);
    const currentIndex = editableFields.indexOf(field);
    const nextField = editableFields[currentIndex + 1];

    if (nextField) {
      const nextInitial = getInitialForField(emp, nextField);
      setTimeout(() => {
        openField(emp.employeeId, nextField, nextInitial);
      }, 30);
      return;
    }

    const currentRowIdx = employees.findIndex((e) => e.employeeId === emp.employeeId);
    if (currentRowIdx === -1) return;

    for (let i = currentRowIdx + 1; i < employees.length; i++) {
      const nextEmp = employees[i];
      if (!nextEmp || nextEmp.status === "leave") continue;

      const targetField = getFirstEditableField(nextEmp);
      if (!targetField) continue;

      const nextInitial = getInitialForField(nextEmp, targetField);
      setTimeout(() => {
        openField(nextEmp.employeeId, targetField, nextInitial);
      }, 30);
      return;
    }
  };

  const commitOnBlur = (emp: RegisterEmployee, field: EditableField) => {
    if (field === "shiftCode" || field === "shiftStart" || field === "shiftEnd") {
      closeField();
      return;
    }

    if (field === "checkInDate" && emp.checkInDate) {
      closeField();
      return;
    }
    if (field === "checkOutDate" && emp.checkOutDate) {
      closeField();
      return;
    }

    const value = buildFieldValue(emp, field);
    if (!value) {
      closeField();
      return;
    }

    if (!validateDraft(emp, field, value, false)) {
      closeField();
      return;
    }

    updateStagedPunchAPI(emp, field, value);
    closeField();
  };

  // Check-in / Check-out dialog
  const [punchDialogOpen, setPunchDialogOpen] = useState(false);
  const [punchType, setPunchType] = useState<"checkIn" | "checkOut">("checkIn");
  const [punchEmployee, setPunchEmployee] = useState<RegisterEmployee | null>(null);
  const [punchTime, setPunchTime] = useState("");
  const [punchRemarks, setPunchRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [correctionRequestOpen, setCorrectionRequestOpen] = useState(false);
  const [pendingCorrection, setPendingCorrection] = useState<CorrectionRequestPayload | null>(null);
  const [correctionReason, setCorrectionReason] = useState("");
  const [submittingCorrection, setSubmittingCorrection] = useState(false);

  // Bulk status dialog
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [bulkRemarks, setBulkRemarks] = useState("");
  const [bulkCheckinOpen, setBulkCheckinOpen] = useState(false);
  const [bulkCheckinEmployees, setBulkCheckinEmployees] = useState<any[]>([]);
  const [bulkCheckinTime, setBulkCheckinTime] = useState(dayjs().toISOString());
  const [bulkCheckinRemarks, setBulkCheckinRemarks] = useState("");
  const [bulkCheckinSubmitting, setBulkCheckinSubmitting] = useState(false);
  const [selectAllChecked, setSelectAllChecked] = useState(false);

  const [bulkActionType, setBulkActionType] = useState<"checkIn" | "checkOut">("checkIn");
  const [bulkCheckoutTime, setBulkCheckoutTime] = useState(dayjs().toISOString());
  const [bulkCheckoutRemarks, setBulkCheckoutRemarks] = useState("");
  const [bulkCheckoutSubmitting, setBulkCheckoutSubmitting] = useState(false);
  const [recordsDialogOpen, setRecordsDialogOpen] = useState(false);

  const [bulkActionResult, setBulkActionResult] = useState<{
    open: boolean;
    type: "checkIn" | "checkOut";
    total: number;
    success: number;
    skipped: number;
    errors: number;
    results: any[];
    checkoutTime?: string;
  } | null>(null);

  const [reminderDialogOpen, setReminderDialogOpen] = useState(false);
  const [reminderMessage, setReminderMessage] = useState("");
  const [reminderType, setReminderType] = useState<"check_in" | "check_out" | "attendance">("check_in");
  const [sendingReminders, setSendingReminders] = useState(false);
  const [employeesToRem, setEmployeesToRem] = useState<any[]>([]);
  const [sendVia, setSendVia] = useState(["email"]);
  const [importSource, setImportSource] = useState("biometric");
  const [importType, setImportType] = useState<"daywise" | "weekwise" | "monthwise">("daywise");

  const [selectedDeviceIds, setSelectedDeviceIds] = useState<string[]>([]);
  const [selectAllDevices, setSelectAllDevices] = useState(false);
  const [punchImportFromDate, setPunchImportFromDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [punchImportToDate, setPunchImportToDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [deviceImportLoading, setDeviceImportLoading] = useState(false);
  const [deviceFetchMessages, setDeviceFetchMessages] = useState<string[]>([]);
  const deviceFetchMessagesRef = useRef<HTMLDivElement>(null);
  const [processStatus, setProcessStatus] = useState<any>({});
  const [isLoadingProcessStatus, setIsLoadingProcessStatus] = useState(true);
  const [lockedDatesOpen, setLockedDatesOpen] = useState(false);
  const [attendanceLocks, setAttendanceLocks] = useState<AttendanceLock[]>([]);
  const [isLoadingLocks, setIsLoadingLocks] = useState(false);
  const [selectedLock, setSelectedLock] = useState<AttendanceLock | null>(null);
  const [unlockReason, setUnlockReason] = useState("");
  const [isUnlockingDate, setIsUnlockingDate] = useState(false);
  const canEditProcessedPunchTimes =
    Boolean(processStatus?.processed) &&
    !processStatus?.locked &&
    !isLoadingProcessStatus;
  const canEditPunchTimeFields =
    !processStatus?.locked &&
    !loadingStagedPunches &&
    !stagedPunchCheckFailed &&
    (hasStagedPunches || canEditProcessedPunchTimes);

  useEffect(() => {
    if (deviceImportLoading && deviceFetchMessagesRef.current) {
      deviceFetchMessagesRef.current.scrollTop =
        deviceFetchMessagesRef.current.scrollHeight;
    }
  }, [deviceFetchMessages, deviceImportLoading]);

  const loadAttendanceLocks = async (): Promise<AttendanceLock[] | null> => {
    setIsLoadingLocks(true);
    try {
      const response = await attendanceService.getAllLocks();
      const data = response?.data || [];
      if (!Array.isArray(data)) {
        throw new Error("The attendance lock list returned an invalid response");
      }
      const activeLocks = data.filter((lock: AttendanceLock) => lock.active);
      setAttendanceLocks(activeLocks);
      return activeLocks;
    } catch (error: any) {
      showSnackbar(
        error?.response?.data?.message ?? error?.message ?? "Failed to load locked attendance dates",
        "error",
      );
      return null;
    } finally {
      setIsLoadingLocks(false);
    }
  };

  const openLockedDates = () => {
    setSelectedLock(null);
    setUnlockReason("");
    setLockedDatesOpen(true);
    void loadAttendanceLocks();
  };

  useEffect(() => {
    if (date) {
      sessionStorage.setItem("dailyRegisterDate", date);
      window.dispatchEvent(new Event("attendance-date-changed"));
    }
  }, [date]);

  useEffect(() => {
    if (!date) return;
    let cancelled = false;
    setIsLoadingProcessStatus(true);
    const fetchProcessStatus = async () => {
      try {
        const res: any = await attendanceService.getProcessAttendanceStatus({
          date,
          departmentId: departmentId === "All" ? undefined : departmentId || undefined,
        });
        if (!cancelled) {
          setProcessStatus(res?.data?.data ?? res?.data ?? {});
        }
      } catch {
        if (!cancelled) {
          setProcessStatus({});
          showSnackbar("Failed to fetch attendance processing status", "error");
        }
      } finally {
        if (!cancelled) setIsLoadingProcessStatus(false);
      }
    };
    fetchProcessStatus();
    return () => { cancelled = true; };
  }, [date, departmentId]);

  const flattenGroupedStagedPunches = (data: any): StagedPunch[] => {
    const root = data?.data ?? data;
    if (!Array.isArray(root)) return [];

    const looksGrouped = root.length > 0 && root[0]?.records !== undefined;
    if (!looksGrouped) return root as StagedPunch[];

    return root.flatMap((group: any) =>
      Array.isArray(group?.records) ? group.records : [],
    );
  };

  const loadStagedPunches = useCallback(async () => {
    setLoadingStagedPunches(true);
    setStagedPunchCheckFailed(false);
    try {
      const data = await biometricService.getStagedPunches({
        from: date,
        to: date,
        status: buildStatusParam(statusFilter),
        unit: unitParam(timeUnit),
        groupByDepartment,
        departmentId: departmentId === "All" ? undefined : departmentId,
      });
      const list = groupByDepartment
        ? flattenGroupedStagedPunches(data)
        : (Array.isArray(data) ? data : []);
      setStagedPunches(list);
      setHasStagedPunches(list.length > 0);
      loadTodaySummary();
      return list;
    } catch {
      setStagedPunches([]);
      setHasStagedPunches(false);
      setStagedPunchCheckFailed(true);
      return null;
    } finally {
      setLoadingStagedPunches(false);
    }
  }, [date, statusFilter, timeUnit, groupByDepartment, departmentId]);

  const loadRegister = useCallback(async (showGlobalSpinner = true) => {
    setLoading(true);
    if (showGlobalSpinner) showSpinner();
    try {
      const staged = await loadStagedPunches();
      if (staged === null) {
        setEmployees([]);
        setTotal(0);
        return;
      }

      if (staged.length === 0) {
        const res: any = await attendanceService.getRegister({
          startDate: date,
          endDate: date,
          departmentId: departmentId === "All" ? undefined : departmentId,
          branchId: session?.branchId || undefined,
          status: buildStatusParam(statusFilter),
          unit: unitParam(timeUnit),
          groupByDepartment,
        });
        const data = res?.data?.data ?? res?.data;
        let employeesData: RegisterEmployee[];
        if (groupByDepartment && Array.isArray(data) && data[0]?.records !== undefined) {
          employeesData = data.flatMap((g: any) => g.records ?? []);
        } else {
          employeesData = Array.isArray(data) ? data : (data?.content ?? []);
        }
        setEmployees(employeesData);
        setTotal(data?.totalElements ?? (Array.isArray(data) ? data.length : 0));
        // ── NEW: hydrate pending corrections from the API ──
        setHasPendingCorrections(
          employeesData.some((e: RegisterEmployee) => e.correctionPending === true),
        );
      } else {
        const mapped: RegisterEmployee[] = staged.map((s) => ({
          employeeId: s.employeeId,
          employeeName: s.employeeName,
          employeeCode: s.employeeCode,
          department: s.department ?? "",
          designation: s.designation ?? "",
          template: s.template ?? "",
          checkInTime: s.checkInTime ?? null,
          checkOutTime: s.checkOutTime ?? null,
          checkInDate: s.checkInTime ? dayjs(s.checkInTime).format("YYYY-MM-DD") : null,
          checkOutDate: s.checkOutTime ? dayjs(s.checkOutTime).format("YYYY-MM-DD") : null,
          shiftCode: s.shiftCode,
          shiftStart: toHHmm(s.shiftStart ?? ""),
          shiftEnd: toHHmm(s.shiftEnd ?? ""),
          status: s.status == "checked_in" ? "missed_punch" : s.status,
          workedMinutes: s.workedMinutes,
          lateMinutes: s.lateMinutes,
          earlyOutMinutes: s.earlyOutMinutes,
          overtimeMinutes: s.overtimeMinutes,
          correctionPending: false,
          movement: s.movement ?? [],
        } as any));
        setEmployees(mapped);
        setTotal(mapped.length);
        // ── NEW: hydrate pending corrections from staged data ──
        setHasPendingCorrections(
          mapped.some((e) => (e as any).correctionPending === true),
        );
      }
    } catch {
      showSnackbar("Failed to load daily register", "error");
    } finally {
      setLoading(false);
      if (showGlobalSpinner) hideSpinner();
    }
  }, [date, departmentId, statusFilter, loadStagedPunches, timeUnit, groupByDepartment, session?.branchId]);

  const unlockAttendanceDate = async () => {
    if (!selectedLock || !unlockReason.trim()) return;
    if (selectedLock.startDate > date || selectedLock.endDate < date) {
      showSnackbar("Select a lock that includes the current attendance date", "warning");
      return;
    }

    setIsUnlockingDate(true);
    try {
      await attendanceService.unlockDate({
        date,
        reason: unlockReason.trim(),
      });
      showSnackbar("Attendance date unlocked. You can now edit and reprocess it.", "success");
      setSelectedLock(null);
      setUnlockReason("");
      const activeLocks = await loadAttendanceLocks();

      try {
        const response: any = await attendanceService.getProcessAttendanceStatus({
          date,
          departmentId: departmentId === "All" ? undefined : departmentId || undefined,
        });
        setProcessStatus(response?.data?.data ?? response?.data ?? {});
      } catch (error: any) {
        const dateStillLocked = activeLocks?.some(
          (lock) => lock.startDate <= date && lock.endDate >= date,
        );
        if (dateStillLocked === false) {
          setProcessStatus((current: any) => ({ ...current, processed: true, locked: false }));
        }
        showSnackbar(
          error?.response?.data?.message ?? error?.message ?? "Date was unlocked, but its status could not be refreshed",
          "error",
        );
      }
      await loadRegister();
      // ── NEW: unlock re-enables editing — reset per-date edit flags ──
      setHasEditsSinceProcess(false);
      setHasPendingCorrections(false);
      try {
        localStorage.setItem(
          `attendanceEdits:${date}`,
          JSON.stringify({ hasEditsSinceProcess: false, hasPendingCorrections: false }),
        );
      } catch { }
    } catch (error: any) {
      showSnackbar(
        error?.response?.data?.message ?? error?.message ?? "Failed to unlock attendance date",
        "error",
      );
    } finally {
      setIsUnlockingDate(false);
    }
  };

  const exportRegister = async (format: RegisterExportFormat) => {
    setExportMenuAnchor(null);
    setExporting(true);
    showSpinner();
    try {
      const res: any = await attendanceService.getRegister({
        startDate: date,
        endDate: date,
        departmentId: departmentId === "All" ? undefined : departmentId || undefined,
        branchId: session?.branchId || undefined,
        status: buildStatusParam(statusFilter),
        exportFormat: format,
        groupByDepartment,
        unit: unitParam(timeUnit),
      });
      const fileUrl = res?.data?.fileUrl;
      if (typeof fileUrl !== "string" || !fileUrl.trim()) {
        throw new Error("The attendance export did not return a file");
      }

      const extension = format === "excel" ? "xlsx" : format;
      await apiService.downloadFromPath(
        fileUrl,
        `attendance-register_${date}.${extension}`,
      );
      showSnackbar("Attendance register exported successfully", "success");
    } catch (error: any) {
      showSnackbar(
        error?.response?.data?.message ?? error?.message ?? "Failed to export attendance register",
        "error",
      );
    } finally {
      setExporting(false);
      hideSpinner();
    }
  };

  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    success: number;
    failed: number;
    errors: string[] | any[];
    rows: any[];
    source?: string | null;
    importType?: string | null;
    periodStart?: string | null;
    periodEnd?: string | null;
    totalPunches?: number;
    daysImported?: number;
    skipped?: any;
    skippedEmployees?: {
      employeeId: string;
      employeeName: string;
      source?: string;
      skippedPunches?: number;
      dates?: string[];
      reason?: string;
    }[];
  } | null>(null);

  const [punchImportOpen, setPunchImportOpen] = useState(false);
  const [punchSource, setPunchSource] = useState("biometric");
  const [punchNetworkType, setPunchNetworkType] = useState<"lan" | "other">("lan");
  const [punchEntries, setPunchEntries] = useState<any[]>([]);
  const [punchImporting, _setPunchImporting] = useState(false);
  const [punchImportResult, setPunchImportResult] = useState<any>(null);
  const [deviceFetchSummary, setDeviceFetchSummary] = useState({
    total: 0,
    matched: 0,
    unknown: 0,
  });
  const [devices, setDevices] = useState<BiometricDevice[]>([]);
  const [employeesData, setEmployeesData] = useState<Employee[]>([]);

  useEffect(() => {
    sessionStorage.setItem("dailyRegisterTimeUnit", timeUnit);
  }, [timeUnit]);

  const loadTodaySummary = useCallback(async () => {
    try {
      const res: any = await attendanceService.getToday({ date });
      const data = res?.data?.data ?? res?.data;
      setTodaySummary(data ?? null);
    } catch (err: any) {
      showSnackbar(err.message, "error");
    }
  }, [date]);

  const loadHolidays = useCallback(async () => {
    try {
      const d = dayjs(date);
      const res: any = await attendanceService.getHolidays({
        year: d.year(),
        month: d.month() + 1,
      });
      const data = res?.data?.holidays ?? res?.data;
      setHolidays(Array.isArray(data) ? data : []);
    } catch (err: any) {
      showSnackbar(err.message, "error");
    }
  }, [date]);

  useEffect(() => {
    loadRegister();
  }, [loadRegister]);

  useEffect(() => {
    loadTodaySummary();
  }, [loadTodaySummary]);

  useEffect(() => {
    loadHolidays();
  }, [loadHolidays]);

  useEffect(() => {
    Promise.all([
      departmentService.getActiveDepartments(),
      biometricService.getAllDevices(),
      employeeService.getEmployees({ includeActive: true, branch: session?.branchId || undefined, }),
    ])
      .then(([depRes, devRes, empRes]: any[]) => {
        setDepartments(
          Array.isArray(depRes.data?.content || depRes.data)
            ? depRes.data?.content || depRes.data
            : [],
        );
        setDevices(
          Array.isArray(devRes.data?.content || devRes.data || devRes)
            ? devRes.data?.content || devRes.data || devRes
            : [],
        );
        setEmployeesData(
          Array.isArray(empRes.data?.content || empRes.data || empRes)
            ? empRes.data?.content || empRes.data || empRes
            : [],
        );
      })
      .catch(() => { });
  }, []);

  const todayHoliday = holidays.find((h) => h.date === date);

  function openPunch(emp: RegisterEmployee, type: "checkIn" | "checkOut") {
    if (!canEditPunchTimes) {
      showSnackbar("Punch details can only be edited while staged punches exist", "warning");
      return;
    }
    setPunchEmployee(emp);
    setPunchType(type);
    setPunchTime(dayjs(`${date}T00:00:00`).toISOString());
    setPunchRemarks("");
    setPunchDialogOpen(true);
  }

  async function submitPunch() {
    if (!canEditPunchTimes) {
      showSnackbar("Punch details can only be edited while staged punches exist", "warning");
      setPunchDialogOpen(false);
      return;
    }
    if (!punchEmployee || !punchTime) return;
    if (!isValidPunchTime(punchTime)) {
      showSnackbar("Please select a valid time before confirming", "warning");
      return;
    }

    setSubmitting(true);
    try {
      if (punchType === "checkIn") {
        await attendanceService.checkIn({
          employeeId: punchEmployee.employeeId,
          checkInTime: punchTime,
          markedBy: session?.user.userId,
          remarks: punchRemarks || undefined,
        });
      } else {
        await attendanceService.checkOut({
          employeeId: punchEmployee.employeeId,
          checkOutTime: punchTime,
          markedBy: session?.user.userId,
          remarks: punchRemarks || undefined,
        });
      }
      showSnackbar(
        `${punchType === "checkIn" ? "Check-in" : "Check-out"} marked for ${punchEmployee.employeeName}`,
        "success",
      );
      // ── NEW: manual punch = edit ──
      setHasEditsSinceProcess(true);
      setPunchDialogOpen(false);
      loadRegister();
      loadTodaySummary();
    } catch (err: any) {
      showSnackbar(
        err?.response?.data?.message ?? "Failed to mark attendance",
        "error",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function submitBulkStatus() {
    if (selected.size === 0) {
      showSnackbar("Select at least one employee", "warning");
      return;
    }
    setSubmitting(true);
    try {
      await attendanceService.postDailyStatus({
        processDate: date,
        employeeIds: Array.from(selected),
        remarks: bulkRemarks || undefined,
      } as any);
      showSnackbar(`Daily status posted for ${selected.size} employees`, "success");
      setBulkDialogOpen(false);
      setBulkRemarks("");
      setSelected(new Set());
      loadRegister();
    } catch (err: any) {
      showSnackbar(
        err?.response?.data?.message ?? "Failed to post daily status",
        "error",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function submitBulkCheckin(employeesToCheckin = bulkCheckinEmployees) {
    if (employeesToCheckin.length === 0) {
      showSnackbar("Select at least one employee", "warning");
      return;
    }

    setBulkCheckinSubmitting(true);
    showSpinner();
    try {
      const response: any = await attendanceService.bulkCheckin({
        employeeIds: employeesToCheckin.map((e) => e.employeeId),
        checkinTime: bulkCheckinTime,
        reason: bulkCheckinRemarks,
        markedBy: session?.user.userId || "system",
      });
      const data = response?.data?.data ?? response?.data;
      setBulkActionResult({
        open: true,
        type: "checkIn",
        total: data.total || 0,
        success: data.checkedIn || 0,
        skipped: data.skipped || 0,
        errors: data.errors || 0,
        results: data.results || [],
      });
      showSnackbar(
        `Bulk check-in completed: ${data.checkedIn || 0} successful, ${data.skipped || 0} skipped`,
        data.errors > 0 ? "warning" : "success",
      );
      setHasEditsSinceProcess(true);
      setBulkCheckinEmployees([]);
      setBulkCheckinRemarks("");
      setBulkCheckinOpen(false);
      setSelectAllChecked(false);
      setSelected(new Set());
      loadRegister();
      loadTodaySummary();
    } catch (err: any) {
      showSnackbar(
        err?.response?.data?.message ?? "Bulk check-in failed",
        "error",
      );
    } finally {
      setBulkCheckinSubmitting(false);
      hideSpinner();
    }
  }

  async function submitBulkCheckout(employeesToCheckout = bulkCheckinEmployees) {
    if (employeesToCheckout.length === 0) {
      showSnackbar("Select at least one employee", "warning");
      return;
    }
    setBulkCheckoutSubmitting(true);
    showSpinner();
    try {
      const response: any = await attendanceService.bulkCheckOut({
        employeeIds: employeesToCheckout.map((e) => e.employeeId),
        checkoutTime: bulkCheckoutTime,
        reason: bulkCheckoutRemarks,
        markedBy: session?.user.userId || "system",
      });
      const data = response?.data?.data ?? response?.data;
      setBulkActionResult({
        open: true,
        type: "checkOut",
        total: data.total || 0,
        success: data.checkedOut || 0,
        skipped: data.skipped || 0,
        errors: data.errors || 0,
        results: data.results || [],
        checkoutTime: data.checkoutTime,
      });

      showSnackbar(
        `Bulk check-out completed: ${data.checkedOut || 0} successful, ${data.skipped || 0} skipped`,
        data.errors > 0 ? "warning" : "success",
      );
      setHasEditsSinceProcess(true);
      setBulkCheckinEmployees([]);
      setBulkCheckoutRemarks("");
      setBulkCheckinOpen(false);
      setSelectAllChecked(false);
      setSelected(new Set());
      loadRegister();
      loadTodaySummary();
    } catch (err: any) {
      showSnackbar(
        err?.response?.data?.message ?? "Bulk check-out failed",
        "error",
      );
    } finally {
      setBulkCheckoutSubmitting(false);
      hideSpinner();
    }
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    const selectable = employees.filter((e) => e.status !== "leave");
    if (selected.size === selectable.length && selectable.length > 0) {
      setSelected(new Set());
      setSelectAllChecked(false);
    } else {
      setSelected(new Set(selectable.map((e) => e.employeeId)));
      setSelectAllChecked(true);
    }
  }

  async function handleSendReminders() {
    if (!reminderMessage.trim()) {
      showSnackbar("Please enter a reminder message", "warning");
      return;
    }
    const employeeIds = employeesToRem
      .map((e: any) => e.id)
      .filter(Boolean);

    if (employeeIds.length === 0) {
      showSnackbar("No valid employees selected", "warning");
      return;
    }

    setSendingReminders(true);
    showSpinner();
    try {
      await attendanceService.sendReminders({
        recipientType: reminderType,
        reminderMessage: reminderMessage,
        employeeIds,
        sendVia: sendVia,
      });
      showSnackbar(`Reminders sent successfully`, "success");
      setReminderDialogOpen(false);
      setReminderMessage("");
      setEmployeesToRem([]);
    } catch (err: any) {
      showSnackbar(
        err?.response?.data?.message ?? "Failed to send reminders",
        "error",
      );
    } finally {
      setSendingReminders(false);
      hideSpinner();
    }
  }

  const handleSendViaChange = (event: any) => {
    const value = event.target.value;
    if (value.length === 0) {
      showSnackbar("Please select at least one channel", "warning");
      return;
    }
    setSendVia(value);
  };

  const SUCCESS_ROW_MESSAGES = new Set([
    "imported",
    "success",
    "staged to punch_data",
    "staged",
  ]);

  async function handleImportFile() {
    if (!importFile) {
      showSnackbar("Please select a file to import", "warning");
      return;
    }
    setImporting(true);
    setImportResult(null);
    showSpinner();
    try {
      const ext = importFile.name.split(".").pop()?.toLowerCase();
      const format = ext === "xlsx" || ext === "xls" ? "excel" : "csv";

      const res: any = await attendanceService.stageAttendanceFile(
        { format, source: importSource, type: importType },
        importFile,
      );
      const data = res?.data?.data ?? res?.data;
      if (!data) throw new Error("The server did not return an attendance import result");

      const totalPunches = Number(data.totalPunches ?? 0);
      const daysImported = Number(data.daysImported ?? 0);
      const failed = Number(data.errors ?? 0);

      const success =
        daysImported > 0 ? daysImported : Math.max(totalPunches - failed, 0);

      const errors: string[] = Array.isArray(data.rows)
        ? data.rows
          .filter((r: any) => {
            const m = String(r?.message ?? "").toLowerCase();
            return m && !SUCCESS_ROW_MESSAGES.has(m) && !m.startsWith("skipped");
          })
          .map((r: any) =>
            r.employeeCode ? `${r.employeeCode}: ${r.message}` : String(r.message),
          )
        : [];

      showSnackbar(
        failed === 0
          ? `Staged ${success} records`
          : failed === totalPunches
            ? `All ${totalPunches} records failed`
            : `Staged ${success} / ${totalPunches} (${failed} failed)`,
        failed === 0 ? "success" : failed === totalPunches ? "error" : "warning",
      );

      setImportResult({
        success,
        failed,
        errors,
        rows: data.rows || [],
        source: data.source ?? null,
        importType: data.importType ?? null,
        periodStart: data.periodStart ?? null,
        periodEnd: data.periodEnd ?? null,
        totalPunches,
        daysImported,
        skipped: Number(data.skipped ?? 0),
        skippedEmployees: Array.isArray(data.skippedEmployees)
          ? data.skippedEmployees
          : [],
      });

      await loadRegister();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || "Failed to import attendance";
      showSnackbar(msg, "error");
      setImportResult({ success: 0, failed: 1, errors: [msg], rows: [] });
    } finally {
      setImporting(false);
      hideSpinner();
    }
  }

  function addPunchEntry() {
    setPunchEntries([
      ...punchEntries,
      {
        id: Date.now().toString(),
        employeeId: "",
        employeeCode: "",
        employeeName: "",
        employeeData: null,
        timestamp: dayjs().toISOString(),
        deviceId: "",
        punchType: "IN",
        machineInOutGridId: "",
      },
    ]);
  }

  function updatePunchEntry(index: number, field: string, value: string) {
    const updated = [...punchEntries];
    updated[index] = { ...updated[index], [field]: value };
    setPunchEntries(updated);
  }

  function removePunchEntry(index: number) {
    setPunchEntries(punchEntries.filter((_, i) => i !== index));
  }

  function handleEmployeeSelect(val: any, index: number) {
    const updated = [...punchEntries];
    updated[index] = {
      ...updated[index],
      employeeId: val?.id || "",
      employeeName: val?.name || "",
      employeeData: val,
      employeeCode: val?.employeeId || val?.employeeCode || "",
    };
    setPunchEntries(updated);
  }

  function clearPunchEntries() {
    setPunchEntries([]);
    setPunchImportResult(null);
    setDeviceFetchSummary({ total: 0, matched: 0, unknown: 0 });
  }

  const statCards = todaySummary
    ? [
      { label: "Total Employees", value: todaySummary.totalEmployees, color: "text-blue-600", border: "border-blue-500" },
      { label: "Present", value: todaySummary.present, color: "text-green-600", border: "border-green-500" },
      { label: "Late", value: todaySummary.late, color: "text-amber-600", border: "border-amber-500" },
      { label: "Absent", value: todaySummary.absent, color: "text-red-500", border: "border-red-500" },
      { label: "On Leave", value: todaySummary.onLeave, color: "text-violet-600", border: "border-violet-500" },
      { label: "Irregular", value: todaySummary.irregular || todaySummary.missedPunchCount, color: "text-pink-600", border: "border-pink-500" },
      { label: "Attendance %", value: todaySummary.attendancePercentage, color: "text-emerald-600", border: "border-emerald-500" },
    ]
    : [];

  const handleEmployee = async (employee: any) => {
    if (!employee) return;
    const employeeId = employee.id || employee.employeeId;
    if (!employeeId) return;

    if (employeesToRem.find((e: any) => (e.employeeId ?? e.id) === employeeId)) {
      showSnackbar("Employee already added", "warning");
      return;
    }
    setEmployeesToRem([...employeesToRem, employee]);
    if (!selected.has(employeeId)) {
      const newSelected = new Set(selected);
      newSelected.add(employeeId);
      setSelected(newSelected);
    }
  };

  const handleOpenReminderDialog = () => {
    if (selected.size > 0) {
      const selectedEmployees = employees.filter((emp) => selected.has(emp.employeeId));
      setEmployeesToRem(selectedEmployees);
    } else {
      setEmployeesToRem([]);
    }
    setReminderDialogOpen(true);
  };

  const handleSelectDevice = (deviceId: string) => {
    setSelectedDeviceIds((prev) => {
      if (prev.includes(deviceId)) {
        return prev.filter((id) => id !== deviceId);
      } else {
        return [...prev, deviceId];
      }
    });
  };

  const handleSelectAllDevices = () => {
    if (selectAllDevices) {
      setSelectedDeviceIds([]);
    } else {
      setSelectedDeviceIds(devices.map((d) => d.id));
    }
    setSelectAllDevices(!selectAllDevices);
  };

  const handleFetchFromDevices = async () => {
    if (!punchImportFromDate || !punchImportToDate) {
      showSnackbar("Please select both From Date and To Date", "warning");
      return;
    }

    if (selectedDeviceIds.length === 0) {
      showSnackbar("Please select at least one device", "warning");
      return;
    }

    if (dayjs(punchImportToDate).isBefore(dayjs(punchImportFromDate))) {
      showSnackbar("End date must be after start date", "warning");
      return;
    }

    const selectedDevicesData = devices.filter((d) => selectedDeviceIds.includes(d.id));
    const deviceIpsWithPorts = selectedDevicesData.flatMap((device) => {
      const ipAddress =
        punchNetworkType === "lan"
          ? device.ipAddress
          : device.staticIpAddress?.trim();
      return ipAddress ? [`${ipAddress}:${device.port || 4370}`] : [];
    });
    if (deviceIpsWithPorts.length !== selectedDevicesData.length) {
      showSnackbar(
        punchNetworkType === "other"
          ? "Add a static IP address to each selected device before fetching over another network"
          : "A selected device is missing its LAN IP address",
        "warning",
      );
      return;
    }

    let employeesToCheck = employeesData;
    if (session?.branchId) {
      employeesToCheck = employeesData.filter(
        (emp: any) => emp.branchId === session?.branchId || emp.branch?.id === session.branchId
      );
    }

    const employeesWithoutMid = employeesToCheck.filter(
      (emp: any) => !emp.midNo || emp.midNo.trim() === ""
    );

    if (employeesWithoutMid.length > 0) {
      setEmployeesWithoutMidNo(employeesWithoutMid);
      setPendingFetchParams({
        fromDate: punchImportFromDate,
        toDate: punchImportToDate,
        deviceIps: deviceIpsWithPorts,
        networkType: punchNetworkType,
      });
      setMidNoWarningDialog(true);
      return;
    }

    await proceedWithFetch(deviceIpsWithPorts, punchNetworkType);
  };

  const proceedWithFetch = async (
    deviceIpsWithPorts: string[],
    networkType: "lan" | "other",
  ) => {
    setDeviceFetchMessages([]);
    setDeviceImportLoading(true);
    setStagingPunches(true);

    try {
      const payload = {
        from_date: punchImportFromDate,
        to_date: punchImportToDate,
        deviceIps: deviceIpsWithPorts,
        network_type: networkType,
        onMessages: setDeviceFetchMessages,
      }
      const result: any = await biometricService.fetchLogs(payload);

      const punchesData = result?.data || result || [];

      if (punchesData.length === 0) {
        showSnackbar("No punch logs found for the selected devices and date range", "info");
        return;
      }
      const newPunchEntriesFilter: any = punchesData.map((punch: any) => {
        const matchedEmp = employeesData.find((emp) => emp.midNo == punch.mid_no);
        return {
          ...punch,
          employeeName: matchedEmp ? matchedEmp.name : "Unknown",
          employeeCode: matchedEmp ? matchedEmp.employeeId : "Unknown",
          employeeId: matchedEmp ? matchedEmp.id : "Unknown",
          deviceId: punch.machineInOutGridId || punch.deviceId || "",
          punchType: punch.punchType || "IN",
        };
      });
      const newPunchEntries = newPunchEntriesFilter.filter(
        (item: any) => item.employeeId !== "Unknown",
      );

      const unknownCount = newPunchEntriesFilter.length - newPunchEntries.length;
      setDeviceFetchSummary((previous) => ({
        total: previous.total + punchesData.length,
        matched: previous.matched + newPunchEntries.length,
        unknown: previous.unknown + unknownCount,
      }));

      setPunchEntries((prev) => [...prev, ...newPunchEntries]);

      try {
        await biometricService.stagePunches({
          from: punchImportFromDate,
          to: punchImportToDate,
        });
        await loadRegister(false);
        showSnackbar(
          `Fetched ${punchesData.length} logs: ${newPunchEntries.length} matched, ${unknownCount} unknown — staged successfully`,
          "success",
        );
      } catch (stageErr: any) {
        showSnackbar(
          `Fetched ${punchesData.length} logs but staging failed: ${stageErr?.message ?? "Unknown error"}`,
          "warning",
        );
      }
    } catch (err: any) {
      showSnackbar(
        err?.message || "Failed to fetch punch logs from devices",
        "error",
      );
    } finally {
      setDeviceImportLoading(false);
      setStagingPunches(false);
      setPendingFetchParams(null);
    }
  };

  const getSummaryHeader = () => {
    const today = dayjs().format("YYYY-MM-DD");
    const selectedDate = dayjs(date);

    if (date === today) {
      return "Today's Summary";
    } else {
      return `Summary for ${selectedDate.format("DD MMM YYYY")}`;
    }
  };

  const isValidPunchTime = (timeStr: string): boolean => {
    if (!timeStr) return false;
    const d = dayjs(timeStr);
    if (!d.isValid()) return false;
    return d.hour() !== 0 || d.minute() !== 0 || d.second() !== 0;
  };

  const selectableEmployees = employees.filter((e) => e.status !== "leave");

  const visibleColumnCount =
    2 +
    COLUMN_CONFIG.filter((c) => showColumn(c.key)).length +
    1;

  const runAttendance = async () => {
    // ── NEW: block until corrections are approved ──
    if (hasPendingCorrections) {
      showSnackbar(
        "There are pending punch corrections for this date. Approve or reject them before processing attendance.",
        "warning",
      );
      return;
    }

    showSpinner();
    try {
      const result = await biometricService.runAttendance({ from: date, to: date });
      showSnackbar(
        `Attendance committed: ${result.daysImported} day(s), ${result.totalPunches} punches` +
        (result.skipped ? `, ${result.skipped} skipped` : "") +
        (result.errors ? `, ${result.errors} errors` : ""),
        result.errors > 0 ? "warning" : "success",
      );

      // Register now holds the records; staged buffer is empty
      const response: any = await attendanceService.getRegister({
        startDate: date,
        endDate: date,
        departmentId: departmentId === "All" ? undefined : departmentId || undefined,
        branchId: session?.branchId || undefined,
        status: buildStatusParam(statusFilter),
        unit: unitParam(timeUnit),
      });
      const data = response?.data?.data ?? response?.data;
      const employeesData = Array.isArray(data) ? data : (data?.content ?? []);
      setEmployees(employeesData);
      setTotal(data?.totalElements ?? (Array.isArray(data) ? data.length : 0));
      await loadStagedPunches();
      await loadTodaySummary();

      // ── NEW: reset edit flags on successful commit ──
      setHasEditsSinceProcess(false);

      // ── NEW: go straight to the Process page so the user can validate + process ──
      navigate(
        `/attendance/process?fromDate=${encodeURIComponent(date)}&toDate=${encodeURIComponent(date)}`,
      );
    } catch (error: any) {
      showSnackbar(
        error?.response?.data?.message ?? error?.message ?? "Failed to run attendance",
        "error",
      );
    } finally {
      hideSpinner();
    }
  };

  const getDisplayStatus = (emp: RegisterEmployee): string => {
    const rawStatus = (emp.status ?? "").toString().toLowerCase();

    if (rawStatus === "irregular") {
      const earlyOut = Number(emp.earlyOutMinutes ?? 0);
      const late = Number(emp.lateMinutes ?? 0);

      if (earlyOut > 0 && late > 0) return "lateinearlyout";
      if (earlyOut > 0 && late === 0) return "earlyout";
    }

    return rawStatus;
  };

  const hasIrregular = employees.some((emp) => {
    const raw = (emp.status ?? "").toString().toLowerCase();
    const display = getDisplayStatus(emp);
    return (
      raw === "irregular" ||
      raw === "missed_punch" ||
      raw === "checked_in" ||
      display === "irregular" ||
      display === "lateinearlyout" ||
      display === "earlyout"
    );
  });

  const employeesMissingShift = employees.filter(
    (emp) => emp.status !== "leave" && isShiftMissing(emp),
  );
  const hasMissingShift = employeesMissingShift.length > 0;

  const buildMovementRows = (movements: any[]): MovementRow[] => {
    const rawMovements = dedupeMovements(movements ?? []);

    const hasTime = (m: any) => m?.time != null && String(m.time).trim() !== "";

    const punchMovements = rawMovements.filter(hasTime);
    const permissionOnlyMovements = rawMovements.filter(
      (m: any) =>
        !hasTime(m) &&
        (m?.permissionType || String(m?.type ?? "").toUpperCase() === "PERMISSION"),
    );

    const paired: MovementRow[] = pairMovements(punchMovements).map((p, i) => {
      const rawOut = punchMovements.find(
        (m: any) =>
          dayjs(m.time).isSame(dayjs(p.outTime)) &&
          (m.type === "OUT" || m.type === "out"),
      ) as any;
      const rawIn = p.inTime
        ? (punchMovements.find(
          (m: any) =>
            dayjs(m.time).isSame(dayjs(p.inTime)) &&
            (m.type === "IN" || m.type === "in"),
        ) as any)
        : null;
      return {
        kind: "punch",
        index: p.index ?? i + 1,
        outTime: p.outTime,
        inTime: p.inTime ?? null,
        durationMinutes: p.durationMinutes ?? null,
        permissionType:
          rawOut?.permissionType ?? rawIn?.permissionType ?? null,
        requestNumber:
          rawOut?.requestNumber ?? rawIn?.requestNumber ?? null,
        outMovement: rawOut,
        inMovement: rawIn,
      } as any;
    });

    const permissionRows: MovementRow[] = permissionOnlyMovements.map(
      (m: any, i) => {
        const durationMinutes =
          m.durationMinutes != null
            ? Number(m.durationMinutes)
            : m.hours != null
              ? Number(m.hours) * 60
              : null;
        return {
          kind: "permission",
          index: paired.length + i + 1,
          durationMinutes,
          permissionType: m.permissionType ?? null,
          requestNumber: m.requestNumber ?? null,
          saving: false,
        };
      },
    );

    return [...paired, ...permissionRows];
  };

  // ── OPEN MOVEMENTS ───────────────────────────────────────────────────────
  const openMovements = (emp: RegisterEmployee) => {
    const rows = buildMovementRows(emp.movement ?? []);
    setMovementEmployee(emp);
    setMovementRows(rows);
    setMovementDialogOpen(true);
  };

  const extractMovementsFor = (payload: any, employeeId: string): any[] => {
    const root = payload?.data ?? payload;

    if (Array.isArray(root)) {
      const looksLikeMovements = root.length === 0 || root.some(
        (m: any) =>
          m?.time != null ||
          m?.permissionType != null ||
          String(m?.type ?? "").toUpperCase() === "PERMISSION" ||
          String(m?.type ?? "").toUpperCase() === "OUT" ||
          String(m?.type ?? "").toUpperCase() === "IN",
      );
      if (looksLikeMovements) return root;

      const match = root.find((e: any) => e?.employeeId === employeeId);
      if (match) {
        return Array.isArray(match.movement) ? match.movement : [];
      }
      return [];
    }

    if (root && typeof root === "object") {
      if (root.employeeId === employeeId) {
        return Array.isArray(root.movement) ? root.movement : [];
      }
      if (Array.isArray(root.movement)) return root.movement;
    }

    return [];
  };

  const refreshMovement = async (emp?: RegisterEmployee) => {
    const target = emp ?? movementEmployee;
    if (!target || refreshingMovementFor) return;

    setRefreshingMovementFor(target.employeeId);
    try {
      const response = await biometricService.getStagedEmployeeMovement(
        target.employeeId,
        { from: date, to: date },
      );

      const list = extractMovementsFor(response, target.employeeId);
      const rows = buildMovementRows(list);

      setEmployees((prev) =>
        prev.map((e) =>
          e.employeeId === target.employeeId ? { ...e, movement: list } : e,
        ),
      );

      if (movementEmployee?.employeeId === target.employeeId) {
        setMovementEmployee({ ...movementEmployee, movement: list });
        setMovementRows(rows);
      }

      const tripCount = rows.length;
      showSnackbar(
        tripCount > 0
          ? `Found ${tripCount} movement${tripCount !== 1 ? "s" : ""}`
          : "No movements found for this employee",
        tripCount > 0 ? "success" : "info",
      );
    } catch (err: any) {
      showSnackbar(
        err?.response?.data?.message ?? err?.message ?? "Failed to refresh movements",
        "error",
      );
    } finally {
      setRefreshingMovementFor(null);
    }
  };

  // ── CLASSIFY MOVEMENT ────────────────────────────────────────────────────
  const handleMovementClassify = async (
    row: MovementRow,
    value: "official" | "personal" | "break",
  ) => {
    if (!movementEmployee) return;
    if (movementSavingIdx != null) return;
    if ((row as any).kind === "permission") return;

    const existingType = getMovementPermissionType(row);
    if (existingType) return;

    const rowOutTime = (row as any).outTime as string | undefined;
    const rowInTime = (row as any).inTime as string | null | undefined;

    setMovementRows((prev) =>
      prev.map((r) =>
        r.index === row.index ? { ...r, saving: true } : r,
      ),
    );
    setMovementSavingIdx(row.index);

    try {
      let permissionRequestId: string | null = null;

      if ((value === "official" || value === "personal") && rowOutTime) {
        const created: any = await permissionRequestService.createPermission({
          employeeId: movementEmployee.employeeId,
          permissionType: value === "official" ? "official_work" : "personal_work",
          date: dayjs(movementEmployee.checkInDate ?? date).format("YYYY-MM-DD"),
          departureTime: dayjs(rowOutTime).format("HH:mm:ss"),
          expectedReturnTime: dayjs(
            rowInTime ?? movementEmployee.checkOutTime ?? new Date(),
          ).format("HH:mm:ss"),
          destination: "Biometric Movement",
          reason: value,
          generateGatePassSlip: true,
          hours: "",
        });
        permissionRequestId = created?.id ?? created?.data?.id ?? null;
      }

      setMovementRows((prev) =>
        prev.map((r) =>
          r.index === row.index
            ? {
              ...r,
              classification: value,
              permissionType:
                value === "official"
                  ? "OFFICIAL_WORK"
                  : value === "personal"
                    ? "PERSONAL_WORK"
                    : (r as any).permissionType,
              permissionRequestId,
              saving: false,
            }
            : r,
        ),
      );

      setEmployees((prev) =>
        prev.map((e) => {
          if (e.employeeId !== movementEmployee.employeeId) return e;
          const updatedMovements = (e.movement ?? []).map((m: any) => {
            const sameOut =
              rowOutTime &&
              m?.time &&
              dayjs(m.time).isSame(dayjs(rowOutTime)) &&
              (m.type === "OUT" || m.type === "out");
            const sameIn =
              rowInTime &&
              m?.time &&
              dayjs(m.time).isSame(dayjs(rowInTime)) &&
              (m.type === "IN" || m.type === "in");
            if (!sameOut && !sameIn) return m;
            if (value === "official") {
              return {
                ...m,
                source: "PERMISSION",
                permissionType: "OFFICIAL_WORK",
                requestNumber: permissionRequestId ?? m.requestNumber,
              };
            }
            if (value === "personal") {
              return {
                ...m,
                source: "PERMISSION",
                permissionType: "PERSONAL_WORK",
                requestNumber: permissionRequestId ?? m.requestNumber,
              };
            }
            return { ...m, classification: "break" };
          });
          return { ...e, movement: updatedMovements };
        }),
      );

      showSnackbar(
        value === "break"
          ? `Movement #${row.index} marked as break`
          : `Permission request (${value}) created for movement #${row.index}`,
        "success",
      );

      await loadStagedPunches();
    } catch (err: any) {
      setMovementRows((prev) =>
        prev.map((r) =>
          r.index === row.index ? { ...r, saving: false } : r,
        ),
      );
      showSnackbar(
        err?.response?.data?.message ?? err?.message ?? "Failed to classify movement",
        "error",
      );
    } finally {
      setMovementSavingIdx(null);
    }
  };

  const clearStagedPunches = () => {
    showConfirmDialog({
      title: "Clear Staged Punches",
      message: `Delete all staged punches for ${dayjs(date).format("DD MMM YYYY")}? This only clears the Redis staging buffer — committed attendance records and raw device punches are not affected.`,
      confirmText: "Clear",
      onConfirm: async () => {
        showSpinner();
        try {
          const counts: any = await biometricService.deleteStagedPunches({
            from: date,
            to: date,
          });
          const removed =
            counts?.removed ??
            (typeof counts === "number" ? counts : 0);

          showSnackbar(
            removed > 0
              ? `Cleared ${removed} staged punch${removed === 1 ? "" : "es"}`
              : "No staged punches to clear",
            "success",
          );
          await loadRegister();
          await loadTodaySummary();
        } catch (err: any) {
          showSnackbar(
            err?.response?.data?.message ?? err?.message ?? "Failed to clear staged punches",
            "error",
          );
        } finally {
          hideSpinner();
        }
      },
    });
  };

  const getRowPermissionType = (row: MovementRow): string | null =>
    getMovementPermissionType(row);

  const handlePrev = () => {
    const current = date ? dayjs(date) : dayjs();
    const prev = current.subtract(1, 'day');
    if (prev.isAfter(dayjs(), 'day')) return;
    setDate(prev.format('YYYY-MM-DD'));
  };

  const handleNext = () => {
    const current = date ? dayjs(date) : dayjs();
    const next = current.add(1, 'day');
    if (next.isAfter(dayjs(), 'day')) return;
    setDate(next.format('YYYY-MM-DD'));
  };

  return (
    <div className="p-4 space-y-3">
      {stagedPunchCheckFailed && (
        <Alert severity="error">
          Staged punches could not be checked. Punch editing and attendance processing are disabled until the check succeeds.
        </Alert>
      )}

      {hasMissingShift && (
        <Alert
          severity="warning"
          action={
            <Button
              color="inherit"
              size="small"
              className="!text-[12px] !font-semibold"
              startIcon={<OpenInNewOutlined className="!w-4" />}
              onClick={goToShiftMaster}
            >
              Go to Shift Master
            </Button>
          }
        >
          <span className="text-[12px]">
            <strong>{employeesMissingShift.length}</strong> staged record
            {employeesMissingShift.length !== 1 ? "s have" : " has"} check-in/check-out
            punches but <strong>no shift assigned</strong>. Either pick a shift from the
            Shift column (click the cell) or add the shift timings in Shift Master, then
            re-run attendance.
          </span>
        </Alert>
      )}

      {hasPendingCorrections && (
        <Alert severity="warning" icon={<PendingActionsOutlined fontSize="small" />}>
          <span className="text-[12px]">
            There are <strong>pending punch corrections</strong> for this date. Processing
            attendance is blocked until they are approved or rejected.
          </span>
        </Alert>
      )}

      {hasEditsSinceProcess && processStatus?.processed && !processStatus?.locked && (
        <Alert severity="info" icon={<WarningAmberOutlined fontSize="small" />}>
          <span className="text-[12px]">
            You have edited punches after processing. <strong>Reprocess attendance</strong> before
            closing & finalizing.
          </span>
        </Alert>
      )}

      <div className="flex items-center justify-between">
        <div className="text-[12px] font-bold text-gray-500">{getSummaryHeader()}</div>

        <div className="flex gap-2">
          <Button
            size="small"
            variant="outlined"
            className="!text-primary !border-primary"
            startIcon={<CloudUploadOutlined className="!w-4" />}
            onClick={() => setImportDialogOpen(true)}
          >
            Import from File
          </Button>
          <Button
            size="small"
            variant="outlined"
            className="!text-primary !border-primary"
            startIcon={<PunchClockOutlined className="!w-4" />}
            onClick={() => setPunchImportOpen(true)}
          >
            Import Punches
          </Button>
          <Button
            size="small"
            variant="outlined"
            className="!text-primary !border-primary"
            startIcon={<LockOpenOutlined className="!w-4" />}
            onClick={openLockedDates}
          >
            Locked Dates
          </Button>

          {!loading && !isLoadingProcessStatus && (
            <>
              {processStatus?.processed === true && processStatus?.locked === true ? (
                <Button
                  size="small"
                  variant="outlined"
                  color="warning"
                  startIcon={<LockOutlined className="!w-4" />}
                  onClick={openLockedDates}
                >
                  Closed
                </Button>
              ) : processStatus?.processed === true && processStatus?.locked === false ? (
                // ── NEW: reprocess label depends on whether there are pending edits ──
                hasEditsSinceProcess ? (
                  <Button
                    size="small"
                    variant="contained"
                    color="warning"
                    startIcon={<PlayArrowOutlined className="!w-4" />}
                    onClick={() =>
                      navigate(
                        `/attendance/process?fromDate=${encodeURIComponent(date)}&toDate=${encodeURIComponent(date)}&reprocess=true`,
                      )
                    }
                  >
                    Reprocess Required
                  </Button>
                ) : (
                  <Button
                    size="small"
                    variant="contained"
                    color="success"
                    startIcon={<PlayArrowOutlined className="!w-4" />}
                    onClick={() =>
                      navigate(
                        `/attendance/process?fromDate=${encodeURIComponent(date)}&toDate=${encodeURIComponent(date)}&reprocess=true`,
                      )
                    }
                  >
                    Re-process
                  </Button>
                )
              ) : processStatus?.processed === false && processStatus?.locked === false ? (
                <Button
                  size="small"
                  variant="contained"
                  color="success"
                  startIcon={<PlayArrowOutlined className="!w-4" />}
                  onClick={() => {
                    if (hasStagedPunches && !loadingStagedPunches && !stagedPunchCheckFailed) {
                      if (hasPendingCorrections) {
                        showSnackbar(
                          "Resolve pending corrections before running attendance.",
                          "warning",
                        );
                        return;
                      }
                      void runAttendance();
                    } else {
                      navigate(
                        `/attendance/process?fromDate=${encodeURIComponent(date)}&toDate=${encodeURIComponent(date)}`,
                      );
                    }
                  }}
                  disabled={hasPendingCorrections}
                  title={
                    hasPendingCorrections
                      ? "Pending corrections must be approved before processing"
                      : undefined
                  }
                >
                  {hasStagedPunches && !loadingStagedPunches && !stagedPunchCheckFailed
                    ? `Commit & Process (${stagedPunches.length})`
                    : "Process Attendance"}
                </Button>
              ) : null}
              {hasStagedPunches && !loadingStagedPunches && !stagedPunchCheckFailed && (
                <Tooltip
                  title="Delete all staged punches for this date. Committed attendance and raw punches are kept."
                  arrow
                >
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    startIcon={<DeleteOutlined className="!w-4" />}
                    onClick={clearStagedPunches}
                  >
                    Clear Logs
                  </Button>
                </Tooltip>
              )}
              {hasPendingCorrections && (
                <Chip
                  size="small"
                  color="warning"
                  icon={<PendingActionsOutlined className="!w-4" />}
                  label="Corrections pending"
                  onClick={() => navigate(
                    `/attendance/management/corrections`,
                  )}
                />
              )}
            </>
          )}
        </div>
      </div>

      {statCards.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-2">
          {statCards.map(({ label, value, color, border }) => (
            <div key={label} className={`border ${border} rounded-lg p-1 text-center`}>
              <div className={`text-[16px] font-bold ${color}`}>{value ? value : 0}</div>
              <div className="text-[12px] text-gray-500">{label}</div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-3 border border-gray-200 p-2 rounded-md justify-between flex-wrap">
        <div className="flex items-center gap-2">
          <FilterListOutlined className="text-gray-600" fontSize="small" />
          <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
            <DatePicker
              value={date ? dayjs(date) : null}
              onChange={(newValue, context) => {
                if (context.validationError == null) {
                  setDate(newValue ? dayjs(newValue).format("YYYY-MM-DD") : "");
                }
              }}
              format="DD/MM/YYYY"
              maxDate={dayjs()}
              slotProps={{
                textField: {
                  slotProps: {
                    input: {
                      startAdornment: (
                        <div style={{ display: "flex", alignItems: "center" }}>
                          <IconButton size="small" onClick={handlePrev}>
                            <ChevronLeftOutlined fontSize="small" className="text-gray-600" />
                          </IconButton>
                          <IconButton size="small" onClick={handleNext}>
                            <ChevronRightOutlined fontSize="small" className="text-gray-600" />
                          </IconButton>
                        </div>
                      ),
                    },
                  },
                },
              }}
            />
          </LocalizationProvider>
          <FormControl sx={{ minWidth: 150 }}>
            <InputLabel>Department</InputLabel>
            <Select
              value={departmentId}
              label="Department"
              onChange={(e) => setDepartmentId(e.target.value)}
              sx={selectSx}
            >
              <MenuItem value="All">All Departments</MenuItem>
              {departments.map((d) => (
                <MenuItem key={d.id} value={d.id}>
                  {d.departmentName}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {todayHoliday && (
            <div className="bg-primary-100 !whitespace-nowrap !px-2 !py-2 rounded-md">
              <span className="text-[12px] text-black mr-2">
                Holiday: {todayHoliday?.name}
              </span>
              {todayHoliday?.type && (
                <span className="text-[12px] text-primary font-bold">
                  ({todayHoliday?.type})
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <ToggleButtonGroup
            size="small"
            exclusive
            value={timeUnit}
            onChange={(_, val) => val && setTimeUnit(val)}
            aria-label="time display unit"
          >
            <ToggleButton value="min" className="text-gray-800 " sx={{
              px: 1.5, py: 0.25, textTransform: "none", fontSize: 12, "&.Mui-selected": {
                background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
                color: "#fff",
              },
            }}>
              min
            </ToggleButton>
            <ToggleButton value="hrs" className="text-gray-800" sx={{
              px: 1.5, py: 0.25, textTransform: "none", fontSize: 12, "&.Mui-selected": {
                background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
                color: "#fff",
              },
            }}>
              hrs
            </ToggleButton>
          </ToggleButtonGroup>
          <div className="flex items-center gap-1 flex-wrap">
            {STATUS_CHIP_OPTIONS.map((o) => {
              const isIrregularOption = o.value === "irregular" || o.value === "missed_out";
              const shouldBlink = isIrregularOption && (hasIrregular) && statusFilter !== o.value;
              return (
                <Chip
                  key={o.value}
                  label={o.label}
                  size="small"
                  variant={statusFilter === o.value ? "filled" : "outlined"}
                  color={statusFilter === o.value ? "primary" : "default"}
                  onClick={() => setStatusFilter(o.value)}
                  className={`cursor-pointer text-gray-800 ${shouldBlink && stagedPunches.length > 0 ? "!bg-red-500 !text-white animate-blink" : ""}`}
                  sx={{
                    borderRadius: "8px",
                    fontWeight: statusFilter === o.value ? 600 : 400,
                    ...(statusFilter === o.value && {
                      background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
                      color: "white",
                      "&:hover": {
                        background: "linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)",
                      },
                    }),
                  }}
                />
              )
            })}
          </div>

          <Tooltip title="Refresh data" arrow>
            <IconButton
              size="small"
              onClick={() => {
                loadRegister();
                loadTodaySummary();
              }}
              sx={{
                borderRadius: "10px",
                padding: "8px",
                "&:hover": { transform: "rotate(90deg)" },
              }}
            >
              <RefreshOutlined fontSize="small" className="text-gray-500 !w-4" />
            </IconButton>
          </Tooltip>

          <Tooltip title="Export attendance">
            <IconButton
              size="small"
              disabled={exporting}
              onClick={(event) => setExportMenuAnchor(event.currentTarget)}
              aria-label="Export attendance register"
            >
              <FileDownloadOutlined fontSize="small" className="text-gray-500 !w-4" />
            </IconButton>
          </Tooltip>
          <Menu
            anchorEl={exportMenuAnchor}
            open={Boolean(exportMenuAnchor)}
            onClose={() => setExportMenuAnchor(null)}
          >
            <MenuItem onClick={() => void exportRegister("excel")}>Export as Excel</MenuItem>
            <MenuItem onClick={() => void exportRegister("pdf")}>Export as PDF</MenuItem>
            <MenuItem onClick={() => void exportRegister("csv")}>Export as CSV</MenuItem>
            <MenuItem onClick={() => void exportRegister("html")}>Export as HTML</MenuItem>
          </Menu>
        </div>
      </div>

      {selected.size > 0 && (
        <div className="flex items-center gap-2 bg-primary/5 border border-gray-200 rounded-lg px-3 py-2 flex-wrap">
          <GroupOutlined fontSize="small" className="text-gray-500" />
          <span className="text-[12px] text-green-700 font-bold">
            {selected.size} selected
          </span>
          <div className="flex items-center gap-2 ml-2 flex-wrap">
            <Button
              size="small"
              variant="contained"
              className="!bg-primary"
              startIcon={<PlaylistAddCheckCircleOutlined fontSize="small" />}
              onClick={() => {
                setBulkActionType("checkIn");
                const selectedEmployees = employees.filter((emp) =>
                  selected.has(emp.employeeId),
                );
                setBulkCheckinEmployees(selectedEmployees);
                setBulkCheckinOpen(true);
              }}
            >
              Bulk Action
            </Button>
            <Button
              size="small"
              variant="contained"
              className="!bg-primary"
              startIcon={<NotificationsActiveOutlined className="!w-4" />}
              onClick={handleOpenReminderDialog}
            >
              Send Reminders {selected.size > 0 && `(${selected.size})`}
            </Button>
            <Button
              size="small"
              variant="outlined"
              className="!text-gray-800 !border-gray-200"
              onClick={() => {
                setSelected(new Set());
                setSelectAllChecked(false);
              }}
            >
              Clear
            </Button>
          </div>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-sm overflow-hidden">
        <div className="flex">
          <div className="flex-1 min-w-0">
            <TableContainer
              className={`${todayHoliday && selected.size > 0
                ? "max-h-[calc(100vh-565px)]"
                : selected.size > 0 || todayHoliday
                  ? "max-h-[calc(100vh-200px)]"
                  : "max-h-[calc(100vh-420px)]"
                }`}
            >
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell className="!sticky left-0 !z-40">
                      <Checkbox
                        size="small"
                        color="primary"
                        className="text-gray-800"
                        indeterminate={
                          selected.size > 0 && selected.size < selectableEmployees.length
                        }
                        checked={
                          selectableEmployees.length > 0 &&
                          selected.size === selectableEmployees.length
                        }
                        onChange={toggleSelectAll}
                      />
                    </TableCell>
                    <TableCell className="!font-bold !sticky left-[68px] !z-40">
                      Emp Name
                    </TableCell>
                    {showColumn("department") && (
                      <TableCell className="!font-bold">Department</TableCell>
                    )}
                    {showColumn("shift") && (
                      <TableCell className="!font-bold">Shift</TableCell>
                    )}
                    {showColumn("checkInDate") && (
                      <TableCell className="!font-bold">Check In Date</TableCell>
                    )}
                    {showColumn("checkInTime") && (
                      <TableCell className="!font-bold">Check In Time</TableCell>
                    )}
                    {showColumn("checkOutDate") && (
                      <TableCell className="!font-bold">Check Out Date</TableCell>
                    )}
                    {showColumn("checkOutTime") && (
                      <TableCell className="!font-bold">Check Out Time</TableCell>
                    )}
                    {showColumn("earlyOut") && (
                      <TableCell className="!font-bold">Early Out ({timeUnit})</TableCell>
                    )}
                    {showColumn("late") && (
                      <TableCell className="!font-bold">Late ({timeUnit})</TableCell>
                    )}
                    {showColumn("overtime") && (
                      <TableCell className="!font-bold">Overtime ({timeUnit})</TableCell>
                    )}
                    {showColumn("worked") && (
                      <TableCell className="!font-bold">Worked ({timeUnit})</TableCell>
                    )}
                    {showColumn("movement") && (
                      <TableCell className="!font-bold">Movement</TableCell>
                    )}
                    {showColumn("status") && (
                      <TableCell className="!font-bold !sticky right-[2px] !z-40">
                        Status
                      </TableCell>
                    )}
                    <TableCell className="!font-bold !sticky right-0 !z-40">
                      Action
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {loading ? (
                    <TableRow>{/* Loading placeholder */}</TableRow>
                  ) : employees.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={visibleColumnCount} align="center" className="py-8">
                        <div className="text-[12px] text-gray-400 pt-7">
                          No records for {dayjs(date).format("DD MMM YYYY")}
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    employees.map((emp, i) => {
                      const isLeave = emp.status === "leave";
                      const isEditing = inlineEditInProgress === emp.employeeId;

                      // const displayCheckInDate = emp.checkInDate
                      //   ? dayjs(emp.checkInDate).format("DD MMM YYYY")
                      //   : null;

                      // const displayCheckInTime = emp.checkInTime
                      //   ? dayjs(emp.checkInTime).format("HH:mm:ss")
                      //   : null;

                      // const displayCheckOutDate = emp.checkOutDate
                      //   ? dayjs(emp.checkOutDate).format("DD MMM YYYY")
                      //   : null;

                      // const displayCheckOutTime = emp.checkOutTime
                      //   ? dayjs(emp.checkOutTime).format("HH:mm:ss")
                      //   : null;

                      // const lockCheckInDate = !!emp.checkInDate;
                      // const lockCheckOutDate = !!emp.checkOutDate;

                      const canEditShift = !isLeave && !processStatus.locked;
                      const shiftMissing = !isLeave && isShiftMissing(emp);

                      const movementTripCount = buildMovementRows(emp.movement ?? []).length;

                      return (
                        <TableRow
                          key={emp.employeeId || i}
                          sx={{
                            ...getRowColor(i),
                          }}
                        >
                          <TableCell className="!sticky left-0 !z-20 bg-inherit">
                            <Checkbox
                              size="small"
                              color="primary"
                              className="!border-red-500 text-gray-800"
                              checked={selected.has(emp.employeeId)}
                              onChange={() => toggleSelect(emp.employeeId)}
                              disabled={isLeave}
                            />{" "}
                            <span>{i + 1}</span>
                          </TableCell>
                          <TableCell className="!sticky left-[68px] !z-20 bg-inherit ">
                            <div className="flex items-center gap-1 text-[12px]">
                              <div>
                                {emp.employeeName} ({emp.employeeCode})
                              </div>
                            </div>
                            <div className="text-blue-500">{emp.template || "-"}</div>
                          </TableCell>

                          {/* {showColumn("department") && (
                            <TableCell>
                              <div className="text-[12px]">{emp.department || "-"}</div>
                              <div className="text-blue-500">{emp.designation || "-"}</div>
                            </TableCell>
                          )}

                          {showColumn("shift") && (
                            <TableCell data-edit-cell="shiftCode" sx={{ py: 0.25, px: 0.5 }}>
                              {isEditingField(emp.employeeId, "shiftCode") && canEditShift ? (
                                <Autocomplete<ShiftOption, false, false, false>
                                  size="small"
                                  autoFocus
                                  options={shiftList}
                                  getOptionLabel={(o) => o.name + " (" + o.code + ")"}
                                  value={
                                    shiftList.find(
                                      (s) => s.code === (draftShiftCode ?? emp.shiftCode ?? ""),
                                    ) ?? null
                                  }
                                  onChange={(_, val) => {
                                    if (!val) return;
                                    commitShiftCode(emp, val.code);
                                  }}
                                  onBlur={closeField}
                                  sx={{
                                    width: "150px",
                                    "& .MuiOutlinedInput-root": {
                                      padding: "0 2px 0 5px !important",
                                      fontSize: 12,
                                      minHeight: "26px",
                                      height: "26px",
                                    },
                                    "& .MuiAutocomplete-input": {
                                      padding: "4px 0 4px 4px !important",
                                      fontSize: 12,
                                    },
                                    "& .MuiAutocomplete-endAdornment": {
                                      right: "2px !important",
                                      "& .MuiIconButton-root": {
                                        padding: "0 !important",
                                        fontSize: 14,
                                      },
                                    },
                                  }}
                                  renderInput={(p) => (
                                    <TextField
                                      {...p}
                                      size="small"
                                      variant="outlined"
                                      sx={{
                                        ...inlineInputSx,
                                        "& .MuiInputBase-input": { padding: "4px 4px !important" },
                                      }}
                                    />
                                  )}
                                />
                              ) : shiftMissing ? (
                                <div
                                  className="flex items-center gap-1.5 min-w-[110px] px-1 py-0.5 rounded bg-amber-50 border border-amber-200"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <Tooltip
                                    title="Biometric punches exist but no shift is assigned. Assign a shift here or add the timings in Shift Master."
                                    arrow
                                  >
                                    <WarningAmberOutlined className="!w-4 !h-4 text-amber-600 shrink-0" />
                                  </Tooltip>

                                  <div className="flex flex-col leading-tight min-w-0">
                                    <span className="text-[11px] font-semibold text-amber-700 truncate">
                                      No shift
                                    </span>
                                    <span className="text-[10px] text-amber-600/80 truncate">
                                      punches present
                                    </span>
                                  </div>

                                  <div className="ml-auto flex items-center gap-0.5">
                                    {canEditShift && (
                                      <Tooltip title="Assign a shift to this record" arrow>
                                        <IconButton
                                          size="small"
                                          className="!p-0.5 !text-primary hover:!bg-primary/10"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            openField(emp.employeeId, "shiftCode", emp.shiftCode ?? null);
                                          }}
                                        >
                                          <Add className="!w-3.5 !h-3.5" />
                                        </IconButton>
                                      </Tooltip>
                                    )}
                                    <Tooltip title="Open Shift Master to add the shift timings" arrow>
                                      <IconButton
                                        size="small"
                                        className="!p-0.5 !text-primary hover:!bg-primary/10"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          goToShiftMaster();
                                        }}
                                      >
                                        <OpenInNewOutlined className="!w-3.5 !h-3.5" />
                                      </IconButton>
                                    </Tooltip>
                                  </div>
                                </div>
                              ) : (
                                <div
                                  onClick={() =>
                                    canEditShift &&
                                    openField(emp.employeeId, "shiftCode", emp.shiftCode ?? null)
                                  }
                                  title={canEditShift ? "Click to edit shift" : undefined}
                                  tabIndex={canEditShift ? 0 : -1}
                                  onKeyDown={(e) => {
                                    if (!canEditShift) return;
                                    if (e.key === "Enter" || e.key === " ") {
                                      e.preventDefault();
                                      openField(emp.employeeId, "shiftCode", emp.shiftCode ?? null);
                                    }
                                  }}
                                  className={`min-w-[70px] text-[12px] p-1 rounded-sm flex items-center gap-1.5 ${canEditShift
                                    ? "cursor-pointer hover:bg-blue-50 hover:ring-1 hover:ring-blue-300"
                                    : ""
                                    }`}
                                >
                                  <span
                                    className="w-2.5 h-2.5 rounded-full border border-gray-300 shrink-0"
                                    style={{
                                      backgroundColor: shiftColorMap[emp.shiftCode ?? ""] || "#9ca3af",
                                    }}
                                  />
                                  <span>{emp.shiftCode || "-"}</span>
                                </div>
                              )}
                              <div className="text-primary font-bold text-[11px] leading-tight">
                                {emp.shiftStart || "-"} - {emp.shiftEnd || "-"}
                              </div>
                            </TableCell>
                          )}

                          {showColumn("checkInDate") && (
                            <TableCell data-edit-cell="checkInDate">
                              <div className="flex items-center gap-1">
                                {isEditingField(emp.employeeId, "checkInDate") && canEditPunchTimes && !processStatus.locked ? (
                                  <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
                                    <DateTimePicker
                                      value={draftDateTime}
                                      onChange={(newValue) => setDraftDateTime(newValue)}
                                      format="DD/MM/YYYY HH:mm:ss"
                                      ampm={false}
                                      maxDateTime={dayjs()}
                                      disabled={isLeave || isEditing || !canEditPunchTimes}
                                      slotProps={{
                                        textField: {
                                          variant: "outlined",
                                          autoFocus: true,
                                          onKeyDown: (e) => {
                                            if (e.key === "Enter") {
                                              e.preventDefault();
                                              commitAndMoveNext(emp, "checkInDate");
                                            } else if (e.key === "Escape") {
                                              closeField();
                                            }
                                          },
                                          onBlur: (e) => handleFieldBlur(e, emp, "checkInDate"),
                                          sx: {
                                            ...inlineInputSx,
                                            width: "140px",
                                            ".MuiPickersInputBase-root.MuiPickersOutlinedInput-root": {
                                              padding: "0 2px 0 5px !important",
                                            },
                                          },
                                        },
                                        popper: { sx: { zIndex: (theme) => theme.zIndex.modal + 10 } },
                                      }}
                                    />
                                  </LocalizationProvider>
                                ) : (
                                  <InlineDisplay
                                    value={displayCheckInDate}
                                    onClick={() =>
                                      !isLeave &&
                                      canEditPunchTimes &&
                                      !isEditing &&
                                      !processStatus.locked &&
                                      !lockCheckInDate &&
                                      openField(
                                        emp.employeeId,
                                        "checkInDate",
                                        dayjs(emp.checkInTime || emp.checkInDate || date),
                                      )
                                    }
                                    disabled={isLeave || isEditing || lockCheckInDate || !canEditPunchTimes}
                                  />
                                )}
                              </div>
                            </TableCell>
                          )}

                          {showColumn("checkInTime") && (
                            <TableCell data-edit-cell="checkInTime">
                              <div className="flex items-center gap-1">
                                {isEditingField(emp.employeeId, "checkInTime") && canEditPunchTimeFields ? (
                                  <LocalizationProvider dateAdapter={AdapterDayjs}>
                                    <TimePicker
                                      ampm={false}
                                      value={draftDateTime}
                                      onChange={(newValue) => setDraftDateTime(newValue)}
                                      format="HH:mm:ss"
                                      disabled={isLeave || isEditing || !canEditPunchTimeFields}
                                      slotProps={{
                                        textField: {
                                          size: "small",
                                          variant: "outlined",
                                          autoFocus: true,
                                          onKeyDown: (e) => {
                                            if (e.key === "Enter") {
                                              e.preventDefault();
                                              commitAndMoveNext(emp, "checkInTime");
                                            } else if (e.key === "Escape") {
                                              closeField();
                                            }
                                          },
                                          onBlur: (e) => handleFieldBlur(e, emp, "checkInTime"),
                                          sx: {
                                            ...inlineInputSx,
                                            width: "80px",
                                            "& .MuiInputBase-input": {
                                              color:
                                                (emp.status ?? "").toString().toLowerCase().match(/irregular|missed|checked_?in/)
                                                  ? "#dc2626"
                                                  : emp.checkInTime
                                                    ? "#15803d"
                                                    : "#ef4444",
                                            },
                                            ".MuiPickersInputBase-root.MuiPickersOutlinedInput-root": {
                                              padding: "5px !important",
                                            },
                                          },
                                        },
                                        popper: { sx: { zIndex: (theme) => theme.zIndex.modal + 10 } },
                                      }}
                                    />
                                  </LocalizationProvider>
                                ) : (
                                  <InlineDisplay
                                    value={displayCheckInTime}
                                    onClick={() =>
                                      !isLeave &&
                                      canEditPunchTimeFields &&
                                      !isEditing &&
                                      !processStatus.locked &&
                                      openField(
                                        emp.employeeId,
                                        "checkInTime",
                                        emp.checkInTime ? dayjs(emp.checkInTime) : null,
                                      )
                                    }
                                    disabled={isLeave || isEditing || !canEditPunchTimeFields}
                                    className={punchTimeColor(emp, "checkInTime")}
                                  />
                                )}
                              </div>
                            </TableCell>
                          )}

                          {showColumn("checkOutDate") && (
                            <TableCell data-edit-cell="checkOutDate">
                              <div className="flex items-center gap-1">
                                {isEditingField(emp.employeeId, "checkOutDate") && canEditPunchTimes && !processStatus.locked ? (
                                  <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
                                    <DateTimePicker
                                      value={draftDateTime}
                                      onChange={(newValue) => setDraftDateTime(newValue)}
                                      format="DD/MM/YYYY HH:mm:ss"
                                      ampm={false}
                                      maxDateTime={dayjs()}
                                      minDateTime={emp.checkInTime ? dayjs(emp.checkInTime) : undefined}
                                      disabled={isLeave || isEditing || !emp.checkInTime || !canEditPunchTimes}
                                      slotProps={{
                                        textField: {
                                          size: "small",
                                          variant: "outlined",
                                          autoFocus: true,
                                          onKeyDown: (e) => {
                                            if (e.key === "Enter") {
                                              e.preventDefault();
                                              commitAndMoveNext(emp, "checkOutDate");
                                            } else if (e.key === "Escape") {
                                              closeField();
                                            }
                                          },
                                          onBlur: (e) => handleFieldBlur(e, emp, "checkOutDate"),
                                          sx: {
                                            ...inlineInputSx,
                                            width: "140px",
                                            "& .MuiInputBase-input": {
                                              color: emp.checkOutDate ? "#1f2937" : "#9ca3af",
                                            },
                                            ".MuiPickersInputBase-root.MuiPickersOutlinedInput-root": {
                                              padding: "0 2px 0 5px !important",
                                            },
                                          },
                                        },
                                        popper: { sx: { zIndex: (theme) => theme.zIndex.modal + 10 } },
                                      }}
                                    />
                                  </LocalizationProvider>
                                ) : (
                                  <InlineDisplay
                                    value={displayCheckOutDate}
                                    onClick={() =>
                                      !isLeave &&
                                      canEditPunchTimes &&
                                      !isEditing &&
                                      !processStatus.locked &&
                                      emp.checkInTime &&
                                      !lockCheckOutDate &&
                                      openField(
                                        emp.employeeId,
                                        "checkOutDate",
                                        dayjs(emp.checkOutTime || emp.checkOutDate || date),
                                      )
                                    }
                                    disabled={isLeave || isEditing || !emp.checkInTime || lockCheckOutDate || !canEditPunchTimes}
                                  />
                                )}
                              </div>
                            </TableCell>
                          )}

                          {showColumn("checkOutTime") && (
                            <TableCell data-edit-cell="checkOutTime">
                              <div className="flex items-center gap-1">
                                {isEditingField(emp.employeeId, "checkOutTime") && canEditPunchTimeFields ? (
                                  <LocalizationProvider dateAdapter={AdapterDayjs}>
                                    <TimePicker
                                      ampm={false}
                                      value={draftDateTime}
                                      onChange={(newValue) => setDraftDateTime(newValue)}
                                      format="HH:mm:ss"
                                      disabled={isLeave || isEditing || !emp.checkInTime || !canEditPunchTimeFields}
                                      slotProps={{
                                        textField: {
                                          size: "small",
                                          variant: "outlined",
                                          autoFocus: true,
                                          onKeyDown: (e) => {
                                            if (e.key === "Enter") {
                                              e.preventDefault();
                                              commitAndMoveNext(emp, "checkOutTime");
                                            } else if (e.key === "Escape") {
                                              closeField();
                                            }
                                          },
                                          onBlur: (e) => handleFieldBlur(e, emp, "checkOutTime"),
                                          sx: {
                                            ...inlineInputSx,
                                            width: "80px",
                                            "& .MuiInputBase-input": {
                                              color:
                                                (emp.status ?? "").toString().toLowerCase().match(/irregular|missed|checked_?in/)
                                                  ? "#dc2626"
                                                  : emp.checkOutTime
                                                    ? "#2563eb"
                                                    : "#9ca3af",
                                            },
                                            ".MuiPickersInputBase-root.MuiPickersOutlinedInput-root": {
                                              padding: "5px !important",
                                            },
                                          },
                                        },
                                        popper: { sx: { zIndex: (theme) => theme.zIndex.modal + 10 } },
                                      }}
                                    />
                                  </LocalizationProvider>
                                ) : (
                                  <InlineDisplay
                                    value={displayCheckOutTime}
                                    onClick={() =>
                                      !isLeave &&
                                      canEditPunchTimeFields &&
                                      !isEditing &&
                                      !processStatus.locked &&
                                      emp.checkInTime &&
                                      openField(
                                        emp.employeeId,
                                        "checkOutTime",
                                        emp.checkOutTime ? dayjs(emp.checkOutTime) : null,
                                      )
                                    }
                                    disabled={isLeave || isEditing || !emp.checkInTime || !canEditPunchTimeFields}
                                    className={punchTimeColor(emp, "checkOutTime")}
                                  />
                                )}
                              </div>
                            </TableCell>
                          )}

                          {showColumn("earlyOut") && (
                            <TableCell>{displayUnitValue(emp.earlyOutMinutes)}</TableCell>
                          )}
                          {showColumn("late") && (
                            <TableCell>{displayUnitValue(emp.lateMinutes)}</TableCell>
                          )}
                          {showColumn("overtime") && (
                            <TableCell>{displayUnitValue(emp.overtimeMinutes)}</TableCell>
                          )}
                          {showColumn("worked") && (
                            <TableCell>{displayUnitValue(emp.workedMinutes)}</TableCell>
                          )}

                          {showColumn("movement") && (
                            <TableCell className="!sticky right-[99px] !z-20 bg-inherit">
                              {movementTripCount > 0 ? (
                                <div className="flex items-center gap-1">
                                  <Tooltip
                                    title={`${movementTripCount} movement(s) — click to review`}
                                  >
                                    <Button
                                      size="small"
                                      variant="outlined"
                                      className="!text-primary !border-primary !text-[11px] !py-0 !px-2 !min-w-0"
                                      startIcon={<SwapHorizOutlined className="!w-3.5 !h-3.5" />}
                                      onClick={() => openMovements(emp)}
                                    >
                                      {movementTripCount}
                                    </Button>
                                  </Tooltip>
                                  <Tooltip title="Refresh movements" arrow>
                                    <span>
                                      <IconButton
                                        size="small"
                                        disabled={refreshingMovementFor === emp.employeeId}
                                        onClick={() => void refreshMovement(emp)}
                                        sx={{ p: 0.5, color: "text.secondary" }}
                                      >
                                        {refreshingMovementFor === emp.employeeId ? (
                                          <CircularProgress size={14} />
                                        ) : (
                                          <RefreshOutlined className="!w-3 text-gray-500" />
                                        )}
                                      </IconButton>
                                    </span>
                                  </Tooltip>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1">
                                  <span className="text-gray-400 text-[12px]">-</span>
                                  <Tooltip title="Refresh movements" arrow>
                                    <span>
                                      <IconButton
                                        size="small"
                                        disabled={refreshingMovementFor === emp.employeeId}
                                        onClick={() => void refreshMovement(emp)}
                                        sx={{ p: 0.5, color: "text.secondary" }}
                                      >
                                        {refreshingMovementFor === emp.employeeId ? (
                                          <CircularProgress size={14} />
                                        ) : (
                                          <RefreshOutlined className="!w-3 text-gray-500" />
                                        )}
                                      </IconButton>
                                    </span>
                                  </Tooltip>
                                </div>
                              )}
                            </TableCell>
                          )}

                          {showColumn("status") && (
                            <TableCell className="!sticky right-[69px] !z-20 !bg-inherit">
                              {(() => {
                                const displayStatus = getDisplayStatus(emp);
                                const label =
                                  ATTENDANCE_STATUS_LABELS[displayStatus as keyof typeof ATTENDANCE_STATUS_LABELS] ??
                                  ATTENDANCE_STATUS_LABELS[emp.status] ??
                                  displayStatus;
                                const bg =
                                  ATTENDANCE_STATUS_BG[displayStatus as keyof typeof ATTENDANCE_STATUS_BG] ??
                                  ATTENDANCE_STATUS_BG[emp.status] ??
                                  "bg-gray-100 text-gray-600";

                                return (
                                  <div className="flex items-center gap-1">
                                    <span className={`px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${bg}`}>
                                      {label}
                                    </span>
                                    {emp.correctionPending && (
                                      <Tooltip title="Correction pending approval — blocks processing">
                                        <PendingActionsOutlined className="!w-4 !h-4 text-amber-500" />
                                      </Tooltip>
                                    )}
                                    {hasEditsSinceProcess && (
                                      <Tooltip title="Edited after processing — reprocess before finalizing">
                                        <WarningAmberOutlined className="!w-4 !h-4 text-orange-500" />
                                      </Tooltip>
                                    )}
                                  </div>
                                );
                              })()}
                            </TableCell>
                          )} */}
                          <RegisterRowCells
                            emp={emp}
                            i={i}
                            showColumn={showColumn}
                            timeUnit={timeUnit}
                            isLeave={isLeave}
                            isEditing={isEditing}
                            processStatus={processStatus}
                            canEditPunchTimes={canEditPunchTimes}
                            canEditPunchTimeFields={canEditPunchTimeFields}
                            canEditShift={canEditShift}
                            shiftMissing={shiftMissing}
                            shiftList={shiftList}
                            shiftColorMap={shiftColorMap}
                            draftDateTime={draftDateTime}
                            setDraftDateTime={setDraftDateTime}
                            isEditingField={isEditingField}
                            openField={openField}
                            commitShiftCode={commitShiftCode}
                            closeField={closeField}
                            commitAndMoveNext={commitAndMoveNext}
                            handleFieldBlur={handleFieldBlur}
                            goToShiftMaster={goToShiftMaster}
                            openMovements={openMovements}
                            movementTripCount={movementTripCount}
                            openCorrectionRequest={openCorrectionRequest}
                            displayUnitValue={displayUnitValue}
                            date={date}
                          />

                          <TableCell className="!sticky right-0 !z-20 !bg-inherit">
                            {!isLeave ? (
                              <div className="flex items-center gap-1">
                                {!emp.checkInTime && (
                                  <Tooltip title="Mark Check-in">
                                    <IconButton
                                      size="small"
                                      onClick={() => openPunch(emp, "checkIn")}
                                      disabled={!canEditPunchTimes}
                                      className="!text-green-700"
                                    >
                                      <LoginOutlined fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                )}
                                {emp.checkInTime && !emp.checkOutTime && (
                                  <Tooltip title="Mark Check-out">
                                    <IconButton
                                      size="small"
                                      onClick={() => openPunch(emp, "checkOut")}
                                      disabled={!canEditPunchTimes}
                                      className="!text-blue-600"
                                    >
                                      <LogoutOutlined fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                )}
                                {emp.checkInTime && emp.checkOutTime && (
                                  <Tooltip title="Marked">
                                    <IconButton size="small" className="!text-primary">
                                      <CheckCircleOutlined fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                )}
                              </div>
                            ) : (
                              <Tooltip title="On Leave">
                                <IconButton size="small" className="!text-violet-700">
                                  <CheckCircleOutlined fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </div>

          <div className="border-l border-gray-200 flex items-start pt-2 px-1">
            <div className="flex flex-col items-center gap-2">
              <Tooltip title="Show / hide columns" placement="left" arrow>
                <button
                  type="button"
                  onClick={(e) => setColumnMenuAnchor(e.currentTarget)}
                  className="flex flex-col items-center gap-1 px-1.5 py-2 rounded hover:bg-gray-100 text-gray-600"
                  aria-label="Column settings"
                >
                  <ViewColumnOutlined fontSize="small" />
                  <span
                    className="text-[10px] font-medium tracking-wide"
                    style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
                  >
                    Columns
                  </span>
                </button>
              </Tooltip>
              <Tooltip
                title={groupByDepartment ? "Ungroup by department" : "Group by department"}
                placement="left"
                arrow
              >
                <button
                  type="button"
                  onClick={() => setGroupByDepartment((v) => !v)}
                  className={`flex flex-col items-center gap-1 px-1.5 py-2 rounded transition-colors ${groupByDepartment
                    ? "bg-primary/10 text-primary"
                    : "hover:bg-gray-100 text-gray-600"
                    }`}
                  aria-label="Toggle group by department"
                  aria-pressed={groupByDepartment}
                >
                  <GroupOutlined fontSize="small" />
                  <span
                    className="text-[10px] font-medium tracking-wide"
                    style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
                  >
                    Group by Dept
                  </span>
                </button>
              </Tooltip>
            </div>

            <Menu
              anchorEl={columnMenuAnchor}
              open={Boolean(columnMenuAnchor)}
              onClose={() => setColumnMenuAnchor(null)}
              anchorOrigin={{ vertical: "top", horizontal: "left" }}
              transformOrigin={{ vertical: "top", horizontal: "right" }}
            >
              <div className="px-3 py-2 border-b border-gray-200 flex items-center justify-between">
                <span className="text-[12px] font-semibold text-gray-700">Columns</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    className="text-[11px] text-primary hover:underline"
                    onClick={() => setVisibleColumns({ ...DEFAULT_VISIBLE_COLUMNS })}
                  >
                    All
                  </button>
                  <span className="text-gray-300">|</span>
                  <button
                    type="button"
                    className="text-[11px] text-primary hover:underline"
                    onClick={() =>
                      setVisibleColumns(
                        COLUMN_CONFIG.reduce(
                          (acc, c) => ({ ...acc, [c.key]: false }),
                          {} as Record<ColumnKey, boolean>,
                        ),
                      )
                    }
                  >
                    None
                  </button>
                </div>
              </div>

              {COLUMN_CONFIG.map((col) => (
                <MenuItem
                  key={col.key}
                  dense
                  onClick={(e) => {
                    e.preventDefault();
                    toggleColumn(col.key);
                  }}
                  className="!py-0.5"
                >
                  <Checkbox
                    size="small"
                    checked={showColumn(col.key)}
                    className="!py-0.5 !pr-1 text-gray-800"
                  />
                  <span className="text-[12px] text-gray-700">{col.label}</span>
                </MenuItem>
              ))}
            </Menu>
          </div>
        </div>

        <div className="text-end text-gray-500 cursor-pointer p-2 text-[12px] hover:text-primary"
          onClick={() => setRecordsDialogOpen(true)}>
          Click here to show all {total} records
        </div>
      </div>

      {/* ─── DIALOGS ─── */}

      <Dialog
        open={correctionRequestOpen}
        onClose={() => {
          if (submittingCorrection) return;
          setCorrectionRequestOpen(false);
          setPendingCorrection(null);
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle className="border-b border-gray-200">Request Punch Time Correction</DialogTitle>
        <DialogContent className="!pt-2">
          <Alert severity="info" className="!mb-6">
            This attendance is already processed. The requested time will take effect only after approval.
          </Alert>
          <TextField
            label="Reason"
            value={correctionReason}
            onChange={(event) => setCorrectionReason(event.target.value)}
            multiline
            minRows={2}
            fullWidth
            required
            autoFocus
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
        </DialogContent>
        <DialogActions className="border-t border-gray-200">
          <Button
            onClick={() => {
              setCorrectionRequestOpen(false);
              setPendingCorrection(null);
            }}
            disabled={submittingCorrection}
            variant="outlined"
            className="!text-gray-800 !border-gray-200 !border"
          >
            Cancel
          </Button>
          <Button
            onClick={() => void submitCorrectionRequest()}
            disabled={submittingCorrection || !correctionReason.trim()}
            variant="contained"
            className="!bg-primary"
          >
            {submittingCorrection ? "Submitting..." : "Submit Request"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Check-in / Check-out Dialog */}
      <Dialog
        open={punchDialogOpen}
        onClose={() => setPunchDialogOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle className="flex items-center justify-between border-b border-gray-200 !p-2">
          <span className="!pl-4">
            {punchType === "checkIn" ? "Mark Check-in" : "Mark Check-out"}
          </span>
          <IconButton size="small" onClick={() => setPunchDialogOpen(false)}>
            <CloseOutlined fontSize="small" className="text-gray-800" />
          </IconButton>
        </DialogTitle>
        <DialogContent className="!p-4">
          <div className="space-y-5">
            {punchEmployee && (
              <div className="bg-head rounded px-3 py-2 text-[12px] mb-3">
                <span className="font-medium text-gray-800">
                  {punchEmployee.employeeName}
                </span>
                <span className="text-gray-500 ml-2">
                  ({punchEmployee.employeeCode})
                </span>
              </div>
            )}
            <LocalizationProvider dateAdapter={AdapterDayjs}>
              <DateTimePicker
                label={punchType === "checkIn" ? "Check-in Time" : "Check-out Time"}
                value={punchTime ? dayjs(punchTime) : null}
                format="DD/MM/YYYY HH:mm:ss"
                ampm={false}
                maxDateTime={dayjs()}
                minDateTime={
                  punchType === "checkOut" && punchEmployee?.checkInTime
                    ? dayjs(punchEmployee?.checkInTime)
                    : undefined
                }
                onChange={(newValue) => {
                  if (!newValue) {
                    setPunchTime("");
                    return;
                  }
                  const selected = dayjs(newValue);
                  if (selected.isAfter(dayjs())) {
                    return;
                  }
                  if (
                    punchType === "checkOut" &&
                    punchEmployee?.checkInTime &&
                    selected.isBefore(dayjs(punchEmployee.checkInTime))
                  ) {
                    return;
                  }
                  setPunchTime(selected.toISOString());
                }}
                slotProps={{
                  textField: {
                    size: "small",
                    fullWidth: true,
                    error: !isValidPunchTime(punchTime),
                  },
                }}
              />
            </LocalizationProvider>
            <TextField
              label="Remarks (optional)"
              fullWidth
              multiline
              rows={2}
              value={punchRemarks}
              onChange={(e) => setPunchRemarks(e.target.value)}
            />
          </div>
        </DialogContent>
        <DialogActions className="!border-t !border-gray-200 !p-4">
          <Button
            variant="outlined"
            className="!text-gray-800 !border-gray-200"
            onClick={() => setPunchDialogOpen(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            className="!bg-primary"
            onClick={submitPunch}
            disabled={submitting || !isValidPunchTime(punchTime)}
            startIcon={punchType === "checkIn" ? <LoginOutlined /> : <LogoutOutlined />}
          >
            {submitting
              ? "Saving..."
              : punchType === "checkIn"
                ? "Confirm Check-in"
                : "Confirm Check-out"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* MID No Warning Dialog */}
      <Dialog
        open={midNoWarningDialog}
        onClose={() => {
          setMidNoWarningDialog(false);
          setEmployeesWithoutMidNo([]);
          setPendingFetchParams(null);
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle className="flex items-center justify-between border-b border-gray-200 !p-2">
          <span className="!pl-4 flex items-center gap-2">
            <WarningAmberOutlined className="text-amber-500" />
            Employees Without MID Number
          </span>
          <IconButton
            size="small"
            onClick={() => {
              setMidNoWarningDialog(false);
              setEmployeesWithoutMidNo([]);
              setPendingFetchParams(null);
            }}
          >
            <CloseOutlined fontSize="small" className="text-gray-800" />
          </IconButton>
        </DialogTitle>

        <DialogContent className="!p-4">
          <div className="space-y-4">
            <Alert severity="warning" sx={{ py: 0.5 }}>
              <span className="text-[12px]">
                <strong>{employeesWithoutMidNo.length}</strong> employee
                {employeesWithoutMidNo.length !== 1 ? "s" : ""} do not have a MID number
                assigned. Their attendance logs will <strong>not</strong> be fetched from
                the biometric machine.
              </span>
            </Alert>

            <div className="border border-amber-200 rounded-lg overflow-hidden">
              <div className="bg-amber-50 px-3 py-2 border-b border-amber-200">
                <span className="text-[12px] font-medium text-amber-700">
                  Employees Without MID Number ({employeesWithoutMidNo.length})
                </span>
              </div>
              <div className="max-h-[200px] overflow-y-auto">
                {employeesWithoutMidNo.map((emp: any, index: number) => (
                  <div
                    key={emp.id || emp.employeeId || index}
                    className="flex items-center justify-between px-3 py-2 border-b border-gray-100 last:border-0"
                  >
                    <div>
                      <div className="text-sm font-medium text-gray-800">
                        {emp.name || emp.employeeName}
                      </div>
                      <div className="text-[12px] text-gray-500">
                        {emp.employeeId || emp.employeeCode}
                        {emp.department && ` • ${emp.department}`}
                      </div>
                    </div>
                    <Chip
                      label="No MID"
                      size="small"
                      className="!bg-amber-100 !text-amber-700"
                    />
                  </div>
                ))}
              </div>
            </div>

            <Alert severity="info" sx={{ py: 0.5 }}>
              <div className="text-[12px]">
                <strong>To fix this:</strong>
                <ul className="list-disc ml-4 mt-1 space-y-0.5">
                  <li>
                    Go to the <strong>Employees list</strong> and update the MID number
                    for each employee, or
                  </li>
                  <li>
                    Use <strong>Bulk Mapping</strong> in Device Integration to assign
                    MID numbers in bulk
                  </li>
                </ul>
              </div>
            </Alert>
          </div>
        </DialogContent>

        <DialogActions className="!p-3 !border-t !border-gray-200 flex-wrap gap-2">
          <Button
            variant="outlined"
            className="!border-gray-200 !text-gray-800"
            onClick={() => {
              setMidNoWarningDialog(false);
              setEmployeesWithoutMidNo([]);
              setPendingFetchParams(null);
            }}
          >
            Cancel
          </Button>
          <Button
            variant="outlined"
            className="!text-primary !border-primary"
            startIcon={<GroupOutlined />}
            onClick={() => {
              setMidNoWarningDialog(false);
              setPunchImportOpen(false);
              navigate("/employees");
            }}
          >
            Go to Employees
          </Button>
          <Button
            variant="outlined"
            className="!text-primary !border-primary"
            startIcon={<PunchClockOutlined />}
            onClick={() => {
              setMidNoWarningDialog(false);
              setPunchImportOpen(false);
              navigate("/attendance/management/biometric");
            }}
          >
            Bulk Mapping
          </Button>
          <Button
            variant="contained"
            className="!bg-primary"
            startIcon={<PunchClockOutlined />}
            onClick={async () => {
              setMidNoWarningDialog(false);
              if (pendingFetchParams) {
                await proceedWithFetch(
                  pendingFetchParams.deviceIps,
                  pendingFetchParams.networkType,
                );
              }
            }}
          >
            Proceed Anyway
          </Button>
        </DialogActions>
      </Dialog>

      {/* Bulk Daily Status Dialog */}
      <Dialog
        open={bulkDialogOpen}
        onClose={() => setBulkDialogOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <div className="flex items-center border-gray-200 border-b justify-between p-2">
          <span className="text-gray-800 ml-4 text-[12px]">Daily Status</span>
          <IconButton size="small" onClick={() => setBulkDialogOpen(false)}>
            <CloseOutlined fontSize="small" className="text-gray-800" />
          </IconButton>
        </div>
        <DialogContent>
          <div className="space-y-6 pt-1 ">
            <Alert severity="info" icon={<InfoOutlined fontSize="small" />} sx={{ py: 0.5 }}>
              <span className="text-[12px]">
                Posting status for <b>{selected.size}</b> employees on{" "}
                <b>{dayjs(date).format("DD MMM YYYY")}</b>
              </span>
            </Alert>
            <TextField
              label="Remarks (optional)"
              fullWidth
              multiline
              rows={2}
              value={bulkRemarks}
              onChange={(e) => setBulkRemarks(e.target.value)}
            />
          </div>
        </DialogContent>
        <DialogActions className="!p-4 !border-t !border-gray-200">
          <Button
            variant="outlined"
            className="!text-gray-800 !border-gray-200"
            onClick={() => setBulkDialogOpen(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            className="!bg-primary"
            onClick={submitBulkStatus}
            disabled={submitting}
            startIcon={<EventNoteOutlined />}
          >
            {submitting ? "Posting..." : "Post Daily Status"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Bulk Check-in Dialog */}
      <Dialog
        open={bulkCheckinOpen}
        onClose={() => {
          setBulkCheckinOpen(false);
          setBulkCheckinEmployees([]);
          setSelectAllChecked(false);
          setBulkActionType("checkIn");
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle className="flex items-center justify-between border-b border-gray-200 !p-2">
          <span className="!pl-4 flex items-center gap-2">
            <PlaylistAddCheckCircleOutlined className="text-primary" />
            Bulk Check-in / Check-out
          </span>
          <IconButton
            size="small"
            onClick={() => {
              setBulkCheckinOpen(false);
              setBulkCheckinEmployees([]);
              setSelectAllChecked(false);
              setBulkActionType("checkIn");
            }}
          >
            <CloseOutlined fontSize="small" className="text-gray-800" />
          </IconButton>
        </DialogTitle>
        <DialogContent className="!p-4">
          <div className="space-y-6">
            <div className="flex justify-center gap-2">
              <Button
                variant={bulkActionType === "checkIn" ? "contained" : "outlined"}
                className={`flex-1 rounded-lg py-2.5 px-4 transition-all duration-300 backdrop-blur-sm w-max ${bulkActionType === "checkIn"
                  ? "!bg-gradient-to-br !from-emerald-400 !to-emerald-500 !text-white shadow-lg shadow-emerald-200/50"
                  : "!text-emerald-600 !border-emerald-500 hover:!bg-white/50 !backdrop-blur-sm"
                  }`}
                onClick={() => setBulkActionType("checkIn")}
                startIcon={<LoginOutlined className="!w-4 !h-4" />}
              >
                <span className="font-medium">Check-in</span>
              </Button>
              <Button
                variant={bulkActionType === "checkOut" ? "contained" : "outlined"}
                className={`flex-1 rounded-lg py-2.5 px-4 transition-all duration-300 backdrop-blur-sm w-max ${bulkActionType === "checkOut"
                  ? "!bg-gradient-to-br !from-blue-400 !to-blue-500 !text-white shadow-lg shadow-blue-200/50"
                  : "!text-blue-600 !border-blue-500 hover:!bg-white/50 !backdrop-blur-sm"
                  }`}
                onClick={() => setBulkActionType("checkOut")}
                startIcon={<LogoutOutlined className="!w-4 !h-4" />}
              >
                <span className="font-medium">Check-out</span>
              </Button>
            </div>

            {bulkCheckinEmployees.length > 0 && (
              <div className="border border-gray-200 rounded-lg p-2">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[12px] font-medium text-gray-600">
                    Selected Employees ({bulkCheckinEmployees.length})
                  </span>
                  <Button
                    size="small"
                    className="!text-red-500 !text-[12px]"
                    onClick={() => {
                      setBulkCheckinEmployees([]);
                      setSelectAllChecked(false);
                      setSelected(new Set());
                    }}
                  >
                    Clear All
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-[100px] overflow-y-auto">
                  {bulkCheckinEmployees.map((emp) => (
                    <Chip
                      key={emp.employeeId}
                      label={`${emp.employeeName || emp.name} (${emp.employeeCode || emp.employeeId
                        })`}
                      size="small"
                      onDelete={() => {
                        setBulkCheckinEmployees(
                          bulkCheckinEmployees.filter(
                            (e) => e.employeeId !== emp.employeeId,
                          ),
                        );
                        const newSelected = new Set(selected);
                        newSelected.delete(emp.employeeId);
                        setSelected(newSelected);
                        const nonLeaveEmployees = employees.filter(
                          (e) => e.status !== "leave",
                        );
                        setSelectAllChecked(
                          bulkCheckinEmployees.length - 1 === nonLeaveEmployees.length,
                        );
                      }}
                      color="primary"
                      variant="outlined"
                    />
                  ))}
                </div>
              </div>
            )}

            <div>
              <Autocomplete
                multiple
                options={employees
                  .filter((emp) => emp.status !== "leave")
                  .filter(
                    (emp) =>
                      !bulkCheckinEmployees.some(
                        (e) => e.employeeId === emp.employeeId,
                      ),
                  )
                  .map((emp) => ({
                    employeeId: emp.employeeId,
                    employeeName: emp.employeeName,
                    employeeCode: emp.employeeCode,
                    department: emp.department,
                  }))}
                disableCloseOnSelect
                value={[]}
                getOptionLabel={(option) =>
                  `${option.employeeName} ${option.employeeCode ? `- ${option.employeeCode}` : ""
                  }`
                }
                onChange={(_, value) => {
                  if (value.length > 0) {
                    const newEmployees = [...bulkCheckinEmployees, ...value];
                    setBulkCheckinEmployees(newEmployees);

                    const newSelected = new Set(selected);
                    value.forEach((emp) => newSelected.add(emp.employeeId));
                    setSelected(newSelected);

                    const nonLeaveEmployees = employees.filter(
                      (e) => e.status !== "leave",
                    );
                    setSelectAllChecked(
                      newEmployees.length === nonLeaveEmployees.length,
                    );
                  }
                }}
                renderOption={(props, option) => {
                  const { key, ...optionProps } = props;
                  return (
                    <li
                      key={key}
                      {...optionProps}
                      className="!px-3 !py-1 !flex !items-start"
                    >
                      <Checkbox checked={false} className="!py-0" />
                      <div>
                        <div className="text-[12px]">
                          {option.employeeName} - {option.employeeCode}
                        </div>
                        {option.department && (
                          <span className="text-[10px] text-gray-500">
                            {option.department}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Add More Employees"
                    placeholder="Search by name or code..."
                    helperText="Search and add additional employees to the selection"
                  />
                )}
                className="w-full"
              />
            </div>

            {bulkCheckinEmployees.length > 0 && (
              <div className="bg-sky-200/50 p-3 rounded-md">
                <div className="flex items-center justify-between w-full gap-4">
                  <span className="!text-[12px]">
                    {bulkCheckinEmployees.length} employee
                    {bulkCheckinEmployees.length !== 1 ? "s" : ""} selected for{" "}
                    {bulkActionType === "checkIn" ? "check-in" : "check-out"}
                    {selected.size > 0 && ` (${selected.size} from table)`}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      size="small"
                      variant="outlined"
                      className="!text-primary !border-primary"
                      onClick={() => {
                        const nonLeaveEmployees = employees.filter(
                          (emp) => emp.status !== "leave",
                        );
                        if (
                          bulkCheckinEmployees.length === nonLeaveEmployees.length
                        ) {
                          setBulkCheckinEmployees([]);
                          setSelected(new Set());
                          setSelectAllChecked(false);
                        } else {
                          setBulkCheckinEmployees(nonLeaveEmployees);
                          const newSelected = new Set(
                            nonLeaveEmployees.map((emp) => emp.employeeId),
                          );
                          setSelected(newSelected);
                          setSelectAllChecked(true);
                        }
                      }}
                    >
                      {bulkCheckinEmployees.length ===
                        employees.filter((emp) => emp.status !== "leave").length
                        ? "Deselect All"
                        : `Select All (${employees.filter((emp) => emp.status !== "leave")
                          .length
                        })`}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            <LocalizationProvider dateAdapter={AdapterDayjs}>
              <DateTimePicker
                label={
                  bulkActionType === "checkIn" ? "Check-in Time" : "Check-out Time"
                }
                value={
                  bulkActionType === "checkIn"
                    ? bulkCheckinTime
                      ? dayjs(bulkCheckinTime)
                      : null
                    : bulkCheckoutTime
                      ? dayjs(bulkCheckoutTime)
                      : null
                }
                onChange={(newValue) => {
                  if (bulkActionType === "checkIn") {
                    setBulkCheckinTime(
                      newValue ? dayjs(newValue).toISOString() : "",
                    );
                  } else {
                    setBulkCheckoutTime(
                      newValue ? dayjs(newValue).toISOString() : "",
                    );
                  }
                }}
                slotProps={{ textField: { fullWidth: true, size: "small" } }}
                ampm={false}
                format="DD/MM/YYYY HH:mm:ss"
              />
            </LocalizationProvider>

            <TextField
              label="Remarks (optional)"
              fullWidth
              multiline
              rows={2}
              value={
                bulkActionType === "checkIn" ? bulkCheckinRemarks : bulkCheckoutRemarks
              }
              onChange={(e) => {
                if (bulkActionType === "checkIn") {
                  setBulkCheckinRemarks(e.target.value);
                } else {
                  setBulkCheckoutRemarks(e.target.value);
                }
              }}
            />
          </div>
        </DialogContent>
        <DialogActions className="!p-4 !border-t !border-gray-200">
          <Button
            variant="outlined"
            className="!border-gray-200 !text-gray-800"
            onClick={() => {
              setBulkCheckinOpen(false);
              setBulkCheckinEmployees([]);
              setSelectAllChecked(false);
              setBulkActionType("checkIn");
            }}
            disabled={bulkCheckinSubmitting || bulkCheckoutSubmitting}
          >
            Cancel
          </Button>

          {bulkActionType === "checkIn" ? (
            <Button
              variant="contained"
              className="!bg-primary"
              onClick={() => {
                const nonLeaveEmployees = employees.filter(
                  (emp) => emp.status !== "leave",
                );
                const employeesToCheckin = selectAllChecked
                  ? nonLeaveEmployees
                  : bulkCheckinEmployees;
                submitBulkCheckin(employeesToCheckin);
              }}
              disabled={bulkCheckinSubmitting || bulkCheckinEmployees.length === 0}
              startIcon={<LoginOutlined />}
            >
              {bulkCheckinSubmitting
                ? "Processing..."
                : `Check-in ${bulkCheckinEmployees.length} Employee${bulkCheckinEmployees.length !== 1 ? "s" : ""
                }`}
            </Button>
          ) : (
            <Button
              variant="contained"
              className="!bg-primary"
              onClick={() => {
                const nonLeaveEmployees = employees.filter(
                  (emp) => emp.status !== "leave",
                );
                const employeesToCheckout = selectAllChecked
                  ? nonLeaveEmployees
                  : bulkCheckinEmployees;
                submitBulkCheckout(employeesToCheckout);
              }}
              disabled={bulkCheckoutSubmitting || bulkCheckinEmployees.length === 0}
              startIcon={<LogoutOutlined />}
            >
              {bulkCheckoutSubmitting
                ? "Processing..."
                : `Check-out ${bulkCheckinEmployees.length} Employee${bulkCheckinEmployees.length !== 1 ? "s" : ""
                }`}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Send Reminders Dialog */}
      <Dialog
        open={reminderDialogOpen}
        onClose={() => {
          setReminderDialogOpen(false);
          setEmployeesToRem([]);
          setReminderMessage("");
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle className="flex items-center justify-between border-b border-gray-200 !p-2">
          <span className="!pl-4 flex items-center gap-2">
            <NotificationsActiveOutlined className="text-primary" />
            Send Reminders
          </span>
          <IconButton
            size="small"
            onClick={() => {
              setReminderDialogOpen(false);
              setEmployeesToRem([]);
              setReminderMessage("");
            }}
          >
            <CloseOutlined fontSize="small" className="text-gray-800" />
          </IconButton>
        </DialogTitle>
        <DialogContent className="!p-4">
          <div className="grid gap-6">
            {selected.size > 0 && (
              <Alert severity="info" className="flex items-center">
                <div className="flex items-center justify-between">
                  <div className="text-[12px]">
                    <strong>{selected.size}</strong> employee
                    {selected.size !== 1 ? "s" : ""} selected from table
                  </div>
                  <Button
                    variant="outlined"
                    className="!text-primary !ml-6 !border-primary"
                    onClick={() => {
                      setEmployeesToRem([]);
                      setSelected(new Set());
                    }}
                  >
                    Clear Selection
                  </Button>
                </div>
              </Alert>
            )}

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-700">Recipients</span>
                {selected.size > 0 && (
                  <span className="text-[12px] text-primary font-medium">
                    {employeesToRem.length} employees selected
                  </span>
                )}
              </div>

              {employeesToRem.length > 0 && (
                <div className="flex flex-wrap gap-1.5 border border-gray-200 rounded-lg p-2 min-h-[40px] max-h-[150px] overflow-y-auto">
                  {employeesToRem.map((emp) => (
                    <Chip
                      key={emp.employeeId ?? emp.id}
                      label={`${emp.employeeName || emp.name} (${emp.employeeCode || emp.employeeId || emp.id
                        })`}
                      size="small"
                      onDelete={() => {
                        const empId = emp.employeeId ?? emp.id;
                        setEmployeesToRem(
                          employeesToRem.filter(
                            (e) => (e.employeeId ?? e.id) !== empId,
                          ),
                        );
                        const newSelected = new Set(selected);
                        newSelected.delete(empId);
                        setSelected(newSelected);
                      }}
                      color="primary"
                      variant="outlined"
                    />
                  ))}
                </div>
              )}

              {employeesToRem.length === 0 && (
                <div className="text-[12px] text-gray-400 mt-2">
                  {selected.size === 0
                    ? "No employees selected. Search and add employees below, or select from the table."
                    : "Click 'Clear Selection' to remove all selected employees"}
                </div>
              )}

              <div className="mt-3">
                <EmployeeSelector
                  value={null}
                  onChange={handleEmployee}
                  label="Search & Add More Employees"
                  placeholder="Type employee name or code..."
                />
              </div>
            </div>

            <FormControl fullWidth size="small">
              <InputLabel>Reminder Type</InputLabel>
              <Select
                value={reminderType}
                label="Reminder Type"
                onChange={(e) => setReminderType(e.target.value as any)}
              >
                <MenuItem value="check_in">Check-in Reminder</MenuItem>
                <MenuItem value="check_out">Check-out Reminder</MenuItem>
                <MenuItem value="attendance">Attendance Reminder</MenuItem>
              </Select>
            </FormControl>

            <FormControl fullWidth size="small">
              <InputLabel>Send Via</InputLabel>
              <Select
                multiple
                value={sendVia}
                onChange={handleSendViaChange}
                label="Send Via"
                renderValue={(selected) => {
                  const selectedValues = selected as string[];
                  return (
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                      {selectedValues.map((value) => (
                        <Chip
                          key={value}
                          label={value.charAt(0).toUpperCase() + value.slice(1)}
                          size="small"
                          className="bg-gray-100 text-gray-800"
                        />
                      ))}
                    </Box>
                  );
                }}
              >
                <MenuItem value="email">Email</MenuItem>
                <MenuItem value="sms">SMS</MenuItem>
                <MenuItem value="push">Push Notification</MenuItem>
              </Select>
            </FormControl>

            <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-gray-600">Total Recipients:</span>
                <span className="font-bold text-gray-800">
                  {employeesToRem.length}
                </span>
              </div>
              <div className="flex items-center justify-between text-[12px] mt-1">
                <span className="text-gray-600">From Table Selection:</span>
                <span className="font-bold text-primary">{selected.size}</span>
              </div>
              <div className="flex items-center justify-between text-[12px] mt-1">
                <span className="text-gray-600">Manually Added:</span>
                <span className="font-bold text-gray-800">
                  {employeesToRem.length - selected.size}
                </span>
              </div>
            </div>

            <TextField
              label="Message"
              fullWidth
              multiline
              rows={4}
              value={reminderMessage}
              onChange={(e) => setReminderMessage(e.target.value)}
              placeholder={`Enter reminder message for ${reminderType.replace(
                "_",
                " ",
              )}`}
              helperText={`${reminderMessage.length}/500 characters`}
            />
          </div>
        </DialogContent>
        <DialogActions className="!p-4 !border-t !border-gray-200">
          <Button
            variant="outlined"
            className="!border-gray-200 !text-gray-800"
            onClick={() => {
              setReminderDialogOpen(false);
              setEmployeesToRem([]);
              setReminderMessage("");
            }}
            disabled={sendingReminders}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            className="!bg-primary"
            onClick={handleSendReminders}
            disabled={
              sendingReminders ||
              !reminderMessage.trim() ||
              employeesToRem.length === 0
            }
            startIcon={<NotificationsActiveOutlined />}
          >
            {sendingReminders
              ? "Sending..."
              : `Send to ${employeesToRem.length} Employee${employeesToRem.length !== 1 ? "s" : ""
              }`}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Import from File Dialog */}
      <Dialog
        open={importDialogOpen}
        onClose={() => {
          setImportDialogOpen(false);
          setImportFile(null);
          setImportResult(null);
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle className="flex items-center justify-between border-b border-gray-200 !p-2">
          <span className="!pl-4 flex items-center gap-2">
            <CloudUploadOutlined className="text-primary" />
            Import Attendance from File
          </span>
          <IconButton
            size="small"
            onClick={() => {
              setImportDialogOpen(false);
              setImportFile(null);
              setImportResult(null);
            }}
          >
            <CloseOutlined fontSize="small" className="text-gray-800" />
          </IconButton>
        </DialogTitle>

        <DialogContent className="!p-4">
          <div className="space-y-4">
            <div className="grid grid-cols-2 mt-3 gap-3 gap-y-5">
              <FormControl fullWidth size="small">
                <InputLabel>Period Type</InputLabel>
                <Select
                  value={importType}
                  label="Period Type"
                  onChange={(e) => setImportType(e.target.value as any)}
                  disabled={importing}
                >
                  <MenuItem value="daywise">Day-wise</MenuItem>
                  <MenuItem value="weekwise">Week-wise</MenuItem>
                  <MenuItem value="monthwise">Month-wise</MenuItem>
                </Select>
              </FormControl>

              <FormControl fullWidth size="small">
                <InputLabel>Source</InputLabel>
                <Select
                  value={importSource}
                  label="Source"
                  onChange={(e) => setImportSource(e.target.value)}
                  disabled={importing}
                >
                  <MenuItem value="biometric">Biometric</MenuItem>
                  <MenuItem value="manual">Manual</MenuItem>
                </Select>
              </FormControl>
            </div>

            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-primary transition-colors">
              <input
                type="file"
                id="import-file"
                accept=".csv,.txt,.xlsx,.xls"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    if (file.size > 10 * 1024 * 1024) {
                      showSnackbar("File size should be less than 10MB", "warning");
                      return;
                    }
                    setImportFile(file);
                    setImportResult(null);
                  }
                }}
                className="hidden"
                disabled={importing}
              />
              <label htmlFor="import-file" className="cursor-pointer block">
                <InsertDriveFileOutlined className="text-gray-400" fontSize="large" />
                <div className="text-sm text-gray-600 mt-2">
                  {importFile ? (
                    <div className="text-green-600 font-medium">
                      {importFile.name}
                      <div className="text-[12px] text-gray-500 font-normal mt-1">
                        {(importFile.size / 1024).toFixed(2)} KB
                      </div>
                    </div>
                  ) : (
                    "Click to select file or drag and drop"
                  )}
                </div>
                <div className="text-[12px] text-gray-400 mt-1">
                  Supported formats: Excel (.xlsx, .xls), CSV (.csv), Text (.txt)
                </div>
              </label>
            </div>

            <div className="flex items-center justify-between bg-gray-50 rounded-lg p-2">
              <span className="text-[12px] text-gray-600">Need a sample file?</span>
              <Button
                variant="outlined"
                size="small"
                startIcon={<DownloadOutlined />}
                onClick={async () => {
                  try {
                    await attendanceService.downloadImportTemplate();
                    showSnackbar("Template downloaded successfully", "success");
                  } catch (error: any) {
                    showSnackbar(
                      error?.message || "Failed to download template.",
                      "error",
                    );
                  }
                }}
                disabled={importing}
                className="!text-[12px] !border-gray-300"
              >
                Download Template
              </Button>
            </div>

            {importing && (
              <div className="space-y-1">
                <LinearProgress />
                <div className="text-[12px] text-gray-500 text-center">
                  Uploading and staging attendance punches...
                </div>
              </div>
            )}

            {importResult && !importing && (
              <div
                className={`border rounded-lg p-3 bg-white-50 space-y-2 ${importResult.failed > 0 && importResult.success === 0
                  ? "border-red-200 bg-red-50"
                  : importResult.failed > 0
                    ? "border-orange-200 bg-orange-50"
                    : importResult.skipped > 0
                      ? "border-amber-200 bg-amber-50"
                      : "border-green-200 bg-green-50"
                  }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {importResult.failed > 0 && importResult.success === 0 ? (
                      <ErrorOutlined className="text-red-500" fontSize="small" />
                    ) : importResult.failed > 0 || importResult.skipped > 0 ? (
                      <WarningAmberOutlined className="text-orange-500" fontSize="small" />
                    ) : (
                      <CheckCircleOutlined className="text-green-500" fontSize="small" />
                    )}
                    <span className="text-sm font-medium text-gray-800">
                      Import Result
                    </span>
                  </div>
                  <span className="text-[12px]">
                    <span className="text-green-600 font-semibold">
                      {importResult.success}
                    </span>{" "}
                    staged
                    {importResult.skipped > 0 && (
                      <span className="text-amber-600 ml-2">
                        {importResult.skipped} skipped
                      </span>
                    )}
                    {importResult.failed > 0 && (
                      <span className="text-red-600 ml-2">
                        {importResult.failed} failed
                      </span>
                    )}
                  </span>
                </div>

                <div className="text-[11px] text-gray-600">
                  {importResult.source && (
                    <span className="capitalize">{importResult.source}</span>
                  )}
                  {importResult.importType && (
                    <>
                      {" · "}
                      <span className="capitalize">
                        {importResult.importType.toLowerCase()}
                      </span>
                    </>
                  )}
                  {importResult.periodStart && importResult.periodEnd && (
                    <>
                      {" · "}
                      {dayjs(importResult.periodStart).format("DD MMM")} →{" "}
                      {dayjs(importResult.periodEnd).format("DD MMM YYYY")}
                    </>
                  )}
                  {" · "}
                  {importResult.totalPunches ?? 0} punches
                </div>

                {importResult.rows.length > 0 && (
                  <div className="max-h-[180px] overflow-y-auto bg-white-50 rounded border border-gray-200">
                    <table className="w-full text-[12px]">
                      <tbody>
                        {importResult.rows.map((row: any, idx: number) => {
                          const msg = String(row?.message ?? "");
                          const lower = msg.toLowerCase();
                          const ok = SUCCESS_ROW_MESSAGES.has(lower);
                          const skipped = lower.startsWith("skipped");
                          return (
                            <tr
                              key={idx}
                              className="border-b border-gray-200 last:border-0"
                            >
                              <td className="px-2 py-1 font-mono text-gray-800 w-[70px]">
                                {row.employeeCode || "-"}
                              </td>
                              <td className="px-2 py-1 text-gray-500 w-[100px]">
                                {row.date ? dayjs(row.date).format("DD MMM") : "-"}
                              </td>
                              <td
                                className={`px-2 py-1 ${ok
                                  ? "text-green-700"
                                  : skipped
                                    ? "text-amber-700"
                                    : "text-red-600"
                                  }`}
                              >
                                {msg || "-"}
                              </td>
                              <td className="px-2 py-1 text-center w-[28px]">
                                {ok ? (
                                  <CheckCircleOutlined className="text-green-500 !w-3.5 !h-3.5" />
                                ) : skipped ? (
                                  <WarningAmberOutlined className="text-amber-500 !w-3.5 !h-3.5" />
                                ) : (
                                  <ErrorOutlined className="text-red-500 !w-3.5 !h-3.5" />
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {importResult.skippedEmployees &&
                  importResult.skippedEmployees.length > 0 && (
                    <div className="max-h-[90px] overflow-y-auto bg-amber-50 rounded p-2 border border-amber-200">
                      {importResult.skippedEmployees
                        .slice(0, 5)
                        .map((s: any, i: number) => (
                          <div
                            key={i}
                            className="text-[12px] text-amber-700 py-0.5"
                          >
                            • {s.employeeId}
                            {s.employeeName ? ` ${s.employeeName}` : ""} —{" "}
                            {s.skippedPunches ?? 0} punch(es) on{" "}
                            {Array.isArray(s.dates) ? s.dates.join(", ") : "-"}:{" "}
                            {s.reason || "skipped"}
                          </div>
                        ))}
                      {importResult.skippedEmployees.length > 5 && (
                        <div className="text-[11px] text-gray-500 mt-1">
                          + {importResult.skippedEmployees.length - 5} more
                        </div>
                      )}
                    </div>
                  )}

                {importResult.errors && importResult.errors.length > 0 && (
                  <div className="max-h-[90px] overflow-y-auto bg-white/50 rounded p-2">
                    {importResult.errors.slice(0, 5).map((e: any, i: number) => (
                      <div key={i} className="text-[12px] text-red-600 py-0.5">
                        • {String(e)}
                      </div>
                    ))}
                    {importResult.errors.length > 5 && (
                      <div className="text-[11px] text-gray-500 mt-1">
                        + {importResult.errors.length - 5} more
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <Alert severity="info" sx={{ py: 0.5 }}>
              <div className="text-[12px]">
                <strong>File format requirements:</strong>
                <ul className="list-disc ml-4 mt-1 space-y-0.5">
                  <li>Required columns: Employee Code, Timestamp, Punch Type (IN/OUT)</li>
                  <li>Optional columns: Device ID</li>
                  {/* <li>The selected register date is used for the file date span</li> */}
                </ul>
              </div>
            </Alert>
          </div>
        </DialogContent>

        <DialogActions className="!p-3 !border-t !border-gray-200">
          <Button
            variant="outlined"
            className="!border-gray-200 !text-gray-800"
            onClick={() => {
              setImportDialogOpen(false);
              setImportFile(null);
              setImportResult(null);
            }}
            disabled={importing}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            className="!bg-primary"
            onClick={handleImportFile}
            disabled={importing || !importFile}
            startIcon={<CloudUploadOutlined />}
          >
            {importing ? "Importing..." : "Import"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Batch Punch Import Dialog */}
      <Dialog
        open={punchImportOpen}
        onClose={() => {
          setPunchImportOpen(false);
          clearPunchEntries();
        }}
        maxWidth="md"
      >
        <DialogTitle className="!p-2 !border-b !border-gray-200">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium ml-4">Import Punches</span>
            <IconButton
              size="small"
              onClick={() => {
                setPunchImportOpen(false);
                clearPunchEntries();
              }}
            >
              <CloseOutlined fontSize="small" className="text-gray-800" />
            </IconButton>
          </div>
        </DialogTitle>

        <DialogContent className="!p-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3 flex-wrap">
              <FormControl size="small" className="!min-w-[140px]">
                <Select
                  value={punchSource}
                  onChange={(e) => {
                    setPunchSource(e.target.value);
                    setPunchEntries([]);
                    setPunchImportFromDate("");
                    setPunchImportToDate("");
                  }}
                  displayEmpty
                >
                  <MenuItem value="biometric">Biometric</MenuItem>
                  <MenuItem value="manual">Manual</MenuItem>
                </Select>
              </FormControl>
              {punchSource === "manual" ? (
                <>
                  <Button
                    variant="outlined"
                    startIcon={<Add />}
                    className="!text-primary !border-primary whitespace-nowrap"
                    onClick={addPunchEntry}
                  >
                    Add Row
                  </Button>

                  {punchEntries.length > 0 && (
                    <Button size="small" color="error" onClick={clearPunchEntries}>
                      Clear All
                    </Button>
                  )}
                </>
              ) : (
                <div className="flex items-center gap-2 mt-5">
                  <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
                    <DatePicker
                      label="From Date"
                      value={punchImportFromDate ? dayjs(punchImportFromDate) : null}
                      onChange={(newValue) => {
                        setPunchImportFromDate(
                          newValue ? dayjs(newValue).format("YYYY-MM-DD") : "",
                        );
                        setPunchImportToDate(
                          newValue ? dayjs(newValue).format("YYYY-MM-DD") : "",
                        )
                      }
                      }
                      maxDate={dayjs()}
                      format="DD/MM/YYYY"
                      slotProps={{ textField: { style: { width: "140px" } } }}
                    />
                    <DatePicker
                      label="To Date"
                      value={punchImportToDate ? dayjs(punchImportToDate) : null}
                      onChange={(newValue) =>
                        setPunchImportToDate(
                          newValue ? dayjs(newValue).format("YYYY-MM-DD") : "",
                        )
                      }
                      maxDate={dayjs()}
                      format="DD/MM/YYYY"
                      minDate={
                        punchImportFromDate ? dayjs(punchImportFromDate) : undefined
                      }
                      slotProps={{ textField: { style: { width: "140px" } } }}
                    />
                  </LocalizationProvider>

                  {punchSource === "biometric" && (
                    <FormControl size="small" className="!w-[140px]">
                      <InputLabel id="punch-network-type-label">Network</InputLabel>
                      <Select
                        labelId="punch-network-type-label"
                        label="Network"
                        value={punchNetworkType}
                        onChange={(e) =>
                          setPunchNetworkType(e.target.value as "lan" | "other")
                        }
                        disabled={deviceImportLoading}
                        className="!h-9"
                      >
                        <MenuItem value="lan">LAN</MenuItem>
                        <MenuItem value="other">Other network</MenuItem>
                      </Select>
                    </FormControl>
                  )}

                  <Button
                    variant="contained"
                    className="!bg-primary"
                    onClick={handleFetchFromDevices}
                    disabled={deviceImportLoading || selectedDeviceIds.length === 0}
                    startIcon={
                      deviceImportLoading ? (
                        <CircularProgress size={20} />
                      ) : (
                        <PunchClockOutlined />
                      )
                    }
                  >
                    {deviceImportLoading ? "Fetching..." : "Fetch from Devices"}
                  </Button>
                </div>
              )}
            </div>

            {punchSource === "biometric" &&
              (deviceImportLoading || deviceFetchMessages.length > 0) && (
                <div className="mt-3 overflow-hidden rounded border border-gray-200">
                  <div className="border-b border-gray-200 bg-gray-50 px-3 py-2 text-[12px] font-medium text-gray-700">
                    Device fetch messages
                  </div>
                  <div
                    ref={deviceFetchMessagesRef}
                    role="log"
                    aria-live="polite"
                    aria-relevant="additions"
                    className="max-h-44 overflow-y-auto bg-gray-950 px-3 py-2 font-mono text-[11px] text-gray-100"
                  >
                    {deviceFetchMessages.length > 0 ? (
                      <pre className="m-0 whitespace-pre-wrap">
                        {deviceFetchMessages.join("\n")}
                      </pre>
                    ) : (
                      <div>Fetching logs from selected device...</div>
                    )}
                  </div>
                </div>
              )}

            {punchSource === "manual" && punchEntries.length > 0 && (
              <div className="border border-gray-200 rounded overflow-hidden">
                <div className="grid grid-cols-[25px_220px_180px_100px_140px_95px] gap-4 bg-gray-50 px-3 py-2 border-b border-gray-200">
                  <div className="text-[12px] font-medium text-gray-600 !w-[20px]">
                    #
                  </div>
                  <div className="text-[12px] font-medium text-gray-600">
                    Employee
                  </div>
                  <div className="text-[12px] font-medium text-gray-600">
                    Timestamp
                  </div>
                  <div className="text-[12px] font-medium text-gray-600">
                    Punch Type
                  </div>
                  <div className="text-[12px] font-medium text-gray-600">
                    Device
                  </div>
                  <div className="text-[12px] font-medium text-gray-600 text-center">
                    Action
                  </div>
                </div>

                {punchEntries.map((entry, index) => (
                  <div
                    key={entry.id || index}
                    className="grid grid-cols-[25px_220px_180px_100px_140px_95px] gap-4 px-3 py-2 items-center border-b border-gray-100 last:border-0"
                  >
                    <div className="text-[12px] text-gray-400 !w-[20px]">
                      {index + 1}
                    </div>

                    <div className="">
                      <EmployeeSelector
                        value={entry.employeeData || null}
                        onChange={(val) => handleEmployeeSelect(val, index)}
                      />
                    </div>

                    <div className="">
                      <LocalizationProvider dateAdapter={AdapterDayjs}>
                        <DateTimePicker
                          value={entry.timestamp ? dayjs(entry.timestamp) : null}
                          format="DD/MM/YYYY HH:mm:ss"
                          ampm={false}
                          maxDateTime={dayjs()}
                          onChange={(newValue) => {
                            if (!newValue) {
                              updatePunchEntry(index, "timestamp", "");
                              return;
                            }
                            const selected = dayjs(newValue);
                            if (!selected.isValid() || selected.isAfter(dayjs())) {
                              return;
                            }
                            updatePunchEntry(
                              index,
                              "timestamp",
                              selected.toISOString(),
                            );
                          }}
                          slotProps={{
                            textField: {
                              size: "small",
                              fullWidth: true,
                              error: entry.timestamp
                                ? !dayjs(entry.timestamp).isValid() ||
                                dayjs(entry.timestamp).isAfter(dayjs())
                                : false,
                              helperText:
                                entry.timestamp &&
                                  dayjs(entry.timestamp).isAfter(dayjs())
                                  ? "Punch time cannot be in the future"
                                  : "",
                            },
                            popper: {
                              sx: { zIndex: (theme) => theme.zIndex.modal + 10 },
                            },
                          }}
                        />
                      </LocalizationProvider>
                    </div>

                    <div>
                      <FormControl>
                        <Select
                          value={entry.punchType || ""}
                          onChange={(e) =>
                            updatePunchEntry(index, "punchType", e.target.value)
                          }
                          displayEmpty
                          sx={selectSx}
                        >
                          <MenuItem value="IN">IN</MenuItem>
                          <MenuItem value="OUT">OUT</MenuItem>
                        </Select>
                      </FormControl>
                    </div>

                    <div className="">
                      <FormControl>
                        <Select
                          value={entry.deviceId || ""}
                          onChange={(e) =>
                            updatePunchEntry(index, "deviceId", e.target.value)
                          }
                          displayEmpty
                          sx={selectSx}
                        >
                          {devices.map((d) => (
                            <MenuItem key={d.id} value={d.id}>
                              {d.deviceName}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </div>

                    <div className="flex justify-center">
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => removePunchEntry(index)}
                      >
                        <CloseOutlined fontSize="small" />
                      </IconButton>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {punchSource === "biometric" && devices.length > 0 ? (
              <div className="border border-gray-200 rounded overflow-hidden">
                <div className="grid grid-cols-[30px_1fr_2fr_1fr_1fr_1fr] gap-2 bg-gray-50 border-b items-center border-gray-200">
                  <div className="flex items-center">
                    <Checkbox
                      size="small"
                      checked={selectAllDevices}
                      indeterminate={
                        selectedDeviceIds.length > 0 &&
                        selectedDeviceIds.length < devices.length
                      }
                      onChange={handleSelectAllDevices}
                      className="text-gray-800"
                    />
                  </div>
                  <div className="text-[12px] font-medium text-gray-600">
                    Device Name
                  </div>
                  <div className="text-[12px] font-medium text-gray-600">
                    {punchNetworkType === "lan" ? "LAN IP Address" : "Other Network IP"}
                  </div>
                  <div className="text-[12px] font-medium text-gray-600">
                    Location
                  </div>
                  <div className="text-[12px] font-medium text-gray-600">
                    Machine Type
                  </div>
                  <div className="text-[12px] font-medium text-gray-600">
                    Status
                  </div>
                </div>

                <div className="max-h-[200px] overflow-y-auto">
                  {devices.map((device) => (
                    <div
                      key={device.id}
                      className="grid grid-cols-[30px_1fr_2fr_1fr_1fr_1fr] gap-2 items-center border-b border-gray-200"
                    >
                      <div className="flex items-center">
                        <Checkbox
                          size="small"
                          checked={selectedDeviceIds.includes(device.id)}
                          onChange={() => handleSelectDevice(device.id)}
                          className="text-gray-800"
                        />
                      </div>
                      <div className="text-[12px] text-gray-800">
                        {device.deviceName}
                      </div>
                      <div className="text-[12px] text-gray-600">
                        {punchNetworkType === "lan"
                          ? device.ipAddress
                          : device.staticIpAddress?.trim() || "Static IP not configured"}
                        :{device.port || 4370}
                      </div>
                      <div className="text-[12px] text-gray-600">
                        {device.location || "N/A"}
                      </div>
                      <div className="text-[12px] text-gray-600">
                        {device.machineType || "N/A"}(
                        {device.machineSetUp || "N/A"})
                      </div>
                      <div className="flex items-center gap-1">
                        <span
                          className={`w-2 h-2 rounded-full ${device.isActive ? "bg-green-500" : "bg-red-500"
                            }`}
                        ></span>
                        <span className="text-[10px] text-gray-500">
                          {device.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="px-3 py-2 bg-gray-50 border-t border-gray-200 text-[12px] text-gray-600">
                  Selected: <strong>{selectedDeviceIds.length}</strong> device
                  {selectedDeviceIds.length !== 1 ? "s" : ""}
                </div>
              </div>
            ) : (
              punchSource === "biometric" && devices.length === 0 && (
                <Button variant="outlined" className="!text-primary !border-primary" onClick={() => navigate("/attendance/management/biometric")}>
                  Add Biometric Device
                </Button>
              )
            )}

            {punchSource === "biometric" && deviceFetchSummary.total > 0 && (
              <div className="border border-green-200 rounded overflow-hidden">
                <div className="bg-green-50 px-3 py-2 border-b border-green-200 flex items-center justify-between">
                  <div className="text-[12px] font-medium text-green-700">
                    <div>
                      Fetched from Devices ({deviceFetchSummary.total} total logs)
                    </div>
                    <div className="mt-0.5 text-[11px] text-black">
                      Matched: {deviceFetchSummary.matched} | Unknown:{" "}
                      {deviceFetchSummary.unknown} | Showing: {punchEntries.length}
                    </div>
                  </div>
                  <Button
                    size="small"
                    color="error"
                    onClick={() => {
                      setPunchEntries([]);
                    }}
                  >
                    Clear Fetched
                  </Button>
                </div>
                <div className="max-h-[150px] overflow-y-auto">
                  {punchEntries.map((entry, index) => (
                    <div
                      key={entry.id || index}
                      className="grid grid-cols-[30px_2fr_2fr_2fr_1fr] gap-2 px-3 py-2 border-b border-gray-200"
                    >
                      <div className="text-[12px] text-gray-400">{index + 1}</div>
                      <div className="text-[12px]">
                        <span className="font-medium">{entry.employeeName}</span>
                        <span className="text-gray-500 ml-1">
                          ({entry.mid_no})
                        </span>
                      </div>
                      <div className="text-[12px] text-gray-600">
                        {formatDateTime(entry.timestamp) !==
                          dayjs(entry.timestamp).format("DD/MM/YYYY HH:mm:ss") && (
                            <span className="ml-2 text-gray-500">
                              {formatDateTime(entry.timestamp)}
                            </span>
                          )}
                      </div>
                      <div className="text-[12px] text-gray-500">
                        {devices.find((d) => d.id === entry.machineInOutGridId)
                          ?.deviceName || entry.deviceId}
                        <span className="ml-1 text-red-500">
                          ({entry.machineIP})
                        </span>
                      </div>
                      <div className="text-[12px] text-gray-500">
                        {entry.machineType}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {punchImportResult && (
              <Alert
                severity={punchImportResult.errors > 0 ? "warning" : "success"}
                className="!py-1"
              >
                <div className="flex items-center gap-4 text-[12px] justify-between">
                  <div>
                    Total Punches Imported:{" "}
                    <strong>{punchImportResult.totalPunches} Punches</strong>
                  </div>
                  <div>
                    Import Type: <strong>{punchImportResult.importType}</strong>
                  </div>
                  <div>
                    Skipped : <strong>{punchImportResult.skipped}</strong>
                  </div>
                  {punchImportResult.errors > 0 && (
                    <>
                      <span>•</span>
                      <span className="text-red-600">
                        Errors: <strong>{punchImportResult.errors}</strong>
                      </span>
                    </>
                  )}
                </div>
              </Alert>
            )}

            {(punchImporting || deviceImportLoading || stagingPunches) && <LinearProgress />}
          </div>
        </DialogContent>

        <DialogActions className="!px-4 !py-3 !border-t !border-gray-200">
          <Button
            onClick={() => {
              setPunchImportOpen(false);
              clearPunchEntries();
            }}
            disabled={punchImporting}
            variant="outlined"
            className="!text-gray-800 !border-gray-200"
          >
            Cancel
          </Button>
        </DialogActions>
      </Dialog>

      {/* Bulk Action Result Dialog */}
      <Dialog
        open={bulkActionResult?.open || false}
        onClose={() => setBulkActionResult(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle className="flex items-center justify-between border-b border-gray-200 !p-3">
          <span className="!pl-4 flex items-center gap-2">
            {bulkActionResult?.type === "checkIn" ? (
              <LoginOutlined className="text-emerald-500" />
            ) : (
              <LogoutOutlined className="text-blue-500" />
            )}
            Bulk {bulkActionResult?.type === "checkIn" ? "Check-in" : "Check-out"}{" "}
            Results
          </span>
          <IconButton size="small" onClick={() => setBulkActionResult(null)}>
            <CloseOutlined fontSize="small" className="text-gray-800" />
          </IconButton>
        </DialogTitle>

        <DialogContent className="!p-4">
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-3">
              <div className="bg-gray-50 rounded-lg p-3 text-center border border-gray-200">
                <div className="text-2xl font-bold text-gray-800">
                  {bulkActionResult?.total || 0}
                </div>
                <div className="text-[12px] text-gray-500">Total</div>
              </div>
              <div className="bg-emerald-50 rounded-lg p-3 text-center border border-emerald-200">
                <div className="text-2xl font-bold text-emerald-600">
                  {bulkActionResult?.success || 0}
                </div>
                <div className="text-[12px] text-emerald-600">Successful</div>
              </div>
              <div className="bg-amber-50 rounded-lg p-3 text-center border border-amber-200">
                <div className="text-2xl font-bold text-amber-600">
                  {bulkActionResult?.skipped || 0}
                </div>
                <div className="text-[12px] text-amber-600">Skipped</div>
              </div>
              <div className="bg-red-50 rounded-lg p-3 text-center border border-red-200">
                <div className="text-2xl font-bold text-red-600">
                  {bulkActionResult?.errors || 0}
                </div>
                <div className="text-[12px] text-red-600">Errors</div>
              </div>
            </div>

            {bulkActionResult?.checkoutTime && (
              <Alert severity="info" sx={{ py: 0.5 }}>
                <span className="text-[12px]">
                  Check-out time:{" "}
                  <strong>
                    {dayjs(bulkActionResult.checkoutTime).format(
                      "DD MMM YYYY, hh:mm A",
                    )}
                  </strong>
                </span>
              </Alert>
            )}

            {bulkActionResult?.results && bulkActionResult.results.length > 0 && (
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <div className="bg-gray-50 px-3 py-2 border-b border-gray-200">
                  <span className="text-[12px] font-medium text-gray-600">
                    Detailed Results
                  </span>
                </div>
                <div className="max-h-[300px] overflow-y-auto">
                  {bulkActionResult.results.map((result, index) => {
                    const isSuccess =
                      result.message === "checked_in" ||
                      result.message === "checked_out";
                    const isSkipped = result.message?.includes("skipped");
                    const isError = !isSuccess && !isSkipped;

                    let statusColor = "text-emerald-600";
                    let statusBg = "bg-emerald-50";
                    let statusIcon = <CheckCircleOutlined className="!w-4 !h-4" />;

                    if (isSkipped) {
                      statusColor = "text-amber-600";
                      statusBg = "bg-amber-50";
                      statusIcon = <InfoOutlined className="!w-4 !h-4" />;
                    } else if (isError) {
                      statusColor = "text-red-600";
                      statusBg = "bg-red-50";
                      statusIcon = <CloseOutlined className="!w-4 !h-4" />;
                    }

                    return (
                      <div
                        key={index}
                        className={`flex items-center justify-between px-3 py-2 border-b border-gray-100 last:border-0 ${statusBg}`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={statusColor}>{statusIcon}</div>
                          <div>
                            <div className="text-sm font-medium text-gray-800">
                              {result.employeeCode || ""}
                            </div>
                            <div className="text-[12px] text-gray-500">
                              {result.employeeId}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {result.status && (
                            <span
                              className={`
                        text-[12px] px-2 py-0.5 rounded-full
                        ${result.status === "present"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : ""
                                }
                        ${result.status === "absent"
                                  ? "bg-red-100 text-red-700"
                                  : ""
                                }
                        ${result.status === "late"
                                  ? "bg-amber-100 text-amber-700"
                                  : ""
                                }
                      `}
                            >
                              {result.status}
                            </span>
                          )}
                          <span
                            className={`text-[12px] font-medium ${statusColor}`}
                          >
                            {result.message}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </DialogContent>

        <DialogActions className="!p-3 !border-t !border-gray-200">
          <Button
            variant="contained"
            className="!bg-primary"
            onClick={() => setBulkActionResult(null)}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Movements Dialog */}
      <Dialog
        open={movementDialogOpen}
        onClose={() => {
          setMovementDialogOpen(false);
          setMovementEmployee(null);
          setMovementRows([]);
        }}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle className="flex items-center justify-between border-b border-gray-200 !p-2">
          <span className="!pl-4 flex items-center gap-2 flex-wrap">
            <SwapHorizOutlined className="text-primary" />
            <span className="text-[13px] font-semibold text-gray-800">Movements</span>
            {movementEmployee && (
              <span className="text-[12px] font-normal text-gray-500">
                {movementEmployee.employeeName} ({movementEmployee.employeeCode}) ·{" "}
                {dayjs(date).format("DD MMM YYYY")}
              </span>
            )}
          </span>
          <span className="flex items-center">
            <Tooltip title="Refresh movements">
              <span>
                <IconButton
                  size="small"
                  aria-label="Refresh movements"
                  onClick={() => void refreshMovement()}
                  disabled={
                    !!refreshingMovementFor || !movementEmployee
                  }
                >
                  {refreshingMovementFor === movementEmployee?.employeeId ? (
                    <CircularProgress size={18} />
                  ) : (
                    <RefreshOutlined fontSize="small" className="text-gray-800 mr-1" />
                  )}
                </IconButton>
              </span>
            </Tooltip>
            <IconButton
              size="small"
              onClick={() => {
                setMovementDialogOpen(false);
                setMovementEmployee(null);
                setMovementRows([]);
              }}
            >
              <CloseOutlined fontSize="small" className="text-gray-800" />
            </IconButton>
          </span>
        </DialogTitle>

        <DialogContent className="!p-4">
          {movementRows.length === 0 ? (
            <Alert severity="info" sx={{ py: 0.5 }}>
              <span className="text-[12px]">No movements recorded for this employee.</span>
            </Alert>
          ) : (
            <div className="space-y-3">
              <div className="text-[12px] text-gray-700">
                {(() => {
                  const totalAway = movementRows.reduce(
                    (s, r) => s + (r.durationMinutes ?? 0),
                    0,
                  );
                  const officialCount = movementRows.filter(
                    (r) => getRowPermissionType(r) === "OFFICIAL_WORK",
                  ).length;
                  const personalCount = movementRows.filter(
                    (r) => getRowPermissionType(r) === "PERSONAL_WORK",
                  ).length;
                  const breakCount = movementRows.filter(
                    (r) =>
                      getRowPermissionType(r) == null &&
                      (r as any).classification === "break",
                  ).length;
                  const permissionOnlyCount = movementRows.filter(
                    (r) => (r as any).kind === "permission",
                  ).length;
                  const openTrips = movementRows.filter(
                    (r) => (r as any).kind === "punch" && !(r as any).inTime,
                  ).length;

                  const parts: string[] = [
                    `${movementRows.length} entr${movementRows.length !== 1 ? "ies" : "y"}`,
                    `${formatMinutes(timeUnit, totalAway)} away total`,
                  ];
                  if (officialCount) parts.push(`${officialCount} official`);
                  if (personalCount) parts.push(`${personalCount} personal`);
                  if (breakCount) parts.push(`${breakCount} break`);
                  if (permissionOnlyCount)
                    parts.push(`${permissionOnlyCount} permission-only`);
                  if (openTrips) parts.push(`${openTrips} open`);
                  return (
                    <span className="font-medium text-gray-800">
                      {parts.join(" · ")}
                    </span>
                  );
                })()}
              </div>

              <div className="border border-gray-200 rounded overflow-hidden">
                <table className="w-full text-[12px]">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="text-left px-3 py-2 font-semibold text-gray-600 w-[40px]">
                        #
                      </th>
                      <th className="text-left px-3 py-2 font-semibold text-gray-600">
                        Out
                      </th>
                      <th className="text-left px-3 py-2 font-semibold text-gray-600">
                        In
                      </th>
                      <th className="text-right px-3 py-2 font-semibold text-gray-600 w-[90px]">
                        Duration(min)
                      </th>
                      <th className="text-center px-3 py-2 font-semibold text-gray-600">
                        Classify
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {movementRows.map((row) => {
                      const isPermissionOnly = (row as any).kind === "permission";
                      const rowOutTime = (row as any).outTime as string | undefined;
                      const rowInTime = (row as any).inTime as string | null | undefined;
                      const isOpen = !isPermissionOnly && !rowInTime;

                      const permissionType = getRowPermissionType(row);
                      const localClass = (row as any).classification as
                        | "official"
                        | "personal"
                        | "break"
                        | null;

                      const isOfficial = permissionType === "OFFICIAL_WORK";
                      const isPersonal = permissionType === "PERSONAL_WORK";
                      const isBreak =
                        !isOfficial && !isPersonal && localClass === "break";
                      const isLocked =
                        isPermissionOnly || isOfficial || isPersonal || isBreak;
                      const isSaving =
                        (row as any).saving || movementSavingIdx === row.index;

                      const activeValue: "official" | "personal" | "break" | null =
                        isOfficial
                          ? "official"
                          : isPersonal
                            ? "personal"
                            : isBreak
                              ? "break"
                              : null;

                      return (
                        <tr
                          key={`${(row as any).kind}-${row.index}`}
                          className="border-b border-gray-200 last:border-0"
                        >
                          <td className="px-3 py-2 text-gray-400 tabular-nums">
                            {row.index}
                          </td>

                          <td className="px-3 py-2 tabular-nums">
                            {isPermissionOnly ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-medium">
                                Permission
                              </span>
                            ) : rowOutTime ? (
                              <span className="text-gray-800">
                                {dayjs(rowOutTime).format("HH:mm:ss")}
                              </span>
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>

                          <td className="px-3 py-2 tabular-nums">
                            {isPermissionOnly ? (
                              <span className="text-gray-400 text-[12px]">—</span>
                            ) : isOpen ? (
                              <span className="text-orange-600 italic">Still out</span>
                            ) : rowInTime ? (
                              <span className="text-gray-800">
                                {dayjs(rowInTime).format("HH:mm:ss")}
                              </span>
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>

                          <td className="px-3 py-2 text-right text-gray-700 tabular-nums">
                            {row.durationMinutes != null
                              ? formatMinutes(timeUnit, row.durationMinutes)
                              : "—"}
                          </td>

                          <td className="px-3 py-2">
                            {isPermissionOnly ? (
                              <div className="flex items-center justify-center gap-1">
                                <Tooltip
                                  title={
                                    row.requestNumber
                                      ? `Permission request ${row.requestNumber}`
                                      : "Covered by a permission request"
                                  }
                                  arrow
                                >
                                  <span
                                    className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${isOfficial
                                      ? "bg-blue-50 text-blue-700"
                                      : isPersonal
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-gray-100 text-gray-600"
                                      }`}
                                  >
                                    {isOfficial
                                      ? "Official"
                                      : isPersonal
                                        ? "Personal"
                                        : row.permissionType ?? "Permission"}
                                  </span>
                                </Tooltip>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-1.5">
                                <ToggleButtonGroup
                                  size="small"
                                  exclusive
                                  className="text-gray-800"
                                  value={activeValue}
                                  onChange={(_, val) => {
                                    if (!val) return;
                                    if (isLocked) return;
                                    handleMovementClassify(row, val);
                                  }}
                                  disabled={isLocked || isSaving}
                                  sx={{
                                    "& .MuiToggleButton-root": {
                                      px: 1,
                                      py: 0.25,
                                      textTransform: "none",
                                      fontSize: 11,
                                      borderColor: "#e5e7eb",
                                      "&.Mui-selected": { color: "#fff" },
                                      "&.Mui-disabled": { opacity: 1, color: "#fff" },
                                    },
                                    "& .MuiToggleButton-root[value='official'].Mui-selected":
                                    {
                                      backgroundColor: "#3b82f6",
                                      borderColor: "#3b82f6",
                                    },
                                    "& .MuiToggleButton-root[value='personal'].Mui-selected":
                                    {
                                      backgroundColor: "#10b981",
                                      borderColor: "#10b981",
                                    },
                                    "& .MuiToggleButton-root[value='break'].Mui-selected":
                                    {
                                      backgroundColor: "#f59e0b",
                                      borderColor: "#f59e0b",
                                    },
                                  }}
                                >
                                  <ToggleButton value="official" className="text-gray-800">
                                    {isOfficial && (
                                      <CheckCircleOutlined className="!w-3 !h-3 mr-0.5" />
                                    )}
                                    Official
                                  </ToggleButton>
                                  <ToggleButton value="personal" className="text-gray-800">
                                    {isPersonal && (
                                      <CheckCircleOutlined className="!w-3 !h-3 mr-0.5" />
                                    )}
                                    Personal
                                  </ToggleButton>
                                  <ToggleButton value="break" className="text-gray-800">
                                    {isBreak && (
                                      <CheckCircleOutlined className="!w-3 !h-3 mr-0.5" />
                                    )}
                                    Break
                                  </ToggleButton>
                                </ToggleButtonGroup>

                                {isLocked && (
                                  <Tooltip
                                    title={
                                      isOfficial
                                        ? "Locked — covered by official work permission"
                                        : isPersonal
                                          ? "Locked — covered by personal work permission"
                                          : "Locked — marked as break"
                                    }
                                    arrow
                                  >
                                    <span className="text-gray-400 text-[10px]">
                                      🔒
                                    </span>
                                  </Tooltip>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </DialogContent>

        <DialogActions className="!p-3 !border-t !border-gray-200">
          <Button
            variant="contained"
            className="!bg-primary"
            onClick={() => {
              setMovementDialogOpen(false);
              setMovementEmployee(null);
              setMovementRows([]);
            }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={lockedDatesOpen}
        onClose={() => {
          if (isUnlockingDate) return;
          setLockedDatesOpen(false);
          setSelectedLock(null);
          setUnlockReason("");
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle className="border-b border-gray-200">
          Locked Attendance Dates
        </DialogTitle>
        <DialogContent className="!pt-4 space-y-3">
          <Alert severity="warning">
            A locked date cannot be edited or reprocessed. Select a lock containing {dayjs(date).format("DD MMM YYYY")} and provide a reason to reopen that date. Other dates in the lock range remain locked. If its month is finalised, unlock the month first.
          </Alert>
          {isLoadingLocks ? (
            <LinearProgress />
          ) : attendanceLocks.length === 0 ? (
            <Alert severity="info">There are no active attendance locks.</Alert>
          ) : (
            <div className="max-h-72 overflow-y-auto space-y-2">
              {attendanceLocks.map((lock) => {
                const selectedDateIsLocked =
                  lock.startDate <= date && lock.endDate >= date;
                const isSelected = selectedLock?.id === lock.id;
                return (
                  <div
                    key={lock.id}
                    className={`flex items-center justify-between gap-3 rounded border p-3 ${isSelected ? "border-primary bg-white" : "border-gray-200"
                      }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-medium text-gray-800">
                        <LockOutlined className="!w-4 !h-4" />
                        {dayjs(lock.startDate).format("DD MMM YYYY")}
                        {lock.endDate !== lock.startDate &&
                          ` - ${dayjs(lock.endDate).format("DD MMM YYYY")}`}
                        {selectedDateIsLocked && (
                          <Chip label="Selected date" size="small" color="warning" />
                        )}
                      </div>
                      <div className="mt-1 text-xs text-gray-500">
                        {lock.reason || "No reason provided"}
                        {lock.lockedBy ? ` · Locked by ${lock.lockedBy}` : ""}
                      </div>
                    </div>
                    <Button
                      size="small"
                      variant={isSelected ? "contained" : "outlined"}
                      onClick={() => {
                        setSelectedLock(lock);
                        setUnlockReason("");
                      }}
                      disabled={isUnlockingDate || !selectedDateIsLocked}
                    >
                      {isSelected ? "Selected" : "Select"}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
          {selectedLock && (
            <TextField
              label="Reason for unlock"
              value={unlockReason}
              className="!mt-6"
              onChange={(event) => setUnlockReason(event.target.value)}
              fullWidth
              required
              multiline
              minRows={2}
              autoFocus
              disabled={isUnlockingDate}
            />
          )}
        </DialogContent>
        <DialogActions className="border-t border-gray-200">
          <Button
            variant="outlined"
            onClick={() => setLockedDatesOpen(false)}
            disabled={isUnlockingDate}
            className="!text-gray-800 !border-gray-200"
          >
            Close
          </Button>
          <Button
            variant="contained"
            color="success"
            startIcon={<LockOpenOutlined />}
            onClick={() => void unlockAttendanceDate()}
            disabled={
              isLoadingLocks ||
              isUnlockingDate ||
              !selectedLock ||
              selectedLock.startDate > date ||
              selectedLock.endDate < date ||
              !unlockReason.trim()
            }
          >
            {isUnlockingDate ? "Unlocking..." : "Unlock Date"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={recordsDialogOpen}
        onClose={() => setRecordsDialogOpen(false)}
        fullWidth
        maxWidth="xl"
      // PaperProps={{
      //   sx: { width: "98vw", maxWidth: "98vw", height: "92vh", m: 1 },
      // }}
      >
        <DialogTitle className="!text-[12px] !border !border-gray-200 !p-2 flex items-center justify-between">
          <span>
            Attendance Records - {dayjs(date).format("DD MMM YYYY")} ({employees.length})
          </span>
          <IconButton size="small" onClick={() => setRecordsDialogOpen(false)}>
            <CloseOutlined fontSize="small" className="!text-gray-800"/>
          </IconButton>
        </DialogTitle>

        <DialogContent className="!p-0">
          <TableContainer className="max-h-[calc(92vh-120px)]">
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell className="!font-bold !sticky !left-0 !z-[60]">#</TableCell>
                  <TableCell className="!font-bold !sticky !left-[25px] !z-[60]">Emp Name</TableCell>
                  {showColumn("department") && <TableCell className="!font-bold">Department</TableCell>}
                  {showColumn("shift") && <TableCell className="!font-bold">Shift</TableCell>}
                  {showColumn("checkInDate") && <TableCell className="!font-bold">Check In Date</TableCell>}
                  {showColumn("checkInTime") && <TableCell className="!font-bold">Check In Time</TableCell>}
                  {showColumn("checkOutDate") && <TableCell className="!font-bold">Check Out Date</TableCell>}
                  {showColumn("checkOutTime") && <TableCell className="!font-bold">Check Out Time</TableCell>}
                  {showColumn("earlyOut") && <TableCell className="!font-bold">Early Out ({timeUnit})</TableCell>}
                  {showColumn("late") && <TableCell className="!font-bold">Late ({timeUnit})</TableCell>}
                  {showColumn("overtime") && <TableCell className="!font-bold">Overtime ({timeUnit})</TableCell>}
                  {showColumn("worked") && <TableCell className="!font-bold">Worked ({timeUnit})</TableCell>}
                  {showColumn("movement") && <TableCell className="!font-bold">Movement</TableCell>}
                  {showColumn("status") && <TableCell className="!font-bold !sticky !right-[2px]">Status</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {employees.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={visibleColumnCount} align="center" className="py-8">
                      <div className="text-[12px] text-gray-400">No records</div>
                    </TableCell>
                  </TableRow>
                ) : (
                  employees.map((emp, i) => {
                    const isLeave = emp.status === "leave";
                    const isEditing = inlineEditInProgress === emp.employeeId;
                    const canEditShift = !isLeave && !processStatus.locked;
                    const shiftMissing = !isLeave && isShiftMissing(emp);
                    const movementTripCount = buildMovementRows(emp.movement ?? []).length;

                    return (
                      <TableRow key={emp.employeeId || i} sx={{ ...getRowColor(i) }}>
                        <TableCell className="text-[12px] !sticky left-0 !z-[40] !bg-inherit">{i + 1}</TableCell>
                        <TableCell className="!sticky left-[25px] !z-[40] !bg-inherit">
                          <div className="text-[12px]">
                            {emp.employeeName} ({emp.employeeCode})
                          </div>
                          <div className="text-blue-500 text-[11px]">{emp.template || "-"}</div>
                        </TableCell>

                        <RegisterRowCells
                          emp={emp}
                          i={i}
                          showColumn={showColumn}
                          timeUnit={timeUnit}
                          isLeave={isLeave}
                          isEditing={isEditing}
                          processStatus={processStatus}
                          canEditPunchTimes={canEditPunchTimes}
                          canEditPunchTimeFields={canEditPunchTimeFields}
                          canEditShift={canEditShift}
                          shiftMissing={shiftMissing}
                          shiftList={shiftList}
                          shiftColorMap={shiftColorMap}
                          draftDateTime={draftDateTime}
                          setDraftDateTime={setDraftDateTime}
                          isEditingField={isEditingField}
                          openField={openField}
                          commitShiftCode={commitShiftCode}
                          closeField={closeField}
                          commitAndMoveNext={commitAndMoveNext}
                          handleFieldBlur={handleFieldBlur}
                          goToShiftMaster={goToShiftMaster}
                          openMovements={openMovements}
                          movementTripCount={movementTripCount}
                          openCorrectionRequest={openCorrectionRequest}
                          displayUnitValue={displayUnitValue}
                          date={date}
                        />
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </DialogContent>

        <DialogActions className="!border-t !border-gary-200">
          <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200" onClick={() => setRecordsDialogOpen(false)}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}