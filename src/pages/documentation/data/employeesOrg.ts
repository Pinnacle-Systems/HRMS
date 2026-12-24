import type { DocModule } from "../types";

export const employeesOrgModules: DocModule[] = [
  {
    id: "employees",
    order: 3,
    title: "Employee Management",
    icon: "people",
    description: "Employee directory, full 12-tab profile records, bank/statutory data, documents, bulk upload, and exports.",
    articles: [
      {
        id: "emp-directory",
        moduleId: "employees",
        title: "Employee Directory, Creation & Bulk Upload",
        route: "/employees",
        summary: "Search, filter, create, deactivate/reactivate, bulk import, and export employees.",
        overview:
          "The Employee Management screen (/employees) is the central directory for HR and Admin users to manage active and deactivated employees, run multi-field filters, import employee spreadsheets, and download formatted employee reports.",
        purpose:
          "Maintain an accurate master roster of all employees across branches, departments, grades, and employment types.",
        roles: ["ADMIN", "HR"],
        permissions: ["EMPLOYEE_READ", "EMPLOYEE_WRITE", "EMPLOYEE_UPLOAD", "EMPLOYEE_DELETE"],
        features: [
          "Employee summary KPI strip (/employees/stats/summary).",
          "Global search, multi-column filter popup, sorting, and server-side pagination.",
          "Active and Deactivated employee views with soft delete, reactivate, and hard delete endpoints.",
          "Bulk Upload via Excel template download (/employees/bulk-upload/template) and spreadsheet import (/employees/bulk-upload).",
          "Employee directory export and multi-employee details report export.",
          "Integrated Employee ID auto-generation configuration (/employees/id-config).",
          "Optional Aadhaar lookup/document extraction and webcam photo capture.",
        ],
        steps: [
          {
            title: "Filter or search employees",
            detail: "Open /employees and use the search box or Filter Popup to filter by branch, department, status, or category.",
          },
          {
            title: "Create a new employee",
            detail: "Click Add Employee, complete required personal and job fields (Employee ID can auto-generate based on ID configuration), and save.",
          },
          {
            title: "Bulk import employees",
            detail: "Download the Bulk Upload Template, fill employee rows following the column headers, upload the file, and review validation feedback.",
          },
          {
            title: "Manage employee status or export",
            detail: "Use row actions to view details, deactivate/reactivate records, or export the filtered employee list.",
          },
        ],
        buttons: [
          { label: "Add Employee", action: "Opens the creation dialog to register a new employee record." },
          { label: "Bulk Upload / Template", action: "Downloads the import template or uploads filled employee rows." },
          { label: "Export", action: "Exports employee records or multi-employee detailed reports." },
          { label: "Deactivate / Reactivate", action: "Moves an employee between active and deactivated lists." },
        ],
        relatedIds: ["emp-profile", "onb-overview"],
      },
      {
        id: "emp-profile",
        moduleId: "employees",
        title: "Employee Profile & Detailed Tabs",
        route: "/employees/:id/:tab?",
        summary: "Comprehensive 12-tab employee record covering personal, job, bank, statutory, family, nominations, and policies.",
        overview:
          "Clicking an employee row (or visiting /my-info for self-service) opens EmployeeDetails, organized into tabbed sections for personal, employment, statutory, financial, document, and policy information.",
        purpose:
          "Maintain a single source of truth for every employee attribute consumed by Attendance, Leave, Payroll, and Compliance modules.",
        roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
        permissions: ["EMPLOYEE_READ"],
        features: [
          "Tabs: Personal Info, Addresses, Qualifications, Employee Details, Training Details, Previous Employment, Identification Details, Family Details, Nominations, Attachments, Salary Breakdown, Policies.",
          "Profile photo upload with live Webcam capture support.",
          "Automatic derivation of Notice Period and Probation Period from active employee policies.",
          "Statutory eligibility toggles: PF, Excess EPF, Excess EPS, Existing EPS Member, ESI, and LWF.",
          "Background verification status tracking (agency, completed date, indicator, remarks).",
          "Relieving/resignation metadata fields (read-only exit attributes, resignation type, rehire eligibility).",
        ],
        steps: [
          {
            title: "Open the employee record",
            detail: "Select an employee from /employees or open My Info (/my-info) for your own profile.",
          },
          {
            title: "Update Personal & Address tabs",
            detail: "Maintain names, DOB, contact details, emergency contacts, and Present/Permanent addresses with Country, State, and City selectors.",
          },
          {
            title: "Update Employment & Manager mappings",
            detail: "Set Joining Date, Confirmation Date, Department, Designation, Grade, Reporting Manager, Assigned HR, Employee Type, Shift Common Template, and Fingerprint ID Number (midNo).",
          },
          {
            title: "Configure Bank, Statutory & Nominations",
            detail: "Add Bank Account/IFSC/Payment Mode, PF/UAN, PAN, PRAN, Aadhaar, Passport/Visa, ESI, Insurance, and EPF/EPS/EPI/Gratuity nominations.",
          },
          {
            title: "Upload Documents & review Policies",
            detail: "Attach supporting files by Document Type in Attachments and inspect effective policies and salary breakdown.",
          },
        ],
        fields: [
          { name: "First Name / Last Name / Gender / DOB", type: "text / select / date", required: true, description: "Core identity details (Age is auto-calculated)." },
          { name: "Official Email / Mobile Number", type: "text", description: "Primary work email and contact phone." },
          { name: "Department / Designation / Grade", type: "select", description: "Organizational placement from Settings masters." },
          { name: "Reporting Manager / Assigned HR", type: "user", description: "Used by approval workflows and team views." },
          { name: "Shift Common Template", type: "select", description: "Default shift template linkage." },
          { name: "Fingerprint ID Number (midNo)", type: "text", description: "Maps employee to biometric device punch logs." },
          { name: "Account Number / IFSC / Bank Name / Payment Mode", type: "text / select", description: "Required for salary bank advice generation." },
          { name: "PAN / Aadhaar / UAN / PF No / ESI No / PRAN", type: "text", description: "Statutory identifiers used in PF/ESI/TDS compliance reports." },
          { name: "PF / ESI / LWF Eligibility", type: "boolean", description: "Controls statutory deduction applicability." },
          { name: "Nominee Name / Share Percentage (%)", type: "select / number", description: "Supports EPF, EPS, EPI, and Gratuity nominations." },
        ],
        businessRules: [
          "Resignation types supported: Personal, Terminated, Work Pressure, Salary Dispute, Better Opportunity, Health Reasons, Relocation, Other.",
          "Probation and Notice Period auto-populate from active PROBATION and NOTICE_PERIOD policies (manager designations can receive a separate notice period).",
          "Core identity fields (name, dateOfBirth, gender, fathersName, address1, city, state, pincode) are defined as lockable fields.",
        ],
        relatedIds: ["emp-directory", "pay-emp-view", "pol-dashboard"],
      },
    ],
  },
  {
    id: "organization",
    order: 4,
    title: "Organization Management",
    icon: "business",
    description: "Company profile, branches, geofencing, departments, sub-departments, and custom employee categories.",
    articles: [
      {
        id: "org-company",
        moduleId: "organization",
        title: "Company Settings, Logo & Signature",
        route: "/settings/general/company-settings",
        summary: "Manage legal entity details, tax/statutory codes, contact info, currency, logo, and digital signature.",
        overview:
          "Company Settings stores the tenant's legal profile across three sections (Basic Information, Tax Information, Contact Info) plus Company Logo and authorized Signature uploads.",
        purpose:
          "Supply accurate legal, tax, address, and signatory details for payslips, increment letters, statutory filings, and GST lookups.",
        roles: ["ADMIN"],
        permissions: ["SETTINGS_READ", "SETTINGS_WRITE"],
        features: [
          "Basic Information: Company Name, Alias, Code, Cost Code, Address, Map location picker, Country/State/City/Pincode, Phone, Email.",
          "Tax Information: GST lookup (/org/company/gst-lookup), PAN, TAN, TIN, CST, CIN, License, Registration No, PF Code, ESI Code, ESIC Code, LIN, ESTD Code.",
          "Contact Info: Contact Name, Designation, Phone, Email, LinkedIn/Facebook/Instagram/Twitter URLs, Website, Currency.",
          "Company Logo upload (JPG/PNG/SVG, max 2MB, recommended 200x200px).",
          "Digital Signature upload (JPG/PNG, max 1MB) for official HR/payroll documents.",
        ],
        steps: [
          {
            title: "Navigate to Company Settings",
            detail: "Open Settings > General > Company Settings as an ADMIN user.",
          },
          {
            title: "Complete Basic, Tax & Contact sections",
            detail: "Fill mandatory fields marked required (Company Name, Address, Phone, Email, GST, PF Code, ESI Code, Contact Phone/Email, Currency).",
          },
          {
            title: "Upload Logo and Signature",
            detail: "Use the file upload controls to upload or replace the company logo and authorized digital signature.",
          },
        ],
        fields: [
          { name: "Company Name", type: "text", required: true, description: "Official registered company name." },
          { name: "Address", type: "multiline text", required: true, description: "Registered office street address." },
          { name: "GST Number", type: "text", required: true, description: "15-character GSTIN (supports GST lookup)." },
          { name: "PF Code / ESI Code", type: "text", required: true, description: "Statutory establishment codes." },
          { name: "Currency", type: "master-select", required: true, description: "Base reporting and payroll currency." },
          { name: "Company Logo / Signature", type: "file", description: "Max 2MB (logo) / 1MB (signature)." },
        ],
        relatedIds: ["org-branch", "set-company"],
      },
      {
        id: "org-branch",
        moduleId: "organization",
        title: "Branch Management & Geofencing",
        route: "/settings/general/branch-settings",
        summary: "Create, edit, activate/deactivate branches, inspect usage, and configure branch geofence coordinates.",
        overview:
          "Branch Settings manages physical office/factory locations, active toggles, dependency usage checks, and geofence boundaries used by mobile attendance validation.",
        purpose:
          "Partition employees, departments, attendance, and payroll reporting by branch and enforce location-based check-ins.",
        roles: ["ADMIN"],
        permissions: ["SETTINGS_READ", "SETTINGS_WRITE"],
        features: [
          "CRUD management for branches (/org/branches) with toggle-active status control.",
          "Default branch creation helper (/org/branches/ensure-default).",
          "Branch usage check (/org/branches/{id}/usage) before deactivation or deletion.",
          "Geofence coordinates & radius configuration used by mobile attendance check-in validation.",
        ],
        steps: [
          {
            title: "Open Branch Settings",
            detail: "Go to Settings > General > Branch Settings.",
          },
          {
            title: "Create or edit a branch",
            detail: "Enter branch name, code, address details, and map/geofence coordinates, then save.",
          },
          {
            title: "Verify usage before deactivating",
            detail: "Toggle active status carefully — dot.HRMS exposes usage checks to avoid breaking linked employees or departments.",
          },
        ],
        relatedIds: ["gs-workspace", "att-geofence"],
      },
      {
        id: "org-dept-cat",
        moduleId: "organization",
        title: "Departments, Sub-Departments & Employee Categories",
        route: "/settings/employee/department-settings",
        summary: "Maintain departments, sub-departments, designations, grades, and configurable master categories.",
        overview:
          "Employee master structure is split across Department Settings (/settings/employee/department-settings) and Other Category (/settings/employee/category-settings -> Category Items).",
        purpose:
          "Standardize dropdown values used across employee profiles, shift rosters, policy targeting, approval workflows, and analytics.",
        roles: ["ADMIN", "HR"],
        permissions: ["EMPLOYEE_WRITE", "SETTINGS_READ"],
        features: [
          "Branch-scoped Departments and nested Sub-Departments with active/inactive toggles and usage counts.",
          "Dynamic Categories (e.g., Designation, Grade, Vehicle Type, Employee Type, etc.) managed under Other Category.",
          "Category Items management (/settings/employee/category-items/:categoryId/:categoryName) with bulk delete and active toggle.",
        ],
        steps: [
          {
            title: "Create Departments & Sub-Departments",
            detail: "Open Department Settings, select a branch, add departments, and attach sub-departments underneath each department.",
          },
          {
            title: "Configure Category Masters",
            detail: "Open Other Category, enable/create a category, then click into Category Items to add, edit, toggle, or bulk-delete values.",
          },
        ],
        relatedIds: ["emp-profile", "pol-dashboard"],
      },
    ],
  },
  {
    id: "onboarding",
    order: 14,
    title: "Onboarding & Employee Lifecycle",
    icon: "onboarding",
    description: "Onboarding checklist builder, assignments, progress tracking, documents, employee self-service view, and lifecycle status.",
    articles: [
      {
        id: "onb-overview",
        moduleId: "onboarding",
        title: "Onboarding Process",
        route: "/onboarding-process",
        summary: "End-to-end onboarding checklist creation, employee assignment, progress monitoring, and document upload.",
        overview:
          "The Onboarding module is accessible from both Settings > Employee > Onboarding Process (for Admin/HR) and /onboarding-process (role-filtered tabs for employees and managers).",
        purpose:
          "Standardize new-hire joining tasks, document collection, reminders, and welcome notifications across departments.",
        roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
        permissions: ["EMPLOYEE_WRITE"],
        features: [
          "Admin/HR Tabs: Checklist Builder, Assign Onboarding, Progress Tracking, Documents.",
          "Employee Tab: My Onboarding (shows pending task count badge).",
          "Task creation, editing, deletion, drag/drop task reordering, and task completion toggling.",
          "Single and bulk checklist assignment with active assignment count badge.",
          "Welcome message (/onboarding/send-welcome) and reminder triggers (/onboarding/{id}/remind).",
          "Document upload, listing, and deletion tied to onboarding instances.",
          "Deactivate / reactivate employee onboarding assignments.",
        ],
        steps: [
          {
            title: "Build a checklist (Admin/HR)",
            detail: "In Checklist Builder, create a checklist template, add joining tasks, and reorder them into the desired sequence.",
          },
          {
            title: "Assign to new hires (Admin/HR)",
            detail: "Open Assign Onboarding to assign a checklist to one or multiple employees and optionally send a welcome notification.",
          },
          {
            title: "Complete tasks & upload documents (Employee / HR)",
            detail: "Employees view their checklist under My Onboarding. HR tracks overall status in Progress Tracking, uploads/verifies files in Documents, and sends reminders as needed.",
          },
        ],
        workflow: [
          { stage: "Checklist Setup", actor: "ADMIN / HR", description: "Create checklists and ordered joining tasks in Checklist Builder." },
          { stage: "Assignment", actor: "ADMIN / HR", description: "Assign single or bulk checklists and send welcome communication." },
          { stage: "Task Completion", actor: "EMPLOYEE", description: "Complete assigned joining tasks in My Onboarding." },
          { stage: "Tracking & Docs", actor: "ADMIN / HR", description: "Monitor progress, send reminders, and verify uploaded joining documents." },
        ],
        callouts: [
          {
            severity: "info",
            title: "Offboarding, Exit & Clearance scope in current codebase",
            message:
              "dot.HRMS does NOT currently include a dedicated Exit Clearance UI screen. Employee exit/relieving metadata (Relieved Date, Resignation Type, Proposed Relieving Date, Eligible for Rehire) is stored on Employee Details, leave Final Settlement preview/process is available inside Payroll Inputs (/payroll/inputs), and offboarding/notice-period rules are configured inside Policy Management (/policies).",
          },
        ],
        relatedIds: ["emp-directory", "emp-profile", "pay-adjustments"],
      },
    ],
  },
];
