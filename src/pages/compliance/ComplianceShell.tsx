import { Button, Tab, Tabs } from "@mui/material";
import { Link, useLocation } from "react-router-dom";

import { useAuth } from "../../auth/authContext";
import { PERMISSIONS } from "../../auth/Permissions";
import type { EstablishmentType, StateCode } from "../../services/api/compliance.types";
import { ComplianceProvider, useComplianceCtx } from "./ComplianceContext";
import { MONTH_NAMES, STATES, currentPeriod, humanize, previousPeriod } from "./logic";
import HeadroomSection from "./sections/HeadroomSection";
import PolicyCheckSection from "./sections/PolicyCheckSection";
import RosterCheckSection from "./sections/RosterCheckSection";
import WageSection from "./sections/WageSection";
import OverviewTab from "./tabs/OverviewTab";
import ReportsTab from "./tabs/ReportsTab";
import SetupTab from "./tabs/SetupTab";

const ESTABLISHMENTS: EstablishmentType[] = ["FACTORY", "SHOP_ESTABLISHMENT", "CONTRACT_LABOUR"];

const TABS = [
  { key: "", label: "Overview" },
  { key: "setup", label: "1. Setup" },
  { key: "monitor", label: "2. Monthly checks" },
  { key: "payroll", label: "3. Payroll & wages" },
  { key: "reports", label: "4. Registers & returns" },
];

const select = "border bg-white border-gray-200 rounded px-2 py-1 text-[12px]";

function ContextBar() {
  const c = useComplianceCtx();
  const now = currentPeriod();
  const years = [now.year, now.year - 1, now.year - 2, now.year - 3];

  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-2.5">
      <h1 className="text-[14px] font-semibold text-gray-800 mr-2">Compliance</h1>
      <select aria-label="State" value={c.state} onChange={(e) => c.setState(e.target.value as StateCode)} className={select}>
        {STATES.map((s) => (
          <option key={s.code} value={s.code}>{s.name}</option>
        ))}
      </select>
      <select
        aria-label="Establishment type"
        value={c.establishmentType}
        onChange={(e) => c.setEstablishmentType(e.target.value as EstablishmentType)}
        className={select}
      >
        {ESTABLISHMENTS.map((t) => (
          <option key={t} value={t}>{humanize(t)}</option>
        ))}
      </select>
      <select aria-label="Month" value={c.month} onChange={(e) => c.setPeriod({ year: c.year, month: Number(e.target.value) })} className={select}>
        {MONTH_NAMES.map((name, i) => (
          <option key={name} value={i + 1}>{name}</option>
        ))}
      </select>
      <select aria-label="Year" value={c.year} onChange={(e) => c.setPeriod({ year: Number(e.target.value), month: c.month })} className={select}>
        {years.map((y) => (
          <option key={y} value={y}>{y}</option>
        ))}
      </select>
      <Button size="small" className="!text-primary" onClick={() => c.setPeriod(previousPeriod(now))}>Last month</Button>
      <Button size="small" className="!text-primary" onClick={() => c.setPeriod(now)}>This month</Button>
      {!c.canManage && <span className="ml-auto text-[11px] text-gray-500">View only</span>}
    </div>
  );
}

function PayrollTab() {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-gray-200 rounded-md p-3">
        <p className="text-[12px] text-gray-600">
          Clear the monthly checks, complete the payroll run, pay the wages, then record the payment here.
        </p>
        <Button size="small" variant="outlined" className="!text-primary !border-primary" component={Link} to="/payroll/runs">
          Open payroll runs
        </Button>
      </div>
      <WageSection />
    </div>
  );
}

function Screen() {
  // Tabs switch through router state so the app keeps a single "Compliance" page chip;
  // /compliance/<tab> links still open the matching tab.
  const { pathname, state } = useLocation();
  const segment = (state as { tab?: string } | null)?.tab ?? pathname.split("/")[2] ?? "";
  const tab = TABS.some((t) => t.key === segment) ? segment : "";

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200">
        <ContextBar />
        <Tabs value={tab} variant="scrollable" scrollButtons="auto" aria-label="Compliance steps"
        sx={{
            "& .MuiTabs-indicator": {
              backgroundColor: "var(--color-primary)",
              height: 3,
              borderRadius: "3px 3px 0 0",
            },
          }}>
          {TABS.map((t) => (
            <Tab
              key={t.key}
              value={t.key}
              label={t.label}
              component={Link}
              to="/compliance"
              state={{ tab: t.key }}
              className="!text-[12px] !normal-case !min-h-[40px] !text-gray-800"
            />
          ))}
        </Tabs>
      </div>
      <main className="p-3">
        {tab === "" && <OverviewTab />}
        {tab === "setup" && <SetupTab />}
        {tab === "monitor" && (
          <div className="space-y-3">
            <HeadroomSection />
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              <PolicyCheckSection />
              <RosterCheckSection />
            </div>
          </div>
        )}
        {tab === "payroll" && <PayrollTab />}
        {tab === "reports" && <ReportsTab />}
      </main>
    </div>
  );
}

export default function ComplianceShell() {
  const { hasAnyRole, hasAllPermissions } = useAuth();
  const canManage = hasAnyRole(["ADMIN", "HR"]) && hasAllPermissions([PERMISSIONS.PAYROLL_WRITE]);

  return (
    <ComplianceProvider canManage={canManage}>
      <Screen />
    </ComplianceProvider>
  );
}
