import { TableCell, Autocomplete, TextField, IconButton, Tooltip, Chip } from "@mui/material";
import {
  WarningAmberOutlined,
  Add,
  OpenInNewOutlined,
  PendingActionsOutlined,
} from "@mui/icons-material";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";
import { TimePicker } from "@mui/x-date-pickers/TimePicker";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";
import {
  type RegisterEmployee,
  inlineInputSx,
  punchTimeColor,
  ATTENDANCE_STATUS_LABELS,
  ATTENDANCE_STATUS_BG,
} from "../const";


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

type ShiftOption = { name: string; code: string; start: string; end: string; color?: string };


export interface RegisterRowCellsProps {
  emp: RegisterEmployee;
  i: number;
  showColumn: (key: ColumnKey) => boolean;
  timeUnit: "min" | "hrs";
  isLeave: boolean;
  isEditing: boolean;
  processStatus: any;
  canEditPunchTimes: boolean;
  canEditPunchTimeFields: boolean;
  canEditShift: boolean;
  shiftMissing: boolean;
  shiftList: ShiftOption[];
  shiftColorMap: Record<string, string>;
  draftDateTime: any;
  setDraftDateTime: (v: any) => void;
  isEditingField: (employeeId: string, field: string) => boolean;
  openField: (employeeId: string, field: string, initial?: any) => void;
  commitShiftCode: (emp: RegisterEmployee, code: string) => void;
  closeField: () => void;
  commitAndMoveNext: (emp: RegisterEmployee, field: EditableField) => void;
  handleFieldBlur: (
    e: React.FocusEvent<HTMLDivElement>,
    emp: RegisterEmployee,
    field: EditableField,
  ) => void;
  goToShiftMaster: () => void;
  openMovements: (emp: RegisterEmployee) => void;
  movementTripCount: number;
  openCorrectionRequest: (emp: RegisterEmployee, field: EditableField, value: dayjs.Dayjs) => void;
  displayUnitValue: (v: number | null | undefined) => string | number;
  date: string;
}

export function RegisterRowCells(props: RegisterRowCellsProps) {
  const {
    emp, showColumn, isLeave, isEditing, processStatus,
    canEditPunchTimes, canEditPunchTimeFields, canEditShift, shiftMissing,
    shiftList, shiftColorMap, draftDateTime, setDraftDateTime,
    isEditingField, openField, commitShiftCode, closeField,
    commitAndMoveNext, handleFieldBlur, goToShiftMaster, openMovements,
    movementTripCount, displayUnitValue, date,
  } = props;

  const displayCheckInDate = emp.checkInDate
    ? dayjs(emp.checkInDate).format("DD MMM YYYY") : null;
  const displayCheckInTime = emp.checkInTime
    ? dayjs(emp.checkInTime).format("HH:mm:ss") : null;
  const displayCheckOutDate = emp.checkOutDate
    ? dayjs(emp.checkOutDate).format("DD MMM YYYY") : null;
  const displayCheckOutTime = emp.checkOutTime
    ? dayjs(emp.checkOutTime).format("HH:mm:ss") : null;

  const lockCheckInDate = !!emp.checkInDate;
  const lockCheckOutDate = !!emp.checkOutDate;

  const disabledForEdit = isLeave || isEditing;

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

  return (
    <>
      {/* ─── DEPARTMENT ─── */}
      {showColumn("department") && (
        <TableCell>
          <div className="text-[12px]">{emp.department || "-"}</div>
          <div className="text-blue-500">{emp.designation || "-"}</div>
        </TableCell>
      )}

      {/* ─── SHIFT ─── */}
      {showColumn("shift") && (
        <TableCell data-edit-cell="shiftCode" sx={{ py: 0.25, px: 0.5 }}>
          {isEditingField(emp.employeeId, "shiftCode") && canEditShift ? (
            <Autocomplete<ShiftOption, false, false, false>
              size="small"
              autoFocus
              options={shiftList}
              getOptionLabel={(o) => o.name + " (" + o.code + ")"}
              value={shiftList.find((s) => s.code === (emp.shiftCode ?? "")) ?? null}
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
              <Tooltip title="Biometric punches exist but no shift is assigned." arrow>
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
                  <Tooltip title="Assign a shift" arrow>
                    <IconButton
                      size="small"
                      className="!p-0.5 !text-primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        openField(emp.employeeId, "shiftCode", emp.shiftCode ?? null);
                      }}
                    >
                      <Add className="!w-3.5 !h-3.5" />
                    </IconButton>
                  </Tooltip>
                )}
                <Tooltip title="Open Shift Master" arrow>
                  <IconButton
                    size="small"
                    className="!p-0.5 !text-primary"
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
                canEditShift && openField(emp.employeeId, "shiftCode", emp.shiftCode ?? null)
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

      {/* ─── CHECK-IN DATE ─── */}
      {showColumn("checkInDate") && (
        <TableCell data-edit-cell="checkInDate">
          <div className="flex items-center gap-1">
            {isEditingField(emp.employeeId, "checkInDate") &&
              canEditPunchTimes &&
              !processStatus.locked ? (
              <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
                <DateTimePicker
                  value={draftDateTime}
                  onChange={(newValue) => setDraftDateTime(newValue)}
                  format="DD/MM/YYYY HH:mm:ss"
                  ampm={false}
                  maxDateTime={dayjs()}
                  disabled={disabledForEdit || !canEditPunchTimes}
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
                disabled={disabledForEdit || lockCheckInDate || !canEditPunchTimes}
              />
            )}
          </div>
        </TableCell>
      )}

      {/* ─── CHECK-IN TIME ─── */}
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
                  disabled={disabledForEdit || !canEditPunchTimeFields}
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
                              : emp.checkInTime ? "#15803d" : "#ef4444",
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
                disabled={disabledForEdit || !canEditPunchTimeFields}
                className={punchTimeColor(emp, "checkInTime")}
              />
            )}
          </div>
        </TableCell>
      )}

      {/* ─── CHECK-OUT DATE ─── */}
      {showColumn("checkOutDate") && (
        <TableCell data-edit-cell="checkOutDate">
          <div className="flex items-center gap-1">
            {isEditingField(emp.employeeId, "checkOutDate") &&
              canEditPunchTimes &&
              !processStatus.locked ? (
              <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
                <DateTimePicker
                  value={draftDateTime}
                  onChange={(newValue) => setDraftDateTime(newValue)}
                  format="DD/MM/YYYY HH:mm:ss"
                  ampm={false}
                  maxDateTime={dayjs()}
                  minDateTime={emp.checkInTime ? dayjs(emp.checkInTime) : undefined}
                  disabled={disabledForEdit || !emp.checkInTime || !canEditPunchTimes}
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
                  !lockCheckOutDate &&
                  !!emp.checkInTime &&
                  openField(
                    emp.employeeId,
                    "checkOutDate",
                    dayjs(emp.checkOutTime || emp.checkOutDate || date),
                  )
                }
                disabled={
                  disabledForEdit || lockCheckOutDate || !emp.checkInTime || !canEditPunchTimes
                }
              />
            )}
          </div>
        </TableCell>
      )}

      {/* ─── CHECK-OUT TIME ─── */}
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
                  disabled={disabledForEdit || !canEditPunchTimeFields}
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
                              : emp.checkOutTime ? "#15803d" : "#ef4444",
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
                  !!emp.checkInTime &&
                  openField(
                    emp.employeeId,
                    "checkOutTime",
                    emp.checkOutTime ? dayjs(emp.checkOutTime) : null,
                  )
                }
                disabled={disabledForEdit || !emp.checkInTime || !canEditPunchTimeFields}
                className={punchTimeColor(emp, "checkOutTime")}
              />
            )}
          </div>
        </TableCell>
      )}

      {/* ─── NUMERIC COLUMNS ─── */}
      {showColumn("earlyOut") && (
        <TableCell className="text-[12px]">
          {displayUnitValue(emp.earlyOutMinutes)}
        </TableCell>
      )}
      {showColumn("late") && (
        <TableCell className="text-[12px]">
          {displayUnitValue(emp.lateMinutes)}
        </TableCell>
      )}
      {showColumn("overtime") && (
        <TableCell className="text-[12px]">
          {displayUnitValue(emp.overtimeMinutes)}
        </TableCell>
      )}
      {showColumn("worked") && (
        <TableCell className="text-[12px]">
          {displayUnitValue(emp.workedMinutes)}
        </TableCell>
      )}

      {/* ─── MOVEMENT ─── */}
      {showColumn("movement") && (
        <TableCell>
          {movementTripCount > 0 ? (
            <Chip
              size="small"
              label={`${movementTripCount} trip${movementTripCount !== 1 ? "s" : ""}`}
              onClick={() => openMovements(emp)}
              className="cursor-pointer"
            />
          ) : (
            <span className="text-[12px] text-gray-400">-</span>
          )}
        </TableCell>
      )}

      {/* ─── STATUS ─── */}
      {/* {showColumn("status") && (
        <TableCell>
          <Chip
            size="small"
            label={ATTENDANCE_STATUS_LABELS[emp.status] ?? emp.status ?? "-"}
            sx={{
              bgcolor: ATTENDANCE_STATUS_BG[emp.status] ?? "#e5e7eb",
              color: "var(--text-primary)",
              fontSize: 11,
            }}
          />
        </TableCell>
      )} */}
      {showColumn("status") && (
        <TableCell className="!sticky right-0 !z-90 !bg-inherit">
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
                {/* {hasEditsSinceProcess && (
                                      <Tooltip title="Edited after processing — reprocess before finalizing">
                                        <WarningAmberOutlined className="!w-4 !h-4 text-orange-500" />
                                      </Tooltip>
                                    )} */}
              </div>
            );
          })()}
        </TableCell>
      )}
    </>
  );
}

// Local InlineDisplay (copy from DailyRegister or import from shared file)
function InlineDisplay({
  value, placeholder = "-", className = "", onClick, disabled = false,
}: {
  value: string | null | undefined;
  placeholder?: string;
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <div
      onClick={disabled ? undefined : onClick}
      title={disabled ? undefined : "Click to edit"}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick?.();
        }
      }}
      className={`min-w-[70px] text-[12px] p-1.5 text-center rounded-sm transition-colors ${disabled ? "" : "cursor-pointer hover:bg-blue-50 hover:ring-1 hover:ring-blue-300"
        } ${className}`}
    >
      {value || <span className="text-gray-400">{placeholder}</span>}
    </div>
  );
}