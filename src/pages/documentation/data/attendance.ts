import type { DocModule } from "../types";

export const attendanceModules: DocModule[] = [
  {
    id: "attendance",
    order: 5,
    title: "Attendance Management",
    icon: "schedule",
    description: "Overview, daily/detailed/muster records, bulk check-in/out, processing & locking, shifts, OT/LOP, geofencing, and biometric integration.",
    articles: [
      {
        id: "att-overview",
        moduleId: "attendance",
        title: "Attendance Overview & Daily Records",
        route: "/attendance/overview",
        summary: "Daily summary, employees on leave today, holiday calendar, Daily Register, Detailed View, Muster Register, and Employee View.",
        overview:
          "Attendance Overview (/attendance/overview/:tab?) monitors live daily counts, while Attendance Records (/attendance/records/:tab?) provides four deep inspection screens: Daily Register, Detailed View, Muster Register, and Employee View.",
        purpose:
          "Track presence, late arrivals, early outs, irregular punches, missed punches, night duty, leaves, permissions, holidays, and weekly offs in real time.",
        roles: ["ADMIN", "HR", "MANAGER"],
        permissions: ["ATTENDANCE_READ"],
        features: [
          "Overview tabs: Summary, On Leave Today, Holidays.",
          "Records tabs: Daily Register, Detailed View, Muster Register, Employee View.",
          "Supported statuses: Present (P), Checked In, Checked Out, Absent (A), Late (L), Half Day (H), On Duty (OD), On Leave (LV), Permission (PM), Holiday (HO), Weekly Off (WO), Irregular (IR), Missed Punch, Night Duty, Early Out, Late & Early Out.",
          "Worker type filter: Staff, Labour, Both.",
          "Inline punch time editing inside Daily Register and movement timeline inspection.",
          "Bulk Check-In / Bulk Check-Out support and Muster / Daily / Monthly exports.",
        ],
        steps: [
          {
            title: "Monitor today's summary",
            detail: "Open /attendance/overview/summary to view Present, Absent, Late, On Leave, On Duty, Checked In, Missed Punch, Irregular, and attendance percentage.",
          },
          {
            title: "Review & edit Daily Register",
            detail: "Navigate to /attendance/records/daily-register, filter by date, department, worker type, or status chip (All, Present, Absent, Late, Irregular), and inspect/update punch times.",
          },
          {
            title: "Inspect Muster or Detailed logs",
            detail: "Switch to Muster Register for monthly abbreviated grid view (P/A/L/H/OD/LV/PM/HO/WO/IR) or Detailed View for geofence indicators, photos, and remote check-in flags.",
          },
        ],
        fields: [
          { name: "Date / Month / Year", type: "date / select", description: "Target attendance register period." },
          { name: "Status Chip", type: "chip filter", description: "Filters Present (+ Night Duty), Absent (+ On Leave), Late, or Irregular (+ Early Out / Checked In / Missed Out)." },
          { name: "Worker Type", type: "select", description: "Staff, Labour, or Both." },
          { name: "Check-In / Check-Out", type: "inline time picker", description: "Editable punch times highlighted red on problem statuses." },
          { name: "Movement", type: "timeline", description: "Paired IN/OUT biometric punches and approved permission entries." },
        ],
        relatedIds: ["att-management", "att-processing", "att-shifts"],
      },
      {
        id: "att-management",
        moduleId: "attendance",
        title: "Corrections, Remote Check-ins, Overtime, LOP & Offline Sync",
        route: "/attendance/management",
        summary: "Manage attendance regularization, remote check-ins, overtime calculations/approvals, LOP calculations, and offline sync.",
        overview:
          "Attendance Management (/attendance/management/:tab?) consolidates all exception-handling and operational approval workflows into six tabs.",
        purpose:
          "Resolve missed punches, verify remote/field attendance, approve overtime, compute Loss of Pay, and integrate biometric/offline punches before payroll.",
        roles: ["ADMIN", "HR"],
        permissions: ["ATTENDANCE_WRITE"],
        features: [
          "Tabs: Corrections, Remote Check-ins, Overtime, LOP, Device Integration (Biometric), Offline Sync.",
          "Single and bulk correction requests and approvals (/attendance/corrections/bulk-approve).",
          "Remote check-in review with Approve / Reject actions.",
          "Overtime calculator dialog and OT approval workflow (/attendance/overtime/{id}/approve).",
          "LOP calculation trigger (/attendance/lop/calculate).",
          "File import/staging (/attendance/import/file/stage) and downloadable attendance import template.",
        ],
        steps: [
          {
            title: "Approve Attendance Corrections",
            detail: "Open the Corrections tab, review pending missed/irregular punch requests, and approve individually or via bulk approve.",
          },
          {
            title: "Review Remote Check-ins",
            detail: "Inspect client name, purpose, photo, and geofence distance before approving or rejecting.",
          },
          {
            title: "Calculate & Approve Overtime / LOP",
            detail: "Use the Overtime Calculator dialog to compute OT minutes/hours and approve required entries; run LOP calculation for unpaid absences.",
          },
        ],
        relatedIds: ["att-biometric", "att-processing"],
      },
      {
        id: "att-processing",
        moduleId: "attendance",
        title: "Attendance Processing, Period Finalisation & Locking",
        route: "/attendance/process",
        summary: "Validate, bulk process, consolidate, lock dates, and finalise monthly attendance periods for payroll.",
        overview:
          "Attendance Processing (/attendance/process/:tab?) prepares raw daily attendance records into verified, locked monthly summaries consumed by Payroll.",
        purpose:
          "Ensure attendance data is validated, conflict-free, approved, and locked against accidental edits prior to payroll generation.",
        roles: ["ADMIN", "HR"],
        permissions: ["ATTENDANCE_WRITE"],
        features: [
          "Tabs: Process Attendance, Period Finalisation (plus Consolidated view).",
          "Validation step (/attendance/process/validate) and real-time processing status.",
          "Process Attendance, Bulk Process, Process & Close, Process & Finalise, and Monthly Summary regeneration per employee.",
          "Date-level attendance Locks (/attendance/lock and /attendance/locks/unlock).",
          "Finalisation Checklist (/attendance/finalisation-checklist) with statuses: Draft, Pending Approval, Approved, Locked.",
          "Payroll Consolidation feed (/integration/payroll/consolidated) and Data Integrity Conflict resolution.",
        ],
        steps: [
          {
            title: "Run Validation",
            detail: "Select the target month/year on Process Attendance and run validation to catch unresolved corrections, irregular punches, or conflicts.",
          },
          {
            title: "Process Monthly Attendance",
            detail: "Execute Process / Bulk Process and monitor processing status until completion.",
          },
          {
            title: "Complete Finalisation Checklist & Lock",
            detail: "Open Period Finalisation, review the checklist, and Finalise / Lock the period (or lock specific dates). Unlock only with proper authorization.",
          },
        ],
        workflow: [
          { stage: "Draft", actor: "HR", description: "Daily punches collected, corrections and OT reviewed." },
          { stage: "Validated / Processed", actor: "HR", description: "Attendance processed into monthly totals." },
          { stage: "Pending Approval / Approved", actor: "HR / ADMIN", description: "Finalisation checklist verified." },
          { stage: "Locked", actor: "ADMIN / HR", description: "Locked for Payroll consolidation; edits blocked until unlocked." },
        ],
        relatedIds: ["pay-processing", "att-reports"],
      },
      {
        id: "att-shifts",
        moduleId: "attendance",
        title: "Shift Settings, Rotation, Roster, Schedule & Swaps",
        route: "/attendance/shifts",
        summary: "Configure shifts, Staff/Labour grace & break rules, rotations, rosters, schedules, notifications, and swap requests.",
        overview:
          "Shift Settings (/attendance/shifts/:tab?) manages the full shift lifecycle across five tabs plus Shift Advanced Configuration.",
        purpose:
          "Assign accurate shift timings, weekly offs, grace periods, breaks, and meal rules for both Staff and Labour worker categories.",
        roles: ["ADMIN", "HR"],
        permissions: ["ATTENDANCE_READ", "SETTINGS_READ"],
        features: [
          "Tabs: Shift List, Shift Rotation, Shift Roster, Shift Schedule, Swap Requests.",
          "Shift types: Morning, Evening, Night, Flexible, Rotational, General.",
          "Category-specific Advanced Config (Staff vs Labour): grace before/after check-in/out, break count/duration/interval, meal break grace, OT before/after shift, min rest between shifts, max consecutive days, rounding rule.",
          "Roster actions: Bulk Assign, Copy Previous Week, Publish / Unpublish, Alerts, PDF & Excel export.",
          "Shift Schedule distribution charts, upcoming schedules, and notification sending via templates.",
          "Shift Swap Request creation and approval/rejection.",
          "Auto-assign shift policy endpoint (/attendance/policy/auto-assign-shift).",
        ],
        steps: [
          {
            title: "Create shifts in Shift List",
            detail: "Define shift code (validated for uniqueness), start/end times, shift type, default flag, and active status. Open Advanced Config to tune Staff/Labour grace and break rules.",
          },
          {
            title: "Configure Rotations (optional)",
            detail: "Create rotation patterns in Shift Rotation and apply them to employee groups.",
          },
          {
            title: "Build & Publish Shift Roster",
            detail: "In Shift Roster, assign employees individually or in bulk, copy previous week schedules, resolve alerts, and click Publish.",
          },
          {
            title: "Manage Schedule & Swap Requests",
            detail: "Send schedule notifications from Shift Schedule and approve/reject peer swaps in Swap Requests.",
          },
        ],
        relatedIds: ["att-overview", "att-processing"],
      },
      {
        id: "att-biometric",
        moduleId: "attendance",
        title: "Biometric Device Integration & Punch Staging",
        route: "/attendance/management/biometric",
        summary: "Register biometric devices, monitor health, map employee fingerprint IDs, pull logs, and stage punches.",
        overview:
          "The Device Integration tab integrates both Spring Boot biometric management APIs (/integration/biometric/*) and a companion Python FastAPI ZKTeco sync service for pulling raw punch logs over LAN or static IP networks.",
        purpose:
          "Automate punch collection from physical attendance machines, reconcile employee device mappings, and stage verified punches into attendance.",
        roles: ["ADMIN", "HR"],
        permissions: ["ATTENDANCE_WRITE"],
        features: [
          "Device registration & editing: serial, name, model, IP address, static IP, port (default 4370), location, sync frequency, machine type, setup mode.",
          "Device health checks (/integration/biometric/devices/{id}/health) and sync status monitoring.",
          "Employee-to-device mapping (/integration/biometric/map) linking deviceEmployeeCode to HRMS employee.",
          "Pull logs from multiple devices by date range and network type (LAN / Other).",
          "Stage Punches (/integration/biometric/punches/stage), inspect Staged Punches & movement details, update/delete staged rows, and Run Attendance.",
        ],
        steps: [
          {
            title: "Register device",
            detail: "Add the biometric machine serial, IP/port, location, and machine type in Device Integration.",
          },
          {
            title: "Map employees",
            detail: "Ensure each employee's Fingerprint ID Number (midNo) matches their device user ID via the device mapping dialog.",
          },
          {
            title: "Fetch, Stage & Run Attendance",
            detail: "Select devices and date range to fetch raw logs, stage punches for review, fix anomalies if any, and click Run Attendance.",
          },
        ],
        callouts: [
          {
            severity: "warning",
            title: "Local biometric service requirement",
            message:
              "Direct log fetching in the current build calls the local Python FastAPI service at http://localhost:8000/fetch-logs (requires the service running on the network with reachability to device IPs).",
          },
        ],
        relatedIds: ["emp-profile", "att-management"],
      },
      {
        id: "att-geofence",
        moduleId: "attendance",
        title: "Geofencing & Mobile Attendance",
        route: "/employee/dashboard",
        summary: "Location-verified check-in/out, geofence distance warnings, break tracking, and remote check-in submissions.",
        overview:
          "Geofencing validates an employee's GPS coordinates against their assigned branch's configured boundary during mobile/web check-in and check-out.",
        purpose:
          "Prevent unauthorized off-site punches while allowing legitimate field workers to submit remote check-ins for approval.",
        roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
        permissions: ["ATTENDANCE_READ"],
        features: [
          "Geofence validation endpoint (/mobile/attendance/geofence/validate).",
          "Tracks checkInWithinGeofence, checkOutWithinGeofence, checkInDistanceMeters, and geofenceWarning.",
          "Break Start / Break End tracking and daily timeline/history views.",
          "Remote check-in submissions with client name, purpose, and approval status.",
        ],
        steps: [
          {
            title: "Configure branch geofence (Admin)",
            detail: "Set branch location coordinates in Branch Settings (/settings/general/branch-settings).",
          },
          {
            title: "Check in with location access (Employee)",
            detail: "Allow browser/device location permission on Employee Home and tap Check In. If outside the radius, submit a Remote Check-In or note the warning.",
          },
        ],
        relatedIds: ["org-branch", "att-management"],
      },
      {
        id: "att-reports",
        moduleId: "attendance",
        title: "Attendance Reports",
        route: "/attendance/reports",
        summary: "Nine built-in attendance analytical reports with export support.",
        overview:
          "Attendance Reports (/attendance/reports) provides nine specialized operational reports backed by dedicated Spring Boot endpoints and multi-format exports.",
        purpose:
          "Analyze absenteeism, punctuality, overtime hours, LOP exposure, irregular punches, and department performance.",
        roles: ["ADMIN", "HR", "MANAGER"],
        permissions: ["ATTENDANCE_READ", "REPORT_READ"],
        features: [
          "Monthly Summary Report",
          "Late Arrival Report",
          "Overtime Report",
          "LOP Report",
          "Absenteeism Report",
          "Irregular Punch Report",
          "Department-Wise Report",
          "Employee History Report",
          "Leave Utilization Report",
          "Export support via /attendance/reports/{type}/export?format=...",
        ],
        steps: [
          {
            title: "Select a report tab",
            detail: "Open /attendance/reports and choose any of the 9 report types.",
          },
          {
            title: "Apply date, branch, or department filters",
            detail: "Set the reporting window and click Run/Filter to load tabular results.",
          },
          {
            title: "Export the report",
            detail: "Select the desired export format to download the report file.",
          },
        ],
        relatedIds: ["rep-overview", "att-overview"],
      },
    ],
  },
];
