import type { DocModule } from "../types";

export const policiesWorkflowsModules: DocModule[] = [
  {
    id: "policies",
    order: 9,
    title: "Policy Management",
    icon: "policy",
    description: "Policy dashboard, multi-step wizard with 20+ rule blocks, version lifecycle, assignments, conflict checks, simulator, and reports.",
    articles: [
      {
        id: "pol-dashboard",
        moduleId: "policies",
        title: "Policy Dashboard, Wizard & Rule Blocks",
        route: "/policies",
        summary: "Create, version, assign, and validate modular HR policies across leave, attendance, payroll, OT, WFH, probation, notice, and offboarding.",
        overview:
          "Policy Management (/policies, /policies/create, /policies/:id/:tab?, /policies/:id/edit/:tab?) provides a centralized rule-engine wizard covering every HR policy domain with full versioning and conflict detection.",
        purpose:
          "Replace hardcoded policy spreadsheets with versioned, auditable, assignable rule configurations evaluated consistently across dot.HRMS.",
        roles: ["ADMIN", "HR"],
        permissions: ["POLICY_READ", "POLICY_WRITE"],
        features: [
          "Policy Dashboard with domain badges (LEAVE, ATTENDANCE, PAYROLL, DEDUCTION, BONUS, ALLOWANCE, PROBATION, EMPLOYMENT, NOTICE_PERIOD, OFFBOARDING, ONBOARDING, EXPENSE, HOLIDAY, LOAN_ADVANCE, OVERTIME, WORK_FROM_HOME, POLICY).",
          "Reusable Policy Templates (create, copy, update, delete, attach rule blocks).",
          "Rule Blocks inside wizard: Leave Entitlements, Accrual Rules, Carry Forward, Sandwich Rule, Comp-Off Rules, Holiday Rules, Shift Rules, Overtime Rules, WFH Rules, Probation Rules, Notice Period Rules, Onboarding Rules, Offboarding Rules, Payroll Rules, Allowance Rules, Bonus Rules, Expense Limits, Loan/Advance Rules, Statutory Deductions, Tax Deductions, and Approval Workflow Rules.",
          "Policy Assignment targeting: Branch, Department, Designation, Employment Type, Employee Category, Employee Template, or Specific Employees — with Conflict Checking (/policy-assignments/check-conflicts).",
          "Version Lifecycle statuses: DRAFT, PENDING_APPROVAL, ACTIVE, EXPIRED, ARCHIVED — plus version comparison (/policy-versions/{v1}/compare/{v2}) and audit trail.",
          "Policy Details tabs: Overview, Versions, Assignments, Audit Log.",
        ],
        steps: [
          {
            title: "Start a new policy or clone a template",
            detail: "Open /policies and click Create Policy (/policies/create) or select a policy template.",
          },
          {
            title: "Configure Domain Rule Blocks",
            detail: "Use the wizard steps to configure relevant rule blocks (e.g., Accrual, Carry Forward, Sandwich Rule, Probation, Notice Period, WFH, or OT).",
          },
          {
            title: "Set Eligibility & Check Conflicts",
            detail: "Assign target branches, departments, designations, categories, or specific employees, then check for overlapping assignment conflicts.",
          },
          {
            title: "Submit, Approve & Activate Version",
            detail: "Submit the Draft version for approval, approve it, and activate it. Previous active versions remain preserved in Version History.",
          },
        ],
        workflow: [
          { stage: "Draft", actor: "HR / ADMIN", description: "Configure rule blocks, eligibility rules, and validate config." },
          { stage: "Pending Approval", actor: "HR / ADMIN", description: "Submit policy version for review." },
          { stage: "Active", actor: "ADMIN", description: "Approve and activate; effective immediately for assigned employees." },
          { stage: "Expired / Archived", actor: "SYSTEM / ADMIN", description: "Superseded versions remain inspectable and comparable." },
        ],
        relatedIds: ["pol-simulator", "wf-overview", "emp-profile"],
      },
      {
        id: "pol-simulator",
        moduleId: "policies",
        title: "Policy Simulator & Reports",
        route: "/policies/simulator",
        summary: "Preview effective employee policies, run dry-run impact simulations, and inspect summary/conflict/audit reports.",
        overview:
          "Before activating a policy change, Policy Simulator (/policies/simulator) and Policy Reports (/policies/reports) let HR evaluate how rules apply to employees and detect conflicts or approval bottlenecks.",
        purpose:
          "De-risk policy rollouts by verifying outcomes on real employee profiles before activation.",
        roles: ["ADMIN", "HR"],
        permissions: ["POLICY_READ", "REPORT_READ"],
        features: [
          "Single and bulk policy evaluation (/policies/evaluate, /policies/bulk-evaluate).",
          "Effective policy lookup per employee and domain (/employees/{id}/effective-policy/{domain}).",
          "Impact Analysis (/policy-versions/{vid}/impact-analysis) and saved simulation runs.",
          "Policy Reports: Summary, Simulations, Conflicts, Audit, Assignments, Approvals.",
        ],
        steps: [
          {
            title: "Select a policy version and scenario",
            detail: "Open /policies/simulator, pick the draft/active version, select target employees, and run the simulation.",
          },
          {
            title: "Inspect Impact Analysis & Conflicts",
            detail: "Review calculated outcomes and check /policies/reports for conflict or approval summary charts.",
          },
        ],
        relatedIds: ["pol-dashboard", "rep-overview"],
      },
    ],
  },
  {
    id: "approval-workflow",
    order: 10,
    title: "Approval Workflow Engine",
    icon: "workflow",
    description: "Choose which changes need approval, who approves them, and act on pending requests.",
    articles: [
      {
        id: "wf-overview",
        moduleId: "approval-workflow",
        title: "Approval Workflow Configuration",
        route: "/settings/general/approval-workflow",
        summary: "Choose what needs approval, set up who approves, decide on requests, and manage modules, fields and comparisons.",
        overview:
          "Approval Workflow Configuration (/settings/general/approval-workflow) has four tabs: What needs approval, Who approves, Requests and Setup. A change that needs approval is held, and applied only after the final approver approves it.",
        purpose:
          "Allow Admins to route requests and master-data changes conditionally without code changes.",
        roles: ["ADMIN"],
        permissions: ["SETTINGS_READ", "SETTINGS_WRITE"],
        features: [
          "What needs approval: one row per module, with Create, Edit, Delete and Status change switched on or off. Review your changes before saving.",
          "Require approvals (master switch): when off, your choices are kept but no changes are held.",
          "See what's affected (eye icon): the actions in the system that each choice covers.",
          "Who approves: workflows that set the actions covered, when they apply (every record, or only when conditions match) and the approval steps.",
          "Requests, Waiting for me: approval requests pending for you, with their approval steps.",
          "Requests, All changes: held changes, filtered by status. Open a waiting change to Approve, Reject or Return it.",
          "Setup, Modules: areas of the system and the database tables linked to them. A module needs at least one table before approvals can be turned on.",
          "Setup, Fields and Comparisons: the values a workflow condition can check, and how it checks them.",
        ],
        steps: [
          {
            title: "Check Setup",
            detail: "Under Setup, confirm the module is active and has its database tables. Add the fields and comparisons you need for conditions.",
          },
          {
            title: "Choose What Needs Approval",
            detail: "Under What needs approval, keep Require approvals on, switch on the actions for each module, then select Review and save.",
          },
          {
            title: "Set Up Who Approves",
            detail: "Under Who approves, select New workflow. Name it and pick the module, choose the actions and when it applies, then add the approval steps.",
          },
          {
            title: "Act on Requests",
            detail: "Under Requests, check Waiting for me. Approve, reject or return held changes under All changes.",
          },
        ],
        relatedIds: ["pol-dashboard", "aud-overview", "set-company"],
      },
    ],
  },
];
