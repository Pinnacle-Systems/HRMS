import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import { canAccessPath } from "../../auth/accessConfig";
import { useAuth } from "../../auth/authContext";
import { resolveEmployeeIdFromProfile } from "../../auth/sessionIdentity";
import { authService } from "../../services/modules/auth";
import { employeeService } from "../../services/modules/employees";
import { leaveService } from "../../services/modules/leave";
import { onBoardService } from "../../services/modules/onBoard";
import type { EmployeeAttendanceInfo } from "../../services/modules/attendanceTypes";
import type { LeaveBalance } from "../../services/modules/leaveTypes";

type EmployeeRecord = Record<string, unknown>;

type Holiday = { id: string; holidayName: string; holidayDate: string };

/** The record or list inside however many `data` envelopes the API used. */
function unwrap(value: unknown): unknown {
  let result = value;
  for (let depth = 0; depth < 3; depth += 1) {
    if (!result || typeof result !== "object" || !("data" in result)) break;
    result = (result as { data: unknown }).data;
  }
  if (result && typeof result === "object" && "content" in result) {
    return (result as { content: unknown }).content;
  }
  return result;
}

const text = (...values: unknown[]) =>
  String(values.find((value) => typeof value === "string" && value.trim()) ?? "-");

function day(value: unknown): string {
  if (typeof value !== "string" || !value) return "-";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const CARD = "rounded-xl border border-gray-200 bg-white p-6 shadow-sm";

/** The signed-in employee's own details and leave balances. */
export function EmployeeOverview({
  attendance,
}: {
  attendance: Partial<EmployeeAttendanceInfo> | null;
}) {
  const navigate = useNavigate();
  const { session } = useAuth();
  const [record, setRecord] = useState<EmployeeRecord | null>(null);
  const [balances, setBalances] = useState<LeaveBalance[]>([]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const id =
        session?.user.employeeId ||
        (await resolveEmployeeIdFromProfile(session, authService));
      if (!id) return;
      const [employee, leave] = await Promise.allSettled([
        employeeService.getEmployeeById(id),
        leaveService.getEmployeeLeaveBalances(id, {
          leaveYear: new Date().getFullYear(),
        }),
      ]);
      if (cancelled) return;
      if (employee.status === "fulfilled") {
        const data = unwrap(employee.value);
        if (data && typeof data === "object") setRecord(data as EmployeeRecord);
      }
      if (leave.status === "fulfilled") {
        const data = unwrap(leave.value);
        setBalances(Array.isArray(data) ? (data as LeaveBalance[]) : []);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session]);

  const details = [
    ["Employee Code", text(record?.employeeCode, attendance?.employeeCode, record?.employeeId)],
    ["Department", text(attendance?.department, record?.departmentName)],
    ["Designation", text(attendance?.designation, record?.designationName)],
    ["Reporting Manager", text(record?.managerName)],
    ["Joining Date", day(record?.joiningDate)],
    ["Official Email", text(record?.emailAddress, session?.user.email)],
    ["Mobile Number", text(record?.mobileNumber)],
    ["Shift", text(attendance?.shiftName)],
  ];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <section aria-label="My details" className={`${CARD} lg:col-span-2`}>
        <div className="mb-4 flex items-center justify-between">
          <div className="text-sm font-semibold text-gray-800">My Details</div>
          <Button size="small" onClick={() => navigate("/my-info")} className="!text-[12px]">
            View my info
          </Button>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-4">
          {details.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-[11px] text-gray-500">{label}</dt>
              <dd className="truncate text-[12px] font-medium text-gray-800" title={value}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-label="Leave balance" className={CARD}>
        <div className="mb-4 flex items-center justify-between">
          <div className="text-sm font-semibold text-gray-800">Leave Balance</div>
          {canAccessPath(session?.access, "/leaves/apply") !== false && (
            <Button size="small" onClick={() => navigate("/leaves/apply")} className="!text-[12px]">
              Apply leave
            </Button>
          )}
        </div>
        {balances.length ? (
          <ul className="space-y-2">
            {balances.map((balance) => (
              <li key={balance.leaveTypeId} className="flex justify-between text-[12px]">
                <span className="text-gray-600">{balance.leaveTypeName}</span>
                <span className="font-semibold text-gray-800">{balance.available}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12px] text-gray-500">No leave balances to show.</p>
        )}
      </section>
    </div>
  );
}

/** Reminds the employee to finish onboarding; gone once it is complete. */
export function OnboardingReminder() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const [percent, setPercent] = useState<number | null>(null);

  // No point asking them to finish a screen they cannot open
  const canOpen =
    canAccessPath(session?.access, "/onboarding-process") ??
    Boolean(session?.user.permissions.includes("EMPLOYEE_WRITE"));

  useEffect(() => {
    if (!canOpen) return;
    let cancelled = false;
    void (async () => {
      const id =
        session?.user.employeeId ||
        (await resolveEmployeeIdFromProfile(session, authService));
      if (!id) return;
      // Fails when no onboarding is assigned: nothing to remind about
      const response = await onBoardService.getProgress(id).catch(() => null);
      const value = (unwrap(response) as { overallProgressPercent?: unknown } | null)
        ?.overallProgressPercent;
      if (!cancelled && typeof value === "number") setPercent(Math.round(value));
    })();
    return () => {
      cancelled = true;
    };
  }, [canOpen, session]);

  if (!canOpen || percent === null || percent >= 100) return null;

  return (
    <section
      aria-label="Onboarding progress"
      className="flex flex-wrap items-center gap-4 rounded-xl border border-amber-300 p-4"
    >
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center justify-between gap-3">
          <span className="text-[12px] font-semibold text-gray-800">
            Complete your onboarding
          </span>
          <span className="text-sm font-bold text-gray-800">{percent}% completed</span>
        </div>
        <LinearProgress
          variant="determinate"
          value={percent}
          color="success"
          aria-label="Onboarding completed"
          className="!h-2 !rounded-full"
        />
      </div>
      <Button
        variant="contained"
        size="small"
        onClick={() => navigate("/onboarding-process/myonboarding")}
        className="!text-[12px]"
        color="success"
      >
        Continue onboarding
      </Button>
    </section>
  );
}

export function UpcomingHolidayList() {
  const [holidays, setHolidays] = useState<Holiday[]>([]);

  useEffect(() => {
    let cancelled = false;
    leaveService
      .getUpcomingHolidays({ daysAhead: 90, limit: 5 })
      .then((response: unknown) => {
        const data = unwrap(response);
        if (!cancelled && Array.isArray(data)) setHolidays(data.slice(0, 5));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!holidays.length) {
    return <p className="px-4 text-[12px] text-gray-500">Uh oh! No holidays to show.</p>;
  }

  return (
    <ul className="w-full space-y-2 text-left">
      {holidays.map((holiday) => (
        <li key={holiday.id} className="flex justify-between gap-3 text-[12px]">
          <span className="truncate text-gray-700">{holiday.holidayName}</span>
          <span className="shrink-0 text-gray-500">{day(holiday.holidayDate)}</span>
        </li>
      ))}
    </ul>
  );
}
