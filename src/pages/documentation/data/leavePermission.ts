import type { DocModule } from "../types";

export const leavePermissionModules: DocModule[] = [
  {
    id: "leave",
    order: 6,
    title: "Leave & Permission Management",
    icon: "event",
    description: "Employee leave self-service, comp-offs, manager approvals, HR balances/LOP/reports, leave delegation, admin setup, and gate-pass permissions.",
    articles: [
      {
        id: "lv-employee",
        moduleId: "leave",
        title: "Employee Leave Dashboard, Apply, Requests & Comp Offs",
        route: "/leaves/my-dashboard",
        summary: "View leave balances, calculate & submit leave applications, track requests, browse holidays, and claim comp-offs.",
        overview:
          "Employee Leave routes (/leaves/my-dashboard, /leaves/apply, /leaves/my-requests, /leaves/holiday-calendar, /leaves/comp-offs, /leaves/delegation) give every role self-service leave management.",
        purpose:
          "Enable employees to check accurate leave balances, apply for full/half-day leave with attachments, withdraw/cancel requests, and manage compensatory off credits.",
        roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
        features: [
          "My Leave Dashboard: live leave balance cards, recent requests, quick apply actions.",
          "Apply Leave: draft saving, server-side day calculation (/leaves/calculate) factoring holidays & weekly offs, session selection (fromSession / toSession), emergency contact, approver selection, attachment uploads.",
          "My Leave Requests: status tracking, withdraw draft/pending request, request cancellation, leave audit trail.",
          "Holiday Calendar: view published mandatory and optional holidays.",
          "Comp Offs: view comp-off balance, submit comp-off credit requests, track approval status.",
          "Leave Delegation: delegate approval responsibilities during absence and revoke active delegations.",
        ],
        steps: [
          {
            title: "Check available balance",
            detail: "Open My Leave (/leaves/my-dashboard) to review opening, accrued, used, and closing balances per leave type.",
          },
          {
            title: "Apply for Leave",
            detail: "Go to /leaves/apply, select Leave Type, From/To dates & sessions, reason, emergency contact, and optional attachments. Review calculated working days and LOP impact before submitting (or saving as Draft).",
          },
          {
            title: "Track or cancel requests",
            detail: "Monitor approvals under /leaves/my-requests. Use Withdraw or Cancel Request according to the current workflow status.",
          },
        ],
        fields: [
          { name: "Leave Type", type: "select", required: true, description: "Configured leave types (e.g., CL, SL, EL, LOP)." },
          { name: "From Date / To Date", type: "date", required: true, description: "Leave date range validated against calendars." },
          { name: "From Session / To Session", type: "select", description: "Supports full-day or half-day session selection." },
          { name: "Reason", type: "multiline text", required: true, description: "Reason shown to the approving manager and HR." },
          { name: "Emergency Contact", type: "text", description: "Reachable phone number during leave." },
          { name: "Attachments", type: "file", description: "Supporting documents (e.g., medical certificate)." },
        ],
        relatedIds: ["lv-manager", "lv-permission", "lv-hr"],
      },
      {
        id: "lv-manager",
        moduleId: "leave",
        title: "Manager Leave Approvals, Team Calendar & Summary",
        route: "/leaves/approvals",
        summary: "Approve, reject, request clarification, revoke, or delegate team leave requests with team availability overlay.",
        overview:
          "Manager routes (/leaves/approvals, /leaves/team-calendar, /leaves/team-summary) give Managers and Admins visibility into team absences and approval actions.",
        purpose:
          "Ensure timely leave decisions without creating staffing gaps across shifts or departments.",
        roles: ["ADMIN", "MANAGER"],
        features: [
          "Leave Approval Inbox with actions: Approve, Reject, Request Clarification, Delegate, Revoke, Send to HR Verification.",
          "Comp-Off credit request approvals.",
          "Team Calendar overlay showing concurrent team leaves and holidays.",
          "Team Summary trends and utilization overview.",
        ],
        steps: [
          {
            title: "Open Leave Approval Inbox",
            detail: "Navigate to /leaves/approvals to inspect pending leave and comp-off requests.",
          },
          {
            title: "Check Team Calendar overlap",
            detail: "Open /leaves/team-calendar before approving critical dates to avoid understaffing.",
          },
          {
            title: "Take approval action",
            detail: "Approve, Reject, Request Clarification, or Delegate with optional reviewer comments.",
          },
        ],
        workflow: [
          { stage: "Draft / Submitted", actor: "EMPLOYEE", description: "Employee calculates working days and submits leave request." },
          { stage: "Manager Review", actor: "MANAGER", description: "Approve, reject, request clarification, or delegate." },
          { stage: "HR Verification (optional)", actor: "HR", description: "Verify supporting documents, override, or convert to LOP." },
          { stage: "Balance & Payroll Update", actor: "SYSTEM", description: "Updates leave ledger and feeds LOP/leave inputs to Payroll." },
        ],
        relatedIds: ["lv-hr", "lv-employee"],
      },
      {
        id: "lv-hr",
        moduleId: "leave",
        title: "HR Leave Administration, Balances, Adjustments, LOP & Reports",
        route: "/leaves/hr/requests",
        summary: "HR-wide request control, force approve/convert-to-LOP, balance adjustments, accrual runs, upcoming events, and reports.",
        overview:
          "HR Leave routes (/leaves/hr/requests, /leaves/hr/balances, /leaves/hr/adjustments, /leaves/hr/lop-review, /leaves/hr/upcoming-events, /leaves/hr/reports) manage organization-wide leave operations and payroll handoff.",
        purpose:
          "Reconcile leave ledgers, handle exceptions, review LOP days before payroll locks, and export statutory/operational leave reports.",
        roles: ["ADMIN", "HR"],
        features: [
          "HR Requests: filter all requests, HR Verify, Force Approve, Override, or Convert to LOP.",
          "HR Balances & Adjustments: inspect employee leave balances/ledgers, post manual credit/debit adjustments, run accruals (/leave-accruals/run).",
          "LOP Review: audit unpaid leave days prior to payroll input generation.",
          "Upcoming Events: combined calendar of approved upcoming leaves and company holidays.",
          "HR Leave Reports (/leaves/hr/reports/:tab?): Overview, Usage, Pending, LOP, Balance, Comp Off, Snapshot, plus export downloads.",
          "Leave Encashment & Payroll Leave Inputs are integrated under Payroll > Payroll Inputs (/payroll/inputs).",
        ],
        steps: [
          {
            title: "Verify exceptions & LOP",
            detail: "Use /leaves/hr/requests and /leaves/hr/lop-review to verify documents and finalize LOP conversions.",
          },
          {
            title: "Post adjustments or run accruals",
            detail: "Review balances in /leaves/hr/balances and apply documented manual corrections in /leaves/hr/adjustments.",
          },
          {
            title: "Review HR Reports & push to Payroll",
            detail: "Inspect usage/balance reports under /leaves/hr/reports, then open /payroll/inputs to generate and lock payroll leave inputs.",
          },
        ],
        relatedIds: ["lv-admin", "pay-adjustments"],
      },
      {
        id: "lv-admin",
        moduleId: "leave",
        title: "Admin Leave Types & Holiday Calendars",
        route: "/leaves/admin/leave-types",
        summary: "Configure active leave types and published mandatory/optional holiday calendars.",
        overview:
          "Admin Leave configuration currently exposes two active routes: Leave Types (/leaves/admin/leave-types) and Holiday Calendars (/leaves/admin/holiday-calendars).",
        purpose:
          "Define the leave types and annual holiday schedules consumed by leave calculations, attendance registers, and team calendars.",
        roles: ["ADMIN"],
        features: [
          "Leave Types CRUD (/leave-types).",
          "Holiday Calendars CRUD (/holiday-calendars), individual Holidays CRUD (/holidays), optional holidays, and Holiday Import (/holiday-imports).",
        ],
        callouts: [
          {
            severity: "info",
            title: "Scope note on commented-out admin routes",
            message:
              "Standalone routes for Admin Leave Policies, Work Calendars, and Leave Workflows exist as files in the codebase but are currently commented out in leaveRoutes.ts. Policy rules and approval workflows are managed under /policies and /settings/general/approval-workflow.",
          },
        ],
        relatedIds: ["pol-dashboard", "wf-overview"],
      },
      {
        id: "lv-permission",
        moduleId: "leave",
        title: "Permission Requests & Gate-Pass QR Slips",
        route: "/leaves/permission-requests",
        summary: "Short-duration permission requests, monthly cap memo tracking, gate-pass toggle, QR token slips, and validation.",
        overview:
          "The Permission Requests screen (/leaves/permission-requests) handles short time-away-from-work requests integrated with attendance movements and downloadable QR-coded gate-pass slips.",
        purpose:
          "Track official or personal short-duration exits cleanly, enforce monthly permission caps, and issue verifiable security gate passes.",
        roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
        features: [
          "Submit, edit, and delete short-duration permission requests with From Time and To Time pickers.",
          "Gate-Pass toggle (gatePassEnabled) generating a QR code and unique qrToken.",
          "Downloadable Gate-Pass Slip (/permission-requests/{id}/slip) and QR verification endpoint (/permission-requests/validate/{qrToken}).",
          "Monthly cap tracking (exceededMonthlyCap, autoPosted) with limit-exceeded memo management (/permission-requests/limit-exceeded).",
          "Employee Async Combobox for HR/Admin creation on behalf of employees.",
        ],
        steps: [
          {
            title: "Create a Permission Request",
            detail: "Open /leaves/permission-requests, select employee (if HR/Admin), Permission Type, Request Date, From Time, To Time, Destination, and Reason.",
          },
          {
            title: "Enable Gate Pass (optional)",
            detail: "Toggle Gate Pass Enabled if security exit slip/QR verification is needed, then submit.",
          },
          {
            title: "Download Slip / Review Limit Memos",
            detail: "Download the generated QR slip from the table row actions. HR reviews requests that exceed the monthly cap under the Limit Exceeded tab.",
          },
        ],
        fields: [
          { name: "Permission Type", type: "select", required: true, description: "Category of short-duration permission." },
          { name: "Request Date / From Time / To Time", type: "date / time", required: true, description: "Time window (duration hours calculated)." },
          { name: "Destination / Reason", type: "text", description: "Where the employee is heading and justification." },
          { name: "Gate Pass Enabled", type: "switch", description: "Enables QR slip generation for gate verification." },
        ],
        relatedIds: ["att-overview", "lv-employee"],
      },
    ],
  },
];
