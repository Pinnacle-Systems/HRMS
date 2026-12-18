import { useState } from "react";
import {
  ComplianceProvider,
  useComplianceCtx,
} from "./ComplianceContext";
import type {
  EstablishmentType,
  Role,
  StateCode,
} from "../../services/api/compliance.types";
import ReportsScreen from "./screens/ReportScreen";
import DashboardStrip from "./sections/DashboardStrip";
import StateTablesSection from "./sections/StateTablesSection";
import RulesSection from "./sections/RulesSection";
import OtSection from "./sections/OtSection";
import WageSection from "./sections/WageSection";
import RegistersSection from "./sections/RegistersSection";
import PfEsiSection from "./sections/PfEsiSection";
import { Button } from "@mui/material";


const STATES: StateCode[] = ["TN", "KA", "KL", "AP", "TS"];
const ESTS: EstablishmentType[] = [
  "FACTORY",
  "SHOP_ESTABLISHMENT",
  "CONTRACT_LABOUR",
];
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

function Header({ onOpenReports }: { onOpenReports: () => void }) {
  const c = useComplianceCtx();
  const years = [c.year, c.year - 1, c.year - 2];
  return (
    <div className="sticky top-0 z-30 flex flex-wrap items-center gap-2 px-4 py-2.5 bg-white border-b border-gray-200 shadow-sm">
      <div className="text-[12px] font-semibold text-gray-800">Compliance</div>
      <select
        value={c.state}
        onChange={(e) => c.setState(e.target.value as StateCode)}
        className="border bg-white border-gray-200 rounded px-2 py-1 text-xs"
      >
        {STATES.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <select
        value={c.establishmentType}
        onChange={(e) =>
          c.setEstablishmentType(e.target.value as EstablishmentType)
        }
        className="border bg-white border-gray-200 rounded px-2 py-1 text-xs"
      >
        {ESTS.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
      <select
        value={c.year}
        onChange={(e) => c.setYear(Number(e.target.value))}
        className="border bg-white border-gray-200 rounded px-2 py-1 text-xs"
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
      <select
        value={c.month}
        onChange={(e) => c.setMonth(Number(e.target.value))}
        className="border bg-white border-gray-200 rounded px-2 py-1 text-xs"
      >
        {MONTHS.map((m) => (
          <option key={m} value={m}>
            {new Date(2025, m - 2, 1).toLocaleString("en", {
              month: "short",
            })}
          </option>
        ))}
      </select>
      <span className="ml-auto text-[12px] text-gray-500">
        Role: {c.role}
      </span>
      <Button
        onClick={onOpenReports}
        variant="contained"
        color="success"
        className="!ml-3"
      >
        Reports &amp; Downloads
      </Button>
    </div>
  );
}

function Inner() {
  const { role } = useComplianceCtx();
  const [screen, setScreen] = useState<"overview" | "reports">("overview");
  const isAdmin = role === "ADMIN";

  if (screen === "reports") {
    return (
      <div className="min-h-screen bg-slate-50">
        <Header onOpenReports={() => setScreen("overview")} />
        <ReportsScreen onBack={() => setScreen("overview")} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header onOpenReports={() => setScreen("reports")} />
      <main className="px-4 py-3 space-y-3">
        <DashboardStrip />

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          <RulesSection isAdmin={isAdmin} />
          <StateTablesSection isAdmin={isAdmin} />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          <OtSection />
          <PfEsiSection isAdmin={isAdmin} />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          <WageSection isAdmin={isAdmin} />
          <RegistersSection isAdmin={isAdmin} />
        </div>
      </main>
    </div>
  );
}

export default function ComplianceShell({
  role = "ADMIN",
}: {
  role?: Role;
}) {
  return (
    <ComplianceProvider role={role}>
      <Inner />
    </ComplianceProvider>
  );
}