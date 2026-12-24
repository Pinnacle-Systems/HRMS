import type { DocModule } from "../types";

export const gettingStartedModules: DocModule[] = [
  {
    id: "getting-started",
    order: 1,
    title: "Getting Started",
    icon: "rocket",
    description: "Authentication, workspace setup, navigation layout, and role-based access overview for dot.HRMS.",
    articles: [
      {
        id: "gs-intro",
        moduleId: "getting-started",
        title: "Introduction to dot.HRMS",
        route: "/documentation",
        summary: "Overview of the dot.HRMS multi-tenant enterprise HR platform and its core modules.",
        overview:
          "dot.HRMS is a multi-tenant Human Resource Management System built with React, Vite, TypeScript, Material UI, Tailwind CSS, and Spring Boot REST APIs (plus a companion biometric sync service for ZKTeco devices).",
        purpose:
          "Provide a unified workspace for Administrators, HR teams, Managers, and Employees to manage employee lifecycles, daily attendance, shift rosters, leaves, gate-pass permissions, payroll, statutory compliance, policies, approval workflows, and BI analytics.",
        roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
        permissions: ["PROFILE_READ"],
        features: [
          "Multi-tenant login with Tenant Selection, MFA (TOTP / OTP), and Mobile OTP sign-in.",
          "Branch and Financial Year scoped workspace context before entering operational screens.",
          "Role-specific dashboards for Admin, HR, Manager, and Employee / ESS users.",
          "Two switchable navigation layouts: Sidebar Drawer and compact Top Navbar.",
          "Light and Dark modes with five selectable accent color palettes (orange, red, blue, green, purple).",
          "Global command search across modules and interactive guided product tour.",
        ],
        steps: [
          {
            title: "Sign in to your account",
            detail: "Open dot.HRMS and sign in using your Login ID and password, or switch to Mobile OTP login if enabled for your tenant.",
          },
          {
            title: "Complete tenant and MFA steps (if prompted)",
            detail: "Multi-tenant users select their organization on the Tenant Selection screen. Accounts with MFA enabled verify their code or complete MFA setup.",
          },
          {
            title: "Select Branch and Financial Year",
            detail: "Choose your active branch and fiscal year on the workspace selector screen. Operational routes require an active workspace context.",
          },
          {
            title: "Explore your role dashboard",
            detail: "You are automatically routed to /admin/dashboard, /hr/dashboard, /manager/dashboard, or /employee/dashboard based on your assigned role.",
          },
        ],
        relatedIds: ["gs-login", "gs-workspace", "gs-roles"],
      },
      {
        id: "gs-login",
        moduleId: "getting-started",
        title: "Login, Signup, MFA & Password Reset",
        route: "/login",
        summary: "Step-by-step guide to signing in, verifying OTP/MFA, tenant selection, and resetting passwords.",
        overview:
          "Authentication supports standard credentials, mobile OTP login, multi-tenant disambiguation, MFA verification/setup, new company signup, invite activation, and forced password change flows.",
        purpose:
          "Ensure secure identity verification and session management using JWT access and refresh tokens with automatic pre-expiry renewal.",
        roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
        features: [
          "Email / Login ID + Password sign-in (/login) and Mobile Number + OTP login.",
          "Multi-tenant selection (/select-tenant) when a user belongs to more than one organization.",
          "MFA verification (/mfa) and MFA enrollment with QR code setup (/mfa-setup).",
          "Self-service Forgot Password (/forgot-password), OTP Verification (/verify-otp), and Reset Password (/reset-password).",
          "New organization Signup (/signup) and employee invite activation.",
          "Automatic token refresh scheduled 2 minutes before access token expiry.",
        ],
        steps: [
          {
            title: "Enter credentials",
            detail: "Provide your Login ID and password on /login. For mobile sign-in, enter your registered mobile number and request an OTP.",
          },
          {
            title: "Select Tenant (multi-tenant accounts)",
            detail: "If your email maps to multiple tenants, choose the target organization on /select-tenant to issue a tenant-scoped session.",
          },
          {
            title: "Complete MFA challenge",
            detail: "If mfaRequired is returned, enter the TOTP or OTP code on /mfa. If mfaSetupRequired is set, complete setup on /mfa-setup.",
          },
          {
            title: "Change password if required",
            detail: "Accounts flagged with mustChangePassword must update their password against the active tenant Password Policy before proceeding.",
          },
        ],
        fields: [
          { name: "Login ID", type: "text", required: true, description: "Registered email address or username." },
          { name: "Password", type: "password", required: true, description: "Account password validated by tenant password policy." },
          { name: "Mobile Number / OTP", type: "text", description: "Optional OTP-based authentication flow." },
          { name: "Tenant", type: "select", description: "Shown when the user belongs to multiple organizations." },
          { name: "MFA Code", type: "text", description: "One-time verification code when MFA is active." },
        ],
        callouts: [
          {
            severity: "warning",
            title: "Session replacement on login",
            message: "The login request sends forceLogin: true by default, so signing in replaces any older active session for that account.",
          },
        ],
        commonErrors: [
          {
            error: "Login failed / Invalid credentials",
            cause: "Incorrect Login ID, password, or expired OTP.",
            solution: "Verify your Login ID and password, or use Forgot Password (/forgot-password) to reset access.",
          },
          {
            error: "Redirected back to /login automatically",
            cause: "Refresh token expired or revoked on the server.",
            solution: "Sign in again to obtain a fresh session token pair.",
          },
        ],
        relatedIds: ["gs-workspace", "set-password-policy"],
      },
      {
        id: "gs-workspace",
        moduleId: "getting-started",
        title: "Branch & Financial Year Selection",
        route: "/branch-fiscal-year",
        summary: "Selecting active branch and fiscal year workspace context after authentication.",
        overview:
          "After login, WorkspaceGuard checks whether your session contains a valid branch/fiscal-year context. Users without workspace context are redirected to /branch-fiscal-year before accessing HRMS modules.",
        purpose:
          "Scope attendance, leave, payroll, and reporting queries accurately to the selected branch and financial year.",
        roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
        features: [
          "Loads available branches and fiscal years from /auth/session-context/options.",
          "Displays the active Branch Name/Code and FY Label inside the Top Navbar pill.",
          "Allows non-branch-scoped users to select fiscal year context across branches.",
          "Issues an updated workspace-scoped access token via /auth/session-context/select.",
        ],
        steps: [
          {
            title: "Wait for context options to load",
            detail: "The screen fetches branches assigned to your account and available fiscal years for your company.",
          },
          {
            title: "Choose your Branch",
            detail: "If your role is branch-associated, select the branch you want to work in. Assigned-branch users have their branch pre-selected.",
          },
          {
            title: "Select the Financial Year",
            detail: "Choose the active or historical fiscal year (e.g., 2025-2026) and confirm to enter your dashboard.",
          },
        ],
        fields: [
          { name: "Branch", type: "select", description: "Organizational branch scope (required for branch-scoped accounts)." },
          { name: "Financial Year", type: "select", required: true, description: "Active accounting/payroll fiscal year context." },
        ],
        relatedIds: ["org-branch", "set-company"],
      },
      {
        id: "gs-roles",
        moduleId: "getting-started",
        title: "User Roles, Navigation & Permissions",
        summary: "Understanding ADMIN, HR, MANAGER, EMPLOYEE/ESS roles and permission codes.",
        overview:
          "Access to routes, sidebar menus, and actions in dot.HRMS is enforced by a combination of user roles and fine-grained permission claims decoded from the JWT access token.",
        purpose:
          "Help administrators and end users understand why specific screens appear or return an Unauthorized page.",
        roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
        permissions: [
          "EMPLOYEE_READ",
          "EMPLOYEE_WRITE",
          "EMPLOYEE_DELETE",
          "EMPLOYEE_UPLOAD",
          "PAYROLL_READ",
          "PAYROLL_WRITE",
          "REPORT_READ",
          "REPORT_EXPORT",
          "PROFILE_READ",
          "PROFILE_WRITE",
          "SETTINGS_READ",
          "SETTINGS_WRITE",
          "POLICY_READ",
          "POLICY_WRITE",
          "ATTENDANCE_READ",
          "ATTENDANCE_WRITE",
          "LEAVE_READ",
          "LEAVE_WRITE",
          "LEAVE_APPROVE",
          "USER_MANAGE",
          "ROLE_MANAGE",
        ],
        features: [
          "Four primary workspace roles: ADMIN (Admin Console), HR (HR Workspace), MANAGER (Manager Workspace), and EMPLOYEE/ESS (Employee Portal).",
          "Role defaults configured under User Management > Permission Settings.",
          "Both Sidebar Drawer and Top Navbar layout modes dynamically filter menu entries using roles and permissions.",
          "Direct route access checks ProtectedRoute allowedRoles and requiredPermissions (redirecting to /unauthorized when denied).",
        ],
        steps: [
          {
            title: "Check your current workspace label",
            detail: "Look beside the dot.HRMS logo to confirm whether you are in Admin Console, HR Workspace, Manager Workspace, or Employee Portal.",
          },
          {
            title: "Toggle navigation layout or theme",
            detail: "Use the layout switch icon in the header to toggle between Sidebar and Top Navbar modes, and the contrast icon for Light/Dark mode and accent color.",
          },
          {
            title: "Use Global Search & Guided Tour",
            detail: "Click the search icon to jump directly to permitted pages, or click the help icon to replay the guided UI tour.",
          },
        ],
        callouts: [
          {
            severity: "info",
            title: "Keyboard shortcuts",
            message: "Pressing Ctrl+P currently opens Global Search and Ctrl+D toggles Light/Dark mode inside the application shell.",
          },
        ],
        relatedIds: ["ua-permissions", "ua-users"],
      },
    ],
  },
  {
    id: "dashboard",
    order: 2,
    title: "Dashboard & BI Workspace",
    icon: "dashboard",
    description: "Role-specific dashboards, dynamic widgets, pending approval notifications, and BI analytics builder.",
    articles: [
      {
        id: "dash-overview",
        moduleId: "dashboard",
        title: "Role Dashboards (Admin, HR, Manager & Employee)",
        route: "/home",
        summary: "Overview of role-specific landing pages, KPI cards, and quick employee actions.",
        overview:
          "dot.HRMS routes Admin, HR, and Manager users to the configurable analytics Home dashboard (/admin/dashboard, /hr/dashboard, /manager/dashboard) and Employee/ESS users to the Employee Home dashboard (/employee/dashboard).",
        purpose:
          "Surface real-time workforce KPIs, pending approvals, upcoming events, and daily self-service check-in actions right after login.",
        roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
        permissions: ["REPORT_READ", "PROFILE_READ"],
        features: [
          "Dynamic dashboard rendering backed by /dashboard/{page} with customizable widget preferences.",
          "Widget drill-down actions to explore underlying employee, attendance, or payroll data.",
          "Employee Home includes mobile/web check-in, check-out, break start/end, remote check-in, and geofence validation.",
          "Pending approval notification bell with live badge count and direct navigation links.",
          "Password expiry alert banner and subscription expiry alert banner when applicable.",
        ],
        steps: [
          {
            title: "Review KPI widgets and charts",
            detail: "On Admin/HR/Manager dashboards, inspect summary KPIs, bar/line/pie charts, and trend panels scoped to your active branch and fiscal year.",
          },
          {
            title: "Check pending notifications",
            detail: "Click the bell icon in the header to load pending approvals fetched from /notifications/approvals and jump straight to the action page.",
          },
          {
            title: "Perform daily check-in (Employees)",
            detail: "On /employee/dashboard, use Check In, Break Start/End, Check Out, or Remote Check-In with location/geofence verification.",
          },
        ],
        buttons: [
          { label: "Notifications Bell", action: "Fetches pending approval items and total count for the signed-in user." },
          { label: "Widget Drilldown", action: "Opens detailed records for a dashboard chart/KPI widget." },
          { label: "Start Guided Tour", action: "Launches the step-by-step interactive walkthrough." },
        ],
        relatedIds: ["dash-bi-workspace", "att-geofence"],
      },
      {
        id: "dash-bi-workspace",
        moduleId: "dashboard",
        title: "BI Workspace & Dashboard Builder",
        route: "/bi-workspace",
        summary: "Self-service reports, query engine, async exports, query sets, and dynamic dashboard page builder.",
        overview:
          "The BI Workspace (/bi-workspace/:tab?/:subtab?) combines a dynamic report runner, dataset query engine (DSL/SQL), asynchronous dataset exports, and an administrative Dashboard Builder for composing role-based pages, widgets, and filters.",
        purpose:
          "Enable authorized teams to create custom analytics views and export large datasets without modifying frontend code.",
        roles: ["ADMIN", "HR", "MANAGER", "EMPLOYEE", "ESS"],
        permissions: ["REPORT_READ"],
        features: [
          "Tabs: Reports, Query Engine, Exports, Datasets, Builder (Query Sets, Widgets, Filters).",
          "Supports KPI, bar, line, pie, area, donut, treemap, sunburst, sankey, stacked/grouped bar, scatter, bubble, radar, heatmap, funnel, gauge, composed, radial-bar, and boxplot charts.",
          "Three data source modes: BI (bi), SQL (sql), and Operational (op).",
          "Async export jobs (/bi/datasets/{id}/exports) with job status polling and file download.",
          "Dashboard Builder pages support role assignments, locked widgets, filter bindings, and layout sizes (small, medium, large, full).",
        ],
        steps: [
          {
            title: "Open BI Workspace",
            detail: "Navigate to /bi-workspace using the menu or Global Search.",
          },
          {
            title: "Run or build a dataset query",
            detail: "Select a dataset in Query Engine, choose dimensions, metrics, sort order, and limit, validate the query, and execute it.",
          },
          {
            title: "Create dashboard pages & widgets (Admin)",
            detail: "Open Builder, create a page key, add filters (lookup-backed or static), attach chart widgets with filter bindings, and assign allowed roles.",
          },
          {
            title: "Export results asynchronously",
            detail: "Trigger a dataset/report export and download the generated file once the export job completes.",
          },
        ],
        relatedIds: ["rep-overview", "pay-overview"],
      },
    ],
  },
];
