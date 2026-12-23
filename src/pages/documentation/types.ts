export type DocRole = "ADMIN" | "HR" | "MANAGER" | "EMPLOYEE" | "ESS";

export type DocIconKey =
  | "rocket"
  | "dashboard"
  | "people"
  | "business"
  | "schedule"
  | "event"
  | "payments"
  | "verified"
  | "policy"
  | "workflow"
  | "person"
  | "security"
  | "settings"
  | "onboarding"
  | "analytics"
  | "history"
  | "support"
  | "help";

export interface DocFieldItem {
  name: string;
  type: string;
  required?: boolean;
  description: string;
}

export interface DocButtonItem {
  label: string;
  action: string;
}

export interface DocStepItem {
  title: string;
  detail: string;
}

export interface DocCallout {
  severity: "info" | "warning" | "tip";
  title: string;
  message: string;
}

export interface DocFaqItem {
  question: string;
  answer: string;
}

export interface DocErrorItem {
  error: string;
  cause: string;
  solution: string;
}

export interface DocWorkflowStage {
  stage: string;
  actor: string;
  description: string;
}

export interface DocArticle {
  id: string;
  moduleId: string;
  title: string;
  route?: string;
  summary: string;
  overview: string;
  purpose: string;
  roles: DocRole[];
  permissions?: string[];
  features: string[];
  steps?: DocStepItem[];
  callouts?: DocCallout[];
  fields?: DocFieldItem[];
  buttons?: DocButtonItem[];
  businessRules?: string[];
  workflow?: DocWorkflowStage[];
  relatedIds?: string[];
  faqs?: DocFaqItem[];
  commonErrors?: DocErrorItem[];
  lastUpdated?: string;
}

export interface DocModule {
  id: string;
  order: number;
  title: string;
  icon: DocIconKey;
  description: string;
  articles: DocArticle[];
}

export interface DocSearchResult {
  articleId: string;
  moduleId: string;
  moduleTitle: string;
  articleTitle: string;
  matchedIn: string;
  snippet: string;
  sectionAnchor?: string;
}

export interface DocTocSection {
  id: string;
  label: string;
}
