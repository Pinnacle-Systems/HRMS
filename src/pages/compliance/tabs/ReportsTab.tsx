import { useState } from "react";
import { Button } from "@mui/material";

import type { FormReportType, ReportFormat } from "../../../services/api/compliance.types";
import { API_ENDPOINTS } from "../../../services/api/endpoints";
import { complianceService } from "../../../services/modules/compliance";
import { useComplianceCtx } from "../ComplianceContext";
import {
  REGISTER_TYPES,
  REPORTS,
  REPORT_GROUPS,
  periodLabel,
  registerLabel,
  reportFileName,
  reportParams,
  type ReportChoices,
  type ReportDef,
} from "../logic";
import { useDepartments, useLayouts } from "../queries";
import { useToast } from "../Toast";
import { Card, Chip, QueryView, errorText } from "../UI";

/** One download at a time; failures carry the backend's reason. */
function useDownload() {
  const { notify } = useToast();
  const [busy, setBusy] = useState("");

  const download = async (key: string, fetchFile: () => Promise<{ fileUrl: string }>, fileName: string) => {
    setBusy(key);
    try {
      await complianceService.downloadFromEnvelope(await fetchFile(), fileName);
      notify(`Downloaded ${fileName}`, "success");
    } catch (e) {
      notify(errorText(e), "error");
    } finally {
      setBusy("");
    }
  };

  return { busy, download };
}

function FormatButtons({
  id,
  name,
  busy,
  disabled,
  onPick,
}: {
  id: string;
  name: string;
  busy: string;
  disabled?: boolean;
  onPick: (format: ReportFormat) => void;
}) {
  return (
    <div className="flex gap-1.5">
      {(["excel", "pdf"] as const).map((format) => (
        <Button
          key={format}
          size="small"
          variant="contained"
          color={format === "excel" ? "success" : "error"}
          aria-label={`${name} as ${format === "excel" ? "Excel" : "PDF"}`}
          disabled={disabled || Boolean(busy)}
          onClick={() => onPick(format)}
        >
          {busy === `${id}-${format}` ? "..." : format === "excel" ? "Excel" : "PDF"}
        </Button>
      ))}
    </div>
  );
}

export default function ReportsTab() {
  const { state, year, month } = useComplianceCtx();
  const departments = useDepartments();
  const { busy, download } = useDownload();
  const [departmentId, setDepartmentId] = useState("");
  const [date, setDate] = useState("");
  const [view, setView] = useState<"daily" | "summary">("summary");
  const [holdRepeated, setHoldRepeated] = useState(false);
  const [search, setSearch] = useState("");

  // The day report follows the selected month until a day in it is picked.
  const monthStart = `${year}-${String(month).padStart(2, "0")}-01`;
  const day = date.startsWith(monthStart.slice(0, 7)) ? date : monthStart;
  const choices: ReportChoices = { state, year, month, departmentId, date: day, view, holdRepeated };
  const term = search.trim().toLowerCase();

  const run = (def: ReportDef, format: ReportFormat) =>
    download(
      `${def.key}-${format}`,
      () => complianceService.generateReport(def.endpoint, { ...reportParams(def, choices), format }),
      reportFileName(def, choices, format),
    );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-[12px]">
        <span className="text-gray-600">
          {state} · {periodLabel({ year, month })}
        </span>
        <select
          aria-label="Department for department-wise reports"
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          className="border border-gray-200 bg-white rounded px-2 py-1"
        >
          <option value="">All departments</option>
          {(departments.data ?? []).map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <input
          aria-label="Search reports"
          placeholder="Search reports"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="ml-auto border border-gray-200 bg-white rounded px-2 py-1 w-56"
        />
      </div>

      <StatutoryForms busy={busy} download={download} />

      {REPORT_GROUPS.map((group) => {
        const items = REPORTS.filter(
          (r) => r.group === group.key && (!term || `${r.title} ${r.desc}`.toLowerCase().includes(term)),
        );
        if (items.length === 0) return null;
        return (
          <Card key={group.key} title={group.title} subtitle={group.desc}>
            <ul className="divide-y divide-gray-200">
              {items.map((def) => (
                <li key={def.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-[220px] flex-1">
                    <div className="text-[12px] font-medium text-gray-800 flex flex-wrap items-center gap-1.5">
                      {def.title}
                      {def.plan && <Chip tone="warn">Plan, not attendance</Chip>}
                      {def.needsPayroll && <Chip tone="muted">Needs completed payroll</Chip>}
                      {def.needs && <Chip tone="muted">Also needs: {def.needs}</Chip>}
                      {def.scope === "financial-year" && <Chip tone="muted">April {year} to March {year + 1}</Chip>}
                      {def.scope === "year" && <Chip tone="muted">Year {year}</Chip>}
                    </div>
                    <p className="text-[11px] text-gray-500">{def.desc}</p>
                  </div>

                  {def.attendanceView && (
                    <div className="flex items-center gap-2 text-[11px]">
                      <select
                        aria-label="Attendance layout"
                        value={view}
                        onChange={(e) => setView(e.target.value as "daily" | "summary")}
                        className="border border-gray-200 bg-white rounded px-1.5 py-1"
                      >
                        <option value="summary">Summary per employee</option>
                        <option value="daily">Daily lines</option>
                      </select>
                      <label className="flex items-center gap-1">
                        <input type="checkbox" checked={holdRepeated} onChange={(e) => setHoldRepeated(e.target.checked)} />
                        Hold repeated punch times
                      </label>
                    </div>
                  )}
                  {def.scope === "day" && (
                    <input
                      type="date"
                      aria-label="Attendance date"
                      value={day}
                      onChange={(e) => {
                        setDate(e.target.value);
                      }}
                      min={monthStart}
                      max={`${monthStart.slice(0, 8)}${new Date(year, month, 0).getDate()}`}
                      className="border border-gray-200 bg-white rounded px-2 py-1 text-[11px]"
                    />
                  )}

                  <FormatButtons id={def.key} name={def.title} busy={busy} onPick={(f) => run(def, f)} />
                </li>
              ))}
            </ul>
          </Card>
        );
      })}

      <SampleData busy={busy} download={download} departmentId={departmentId} />
    </div>
  );
}

type Download = ReturnType<typeof useDownload>["download"];

/** Registers printed in the state's prescribed layout; drafts can be previewed. */
function StatutoryForms({ busy, download }: { busy: string; download: Download }) {
  const { state, year, month } = useComplianceCtx();
  const layouts = useLayouts();

  const run = (type: FormReportType, format: ReportFormat, draftId?: string) => {
    const period = type === "WORKERS_REGISTER" ? {} : { month };
    const stamp = type === "WORKERS_REGISTER" ? String(year) : `${year}-${String(month).padStart(2, "0")}`;
    const name = `${draftId ? "DRAFT-preview-" : ""}${registerLabel(type).replace(/ /g, "-").toLowerCase()}-${state}-${stamp}`;
    download(
      `${draftId ?? type}-${format}`,
      () => complianceService.exportForm({ type, year, ...period, state, layoutId: draftId, format }),
      `${name}.${format === "excel" ? "xlsx" : "pdf"}`,
    );
  };

  return (
    <Card title="Statutory forms" subtitle="Registers in the prescribed state layout. The wage register needs a completed payroll run.">
      <QueryView query={layouts}>
        {(all) => (
          <ul className="divide-y divide-gray-200">
            {REGISTER_TYPES.map(({ type, label }) => {
              const approved = all.find((l) => l.reportType === type && l.status === "APPROVED");
              const drafts = all.filter((l) => l.reportType === type && l.status === "DRAFT");
              return (
                <li key={type} className="py-2 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[12px] font-medium flex flex-wrap items-center gap-1.5">
                      {label}
                      {approved ? (
                        <Chip tone="good">
                          Approved layout{approved.formNumber ? ` · Form ${approved.formNumber}` : ""}
                        </Chip>
                      ) : (
                        <Chip tone="warn">No approved layout</Chip>
                      )}
                    </div>
                    <FormatButtons id={type} name={label} busy={busy} onPick={(f) => run(type, f)} />
                  </div>
                  {drafts.map((d) => (
                    <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 pl-3 border-l-2 border-amber-300">
                      <span className="text-[11px] text-amber-800">Preview draft "{d.title}" (not approved)</span>
                      <FormatButtons id={d.id} name={`Draft ${d.title}`} busy={busy} onPick={(f) => run(type, f, d.id)} />
                    </div>
                  ))}
                </li>
              );
            })}
          </ul>
        )}
      </QueryView>
    </Card>
  );
}

/** Made-up punches, kept apart from every real register and named as such. */
function SampleData({ busy, download, departmentId }: { busy: string; download: Download; departmentId: string }) {
  const { year, month } = useComplianceCtx();

  return (
    <details className="border-2 border-dashed border-rose-300 bg-rose-50 rounded-md p-3">
      <summary className="text-[12px] font-semibold text-rose-800 cursor-pointer">
        Sample data for demonstration only
      </summary>
      <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
        <p className="text-[11px] text-rose-800 flex-1 min-w-[220px]">
          Invented punch times, titled "SAMPLE - NOT ACTUAL PUNCHES". Never file it, show it to an inspector as a
          register, or use it for wages.
        </p>
        <FormatButtons
          id="sample"
          name="Sample attendance, not real"
          busy={busy}
          onPick={(format) =>
            download(
              `sample-${format}`,
              () =>
                complianceService.generateReport(API_ENDPOINTS.COMPLIANCE.REPORTS.SAMPLE, {
                  year,
                  month,
                  departmentId: departmentId || undefined,
                  format,
                }),
              `SAMPLE-NOT-ACTUAL-PUNCHES-${year}-${String(month).padStart(2, "0")}.${format === "excel" ? "xlsx" : "pdf"}`,
            )
          }
        />
      </div>
    </details>
  );
}
