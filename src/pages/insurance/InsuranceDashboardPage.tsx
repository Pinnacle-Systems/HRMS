import { useCallback, useEffect, useRef, useState } from "react";
import { Box, Button, Paper, Skeleton } from "@mui/material";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import EventBusyOutlinedIcon from "@mui/icons-material/EventBusyOutlined";
import dayjs from "dayjs";

import { insuranceService } from "../../services/modules/insurance";
import { policyDate, type InsuranceRecord } from "./insuranceData";
import InsuranceMonthChart from "./InsuranceMonthChart";

const isCurrentMonth = (record: InsuranceRecord) => dayjs(policyDate(record)).isSame(dayjs(), "month");

/** Expired once the end date has passed; a policy is still valid on its end date. */
const isExpired = (record: InsuranceRecord) =>
  Boolean(record.endDate) && dayjs(record.endDate).isBefore(dayjs(), "day");

export default function InsuranceDashboardPage() {
  const [rows, setRows] = useState<InsuranceRecord[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const data = await insuranceService.list();
      if (id !== requestId.current) return;
      setRows(data);
      setStatus("ready");
    } catch {
      if (id === requestId.current) setStatus("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const total = rows.length;
  const cards = [
    {
      label: "Total Insurance",
      value: total,
      detail: "All insurance records",
      icon: <DescriptionOutlinedIcon />,
      tone: "text-blue-700 bg-blue-50",
      bar: "bg-blue-600",
    },
    {
      label: "Current Month Insurance",
      value: rows.filter(isCurrentMonth).length,
      detail: `Policies starting in ${dayjs().format("MMMM YYYY")}`,
      icon: <CalendarMonthOutlinedIcon />,
      tone: "text-emerald-700 bg-emerald-50",
      bar: "bg-emerald-500",
    },
    {
      label: "Expired Total Insurance",
      value: rows.filter(isExpired).length,
      detail: "Policy end date has passed",
      icon: <EventBusyOutlinedIcon />,
      tone: "text-rose-700 bg-rose-50",
      bar: "bg-rose-500",
    },
  ];

  return (
    <Box className="p-1.5">
      {/* Right padding keeps the text clear of the floating Menu & Settings icon. */}
      <div className="mb-4 pr-10 md:pr-[68px]">
        <div className="!font-bold !text-gray-800 text-[12px]">Insurance Dashboard</div>
        <div className="text-gray-500 text-[12px]">
          Overview of vehicle, machine, and company insurance policies.
        </div>
      </div>

      {status === "error" ? (
        <Paper variant="outlined" className="!rounded-md !bg-white px-2 py-8 text-center">
          <div className="text-[12px] text-gray-500 mb-2">Could not load insurance records.</div>
          <Button
            size="small"
            variant="outlined"
            onClick={() => {
              setStatus("loading");
              void load();
            }}
          >
            Retry
          </Button>
        </Paper>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3 text-[12px]">
            {cards.map((card) => (
              <div
                key={card.label}
                className="relative overflow-hidden rounded-xl border border-gray-200 px-4 py-2 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium text-gray-500 truncate">{card.label}</div>
                    <div className="text-xl font-semibold tracking-tight text-gray-900">
                      {status === "loading" ? <Skeleton width={40} /> : card.value}
                    </div>
                  </div>
                  <div
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg ${card.tone}`}
                  >
                    {card.icon}
                  </div>
                </div>
                <div className="text-[10px] truncate text-gray-500">{card.detail}</div>
                <div className="absolute bottom-0 left-0 h-1 w-full bg-gray-100">
                  <div
                    className={`h-full ${card.bar}`}
                    style={{ width: `${total ? (card.value / total) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {status === "loading" && <Skeleton variant="rounded" height={420} />}

          {status === "ready" && total > 0 && <InsuranceMonthChart records={rows} />}

          {status === "ready" && total === 0 && (
            <Paper variant="outlined" className="!rounded-md !bg-white px-2 py-8 text-center">
              <div className="text-[12px] text-gray-500">
                No insurance records yet. Add one from Transaction &gt; Coverage Management.
              </div>
            </Paper>
          )}
        </>
      )}
    </Box>
  );
}
