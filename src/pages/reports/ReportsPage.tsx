import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@mui/material";
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs, { type Dayjs } from "dayjs";
import { Link } from "react-router-dom";

import EmployeeAsyncCombobox from "../../components/employees/EmployeeAsyncCombobox";
import { useAuth } from "../../auth/authContext";
import type { StateCode } from "../../services/api/compliance.types";
import { departmentService } from "../../services/modules/department";
import { MONTH_NAMES, STATES, currentPeriod } from "../compliance/logic";
import { useUI } from "../../context/Snackbar";
import {
  ALL_REPORTS,
  CATEGORIES,
  FORMAT_LABEL,
  canSee,
  missingInput,
  type Category,
  type Filters,
  type Format,
  type ReportEntry,
  type Uses,
} from "./catalog";

const USES_LABEL: Record<Uses, string> = {
  month: "Month",
  year: "Year",
  dates: "Date range",
  department: "Department",
  employee: "Employee",
  state: "State",
};

const monthBounds = (year: number, month: number) => {
  const mm = String(month).padStart(2, "0");
  return { from: `${year}-${mm}-01`, to: `${year}-${mm}-${new Date(year, month, 0).getDate()}` };
};

const initialFilters = (): Filters => {
  const { year, month } = currentPeriod();
  return { year, month, ...monthBounds(year, month), departmentId: "", employeeId: "", state: "TN" };
};

const field = "border border-gray-200 bg-white rounded px-2 py-1.5 text-[12px]";

export default function ReportsPage() {
  const { session } = useAuth();
  const { showSnackbar } = useUI();
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [category, setCategory] = useState<Category | "all">("all");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string[]>([]);

  const departments = useQuery({
    queryKey: ["reports", "departments"],
    queryFn: async () => {
      const res: any = await departmentService.getActiveDepartments();
      const list = res?.data?.content ?? res?.data ?? res;
      return Array.isArray(list) ? list : [];
    },
  });

  const viewer = {
    access: session?.access,
    roles: session?.user?.roles ?? [],
    permissions: session?.user?.permissions ?? [],
  };
  const visible = ALL_REPORTS.filter((r) => canSee(r.source, viewer));
  const term = search.trim().toLowerCase();
  const shown = visible.filter(
    (r) =>
      (category === "all" || r.category === category) &&
      (!term || `${r.title} ${r.desc}`.toLowerCase().includes(term)),
  );

  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));
  const setPeriod = (year: number, month: number) => set({ year, month, ...monthBounds(year, month) });
  const thisYear = currentPeriod().year;
  // A year still being typed (0002, 0020...) is left alone until it is complete.
  const setDate = (key: "from" | "to", value: Dayjs | Date | null) => {
    if (!value) set({ [key]: "" });
    else if (dayjs(value).isValid() && dayjs(value).year() >= 1900) set({ [key]: dayjs(value).format("YYYY-MM-DD") });
  };

  const download = async (entry: ReportEntry, format: Format) => {
    const key = `${entry.id}-${format}`;
    setBusy((b) => [...b, key]);
    try {
      await entry.run!(filters, format);
      showSnackbar(`${entry.title} downloaded`, "success");
    } catch (e) {
      showSnackbar((e as { message?: string })?.message ?? `Could not download ${entry.title}`, "error");
    } finally {
      setBusy((b) => b.filter((k) => k !== key));
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 space-y-3">
      <div>
        <div className="font-semibold text-[12px] text-gray-800">Reports</div>
        <div className="text-[10px] text-gray-500">Set the filters once, then download from any row.</div>
      </div>

      <div className="bg-white border border-gray-200 rounded-md p-3 flex flex-wrap items-end gap-3 text-[11px] text-gray-600">
        <label className="flex flex-col gap-1">
          Month
          <select className={field} value={filters.month} onChange={(e) => setPeriod(filters.year, Number(e.target.value))}>
            {MONTH_NAMES.map((name, i) => (
              <option key={name} value={i + 1}>{name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Year
          <select className={field} value={filters.year} onChange={(e) => setPeriod(Number(e.target.value), filters.month)}>
            {[0, 1, 2, 3].map((n) => (
              <option key={n} value={thisYear - n}>{thisYear - n}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Department
          <select className={field} value={filters.departmentId} onChange={(e) => set({ departmentId: e.target.value })}>
            <option value="">All departments</option>
            {(departments.data ?? []).map((d: any) => (
              <option key={d.id} value={d.id}>{d.name ?? d.departmentName}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          State
          <select className={field} value={filters.state} onChange={(e) => set({ state: e.target.value as StateCode })}>
            {STATES.map((s) => (
              <option key={s.code} value={s.code}>{s.name}</option>
            ))}
          </select>
        </label>
        <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
          {(["from", "to"] as const).map((key) => (
            <div key={key} className="w-44">
              <DatePicker
                label={key === "from" ? "From" : "To"}
                format="DD/MM/YYYY"
                value={filters[key] ? dayjs(filters[key]) : null}
                onChange={(v) => setDate(key, v)}
                slotProps={{
                  textField: {
                    sx: {
                      "& .MuiOutlinedInput-root": {
                        height: "10px !important",
                        minHeight: "10px",
                      },

                    },
                  },
                }}
              />
            </div>
          ))}
        </LocalizationProvider>
        <div className="w-64">
          <EmployeeAsyncCombobox
            value={filters.employeeId || null}
            onChange={(id) => set({ employeeId: id ?? "" })}
            label="Employee"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {[{ key: "all" as const, title: "All" }, ...CATEGORIES.filter((c) => visible.some((r) => r.category === c.key))].map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={category === c.key}
            onClick={() => setCategory(c.key)}
            className={`px-3 py-1 text-[12px] rounded-full border ${category === c.key ? "bg-primary text-white" : "bg-white border-gray-200 text-gray-700"
              }`}
          >
            {c.title} ({c.key === "all" ? visible.length : visible.filter((r) => r.category === c.key).length})
          </button>
        ))}
        <input
          aria-label="Search reports"
          placeholder="Search reports"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${field} ml-auto w-56`}
        />
      </div>

      {shown.length === 0 && (
        <p className="bg-white border border-gray-200 rounded-md py-8 text-center text-[12px] text-gray-500">
          {visible.length === 0 ? "You do not have access to any reports." : "No report matches your search."}
        </p>
      )}

      {/* {CATEGORIES.map((group) => {
        const rows = shown.filter((r) => r.category === group.key);
        if (rows.length === 0) return null;
        return (
          <section key={group.key} aria-label={group.title} className="bg-white border border-gray-200 rounded-md !mb-5">
            <div className="text-[14px] font-semibold text-primary px-3 py-2 border-b border-gray-200">{group.title}</div>
            <ul className="divide-y divide-gray-200 grid grid-cols-2">
              {rows.map((entry) => {
                const missing = entry.run ? missingInput(entry, filters) : null;
                return (
                  <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <div className="flex-1 min-w-[240px]">
                      <div className="text-[12px] font-medium text-gray-800">{entry.title}</div>
                      <div className="text-[11px] text-gray-500">{entry.desc}</div>
                      {(entry.uses.length > 0 || entry.note) && (
                        <div className="text-[10px] text-gray-400">
                          {entry.uses.length > 0 && `Uses: ${entry.uses.map((u) => USES_LABEL[u]).join(", ")}`}
                          {entry.note && ` · ${entry.note}`}
                        </div>
                      )}
                    </div>
                    {missing && <span className="text-[11px] text-amber-700">{missing}</span>}
                    <div className="flex gap-1.5">
                      {entry.link && (
                        <Button size="small" variant="contained" component={Link} to={entry.link} aria-label={`Open ${entry.title}`}>
                          Open
                        </Button>
                      )}
                      {entry.formats.map((format) => (
                        <Button
                          key={format}
                          size="small"
                          variant="contained"
                          color={format === "pdf" ? "error" : "success"}
                          aria-label={`${entry.title} ${FORMAT_LABEL[format]}`}
                          disabled={Boolean(missing) || busy.includes(`${entry.id}-${format}`)}
                          onClick={() => download(entry, format)}
                        >
                          {busy.includes(`${entry.id}-${format}`) ? "Preparing..." : FORMAT_LABEL[format]}
                        </Button>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })} */}
      {CATEGORIES.map((group) => {
        const rows = shown.filter((r) => r.category === group.key);
        if (rows.length === 0) return null;
        return (
          <section key={group.key} aria-label={group.title} className="border border-gray-200 rounded-md !mb-2">
            <div className="text-[12px] font-semibold text-primary px-2 py-1 border-b border-gray-200">{group.title}</div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 p-2">
              {rows.map((entry) => {
                const missing = entry.run ? missingInput(entry, filters) : null;
                return (
                  <div key={entry.id} className="flex flex-wrap bg-white border border-gray-200 rounded-md items-center justify-between px-2 py-1">
                    <div className="flex-1 min-w-[200px]">
                      <div className="text-[11px] font-medium text-gray-800">{entry.title}</div>
                      <div className="text-[10px] text-gray-500">{entry.desc}</div>
                      {(entry.uses.length > 0 || entry.note) && (
                        <div className="text-[9px] text-primary">
                          {entry.uses.length > 0 && `Uses: ${entry.uses.map((u) => USES_LABEL[u]).join(", ")}`}
                          {entry.note && ` · ${entry.note}`}
                        </div>
                      )}
                    </div>
                    {missing && <span className="text-[10px] text-amber-700">{missing}</span>}
                    <div className="flex gap-1">
                      {entry.link && (
                        <Button size="small" variant="contained" component={Link} to={entry.link} aria-label={`Open ${entry.title}`} className="!text-[10px] !py-0.5 !px-2 !min-w-0">
                          Open
                        </Button>
                      )}
                      {entry.formats.map((format) => (
                        <Button
                          key={format}
                          size="small"
                          variant="contained"
                          color={format === "pdf" ? "error" : "success"}
                          aria-label={`${entry.title} ${FORMAT_LABEL[format]}`}
                          disabled={Boolean(missing) || busy.includes(`${entry.id}-${format}`)}
                          onClick={() => download(entry, format)}
                          className="!text-[10px] !py-0.5 !px-2 !min-w-0"
                        >
                          {busy.includes(`${entry.id}-${format}`) ? "..." : FORMAT_LABEL[format]}
                        </Button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
