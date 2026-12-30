import { useState } from "react";

import PfEsiSection from "../sections/PfEsiSection";
import RegistersSection from "../sections/RegistersSection";
import RulesSection from "../sections/RulesSection";
import StateTablesSection from "../sections/StateTablesSection";

const PARTS = [
  { key: "rules", label: "Statutory rules", Section: RulesSection },
  { key: "tables", label: "State tables", Section: StateTablesSection },
  { key: "layouts", label: "Register layouts", Section: RegistersSection },
  { key: "coverage", label: "PF / ESI coverage", Section: PfEsiSection },
] as const;

export default function SetupTab() {
  const [part, setPart] = useState<(typeof PARTS)[number]["key"]>("rules");
  const { Section } = PARTS.find((p) => p.key === part)!;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Setup area">
        {PARTS.map((p) => (
          <button
            key={p.key}
            type="button"
            aria-pressed={part === p.key}
            onClick={() => setPart(p.key)}
            className={`px-3 py-1 text-[12px] rounded-full border ${
              part === p.key ? "bg-primary text-white" : "bg-white border-gray-200 text-gray-700"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <Section />
    </div>
  );
}
