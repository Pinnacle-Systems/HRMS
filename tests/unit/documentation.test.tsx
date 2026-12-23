import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi, beforeEach } from "vitest";
import Documentation from "../../src/pages/documentation/documentation";
import {
  DOC_MODULES,
  FLAT_DOC_ENTRIES,
  searchDocumentation,
} from "../../src/pages/documentation/data";

vi.mock("../../src/pages/documentation/components/exportPdf", () => ({
  exportArticleToPdf: vi.fn(),
  exportModuleToPdf: vi.fn(),
}));

describe("dot.HRMS Documentation Module", () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    window.scrollTo = vi.fn();
  });

  it("maintains valid module ordering, unique article IDs, and valid cross-links", () => {
    const orders = DOC_MODULES.map((m) => m.order);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
    expect(new Set(orders).size).toBe(DOC_MODULES.length);

    const ids = FLAT_DOC_ENTRIES.map((e) => e.article.id);
    const idSet = new Set(ids);
    expect(idSet.size).toBe(ids.length);

    for (const { module: mod, article } of FLAT_DOC_ENTRIES) {
      expect(article.moduleId).toBe(mod.id);
      expect(article.overview.length).toBeGreaterThan(20);
      expect(article.purpose.length).toBeGreaterThan(10);
      for (const relId of article.relatedIds ?? []) {
        expect(idSet.has(relId)).toBe(true);
      }
    }
  });

  it("indexes and returns matches across titles, fields, rules, errors, and FAQs", () => {
    const biometric = searchDocumentation("4370");
    expect(biometric.some((r) => r.articleId === "att-biometric")).toBe(true);

    const gatePass = searchDocumentation("gatePassEnabled");
    expect(gatePass.some((r) => r.articleId === "lv-permission")).toBe(true);

    const encashment = searchDocumentation("encashment");
    expect(encashment.some((r) => r.articleId === "pay-adjustments")).toBe(true);

    const short = searchDocumentation("a");
    expect(short).toEqual([]);
  });

  it("renders default article, navigates via sidebar, and jumps via global search", async () => {
    render(
      <MemoryRouter initialEntries={["/documentation"]}>
        <Documentation />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "dot.HRMS Help Center" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Introduction to dot.HRMS" })).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/Search docs, fields, rules/i);
    fireEvent.focus(searchInput);
    fireEvent.change(searchInput, { target: { value: "Razorpay" } });

    const match = await screen.findByText("Subscription & Billing");
    fireEvent.click(match);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Subscription & Billing" })).toBeInTheDocument();
    });
    expect(screen.getByText(/Highlighting matches for/i)).toBeInTheDocument();
  }, 15000);

  it("supports FAQ shortcut and expand/collapse all", () => {
    render(
      <MemoryRouter initialEntries={["/documentation"]}>
        <Documentation />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Open FAQ/i }));
    expect(
      screen.getByRole("heading", { name: "Common Issues, API Errors & Frequently Asked Questions" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Collapse all/i }));
    fireEvent.click(screen.getByRole("button", { name: /Expand all/i }));
    expect(screen.getByText(/18\. Troubleshooting & FAQs/i)).toBeInTheDocument();
  }, 15000);
});
