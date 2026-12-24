// import { useCallback, useEffect, useMemo, useRef, useState } from "react";
// import { useSearchParams } from "react-router-dom";
// import { Box, Button, Fab, Tooltip, Typography } from "@mui/material";
// import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
// import CloseIcon from "@mui/icons-material/Close";
// import DocHeader from "./components/DocHeader";
// import DocSidebar from "./components/DocSidebar";
// import DocArticleView from "./components/DocArticleView";
// import DocTableOfContents from "./components/DocTableOfContents";
// import { exportArticleToPdf, exportModuleToPdf } from "./components/exportPdf";
// import {
//   DEFAULT_ARTICLE_ID,
//   DOC_LAST_UPDATED,
//   DOC_MODULES,
//   FLAT_DOC_ENTRIES,
//   findDocEntry,
//   searchDocumentation,
// } from "./data";
// import type { DocSearchResult, DocTocSection } from "./types";

// const INITIAL_EXPANDED: Record<string, boolean> = Object.fromEntries(
//   DOC_MODULES.map((mod, idx) => [mod.id, idx < 3]),
// );

export default function Documentation() {
//   const [searchParams, setSearchParams] = useSearchParams();
//   const topRef = useRef<HTMLDivElement | null>(null);

//   const activeArticleId = searchParams.get("article") ?? DEFAULT_ARTICLE_ID;
//   const activeEntry = useMemo(() => findDocEntry(activeArticleId), [activeArticleId]);
//   const { module: activeModule, article: activeArticle } = activeEntry;

//   const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>(() => ({
//     ...INITIAL_EXPANDED,
//     [activeModule.id]: true,
//   }));
//   const [sidebarFilter, setSidebarFilter] = useState("");
//   const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
//   const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

//   const [searchQuery, setSearchQuery] = useState("");
//   const [highlightQuery, setHighlightQuery] = useState("");
//   const [activeSectionId, setActiveSectionId] = useState("overview");
//   const [copiedTarget, setCopiedTarget] = useState<string | null>(null);
//   const [showBackToTop, setShowBackToTop] = useState(false);

//   // Ensure parent module expands whenever active article changes
//   useEffect(() => {
//     setExpandedModules((prev) => (prev[activeModule.id] ? prev : { ...prev, [activeModule.id]: true }));
//   }, [activeModule.id]);

//   // Global search results
//   const searchResults = useMemo(() => searchDocumentation(searchQuery), [searchQuery]);

//   // On-page Table of Contents sections derived from active article
//   const tocSections = useMemo<DocTocSection[]>(() => {
//     const sections: DocTocSection[] = [{ id: "overview", label: "Overview" }];
//     if (activeArticle.features.length > 0) sections.push({ id: "features", label: "Features" });
//     if (activeArticle.steps?.length) sections.push({ id: "how-to-use", label: "Step-by-Step Guide" });
//     if (activeArticle.fields?.length) sections.push({ id: "fields", label: "Field Descriptions" });
//     if (activeArticle.buttons?.length) sections.push({ id: "actions", label: "Buttons & Actions" });
//     if (activeArticle.businessRules?.length) sections.push({ id: "rules", label: "Business Rules" });
//     if (activeArticle.workflow?.length) sections.push({ id: "workflow", label: "Workflow" });
//     if (activeArticle.commonErrors?.length) sections.push({ id: "errors", label: "Common Errors" });
//     if (activeArticle.faqs?.length) sections.push({ id: "faqs", label: "FAQs" });
//     if (activeArticle.relatedIds?.length) sections.push({ id: "related", label: "Related Articles" });
//     return sections;
//   }, [activeArticle]);

//   // Previous / Next linear entries
//   const { previousArticle, nextArticle } = useMemo(() => {
//     const currentIndex = FLAT_DOC_ENTRIES.findIndex((entry) => entry.article.id === activeArticle.id);
//     const prev = currentIndex > 0 ? FLAT_DOC_ENTRIES[currentIndex - 1] : null;
//     const next =
//       currentIndex >= 0 && currentIndex < FLAT_DOC_ENTRIES.length - 1
//         ? FLAT_DOC_ENTRIES[currentIndex + 1]
//         : null;
//     return {
//       previousArticle: prev
//         ? { id: prev.article.id, title: prev.article.title, moduleTitle: prev.module.title }
//         : null,
//       nextArticle: next
//         ? { id: next.article.id, title: next.article.title, moduleTitle: next.module.title }
//         : null,
//     };
//   }, [activeArticle.id]);

//   // Related articles lookup
//   const relatedArticles = useMemo(() => {
//     if (!activeArticle.relatedIds?.length) return [];
//     return activeArticle.relatedIds
//       .map((id) => FLAT_DOC_ENTRIES.find((entry) => entry.article.id === id))
//       .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
//       .map((entry) => ({
//         id: entry.article.id,
//         title: entry.article.title,
//         moduleTitle: entry.module.title,
//       }));
//   }, [activeArticle.relatedIds]);

//   const scrollToSection = useCallback((sectionId: string) => {
//     const el = document.getElementById(sectionId);
//     if (el) {
//       el.scrollIntoView({ behavior: "smooth", block: "start" });
//       setActiveSectionId(sectionId);
//     }
//   }, []);

//   // Scroll to deep-linked section when article/section param changes
//   useEffect(() => {
//     const targetSection = searchParams.get("section");
//     if (targetSection) {
//       const timer = window.setTimeout(() => scrollToSection(targetSection), 120);
//       return () => window.clearTimeout(timer);
//     }
//     setActiveSectionId("overview");
//     topRef.current?.scrollIntoView({ behavior: "auto", block: "start" });
//     return undefined;
//   }, [activeArticle.id, searchParams, scrollToSection]);

//   // Scroll-spy for TOC + back-to-top visibility
//   useEffect(() => {
//     const onScroll = () => {
//       setShowBackToTop(window.scrollY > 360);
//     };
//     window.addEventListener("scroll", onScroll, { passive: true });
//     onScroll();
//     return () => window.removeEventListener("scroll", onScroll);
//   }, []);

//   useEffect(() => {
//     if (typeof IntersectionObserver === "undefined") return undefined;
//     const observer = new IntersectionObserver(
//       (entries) => {
//         const visible = entries
//           .filter((e) => e.isIntersecting)
//           .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
//         if (visible[0]?.target.id) {
//           setActiveSectionId(visible[0].target.id);
//         }
//       },
//       { rootMargin: "-110px 0px -65% 0px", threshold: 0.05 },
//     );

//     tocSections.forEach((sec) => {
//       const el = document.getElementById(sec.id);
//       if (el) observer.observe(el);
//     });

//     return () => observer.disconnect();
//   }, [tocSections, activeArticle.id]);

//   const handleSelectArticle = useCallback(
//     (articleId: string, sectionAnchor?: string) => {
//       const nextParams = new URLSearchParams();
//       nextParams.set("article", articleId);
//       if (sectionAnchor) {
//         nextParams.set("section", sectionAnchor);
//       }
//       setSearchParams(nextParams, { replace: false });
//       setHighlightQuery("");
//     },
//     [setSearchParams],
//   );

//   const handleSelectSearchResult = useCallback(
//     (result: DocSearchResult) => {
//       const nextParams = new URLSearchParams();
//       nextParams.set("article", result.articleId);
//       if (result.sectionAnchor) {
//         nextParams.set("section", result.sectionAnchor);
//       }
//       setSearchParams(nextParams, { replace: false });
//       setHighlightQuery(searchQuery.trim());
//     },
//     [searchQuery, setSearchParams],
//   );

//   const handleToggleModule = useCallback((moduleId: string) => {
//     setExpandedModules((prev) => ({ ...prev, [moduleId]: !prev[moduleId] }));
//   }, []);

//   const handleExpandAll = useCallback(() => {
//     setExpandedModules(Object.fromEntries(DOC_MODULES.map((m) => [m.id, true])));
//   }, []);

//   const handleCollapseAll = useCallback(() => {
//     setExpandedModules(Object.fromEntries(DOC_MODULES.map((m) => [m.id, false])));
//   }, []);

//   const handleCopyLink = useCallback(
//     (sectionId?: string) => {
//       const url = new URL(window.location.href);
//       url.searchParams.set("article", activeArticle.id);
//       if (sectionId) {
//         url.searchParams.set("section", sectionId);
//       } else {
//         url.searchParams.delete("section");
//       }
//       navigator.clipboard?.writeText(url.toString()).catch(() => {});
//       const target = sectionId ?? "article";
//       setCopiedTarget(target);
//       window.setTimeout(() => setCopiedTarget((prev) => (prev === target ? null : prev)), 1800);
//     },
//     [activeArticle.id],
//   );

//   const handlePrint = useCallback(() => {
//     window.print();
//   }, []);

//   const handleExportArticlePdf = useCallback(() => {
//     exportArticleToPdf(activeModule.title, activeArticle, DOC_LAST_UPDATED);
//   }, [activeModule.title, activeArticle]);

//   const handleExportModulePdf = useCallback(() => {
//     exportModuleToPdf(activeModule, DOC_LAST_UPDATED);
//   }, [activeModule]);

//   const handleOpenFaq = useCallback(() => {
//     handleSelectArticle("faq-troubleshooting", "faqs");
//   }, [handleSelectArticle]);

  return (
    <>
    </>
    // <Box
    //   ref={topRef}
    //   className="doc-center-root min-h-[calc(100vh-110px)] rounded-lg overflow-clip"
    //   sx={{
    //     backgroundColor: "var(--bg-secondary)",
    //     color: "var(--text-primary)",
    //     border: "1px solid var(--border-color)",
    //   }}
    // >
    //   {/* Print-only cleanup stylesheet */}
    //   <style>{`
    //     @media print {
    //       header, nav, aside, .MuiDrawer-root, .MuiAppBar-root { display: none !important; }
    //       .doc-center-root { border: none !important; background: #fff !important; color: #000 !important; }
    //       .doc-main-grid { display: block !important; padding: 0 !important; }
    //       .doc-center-root article { max-width: 100% !important; padding-bottom: 0 !important; }
    //       .doc-center-root table { page-break-inside: auto; }
    //       .doc-center-root tr { page-break-inside: avoid; }
    //     }
    //   `}</style>

    //   {/* Top Documentation Header */}
    //   <DocHeader
    //     moduleTitle={activeModule.title}
    //     articleTitle={activeArticle.title}
    //     lastUpdated={DOC_LAST_UPDATED}
    //     searchQuery={searchQuery}
    //     searchResults={searchResults}
    //     onSearchChange={setSearchQuery}
    //     onSelectSearchResult={handleSelectSearchResult}
    //     onPrint={handlePrint}
    //     onExportArticlePdf={handleExportArticlePdf}
    //     onExportModulePdf={handleExportModulePdf}
    //     onOpenFaq={handleOpenFaq}
    //     onOpenSidebar={() => setMobileDrawerOpen(true)}
    //     sidebarCollapsed={sidebarCollapsed}
    //     onExpandSidebar={() => setSidebarCollapsed(false)}
    //   />

    //   {/* 3-Section Body Layout */}
    //   <Box className="doc-main-grid flex items-start gap-0 lg:gap-3">
    //     <DocSidebar
    //       modules={DOC_MODULES}
    //       activeArticleId={activeArticle.id}
    //       expandedModules={expandedModules}
    //       filterText={sidebarFilter}
    //       onFilterChange={setSidebarFilter}
    //       onToggleModule={handleToggleModule}
    //       onExpandAll={handleExpandAll}
    //       onCollapseAll={handleCollapseAll}
    //       onSelectArticle={(id) => handleSelectArticle(id)}
    //       collapsed={sidebarCollapsed}
    //       onToggleCollapse={() => setSidebarCollapsed(true)}
    //       mobileOpen={mobileDrawerOpen}
    //       onMobileClose={() => setMobileDrawerOpen(false)}
    //     />

    //     <Box className={`flex-1 min-w-0 flex items-start gap-4 pt-2 ${sidebarCollapsed ? "px-2" : "px-2"}`}>
    //       <Box className="flex-1 min-w-0">
    //         {highlightQuery && (
    //           <Box
    //             className="mb-3 px-3 py-1.5 rounded-md flex items-center justify-between gap-2 print:hidden"
    //             sx={{
    //               backgroundColor: "rgba(225, 106, 61, 0.1)",
    //               border: "1px solid rgba(225, 106, 61, 0.3)",
    //             }}
    //           >
    //             <Typography className="!text-[12px]" sx={{ color: "var(--text-primary)" }}>
    //               Highlighting matches for <strong>"{highlightQuery}"</strong>
    //             </Typography>
    //             <Button
    //               size="small"
    //               startIcon={<CloseIcon sx={{ fontSize: 14 }} />}
    //               onClick={() => setHighlightQuery("")}
    //               sx={{ fontSize: "11px", color: "var(--color-primary, #e16a3d)", py: 0 }}
    //             >
    //               Clear
    //             </Button>
    //           </Box>
    //         )}

    //         <DocArticleView
    //           moduleTitle={activeModule.title}
    //           article={activeArticle}
    //           lastUpdated={DOC_LAST_UPDATED}
    //           highlightQuery={highlightQuery}
    //           previousArticle={previousArticle}
    //           nextArticle={nextArticle}
    //           relatedArticles={relatedArticles}
    //           onSelectArticle={(id) => handleSelectArticle(id)}
    //           onCopyLink={handleCopyLink}
    //           copiedTarget={copiedTarget}
    //         />
    //       </Box>

    //       <DocTableOfContents
    //         sections={tocSections}
    //         activeSectionId={activeSectionId}
    //         onNavigateSection={scrollToSection}
    //       />
    //     </Box>
    //   </Box>

    //   {/* Back to top floating button */}
    //   {showBackToTop && (
    //     <Tooltip title="Back to top">
    //       <Fab
    //         size="small"
    //         aria-label="Back to top"
    //         className="print:!hidden"
    //         onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
    //         sx={{
    //           position: "fixed",
    //           bottom: 24,
    //           right: 24,
    //           zIndex: 1100,
    //           backgroundColor: "var(--color-primary, #e16a3d)",
    //           color: "#fff",
    //           "&:hover": { backgroundColor: "var(--color-primary-dark, #c95a32)" },
    //         }}
    //       >
    //         <KeyboardArrowUpIcon />
    //       </Fab>
    //     </Tooltip>
    //   )}
    // </Box>
  );
}
