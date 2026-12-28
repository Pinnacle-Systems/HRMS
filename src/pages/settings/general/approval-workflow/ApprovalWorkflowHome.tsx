import { useState } from "react";
import { Box, Tab, Tabs } from "@mui/material";
import ApprovalWorkflowConfig from "./ApprovalWorkflow";
import ApprovalOperatorManagement from "./ApprovalOperatorManagement";
import ApprovalModuleManagement from "./ApprovalModuleManagement";
import PendingApprovals from "./PendingApprovals";
import ApprovalFieldManagement from "./ApprovalFieldManagement";
import ApprovalMatrixConfig from "./ApprovalMatrixConfig";
import PendingChanges from "./PendingChanges";
import { Segmented, themedSx } from "./approvalUi";

type Section = "rules" | "workflows" | "requests" | "setup";
type RequestView = "mine" | "changes";
type SetupView = "modules" | "fields" | "operators";

const SECTIONS: ReadonlyArray<{ value: Section; label: string }> = [
  { value: "rules", label: "What needs approval" },
  { value: "workflows", label: "Who approves" },
  { value: "requests", label: "Requests" },
  { value: "setup", label: "Setup" },
];

export default function ApprovalWorkflowHome() {
  const [section, setSection] = useState<Section>("rules");
  const [requestView, setRequestView] = useState<RequestView>("mine");
  const [setupView, setSetupView] = useState<SetupView>("modules");

  const openModules = () => {
    setSetupView("modules");
    setSection("setup");
  };

  return (
    <Box className="space-y-3 p-2" sx={themedSx}>
      <Tabs
        value={section}
        onChange={(_, v: Section) => setSection(v)}
        variant="scrollable"
        scrollButtons="auto"
        className="border-b border-[var(--border-color)]"
        sx={{
          minHeight: 40,
          "& .MuiTab-root": {
            minHeight: 40,
            color: "var(--text-primary)",
            textTransform: "none",
          },
          "& .MuiTab-root.Mui-selected": { color: "var(--color-primary)" },
          "& .MuiTabs-indicator": {
            backgroundColor: "var(--color-primary)",
            height: 3,
          },
        }}
      >
        {SECTIONS.map((s) => (
          <Tab key={s.value} value={s.value} label={s.label} />
        ))}
      </Tabs>

      {section === "rules" && <ApprovalMatrixConfig onOpenModules={openModules} />}
      {section === "workflows" && <ApprovalWorkflowConfig />}

      {section === "requests" && (
        <>
          <Segmented
            label="Which requests"
            value={requestView}
            onChange={setRequestView}
            options={[
              { value: "mine", label: "Waiting for me" },
              { value: "changes", label: "All changes" },
            ]}
          />
          {requestView === "mine" ? <PendingApprovals /> : <PendingChanges />}
        </>
      )}

      {section === "setup" && (
        <>
          <Segmented
            label="Setup list"
            value={setupView}
            onChange={setSetupView}
            options={[
              { value: "modules", label: "Modules" },
              { value: "fields", label: "Fields" },
              { value: "operators", label: "Comparisons" },
            ]}
          />
          {setupView === "modules" && <ApprovalModuleManagement />}
          {setupView === "fields" && <ApprovalFieldManagement />}
          {setupView === "operators" && <ApprovalOperatorManagement />}
        </>
      )}
    </Box>
  );
}
