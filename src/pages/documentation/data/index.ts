import type { DocArticle, DocModule, DocSearchResult } from "../types";
import { gettingStartedModules } from "./gettingStarted";
import { employeesOrgModules } from "./employeesOrg";
import { attendanceModules } from "./attendance";
import { leavePermissionModules } from "./leavePermission";
import { payrollComplianceModules } from "./payrollCompliance";
import { policiesWorkflowsModules } from "./policiesWorkflows";
import { essAccessSettingsModules } from "./essAccessSettings";
import { reportsAuditSupportModules } from "./reportsAuditSupport";

export const DOC_LAST_UPDATED = "December 23, 2026";

export const DOC_MODULES: DocModule[] = [
  ...gettingStartedModules,
  ...employeesOrgModules,
  ...attendanceModules,
  ...leavePermissionModules,
  ...payrollComplianceModules,
  ...policiesWorkflowsModules,
  ...essAccessSettingsModules,
  ...reportsAuditSupportModules,
].sort((a, b) => a.order - b.order);

export interface FlatDocEntry {
  module: DocModule;
  article: DocArticle;
}

export const FLAT_DOC_ENTRIES: FlatDocEntry[] = DOC_MODULES.flatMap((mod) =>
  mod.articles.map((article) => ({ module: mod, article })),
);

export const DEFAULT_ARTICLE_ID = FLAT_DOC_ENTRIES[0]?.article.id ?? "gs-intro";

export function findDocEntry(articleId: string | null | undefined): FlatDocEntry {
  if (articleId) {
    const found = FLAT_DOC_ENTRIES.find((entry) => entry.article.id === articleId);
    if (found) return found;
  }
  return FLAT_DOC_ENTRIES[0];
}

function makeSnippet(text: string, query: string): string {
  const lower = text.toLowerCase();
  const idx = lower.indexOf(query);
  if (idx === -1) return text.slice(0, 120);
  const start = Math.max(0, idx - 36);
  const end = Math.min(text.length, idx + query.length + 84);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < text.length ? "…" : "";
  return `${prefix}${text.slice(start, end)}${suffix}`;
}

export function searchDocumentation(rawQuery: string): DocSearchResult[] {
  const query = rawQuery.trim().toLowerCase();
  if (query.length < 2) return [];

  const results: DocSearchResult[] = [];
  const seen = new Set<string>();

  const pushUnique = (result: DocSearchResult) => {
    const key = `${result.articleId}:${result.sectionAnchor ?? "top"}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push(result);
  };

  for (const { module: mod, article } of FLAT_DOC_ENTRIES) {
    if (
      article.title.toLowerCase().includes(query) ||
      article.summary.toLowerCase().includes(query) ||
      (article.route?.toLowerCase().includes(query) ?? false)
    ) {
      pushUnique({
        articleId: article.id,
        moduleId: mod.id,
        moduleTitle: mod.title,
        articleTitle: article.title,
        matchedIn: "Title",
        snippet: article.summary,
        sectionAnchor: "overview",
      });
      continue;
    }

    if (article.overview.toLowerCase().includes(query) || article.purpose.toLowerCase().includes(query)) {
      const source = article.overview.toLowerCase().includes(query) ? article.overview : article.purpose;
      pushUnique({
        articleId: article.id,
        moduleId: mod.id,
        moduleTitle: mod.title,
        articleTitle: article.title,
        matchedIn: "Overview",
        snippet: makeSnippet(source, query),
        sectionAnchor: "overview",
      });
    }

    const feat = article.features.find((f) => f.toLowerCase().includes(query));
    if (feat) {
      pushUnique({
        articleId: article.id,
        moduleId: mod.id,
        moduleTitle: mod.title,
        articleTitle: article.title,
        matchedIn: "Features",
        snippet: makeSnippet(feat, query),
        sectionAnchor: "features",
      });
    }

    const step = article.steps?.find(
      (s) => s.title.toLowerCase().includes(query) || s.detail.toLowerCase().includes(query),
    );
    if (step) {
      pushUnique({
        articleId: article.id,
        moduleId: mod.id,
        moduleTitle: mod.title,
        articleTitle: article.title,
        matchedIn: "Guide",
        snippet: makeSnippet(`${step.title}: ${step.detail}`, query),
        sectionAnchor: "how-to-use",
      });
    }

    const field = article.fields?.find(
      (f) => f.name.toLowerCase().includes(query) || f.description.toLowerCase().includes(query),
    );
    if (field) {
      pushUnique({
        articleId: article.id,
        moduleId: mod.id,
        moduleTitle: mod.title,
        articleTitle: article.title,
        matchedIn: "Field",
        snippet: makeSnippet(`${field.name} — ${field.description}`, query),
        sectionAnchor: "fields",
      });
    }

    const btn = article.buttons?.find(
      (b) => b.label.toLowerCase().includes(query) || b.action.toLowerCase().includes(query),
    );
    if (btn) {
      pushUnique({
        articleId: article.id,
        moduleId: mod.id,
        moduleTitle: mod.title,
        articleTitle: article.title,
        matchedIn: "Action",
        snippet: makeSnippet(`${btn.label}: ${btn.action}`, query),
        sectionAnchor: "actions",
      });
    }

    const rule = article.businessRules?.find((r) => r.toLowerCase().includes(query));
    if (rule) {
      pushUnique({
        articleId: article.id,
        moduleId: mod.id,
        moduleTitle: mod.title,
        articleTitle: article.title,
        matchedIn: "Rule",
        snippet: makeSnippet(rule, query),
        sectionAnchor: "rules",
      });
    }

    const err = article.commonErrors?.find(
      (e) =>
        e.error.toLowerCase().includes(query) ||
        e.cause.toLowerCase().includes(query) ||
        e.solution.toLowerCase().includes(query),
    );
    if (err) {
      pushUnique({
        articleId: article.id,
        moduleId: mod.id,
        moduleTitle: mod.title,
        articleTitle: article.title,
        matchedIn: "Error",
        snippet: makeSnippet(`${err.error}: ${err.solution}`, query),
        sectionAnchor: "errors",
      });
    }

    const faq = article.faqs?.find(
      (f) => f.question.toLowerCase().includes(query) || f.answer.toLowerCase().includes(query),
    );
    if (faq) {
      pushUnique({
        articleId: article.id,
        moduleId: mod.id,
        moduleTitle: mod.title,
        articleTitle: article.title,
        matchedIn: "FAQ",
        snippet: makeSnippet(faq.question, query),
        sectionAnchor: "faqs",
      });
    }

    if (article.permissions?.some((p) => p.toLowerCase().includes(query))) {
      pushUnique({
        articleId: article.id,
        moduleId: mod.id,
        moduleTitle: mod.title,
        articleTitle: article.title,
        matchedIn: "Permission",
        snippet: `Permissions: ${article.permissions.join(", ")}`,
        sectionAnchor: "overview",
      });
    }
  }

  return results;
}
