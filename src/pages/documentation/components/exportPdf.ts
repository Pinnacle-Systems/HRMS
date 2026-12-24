import { jsPDF } from "jspdf";
import type { DocArticle, DocModule } from "../types";

const MARGIN_X = 14;
const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const BOTTOM_LIMIT = PAGE_HEIGHT - 16;

function ensureSpace(doc: jsPDF, y: number, needed: number): number {
  if (y + needed > BOTTOM_LIMIT) {
    doc.addPage();
    return 18;
  }
  return y;
}

function writeWrapped(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  width: number,
  lineHeight = 5,
): number {
  const lines = doc.splitTextToSize(text, width) as string[];
  let cursor = y;
  for (const line of lines) {
    cursor = ensureSpace(doc, cursor, lineHeight);
    doc.text(line, x, cursor);
    cursor += lineHeight;
  }
  return cursor;
}

function writeSectionHeading(doc: jsPDF, label: string, y: number): number {
  let cursor = ensureSpace(doc, y + 3, 12);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(225, 106, 61);
  doc.text(label, MARGIN_X, cursor);
  cursor += 2;
  doc.setDrawColor(235, 224, 218);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_X, cursor, PAGE_WIDTH - MARGIN_X, cursor);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(40, 40, 40);
  return cursor + 5;
}

function writeArticleContent(doc: jsPDF, moduleTitle: string, article: DocArticle, startY: number): number {
  let y = startY;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(120, 120, 120);
  doc.text(`dot.HRMS Documentation  /  ${moduleTitle}`, MARGIN_X, y);
  y += 6;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(25, 25, 25);
  y = writeWrapped(doc, article.title, MARGIN_X, y, CONTENT_WIDTH, 7);
  y += 1;

  if (article.route) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 100, 100);
    doc.text(`Route: ${article.route}`, MARGIN_X, y);
    y += 5;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(60, 60, 60);
  doc.text(`Roles: ${article.roles.join(", ")}`, MARGIN_X, y);
  y += 4.5;
  if (article.permissions?.length) {
    y = writeWrapped(doc, `Permissions: ${article.permissions.join(", ")}`, MARGIN_X, y, CONTENT_WIDTH, 4.5);
  }
  y += 2;

  y = writeSectionHeading(doc, "Overview", y);
  y = writeWrapped(doc, article.overview, MARGIN_X, y, CONTENT_WIDTH, 4.8);
  y += 2;

  y = writeSectionHeading(doc, "Purpose", y);
  y = writeWrapped(doc, article.purpose, MARGIN_X, y, CONTENT_WIDTH, 4.8);
  y += 2;

  if (article.features.length) {
    y = writeSectionHeading(doc, "Key Features", y);
    for (const feat of article.features) {
      y = writeWrapped(doc, `- ${feat}`, MARGIN_X + 2, y, CONTENT_WIDTH - 2, 4.6);
    }
    y += 2;
  }

  if (article.steps?.length) {
    y = writeSectionHeading(doc, "How to Use", y);
    article.steps.forEach((step, idx) => {
      y = ensureSpace(doc, y, 10);
      doc.setFont("helvetica", "bold");
      y = writeWrapped(doc, `Step ${idx + 1}: ${step.title}`, MARGIN_X + 1, y, CONTENT_WIDTH - 1, 4.6);
      doc.setFont("helvetica", "normal");
      y = writeWrapped(doc, step.detail, MARGIN_X + 4, y, CONTENT_WIDTH - 4, 4.5);
      y += 1.5;
    });
  }

  if (article.fields?.length) {
    y = writeSectionHeading(doc, "Field Descriptions", y);
    for (const field of article.fields) {
      const reqTag = field.required ? " (Required)" : "";
      doc.setFont("helvetica", "bold");
      y = writeWrapped(doc, `${field.name} [${field.type}]${reqTag}`, MARGIN_X + 1, y, CONTENT_WIDTH - 1, 4.4);
      doc.setFont("helvetica", "normal");
      y = writeWrapped(doc, field.description, MARGIN_X + 4, y, CONTENT_WIDTH - 4, 4.3);
      y += 1;
    }
  }

  if (article.buttons?.length) {
    y = writeSectionHeading(doc, "Buttons & Actions", y);
    for (const btn of article.buttons) {
      y = writeWrapped(doc, `- ${btn.label}: ${btn.action}`, MARGIN_X + 2, y, CONTENT_WIDTH - 2, 4.5);
    }
    y += 1.5;
  }

  if (article.businessRules?.length) {
    y = writeSectionHeading(doc, "Business Rules & Validations", y);
    for (const rule of article.businessRules) {
      y = writeWrapped(doc, `- ${rule}`, MARGIN_X + 2, y, CONTENT_WIDTH - 2, 4.5);
    }
    y += 1.5;
  }

  if (article.workflow?.length) {
    y = writeSectionHeading(doc, "Workflow", y);
    article.workflow.forEach((stage, idx) => {
      y = writeWrapped(
        doc,
        `${idx + 1}. ${stage.stage} (${stage.actor}): ${stage.description}`,
        MARGIN_X + 2,
        y,
        CONTENT_WIDTH - 2,
        4.6,
      );
    });
    y += 1.5;
  }

  if (article.faqs?.length) {
    y = writeSectionHeading(doc, "Frequently Asked Questions", y);
    for (const faq of article.faqs) {
      doc.setFont("helvetica", "bold");
      y = writeWrapped(doc, `Q: ${faq.question}`, MARGIN_X + 1, y, CONTENT_WIDTH - 1, 4.5);
      doc.setFont("helvetica", "normal");
      y = writeWrapped(doc, `A: ${faq.answer}`, MARGIN_X + 3, y, CONTENT_WIDTH - 3, 4.4);
      y += 1.5;
    }
  }

  if (article.commonErrors?.length) {
    y = writeSectionHeading(doc, "Common Errors & Solutions", y);
    for (const item of article.commonErrors) {
      doc.setFont("helvetica", "bold");
      y = writeWrapped(doc, `Error: ${item.error}`, MARGIN_X + 1, y, CONTENT_WIDTH - 1, 4.4);
      doc.setFont("helvetica", "normal");
      y = writeWrapped(doc, `Cause: ${item.cause} | Solution: ${item.solution}`, MARGIN_X + 3, y, CONTENT_WIDTH - 3, 4.3);
      y += 1.5;
    }
  }

  return y;
}

function addFooters(doc: jsPDF, lastUpdated: string) {
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(140, 140, 140);
    doc.text(`dot.HRMS Help Center  |  Updated ${lastUpdated}`, MARGIN_X, PAGE_HEIGHT - 8);
    doc.text(`Page ${i} of ${totalPages}`, PAGE_WIDTH - MARGIN_X, PAGE_HEIGHT - 8, { align: "right" });
  }
}

export function exportArticleToPdf(moduleTitle: string, article: DocArticle, lastUpdated: string): void {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  writeArticleContent(doc, moduleTitle, article, 18);
  addFooters(doc, lastUpdated);
  const safeName = article.id.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase();
  doc.save(`dot-hrms-doc-${safeName}.pdf`);
}

export function exportModuleToPdf(mod: DocModule, lastUpdated: string): void {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  mod.articles.forEach((article, idx) => {
    if (idx > 0) doc.addPage();
    writeArticleContent(doc, mod.title, article, 18);
  });
  addFooters(doc, lastUpdated);
  const safeName = mod.id.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase();
  doc.save(`dot-hrms-module-${safeName}.pdf`);
}
