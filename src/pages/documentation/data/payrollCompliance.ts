import type { DocModule } from "../types";

export const payrollComplianceModules: DocModule[] = [
  {
    id: "payroll",
    order: 7,
    title: "Payroll Management",
    icon: "payments",
    description: "Dashboard, salary components/structures/assignments, revisions, payroll inputs/bonuses/arrears/holds, processing, payslips, bank advice, and reports.",
    articles: [
      {
        id: "pay-overview",
        moduleId: "payroll",
        title: "Payroll Dashboard & Analytics",
        route: "/payroll",
        summary: "Monitor net payroll, employee count, total cost, pending approvals, department distribution, deductions, and monthly trends.",
        overview:
          "The Payroll Dashboard (/payroll) summarizes the organization's payroll execution health alongside upcoming payroll periods, recent activities, and interactive visualizations (plus dedicated Payroll Analytics & 3D Charts dashboards).",
        purpose:
          "Give HR and Admin leaders an immediate snapshot of payroll costs, deduction composition, PF/ESI trends, and pending payroll approvals before finalizing payout.",
        roles: ["ADMIN", "HR"],
        permissions: ["PAYROLL_READ"],
        features: [
          "Summary KPIs: Total Employees, Net Payroll, Pending Approvals, Total Cost.",
          "Department-wise payroll breakdown, Deduction composition, and Monthly trend charts.",
          "Processing status counters and Upcoming Payrolls list.",
          "Payroll Analytics APIs covering Overview, PF/ESI, Employee Strength, and Company Drilldown.",
        ],
        steps: [
          {
            title: "Open Payroll Dashboard",
            detail: "Navigate to Payroll > Dashboard (/payroll) with the desired branch and financial year selected.",
          },
          {
            title: "Review pending items before processing",
            detail: "Check pending approvals and upcoming payroll periods, then proceed to Payroll Processing or Adjustments.",
          },
        ],
        relatedIds: ["pay-configuration", "pay-processing", "comp-overview"],
      },
      {
        id: "pay-configuration",
        moduleId: "payroll",
        title: "Payroll Configuration (Components, Structures, Assignments, Deductions & Periods)",
        route: "/payroll/components",
        summary: "Build formula-driven salary components, publish 4-step salary structures, assign salaries, configure deductions, and manage payroll periods.",
        overview:
          "Payroll Configuration groups five setup screens: Salary Components (/payroll/components), Salary Structure (/payroll/structures), Assign Salary (/payroll/assign), Deductions (/payroll/deductions), and Payroll Periods (/payroll/periods).",
        purpose:
          "Establish standardized compensation formulas, reusable templates, recurring deductions, and monthly pay period calendars before generating payroll.",
        roles: ["ADMIN", "HR"],
        permissions: ["PAYROLL_WRITE"],
        features: [
          "Salary Components: EARNING, DEDUCTION, and BENEFIT types with calculation modes (Fixed Amount, % of Basic, % of CTC, Formula, Slab Based) and formula validation (/salary-components/validate-formula).",
          "Salary Structure wizard (4 steps): Basic Info, Earnings, Deductions, Review & Save — supports Draft, Published, Duplicate, Publish/Unpublish, and Preview.",
          "Assign Salary: individual and bulk employee salary assignment (/salary-assignments/bulk), Detailed Breakdown tab, and employee assignment history.",
          "Deductions: Active & All employee deductions with status toggle and automatic creation from approved loans (/employee-deductions/from-loan/{id}).",
          "Payroll Periods: configure pay periods and inspect day summary (/payroll/periods/day-summary).",
        ],
        steps: [
          {
            title: "Define Salary Components",
            detail: "Open /payroll/components, choose component type (Earning / Deduction / Benefit) and calculation method, validate formulas, and save.",
          },
          {
            title: "Create & Publish Salary Structure",
            detail: "Open /payroll/structures > Create Structure and complete the 4-step wizard (Basic Info, Earnings, Deductions, Review & Save), then Publish.",
          },
          {
            title: "Assign Salary to Employees",
            detail: "Go to /payroll/assign, select employees individually or in bulk, attach a published structure, review the detailed breakdown, and save.",
          },
          {
            title: "Configure Deductions & Periods",
            detail: "Maintain employee-specific deductions under /payroll/deductions and verify calendar dates under /payroll/periods.",
          },
        ],
        relatedIds: ["pay-revision", "pay-adjustments", "set-payroll"],
      },
      {
        id: "pay-adjustments",
        moduleId: "payroll",
        title: "Payroll Adjustments (Inputs, Leave Encashment, Bonus, Arrears & Salary Holds)",
        route: "/payroll/inputs",
        summary: "Lock leave inputs, process leave encashments & final-settlement leave, enter bonuses/arrears, and manage salary holds.",
        overview:
          "Payroll Adjustments contains four operational screens run prior to payroll generation: Payroll Inputs (/payroll/inputs), Bonus Entry (/payroll/bonuses), Arrear Entry (/payroll/arrears), and Salary Holds (/payroll/salary-holds).",
        purpose:
          "Capture every variable pay adjustment, leave-to-payroll handoff, encashment, final-settlement leave calculation, and payout hold accurately.",
        roles: ["ADMIN", "HR"],
        permissions: ["PAYROLL_WRITE"],
        features: [
          "Payroll Inputs (/payroll/inputs): generate, review, Lock/Unlock monthly leave inputs (/payroll/leave-inputs/lock & /unlock), Leave Summary, Leave Encashment preview/create, and Final Settlement leave preview/process.",
          "Bonus Entry (/payroll/bonuses): bonus types, create/edit/delete entries, and approval action.",
          "Arrear Entry (/payroll/arrears): pending list, manual entry, automatic calculation (/v1/payroll/arrears/calculate), and approval.",
          "Salary Holds (/payroll/salary-holds): Active, Released, and All tabs, probation-ending list, hold creation, and release action.",
        ],
        steps: [
          {
            title: "Generate & Lock Leave Inputs",
            detail: "Open /payroll/inputs, generate leave inputs for the payroll month, reconcile LOP and Leave Encashment entries, and click Lock.",
          },
          {
            title: "Post Bonuses & Arrears",
            detail: "Enter variable bonuses in /payroll/bonuses and calculate/add arrears in /payroll/arrears, then approve pending entries.",
          },
          {
            title: "Apply or Release Salary Holds",
            detail: "Review probation-ending employees or add payout holds under /payroll/salary-holds. Release holds when cleared.",
          },
        ],
        callouts: [
          {
            severity: "warning",
            title: "Lock leave inputs before generating payroll",
            message: "Unlocking or modifying leave inputs after a payroll run preview can cause LOP and Net Pay discrepancies.",
          },
        ],
        relatedIds: ["lv-hr", "pay-processing"],
      },
      {
        id: "pay-revision",
        moduleId: "payroll",
        title: "Salary Revisions, Templates & Increment Letters",
        route: "/payroll/revision",
        summary: "Manage salary revision cycles, reusable increment templates, approvals, applications, and downloadable increment letters.",
        overview:
          "Salary Revision (/payroll/revision, /create, /edit/:id, /:id/:tab?, /templates, /:id/letter/:employeeId) automates appraisal/increment cycles with draft, approval, apply, and letter generation stages.",
        purpose:
          "Track historical salary changes accurately and generate official increment letters without manual spreadsheet calculations.",
        roles: ["ADMIN", "HR"],
        permissions: ["PAYROLL_READ", "PAYROLL_WRITE"],
        features: [
          "Revision statuses: DRAFT, PENDING_APPROVAL, APPROVED, APPLIED, REJECTED.",
          "Tabs on Revision Details: Summary, Employee Revisions, Component Breakdown.",
          "Reusable Revision Templates (/payroll/revision/templates).",
          "Workflow actions: Preview, Submit, Approve, Reject, Apply.",
          "Increment Letter generation per employee (/payroll/revision/:id/letter/:employeeId).",
          "Employee Salary History view (/payroll/employee-salary-history/:id).",
        ],
        steps: [
          {
            title: "Create Revision Templates (optional)",
            detail: "Define standard increment rules under /payroll/revision/templates.",
          },
          {
            title: "Create & Preview a Revision Cycle",
            detail: "Open /payroll/revision/create, pick eligible employees and percentage/amount changes, preview recalculated CTC/components, and save.",
          },
          {
            title: "Submit, Approve & Apply",
            detail: "Submit the draft for approval, approve it, click Apply to update active salary structures, and generate Increment Letters.",
          },
        ],
        relatedIds: ["pay-configuration", "pay-emp-view"],
      },
      {
        id: "pay-processing",
        moduleId: "payroll",
        title: "Payroll Processing, Runs, Payslips & Bank Advice",
        route: "/payroll/runs",
        summary: "Preview and generate monthly payroll runs, inspect breakdowns, cancel/reverse runs, release payslips, and generate bank advice.",
        overview:
          "Payroll Processing covers Generate Payroll (/payroll/generate), Payroll Runs (/payroll/runs & /payroll/runs/:id/:tab?), Employee Payslips (/payroll/payslips & /:empId/:period), and Bank Advice (/payroll/bank-advice).",
        purpose:
          "Execute accurate monthly salary payouts with complete earnings, deductions, taxes, LOP, and audit visibility.",
        roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
        permissions: ["PAYROLL_READ", "PAYROLL_WRITE"],
        features: [
          "Generate Payroll with itemized Preview (Basic, HRA, Conveyance, Special, Gross, PF, PT, TDS, Loan/Advance, Other Deductions, LOP Days/Amount, Net Pay, Error status).",
          "Payroll Run Details tabs: Employee Breakdown, Earnings, Deductions, Taxes, Summary, Approval History.",
          "Run controls: Process, Cancel, and Reverse.",
          "Employee Payslips summary, detailed view, and PDF/file download.",
          "Bank Advice generation, summary, and downloadable bank transfer file.",
        ],
        steps: [
          {
            title: "Confirm prerequisites",
            detail: "Verify attendance is finalized/locked (/attendance/process) and leave inputs/bonuses/arrears/holds are finalized.",
          },
          {
            title: "Preview & Generate Payroll",
            detail: "Open /payroll/generate, pick the period, review every employee row and error message in the preview table, and run generation.",
          },
          {
            title: "Inspect Run Breakdown",
            detail: "Open /payroll/runs/:id to audit Earnings, Deductions, Taxes, and Net Pay totals. Cancel or Reverse if corrections are required.",
          },
          {
            title: "Release Payslips & Generate Bank Advice",
            detail: "Download/verify payslips in /payroll/payslips and create the salary disbursement file in /payroll/bank-advice.",
          },
        ],
        workflow: [
          { stage: "Prerequisites Locked", actor: "HR", description: "Attendance locked, leave inputs locked, adjustments approved." },
          { stage: "Preview & Generate", actor: "HR / ADMIN", description: "Run preview checks errors/LOP/Net Pay, then generate run." },
          { stage: "Review & Approve", actor: "ADMIN", description: "Audit Breakdown, Earnings, Deductions, and Taxes tabs." },
          { stage: "Payslips & Bank Advice", actor: "HR / ADMIN", description: "Release payslips and export bank payment advice." },
        ],
        relatedIds: ["pay-adjustments", "pay-advanced", "comp-overview"],
      },
      {
        id: "pay-emp-view",
        moduleId: "payroll",
        title: "Employee Salary View & Loan/Advance Requests",
        route: "/payroll/employee-salary",
        summary: "Inspect individual current salary structures, payroll history, loans/advances, tax summaries, and process loan requests.",
        overview:
          "Employee Salary View (/payroll/employee-salary/:tab?) displays an employee's full compensation profile, while Loan/Advance Request (/payroll/loan-advance-request/:tab?) handles loan/advance submissions and approvals.",
        purpose:
          "Provide transparent employee compensation lookup and structured loan/advance tracking integrated with recurring payroll deductions.",
        roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
        permissions: ["PAYROLL_READ"],
        features: [
          "Employee Salary View tabs: Current Structure, Payroll History, Loans & Advances, Tax Summary, View Salary History.",
          "Loan/Advance Request tabs: All Requests, Pending, Approved, Rejected — with create, edit, approve, reject, summary, and download actions.",
          "Approved loans can be linked into recurring payroll deductions (/employee-deductions/from-loan/{id}).",
        ],
        steps: [
          {
            title: "Inspect employee compensation",
            detail: "Open /payroll/employee-salary, select an employee, and browse Current Structure, Payroll History, Loans, and Tax Summary.",
          },
          {
            title: "Submit or review a Loan/Advance Request",
            detail: "Open /payroll/loan-advance-request to create a request (employees/HR) or approve/reject pending requests (HR/Admin).",
          },
        ],
        relatedIds: ["ess-overview", "pay-configuration"],
      },
      {
        id: "pay-advanced",
        moduleId: "payroll",
        title: "Payroll Reports, Statutory Filings & Payroll Audit",
        route: "/payroll/reports",
        summary: "Generate payroll reports, statutory challans/returns (PF, ESI, Muster Roll, Salary Statement, Time Card), and payroll audit logs.",
        overview:
          "Advanced Payroll includes Payroll Reports (/payroll/reports), Statutory Compliance (/payroll/compliance), Payroll Audit (/payroll/audit), and the Employee Payroll Portal (/payroll/employee-portal).",
        purpose:
          "Deliver audit-ready financial reports, statutory compliance outputs, and employee self-service payroll access.",
        roles: ["ADMIN", "HR"],
        permissions: ["PAYROLL_WRITE", "REPORT_READ"],
        features: [
          "Payroll Reports: generate, quick-run by type, download, and delete historical reports.",
          "Statutory Compliance: overview, create/update/status tracking, report generation, and download.",
          "Statutory Report APIs: Time Card, Salary Statement, PF Challan, Muster Roll, ESI Challan.",
          "Payroll Audit Logs: summary, searchable action history, and export.",
        ],
        callouts: [
          {
            severity: "warning",
            title: "Permission alignment note",
            message:
              "In the current codebase, /payroll/compliance, /payroll/bank-advice, and /payroll/employee-portal enforce PAYROLL_WRITE at route level while sidebar menu flags use PAYROLL_READ. Users with read-only payroll permissions may see an Unauthorized redirect when opening those links directly.",
          },
        ],
        relatedIds: ["comp-overview", "aud-overview"],
      },
    ],
  },
  {
    id: "compliance",
    order: 8,
    title: "Statutory Compliance",
    icon: "verified",
    description: "State-specific labor law compliance rules, wage tables, OT headroom, PF/ESI decisions, wage payment status, registers, and statutory form exports.",
    articles: [
      {
        id: "comp-overview",
        moduleId: "compliance",
        title: "Compliance Console & Statutory Reports",
        route: "/compliance",
        summary: "State & establishment-scoped compliance control center for TN, KA, KL, AP, and TS with 23+ statutory reports.",
        overview:
          "The Statutory Compliance module (/compliance and /compliance/reports) provides a state- and establishment-aware compliance workbench with an Overview screen and a dedicated Reports & Downloads screen.",
        purpose:
          "Monitor statutory rule approvals, minimum wage/PT/LWF state rates, overtime headroom, PF/ESI applicability decisions, wage payment status, and exportable statutory registers.",
        roles: ["ADMIN", "HR", "MANAGER"],
        permissions: ["PAYROLL_READ"],
        features: [
          "Context selectors: State (TN, KA, KL, AP, TS), Establishment Type (FACTORY, SHOP_ESTABLISHMENT, CONTRACT_LABOUR), Year, and Month.",
          "Dashboard Strip summarizing compliance readiness.",
          "Compliance Rules management (list, update, approve, history).",
          "State Tables management (state rates CRUD, single/bulk Approve All).",
          "OT Headroom & OT Policy Check panel, plus Roster Check.",
          "PF / ESI Decisions panel and Wage Payment Status tracker.",
          "Statutory Form Layouts & Register exports (fields, create/update/approve/delete/export).",
          "Reports & Downloads screen covering: Overtime, Overtime Register, Exceptions, Professional Tax, PT Return, LWF, Data Quality, PF/ESI Applicability, Cash Register, Roster Check, Shift Roster Plan, Deduction Cap, Equal Pay, Gratuity, Deductions Register, Minimum Wage Check, Leave With Wages, Leave Encashment, Annual Summary, Bonus Statement, Workers Register, Attendance Monthly, and Attendance Daily.",
        ],
        steps: [
          {
            title: "Select State, Establishment, Year & Month",
            detail: "Use the sticky header dropdowns in /compliance to scope all panels and reports.",
          },
          {
            title: "Review & Approve Rules / State Rates",
            detail: "Admin users review rule parameters and approve pending state rate entries (individually or via Approve All).",
          },
          {
            title: "Check OT Headroom, PF/ESI & Wage Status",
            detail: "Inspect exceptions, PF/ESI decisions, and wage payment status before closing the compliance month.",
          },
          {
            title: "Export Statutory Reports & Forms",
            detail: "Click Reports & Downloads to preview and export any of the 23+ statutory compliance reports or custom form layouts.",
          },
        ],
        relatedIds: ["pay-advanced", "set-payroll"],
      },
    ],
  },
];
