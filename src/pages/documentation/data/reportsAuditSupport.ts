import type { DocModule } from "../types";

export const reportsAuditSupportModules: DocModule[] = [
  {
    id: "reports",
    order: 15,
    title: "Reports & Analytics",
    icon: "analytics",
    description: "Central index of every operational, statutory, payroll, leave, policy, and custom BI report available in dot.HRMS.",
    articles: [
      {
        id: "rep-overview",
        moduleId: "reports",
        title: "Reports Catalog & Exporting",
        route: "/bi-workspace",
        summary: "Quick reference mapping every built-in report screen across Employee, Attendance, Leave, Payroll, Compliance, Policy, and BI.",
        overview:
          "Rather than forcing users into a single rigid report page, dot.HRMS provides domain-specific report centers plus a self-service BI Workspace for custom dataset queries and async exports.",
        purpose:
          "Help HR, Finance, Compliance, and Leadership locate and export the exact report they need.",
        roles: ["ADMIN", "HR", "MANAGER"],
        permissions: ["REPORT_READ", "REPORT_EXPORT"],
        features: [
          "Employee Exports: directory export & multi-employee details report (/employees).",
          "Attendance Reports (9): Monthly Summary, Late Arrival, Overtime, LOP, Absenteeism, Irregular Punch, Department-Wise, Employee History, Leave Utilization (/attendance/reports).",
          "HR Leave Reports (7 tabs): Overview, Usage, Pending, LOP, Balance, Comp Off, Snapshot + async export downloads (/leaves/hr/reports).",
          "Payroll Reports: run reports, quick reports, PDF/Excel downloads (/payroll/reports).",
          "Statutory Compliance Reports (23+): PT, PT Return, LWF, PF/ESI Applicability, Minimum Wage, Gratuity, Bonus Statement, Equal Pay, Deduction Cap, Annual Summary, Leave With Wages, Leave Encashment, Workers Register, etc. (/compliance).",
          "Policy Reports: Summary, Simulations, Conflicts, Audit, Assignments, Approvals (/policies/reports).",
          "BI Workspace: custom dataset queries, saved reports, Dashboard Builder, and async exports (/bi-workspace).",
        ],
        steps: [
          {
            title: "Select the domain report center",
            detail: "Jump to the module report page listed above using the sidebar or Global Search.",
          },
          {
            title: "Filter by branch, FY, date range, or department",
            detail: "Ensure the top workspace pill matches your target branch/fiscal year before running reports.",
          },
          {
            title: "Export asynchronously or directly",
            detail: "Click Export/Download. For large BI or leave exports, wait for the export job to complete before downloading.",
          },
        ],
        relatedIds: ["dash-bi-workspace", "att-reports", "comp-overview", "pay-advanced"],
      },
    ],
  },
  {
    id: "audit-logs",
    order: 16,
    title: "Audit & Activity Logs",
    icon: "history",
    description: "System-wide audit trails, record-level change history, payroll audit logs, leave audit, and login history.",
    articles: [
      {
        id: "aud-overview",
        moduleId: "audit-logs",
        title: "System Audit Logs, Change History & Activity Tracking",
        route: "/settings/general/audit-logs",
        summary: "Inspect system audit logs, record-level change diffs, payroll audit logs, policy audit logs, and user login history.",
        overview:
          "Audit Logs (/settings/general/audit-logs) exposes chronological records of create/update/delete/approval actions backed by /audit-logs and /audit-logs/{recordId}, complemented by domain-specific audit logs in Payroll, Policy, Leave, and My Profile.",
        purpose:
          "Support internal audits, compliance verification, and troubleshooting of unexpected data changes.",
        roles: ["ADMIN", "HR", "MANAGER"],
        permissions: ["REPORT_READ", "SETTINGS_READ"],
        features: [
          "Global Audit Logs (/settings/general/audit-logs): search, filter, and inspect record-level history.",
          "Payroll Audit Logs (/payroll/audit): summary cards, action history, and export.",
          "Policy & Version Audit: accessible inside Policy Details > Audit Log tab.",
          "Leave Request Audit: accessible per leave request (/leaves/{id}/audit) and employee leave audit.",
          "User Login History: accessible inside My Profile > Login History (/profile/login-history).",
        ],
        steps: [
          {
            title: "Open Audit Logs",
            detail: "Navigate to Settings > General > Audit Logs (/settings/general/audit-logs).",
          },
          {
            title: "Filter by module, action, user, or date",
            detail: "Narrow results to find the specific record or action you need to investigate.",
          },
          {
            title: "Review old vs new values",
            detail: "Open a log entry to inspect who made the change, when it occurred, and what values changed.",
          },
        ],
        relatedIds: ["pay-advanced", "ess-profile", "wf-overview"],
      },
    ],
  },
  {
    id: "ticketing",
    order: 17,
    title: "Support Ticketing System",
    icon: "support",
    description: "In-app My Tickets and Support Tickets portal for raising issues, replying with attachments, assigning owners, and tracking resolution.",
    articles: [
      {
        id: "sup-ticketing",
        moduleId: "ticketing",
        title: "My Tickets & Support Tickets",
        route: "/ticketing-system",
        summary: "Submit module-linked support tickets with priorities and attachments, track replies, and manage ticket resolution.",
        overview:
          "The Ticketing System (/ticketing-system) provides two views: My Tickets (for submitting and tracking your own issues) and Support Tickets (for support agents/admins handling tickets across companies).",
        purpose:
          "Give employees, HR, and admins a structured, auditable support channel directly inside dot.HRMS.",
        roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
        features: [
          "Opened Statuses: Open, In Progress, Resolved. Closed Statuses: Completed, Closed.",
          "Priorities: Low, Medium, High, Urgent (color-coded).",
          "Module-linked dynamic ticket forms (/modules and /modules/{id}/form).",
          "Ticket replies (/tickets/{id}/reply) and file attachment uploads (/tickets/{id}/attachments).",
          "Support console features: company filter, agent assignment (/support/tickets/{id}/assign), status updates, mark completed, and full ticket history.",
        ],
        steps: [
          {
            title: "Raise a ticket (My Tickets)",
            detail: "Open /ticketing-system, choose the relevant HRMS module, complete the dynamic form, set priority, attach screenshots if helpful, and submit.",
          },
          {
            title: "Reply & track progress",
            detail: "Open any ticket row to view replies, add follow-up comments, or upload additional attachments.",
          },
          {
            title: "Resolve & close (Support Team)",
            detail: "In Support Tickets, filter by company or status, assign an owner, reply, update status, and mark Completed once verified.",
          },
        ],
        workflow: [
          { stage: "Open", actor: "EMPLOYEE / HR / ADMIN", description: "Ticket submitted against an HRMS module with priority." },
          { stage: "In Progress", actor: "SUPPORT", description: "Assigned to an agent and actively investigated." },
          { stage: "Resolved", actor: "SUPPORT", description: "Solution posted; awaiting confirmation." },
          { stage: "Completed / Closed", actor: "SUPPORT / USER", description: "Marked completed and archived in ticket history." },
        ],
        relatedIds: ["faq-troubleshooting", "ess-overview"],
      },
    ],
  },
  {
    id: "troubleshooting",
    order: 18,
    title: "Troubleshooting & FAQs",
    icon: "help",
    description: "Solutions for common login, permission, attendance, biometric, leave, payroll, and API issues.",
    articles: [
      {
        id: "faq-troubleshooting",
        moduleId: "troubleshooting",
        title: "Common Issues, API Errors & Frequently Asked Questions",
        summary: "Quick diagnostic guide for the most frequent operational issues across dot.HRMS.",
        overview:
          "Use this guide to diagnose login failures, Unauthorized pages, missing biometric punches, leave calculation surprises, payroll preview errors, and browser/API glitches before raising a support ticket.",
        purpose:
          "Help users and administrators resolve everyday problems quickly using dot.HRMS-specific checks.",
        roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
        features: [
          "Login, OTP, MFA & Session troubleshooting.",
          "Unauthorized / Permission mismatch diagnostics.",
          "Attendance, Geofence & Biometric sync checks.",
          "Leave balance, LOP & Gate-Pass QR troubleshooting.",
          "Payroll generation, Hold & Statutory report checks.",
        ],
        steps: [
          {
            title: "Verify your active workspace context",
            detail: "Confirm the Branch and Financial Year pill in the Top Navbar matches the data you expect to see.",
          },
          {
            title: "Check your role & permissions",
            detail: "Ask an Admin to inspect your assigned Role Grant in /user-management/role-mapping and permissions in /user-management/permissions.",
          },
          {
            title: "Refresh session after permission changes",
            detail: "Because permissions live inside the JWT token, sign out and sign back in after your Admin edits role permissions.",
          },
          {
            title: "Raise a Support Ticket with details",
            detail: "If the issue persists, open /ticketing-system and attach a screenshot, URL path, timestamp, and any error message.",
          },
        ],
        commonErrors: [
          {
            error: "Redirected to /unauthorized",
            cause: "Your role or JWT permission list lacks the route's required permission (or you hit a PAYROLL_WRITE route with read-only access).",
            solution: "Verify permissions under /user-management/permissions, then sign out and sign back in to refresh your JWT claims.",
          },
          {
            error: "Biometric Fetch Logs fails or times out",
            cause: "Local FastAPI biometric sync service (http://localhost:8000) is stopped, or device IP/port 4370 is unreachable.",
            solution: "Confirm the sync service is running, verify network reachability/ping to the device IP, and re-try Fetch Logs.",
          },
          {
            error: "Outside Geofence warning during check-in",
            cause: "Device GPS is inaccurate or employee is outside the configured branch radius.",
            solution: "Verify Branch Settings coordinates and allow high-accuracy location permission; if working off-site, submit a Remote Check-In.",
          },
          {
            error: "Leave calculation shows 0 or unexpected days",
            cause: "Selected dates fall on configured holidays/weekly offs or missing calendar mapping.",
            solution: "Check Holiday Calendars (/leaves/admin/holiday-calendars) and employee shift weekly off assignments.",
          },
          {
            error: "Employee missing from Payroll Preview",
            cause: "No published Salary Structure assigned, employee deactivated, or employee placed on Salary Hold.",
            solution: "Confirm active status in /employees, salary assignment in /payroll/assign, and hold status in /payroll/salary-holds.",
          },
          {
            error: "Ctrl+P opens search instead of printing",
            cause: "Application global shortcut overrides Ctrl+P to open Global Search.",
            solution: "Use the dedicated Print button inside the Documentation Header or right-click > Print in the browser.",
          },
        ],
        faqs: [
          {
            question: "How do I switch between Sidebar and Top Navbar layout?",
            answer: "Click the layout toggle icon (two opposing arrows) in the top header bar. Your preference is saved in browser storage.",
          },
          {
            question: "Why can't I see Admin Leave Policies or Work Calendars in the menu?",
            answer: "Those standalone routes are currently commented out in the router configuration. Use Policy Management (/policies) for leave rules and Approval Workflow (/settings/general/approval-workflow) for routing rules.",
          },
          {
            question: "Where is Leave Encashment and Final Settlement leave calculation?",
            answer: "Both live inside Payroll > Payroll Inputs (/payroll/inputs) alongside monthly leave input Lock/Unlock controls.",
          },
          {
            question: "Does dot.HRMS have a standalone Exit Clearance screen?",
            answer: "Not yet. Exit/relieving fields (Relieved Date, Resignation Type, Proposed Relieving Date, Eligible for Rehire) are tracked on Employee Details, while offboarding/notice-period rules are configured inside Policy Management.",
          },
          {
            question: "How do I print or save a documentation guide as PDF?",
            answer: "Use the Print icon in the top-right Documentation header for print-friendly paper output, or click PDF to download either the Current article or Entire module directly as a PDF file.",
          },
          {
            question: "My Admin updated my permissions, why do I still get Access Denied?",
            answer: "Permissions are embedded in your JWT access token. Log out and sign in again (or wait for token refresh) to load the new claims.",
          },
        ],
        relatedIds: ["sup-ticketing", "gs-roles", "ua-permissions"],
      },
    ],
  },
];
