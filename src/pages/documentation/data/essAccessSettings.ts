import type { DocModule } from "../types";

export const essAccessSettingsModules: DocModule[] = [
  {
    id: "ess",
    order: 11,
    title: "Employee Self Service (ESS)",
    icon: "person",
    description: "What Employees and Managers can access themselves: profile, attendance, leave, permission slips, payslips, salary, loans, onboarding, and tickets.",
    articles: [
      {
        id: "ess-overview",
        moduleId: "ess",
        title: "Employee Self-Service Portal Guide",
        route: "/employee/dashboard",
        summary: "End-to-end reference of every self-service screen available to EMPLOYEE / ESS users.",
        overview:
          "Employee / ESS users land in the Employee Portal workspace with focused access to their own profile, daily check-in/out, leave balances & requests, gate-pass permissions, payslips, salary history, loan/advance requests, onboarding tasks, and support tickets.",
        purpose:
          "Reduce routine HR ticket volume by enabling employees to view records and submit requests directly.",
        roles: ["EMPLOYEE", "ESS", "MANAGER", "HR"],
        permissions: ["PROFILE_READ", "PAYROLL_READ"],
        features: [
          "Employee Dashboard (/employee/dashboard): daily check-in/out, breaks, remote check-in with geofence validation, history & summary.",
          "My Profile (/profile): Profile Info tab, profile picture upload, change password (policy-validated), and Login History tab.",
          "My Info (/my-info): view/update permitted sections of Employee Details.",
          "My Onboarding (/onboarding-process): complete assigned onboarding checklist tasks.",
          "My Leave (/leaves/my-dashboard, /leaves/apply, /leaves/my-requests, /leaves/holiday-calendar, /leaves/comp-offs, /leaves/delegation).",
          "Permission Requests (/leaves/permission-requests): short-duration exits & QR gate-pass slips.",
          "My Portal (/my-portal): self-service payslips, tax summary, bank details, and portal features.",
          "Payslips & Salary History (/payroll/payslips, /payroll/employee-salary-history/:id).",
          "Loan / Advance Requests (/payroll/loan-advance-request).",
          "Support Tickets (/ticketing-system): raise and track HR/IT/system support tickets.",
        ],
        steps: [
          {
            title: "Sign in and select Branch / FY",
            detail: "Log in with credentials or Mobile OTP and confirm your active workspace context.",
          },
          {
            title: "Mark attendance daily",
            detail: "Check in/out (and log breaks) directly from /employee/dashboard with location access enabled.",
          },
          {
            title: "Manage leaves, permissions & documents",
            detail: "Apply for leave under /leaves/apply, request gate passes under /leaves/permission-requests, and download payslips from /my-portal or /payroll/payslips.",
          },
          {
            title: "Keep account secure",
            detail: "Review Login History and update your password periodically from /profile.",
          },
        ],
        relatedIds: ["gs-login", "lv-employee", "lv-permission", "sup-ticketing"],
      },
      {
        id: "ess-profile",
        moduleId: "ess",
        title: "My Profile, Password Change & Login History",
        route: "/profile",
        summary: "Update personal profile details, upload profile photo, change password, and inspect account login history.",
        overview:
          "My Profile (/profile/:tab?) contains two tabs: Profile Info and Login History.",
        purpose:
          "Let users manage their own account details, comply with password policies, and monitor sign-in activity.",
        roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
        permissions: ["PROFILE_READ", "PROFILE_WRITE"],
        features: [
          "Profile Info tab: personal metadata, avatar upload (/auth/profile/picture), MFA status display.",
          "Change Password form validated live against tenant Password Policy rules.",
          "Login History tab: inspect past sign-in sessions, timestamps, and cleanup older logs (where permitted).",
        ],
        steps: [
          {
            title: "Open My Profile",
            detail: "Click your avatar in the top bar and choose My Profile (/profile).",
          },
          {
            title: "Update Info or Change Password",
            detail: "Edit allowed fields and save, or enter Current, New, and Confirm Password to update your credentials.",
          },
          {
            title: "Audit recent logins",
            detail: "Switch to the Login History tab to review sign-in dates and verify there is no unrecognized access.",
          },
        ],
        relatedIds: ["set-password-policy", "gs-login"],
      },
    ],
  },
  {
    id: "user-management",
    order: 12,
    title: "User & Access Management",
    icon: "security",
    description: "Role grants, user-to-employee mapping, permission matrix, and Email / SMS / WhatsApp messaging gateway configuration.",
    articles: [
      {
        id: "ua-users",
        moduleId: "user-management",
        title: "User Management & Role Mapping",
        route: "/user-management",
        summary: "Assign or revoke branch-scoped role grants for users and manage system access.",
        overview:
          "User Management (/user-management/:tab?) organizes access control and messaging integrations across three tabs: Role Mapping, Configurations, and Permission Settings.",
        purpose:
          "Control which users hold ADMIN, HR, MANAGER, or ESS/custom roles across branches.",
        roles: ["ADMIN", "HR"],
        permissions: ["USER_MANAGE"],
        features: [
          "Role Mapping tab: view user accounts (name, email, phone, employeeCode, department, branch, active status, assigned roles).",
          "Assign new branch-scoped role grants (/admin/users/{id}/role-grants) and revoke existing grants.",
          "Role color badges for ADMIN, HR, MANAGER, ESS, plus support for custom roles.",
        ],
        steps: [
          {
            title: "Open Role Mapping",
            detail: "Navigate to /user-management/role-mapping.",
          },
          {
            title: "Select a user and assign Role + Branch",
            detail: "Click Manage Roles on a user row, choose a Role and Branch scope, and save the role grant.",
          },
          {
            title: "Revoke outdated access",
            detail: "Remove obsolete role grants immediately when employees change roles or exit.",
          },
        ],
        relatedIds: ["ua-permissions", "gs-roles"],
      },
      {
        id: "ua-permissions",
        moduleId: "user-management",
        title: "Permission Settings Matrix",
        route: "/user-management/permissions",
        summary: "Configure granular permission checkboxes grouped across 9 domain areas for each role.",
        overview:
          "Permission Settings (/user-management/permissions) lets authorized Admins inspect and update the exact permissions granted to each role (/admin/roles/{role}/permissions).",
        purpose:
          "Tailor least-privilege access across Employee, Payroll, Reports, Profile, Settings, Policy, Attendance, Leave, and Administration modules.",
        roles: ["ADMIN", "HR"],
        permissions: ["USER_MANAGE", "ROLE_MANAGE"],
        features: [
          "9 Permission Groups: Employee Management, Payroll Management, Reports, Profile Management, Settings, Policy Management, Attendance, Leave Management, Administration.",
          "Displays all 21 system permission codes (e.g., EMPLOYEE_READ/WRITE/DELETE/UPLOAD, PAYROLL_READ/WRITE, LEAVE_APPROVE, USER_MANAGE, ROLE_MANAGE).",
          "Default role templates defined for ADMIN, HR, MANAGER, and ESS.",
        ],
        steps: [
          {
            title: "Select a role",
            detail: "Open /user-management/permissions and pick the role to review (ADMIN, HR, MANAGER, ESS, or custom role).",
          },
          {
            title: "Toggle required permissions",
            detail: "Check or uncheck permissions within each module group and click Save.",
          },
          {
            title: "Ask affected users to refresh/re-login",
            detail: "Permission claims are decoded from the JWT access token, so affected users see updated access after token refresh or re-login.",
          },
        ],
        relatedIds: ["ua-users", "gs-roles"],
      },
      {
        id: "ua-messaging",
        moduleId: "user-management",
        title: "Email, SMS & WhatsApp Configuration",
        route: "/user-management/configurations",
        summary: "Configure SMTP email, SMS providers, WhatsApp Business API credentials, and test delivery.",
        overview:
          "Under User Management > Configurations, Admins configure outbound communication channels used for OTPs, onboarding welcomes, shift notifications, and alerts.",
        purpose:
          "Centralize messaging gateway credentials with default-provider selection and live connectivity testing.",
        roles: ["ADMIN", "HR"],
        permissions: ["USER_MANAGE"],
        features: [
          "Email Configuration (SMTP): host, port, username, password, fromEmail, fromName, encryption (TLS / SSL / None), set default, and Send Test Email.",
          "SMS Configuration: provider (Twilio, Nexmo, AWS, Custom), API key/secret, from number, accountSid/authToken, set default, and Test SMS.",
          "WhatsApp Configuration: phoneNumberId, accessToken, businessAccountId, webhookVerifyToken, set default, and webhook endpoint (/integration/whatsapp/webhook/{tenantId}).",
          "Messaging Templates API (/messaging/templates) with preview support and WhatsApp conversation APIs.",
        ],
        steps: [
          {
            title: "Open Configurations tab",
            detail: "Navigate to /user-management/configurations and choose Email, SMS, or WhatsApp.",
          },
          {
            title: "Enter provider credentials & set default",
            detail: "Fill required fields, mark one configuration as Active/Default, and save.",
          },
          {
            title: "Send a test message",
            detail: "Use the Test button (Email / SMS) to verify credentials before relying on automated alerts.",
          },
        ],
        relatedIds: ["ua-users", "onb-overview"],
      },
    ],
  },
  {
    id: "settings",
    order: 13,
    title: "Settings & Configuration",
    icon: "settings",
    description: "Password policy, payroll/tax/PF/ESI settings, policy master components, muster settings, fiscal years, and subscription billing.",
    articles: [
      {
        id: "set-company",
        moduleId: "settings",
        title: "Settings Hub & Fiscal Year Configuration",
        route: "/settings",
        summary: "Navigation map of all Settings tabs and financial year lifecycle management.",
        overview:
          "Settings (/settings) is organized into six role-filtered sections: General, Employee, Policy, Payroll, Attendance Settings, and Approval Workflow.",
        purpose:
          "Provide a centralized administration console for organization defaults, statutory parameters, master catalogs, and workflows.",
        roles: ["ADMIN", "HR"],
        permissions: ["SETTINGS_READ"],
        features: [
          "General: Company Settings, Branch Settings, Password Config, Audit Logs.",
          "Employee: Onboarding Process, Department Settings, Other Category.",
          "Policy: Allowance Components, Deduction Components, Expense Category.",
          "Payroll: Tax Rules, PF / ESI Settings, Payroll Schedule.",
          "Attendance Settings: Muster Settings.",
          "Approval Workflow: Approval-Workflow Configuration.",
          "Fiscal Years API (/org/company/{cid}/fiscal-years) for create, edit, delete, and activate.",
        ],
        callouts: [
          {
            severity: "warning",
            title: "Direct /settings index access note",
            message:
              "Company Settings, Branch Settings, Password Config, Payroll Settings, and Approval Workflow require ADMIN + SETTINGS_WRITE. Always navigate using your visible Settings tabs.",
          },
        ],
        relatedIds: ["org-company", "org-branch", "set-payroll", "set-password-policy"],
      },
      {
        id: "set-password-policy",
        moduleId: "settings",
        title: "Password Policy Configuration",
        route: "/settings/general/password-config",
        summary: "Enforce minimum length, character rules, expiry reminders, and password reuse restrictions.",
        overview:
          "Password Config (/settings/general/password-config) configures the tenant-wide password policy consumed dynamically by Signup, Reset Password, and Profile Change Password screens.",
        purpose:
          "Strengthen account security with consistent client- and server-side password validation.",
        roles: ["ADMIN"],
        permissions: ["SETTINGS_WRITE"],
        features: [
          "Policy fetched globally at startup via /password-policy.",
          "Drives live validation feedback on password change and reset forms.",
          "Supports Password Expiry warning banner in the application shell when daysUntilPasswordExpiry is low.",
        ],
        steps: [
          {
            title: "Open Password Config",
            detail: "Go to Settings > General > Password Config as ADMIN.",
          },
          {
            title: "Configure rules & save",
            detail: "Set complexity, length, and expiry settings, then save. Users receive expiry banners ahead of mandatory rotation.",
          },
        ],
        relatedIds: ["gs-login", "ess-profile"],
      },
      {
        id: "set-payroll",
        moduleId: "settings",
        title: "Payroll, Tax Rules & PF / ESI Settings",
        route: "/settings/payroll/payroll-settings",
        summary: "Configure Tax Projection Method, PF/ESI employee & employer contribution rates, wage ceilings, and payroll schedule.",
        overview:
          "Payroll Settings (/settings/payroll/payroll-settings/:tab) is restricted to ADMIN users with both PAYROLL_WRITE and SETTINGS_WRITE permissions and covers three sub-tabs: Tax Rules, PF / ESI Settings, and Payroll Schedule.",
        purpose:
          "Maintain statutory deduction percentages, wage ceilings, tax projection rules, and payout frequency with historical change logs.",
        roles: ["ADMIN"],
        permissions: ["PAYROLL_WRITE", "SETTINGS_WRITE"],
        features: [
          "Tax Rules tab (/settings/payroll/payroll-settings/tax): Projection Method and Tax Rules History.",
          "PF / ESI Settings tab (/settings/payroll/payroll-settings/pf-esi): PF Employee/Employer Contribution, EPS (out of employer), EDLI, PF Admin Charges, PF Wage Ceiling; ESI Employee/Employer Contribution, ESI Wage Ceiling; PF/ESI History.",
          "Payroll Schedule tab (/settings/payroll/payroll-settings/schedule): Payroll Frequency and schedule parameters.",
        ],
        steps: [
          {
            title: "Open the desired Payroll Settings tab",
            detail: "Navigate to Settings > Payroll and select Tax Rules, PF / ESI Settings, or Payroll Schedule.",
          },
          {
            title: "Update parameters & inspect history",
            detail: "Modify contribution rates, ceilings, or frequency, save changes, and verify the revision history table.",
          },
        ],
        relatedIds: ["pay-configuration", "comp-overview"],
      },
      {
        id: "set-policy-muster",
        moduleId: "settings",
        title: "Policy Masters (Allowances, Deductions, Expenses) & Muster Settings",
        route: "/settings/policy/allowance-components",
        summary: "Configure policy allowance/deduction components, expense categories, and attendance muster display rules.",
        overview:
          "HR and Admin manage reusable policy master lists under Settings > Policy (Allowance Components, Deduction Components, Expense Category) and attendance muster configuration under Settings > Attendance Settings > Muster Settings.",
        purpose:
          "Feed standardized dropdowns and rules into the Policy Management wizard and Muster Register reports.",
        roles: ["ADMIN", "HR"],
        permissions: ["POLICY_WRITE", "ATTENDANCE_WRITE"],
        features: [
          "Allowance Components (/settings/policy/allowance-components): CRUD & toggle active.",
          "Deduction Components (/settings/policy/deduction-components): CRUD & toggle active.",
          "Expense Category (/settings/policy/expense-category): CRUD & toggle active.",
          "Muster Settings (/settings/attendance/muster-settings): list, create, view detail, and update muster configurations.",
        ],
        relatedIds: ["pol-dashboard", "att-overview"],
      },
      {
        id: "set-billing",
        moduleId: "settings",
        title: "Subscription & Billing",
        route: "/subscription-billing",
        summary: "Inspect subscription status, plan entitlements, usage, billing profile, pay dues via Razorpay, and download invoices.",
        overview:
          "Subscription & Billing (/subscription-billing) is an ADMIN-only console for managing the tenant's dot.HRMS subscription plan, payments, and downloadable billing documents.",
        purpose:
          "Keep tenant subscriptions active, track usage against entitlements, and retain tax invoices.",
        roles: ["ADMIN"],
        features: [
          "Subscription Status, Entitlements, and Usage panels (/subscription/*).",
          "Billing Profile management (/billing/profile) and Dues overview (/billing/due).",
          "Online payment via Razorpay checkout (/billing/pay & /billing/payments/verify) with payment status tracking.",
          "Billing Documents list and PDF invoice downloads (/billing/documents/{id}/pdf).",
          "Automatic SubscriptionExpiryAlert banner when renewal is approaching or due.",
        ],
        steps: [
          {
            title: "Check Subscription Status & Usage",
            detail: "Open /subscription-billing to inspect current plan status, active employee usage, and any amount due.",
          },
          {
            title: "Update Billing Profile & Pay Due",
            detail: "Verify billing email and legal details, click Pay to complete checkout via Razorpay, and verify payment confirmation.",
          },
          {
            title: "Download Invoices",
            detail: "Open the Documents list to download PDF receipts and invoices.",
          },
        ],
        relatedIds: ["set-company"],
      },
    ],
  },
];
