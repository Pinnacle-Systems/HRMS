import React from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import CheckIcon from "@mui/icons-material/Check";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import OpenInNewOutlinedIcon from "@mui/icons-material/OpenInNewOutlined";
import CheckCircleOutlineOutlinedIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import LinkOutlinedIcon from "@mui/icons-material/LinkOutlined";
import { useNavigate } from "react-router-dom";
import type { DocArticle, DocRole } from "../types";

interface DocArticleViewProps {
  moduleTitle: string;
  article: DocArticle;
  lastUpdated: string;
  highlightQuery: string;
  previousArticle?: { id: string; title: string; moduleTitle: string } | null;
  nextArticle?: { id: string; title: string; moduleTitle: string } | null;
  relatedArticles: Array<{ id: string; title: string; moduleTitle: string }>;
  onSelectArticle: (articleId: string) => void;
  onCopyLink: (sectionId?: string) => void;
  copiedTarget: string | null;
}

const ROLE_CHIP_STYLES: Record<DocRole, { bg: string; color: string }> = {
  ADMIN: { bg: "rgba(220, 38, 38, 0.12)", color: "#dc2626" },
  HR: { bg: "rgba(37, 99, 235, 0.12)", color: "#2563eb" },
  MANAGER: { bg: "rgba(217, 119, 6, 0.14)", color: "#b45309" },
  EMPLOYEE: { bg: "rgba(5, 150, 105, 0.12)", color: "#059669" },
  ESS: { bg: "rgba(5, 150, 105, 0.12)", color: "#059669" },
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function HighlightText({ text, query }: { text: string; query: string }) {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length < 2) return <>{text}</>;
  const regex = new RegExp(`(${escapeRegExp(trimmed)})`, "gi");
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === trimmed.toLowerCase() ? (
          <mark
            key={idx}
            style={{
              backgroundColor: "rgba(225, 106, 61, 0.28)",
              color: "inherit",
              padding: "0 2px",
              borderRadius: "2px",
            }}
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

function SectionHeading({
  id,
  title,
  onCopyLink,
  copiedTarget,
}: {
  id: string;
  title: string;
  onCopyLink: (sectionId: string) => void;
  copiedTarget: string | null;
}) {
  return (
    <Box id={id} className="group flex items-center gap-1.5 scroll-mt-32 mt-6 mb-2.5 pb-1.5" sx={{ borderBottom: "1px solid var(--border-color)" }}>
      <Typography
        component="h2"
        className="!text-[15px] !font-semibold"
        sx={{ color: "var(--text-primary)" }}
      >
        {title}
      </Typography>
      <Tooltip title={copiedTarget === id ? "Link copied" : "Copy link to section"}>
        <IconButton
          size="small"
          onClick={() => onCopyLink(id)}
          className="opacity-60 group-hover:opacity-100 print:!hidden"
          aria-label={`Copy link to ${title}`}
          sx={{ p: 0.35 }}
        >
          {copiedTarget === id ? (
            <CheckIcon sx={{ fontSize: 14, color: "#10b981" }} />
          ) : (
            <LinkOutlinedIcon sx={{ fontSize: 14, color: "var(--text-secondary)" }} />
          )}
        </IconButton>
      </Tooltip>
    </Box>
  );
}

export default function DocArticleView({
  moduleTitle,
  article,
  lastUpdated,
  highlightQuery,
  previousArticle,
  nextArticle,
  relatedArticles,
  onSelectArticle,
  onCopyLink,
  copiedTarget,
}: DocArticleViewProps) {
  const navigate = useNavigate();
  const isNavigableRoute = Boolean(article.route && article.route.startsWith("/") && !article.route.includes(":"));

  return (
    <Box component="article" className="min-w-0 flex-1 pb-12">
      {/* Article header block */}
      <Box
        id="overview"
        className="rounded-lg p-4 sm:p-5 scroll-mt-32"
        sx={{
          backgroundColor: "var(--bg-primary)",
          border: "1px solid var(--border-color)",
        }}
      >
        <Box className="flex flex-wrap items-start justify-between gap-2">
          <Box className="min-w-0">
            <Typography
              component="span"
              className="!text-[12px] !font-semibold "
              sx={{ color: "var(--color-primary, #e16a3d)" }}
            >
              {moduleTitle}
            </Typography>
            <Typography
              component="h1"
              className="!text-[16px] sm:!text-[18px] !font-bold !my-2"
              sx={{ color: "var(--text-primary)" }}
            >
              <HighlightText text={article.title} query={highlightQuery} />
            </Typography>
          </Box>

          <Box className="flex items-center gap-1.5 print:hidden shrink-0">
            <Tooltip title={copiedTarget === "article" ? "Article link copied" : "Copy link to article"}>
              <Button
                size="small"
                variant="outlined"
                startIcon={
                  copiedTarget === "article" ? (
                    <CheckIcon sx={{ fontSize: 15, color: "#10b981" }} />
                  ) : (
                    <ContentCopyOutlinedIcon sx={{ fontSize: 14 }} />
                  )
                }
                onClick={() => onCopyLink()}
                sx={{
                  fontSize: "11px",
                  borderColor: "var(--border-color)",
                  color: "var(--text-primary)",
                  py: 0.35,
                }}
              >
                {copiedTarget === "article" ? "Copied" : "Copy link"}
              </Button>
            </Tooltip>
            {isNavigableRoute && article.route && (
              <Button
                size="small"
                variant="contained"
                endIcon={<OpenInNewOutlinedIcon sx={{ fontSize: 14 }} />}
                onClick={() => navigate(article.route!)}
                sx={{
                  fontSize: "11px",
                  py: 0.4,
                  backgroundColor: "var(--color-primary, #e16a3d)",
                  "&:hover": { backgroundColor: "var(--color-primary-dark, #c95a32)" },
                }}
              >
                Open Screen
              </Button>
            )}
          </Box>
        </Box>

        <Typography className="!text-[13px] mt-2 leading-relaxed" sx={{ color: "var(--text-secondary)" }}>
          <HighlightText text={article.overview} query={highlightQuery} />
        </Typography>

        {/* Compact meta strip */}
        <Box
          className="mt-3.5 pt-3 flex flex-wrap items-center gap-x-5 gap-y-2"
          sx={{ borderTop: "1px solid var(--border-color)" }}
        >
          <Box className="flex items-center gap-1.5 flex-wrap">
            <Typography component="span" className="!text-[12px] !font-medium" sx={{ color: "var(--text-secondary)" }}>
              Roles:
            </Typography>
            {article.roles.map((role) => (
              <Chip
                key={role}
                label={role}
                size="small"
                sx={{
                  height: 20,
                  fontSize: "10.5px",
                  fontWeight: 600,
                  backgroundColor: ROLE_CHIP_STYLES[role].bg,
                  color: ROLE_CHIP_STYLES[role].color,
                }}
              />
            ))}
          </Box>

          {article.route && (
            <Box className="flex items-center gap-1">
              <Typography component="span" className="!text-[12px] !font-medium" sx={{ color: "var(--text-secondary)" }}>
                Route:
              </Typography>
              <code
                className="text-[12px] px-1.5 py-0.5 rounded"
                style={{ backgroundColor: "var(--head)", color: "var(--text-primary)" }}
              >
                {article.route}
              </code>
            </Box>
          )}

          <Typography component="span" className="!text-[12px] ml-auto" sx={{ color: "var(--text-secondary)" }}>
            Last updated: {article.lastUpdated ?? lastUpdated}
          </Typography>
        </Box>

        {article.permissions?.length ? (
          <Box className="mt-2 flex items-center gap-1.5 flex-wrap">
            <Typography component="span" className="!text-[12px] !font-medium" sx={{ color: "var(--text-secondary)" }}>
              Permissions:
            </Typography>
            {article.permissions.map((perm) => (
              <code
                key={perm}
                className="text-[10.5px] px-1.5 py-0.5 rounded"
                style={{ backgroundColor: "var(--head)", color: "var(--text-primary)" }}
              >
                {perm}
              </code>
            ))}
          </Box>
        ) : null}
      </Box>

      {/* Purpose */}
      <Box className="mt-4 rounded-lg px-4 py-3" sx={{ backgroundColor: "var(--bg-primary)", border: "1px solid var(--border-color)" }}>
        <Typography component="h3" className="!text-[12px] !font-semibold  mb-1" sx={{ color: "var(--text-secondary)" }}>
          Purpose
        </Typography>
        <Typography className="!text-[13px] leading-relaxed" sx={{ color: "var(--text-primary)" }}>
          <HighlightText text={article.purpose} query={highlightQuery} />
        </Typography>
      </Box>

      {/* Callouts */}
      {article.callouts?.length ? (
        <Box className="mt-3 space-y-2">
          {article.callouts.map((callout, idx) => (
            <Alert
              key={idx}
              severity={callout.severity === "tip" ? "info" : callout.severity}
              sx={{
                fontSize: "12.5px",
                py: 0.75,
                "& .MuiAlert-message": { width: "100%" },
              }}
            >
              <strong className="block mb-0.5">{callout.title}</strong>
              <HighlightText text={callout.message} query={highlightQuery} />
            </Alert>
          ))}
        </Box>
      ) : null}

      {/* Features */}
      {article.features.length > 0 && (
        <Box>
          <SectionHeading id="features" title="Features & Capabilities" onCopyLink={onCopyLink} copiedTarget={copiedTarget} />
          <Box
            className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg p-3.5"
            sx={{ backgroundColor: "var(--bg-primary)", border: "1px solid var(--border-color)" }}
          >
            {article.features.map((feature, idx) => (
              <Box key={idx} className="flex items-start gap-2">
                <CheckCircleOutlineOutlinedIcon
                  sx={{ fontSize: 16, mt: "2px", flexShrink: 0, color: "var(--color-primary, #e16a3d)" }}
                />
                <Typography className="!text-[12.5px] leading-snug" sx={{ color: "var(--text-primary)" }}>
                  <HighlightText text={feature} query={highlightQuery} />
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* Step-by-step instructions */}
      {article.steps?.length ? (
        <Box>
          <SectionHeading id="how-to-use" title="Step-by-Step Guide" onCopyLink={onCopyLink} copiedTarget={copiedTarget} />
          <Box className="space-y-2">
            {article.steps.map((step, idx) => (
              <Box
                key={idx}
                className="flex items-start gap-3 rounded-lg px-3.5 py-2.5"
                sx={{ backgroundColor: "var(--bg-primary)", border: "1px solid var(--border-color)" }}
              >
                <Box
                  className="shrink-0 flex items-center justify-center rounded-full text-[12px] font-bold"
                  sx={{
                    width: 24,
                    height: 24,
                    backgroundColor: "var(--color-primary, #e16a3d)",
                    color: "#ffffff",
                  }}
                >
                  {idx + 1}
                </Box>
                <Box className="min-w-0">
                  <Typography className="!text-[13px] !font-semibold" sx={{ color: "var(--text-primary)" }}>
                    <HighlightText text={step.title} query={highlightQuery} />
                  </Typography>
                  <Typography className="!text-[12.5px] mt-0.5 leading-relaxed" sx={{ color: "var(--text-secondary)" }}>
                    <HighlightText text={step.detail} query={highlightQuery} />
                  </Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      ) : null}

      {/* Field Descriptions Table */}
      {article.fields?.length ? (
        <Box>
          <SectionHeading id="fields" title="Field Descriptions" onCopyLink={onCopyLink} copiedTarget={copiedTarget} />
          <TableContainer
            className="rounded-lg"
            sx={{ backgroundColor: "var(--bg-primary)", border: "1px solid var(--border-color)" }}
          >
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontSize: "12px", fontWeight: 600 }}>Field</TableCell>
                  <TableCell sx={{ fontSize: "12px", fontWeight: 600 }}>Type</TableCell>
                  <TableCell sx={{ fontSize: "12px", fontWeight: 600 }}>Required</TableCell>
                  <TableCell sx={{ fontSize: "12px", fontWeight: 600 }}>Description</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {article.fields.map((field, idx) => (
                  <TableRow key={idx} sx={{ borderTop: "1px solid var(--border-color)" }}>
                    <TableCell sx={{ fontSize: "12px", fontWeight: 600, color: "var(--text-primary) !important", py: "8px !important", whiteSpace: "normal !important" }}>
                      <HighlightText text={field.name} query={highlightQuery} />
                    </TableCell>
                    <TableCell sx={{ fontSize: "11.5px", py: "8px !important" }}>
                      <code className="px-1.5 py-0.5 rounded text-[12px]" style={{ backgroundColor: "var(--head)" }}>
                        {field.type}
                      </code>
                    </TableCell>
                    <TableCell sx={{ fontSize: "11.5px", py: "8px !important" }}>
                      {field.required ? (
                        <Chip label="Yes" size="small" sx={{ height: 18, fontSize: "10px", backgroundColor: "rgba(220,38,38,0.12)", color: "#dc2626" }} />
                      ) : (
                        <Typography component="span" className="!text-[12px]" sx={{ color: "var(--text-secondary)" }}>Optional</Typography>
                      )}
                    </TableCell>
                    <TableCell sx={{ fontSize: "12px", py: "8px !important", whiteSpace: "normal !important" }}>
                      <HighlightText text={field.description} query={highlightQuery} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      ) : null}

      {/* Buttons & Actions Table */}
      {article.buttons?.length ? (
        <Box>
          <SectionHeading id="actions" title="Buttons & Actions" onCopyLink={onCopyLink} copiedTarget={copiedTarget} />
          <TableContainer
            className="rounded-lg"
            sx={{ backgroundColor: "var(--bg-primary)", border: "1px solid var(--border-color)" }}
          >
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontSize: "12px", fontWeight: 600, width: "28%" }}>Button / Action</TableCell>
                  <TableCell sx={{ fontSize: "12px", fontWeight: 600 }}>Behavior</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {article.buttons.map((btn, idx) => (
                  <TableRow key={idx} sx={{ borderTop: "1px solid var(--border-color)" }}>
                    <TableCell sx={{ fontSize: "12px", fontWeight: 600, color: "var(--text-primary) !important", py: "8px !important", whiteSpace: "normal !important" }}>
                      <HighlightText text={btn.label} query={highlightQuery} />
                    </TableCell>
                    <TableCell sx={{ fontSize: "12px", py: "8px !important", whiteSpace: "normal !important" }}>
                      <HighlightText text={btn.action} query={highlightQuery} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      ) : null}

      {/* Business Rules */}
      {article.businessRules?.length ? (
        <Box>
          <SectionHeading id="rules" title="Business Rules & Validations" onCopyLink={onCopyLink} copiedTarget={copiedTarget} />
          <Box
            component="ul"
            className="rounded-lg p-3.5 pl-8 m-0 space-y-1.5 list-disc"
            sx={{ backgroundColor: "var(--bg-primary)", border: "1px solid var(--border-color)", color: "var(--text-primary)" }}
          >
            {article.businessRules.map((rule, idx) => (
              <li key={idx} className="text-[12.5px] leading-relaxed">
                <HighlightText text={rule} query={highlightQuery} />
              </li>
            ))}
          </Box>
        </Box>
      ) : null}

      {/* Workflow */}
      {article.workflow?.length ? (
        <Box>
          <SectionHeading id="workflow" title="Workflow" onCopyLink={onCopyLink} copiedTarget={copiedTarget} />
          <Box className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {article.workflow.map((stage, idx) => (
              <Box
                key={idx}
                className="rounded-lg p-3"
                sx={{ backgroundColor: "var(--bg-primary)", border: "1px solid var(--border-color)" }}
              >
                <Box className="flex items-center justify-between gap-2 mb-1">
                  <Typography className="!text-[12px] !font-semibold" sx={{ color: "var(--color-primary, #e16a3d)" }}>
                    {idx + 1}. {stage.stage}
                  </Typography>
                  <Chip label={stage.actor} size="small" sx={{ height: 18, fontSize: "10px", backgroundColor: "var(--head)", color: "var(--text-primary)" }} />
                </Box>
                <Typography className="!text-[12px] leading-relaxed" sx={{ color: "var(--text-secondary)" }}>
                  <HighlightText text={stage.description} query={highlightQuery} />
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      ) : null}

      {/* Common Errors */}
      {article.commonErrors?.length ? (
        <Box>
          <SectionHeading id="errors" title="Common Errors & Solutions" onCopyLink={onCopyLink} copiedTarget={copiedTarget} />
          <TableContainer
            className="rounded-lg"
            sx={{ backgroundColor: "var(--bg-primary)", border: "1px solid var(--border-color)" }}
          >
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontSize: "12px", fontWeight: 600 }}>Error / Symptom</TableCell>
                  <TableCell sx={{ fontSize: "12px", fontWeight: 600 }}>Likely Cause</TableCell>
                  <TableCell sx={{ fontSize: "12px", fontWeight: 600 }}>Recommended Solution</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {article.commonErrors.map((err, idx) => (
                  <TableRow key={idx} sx={{ borderTop: "1px solid var(--border-color)" }}>
                    <TableCell sx={{ fontSize: "12px", fontWeight: 600, color: "#dc2626 !important", py: "8px !important", whiteSpace: "normal !important" }}>
                      <HighlightText text={err.error} query={highlightQuery} />
                    </TableCell>
                    <TableCell sx={{ fontSize: "12px", py: "8px !important", whiteSpace: "normal !important" }}>
                      <HighlightText text={err.cause} query={highlightQuery} />
                    </TableCell>
                    <TableCell sx={{ fontSize: "12px", py: "8px !important", whiteSpace: "normal !important" }}>
                      <HighlightText text={err.solution} query={highlightQuery} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      ) : null}

      {/* FAQs */}
      {article.faqs?.length ? (
        <Box>
          <SectionHeading id="faqs" title="Frequently Asked Questions" onCopyLink={onCopyLink} copiedTarget={copiedTarget} />
          <Box className="space-y-1.5">
            {article.faqs.map((faq, idx) => (
              <Accordion
                key={idx}
                disableGutters
                elevation={0}
                sx={{
                  backgroundColor: "var(--bg-primary)",
                  color: "var(--text-primary)",
                  border: "1px solid var(--border-color)",
                  borderRadius: "8px !important",
                  "&:before": { display: "none" },
                }}
              >
                <AccordionSummary expandIcon={<ExpandMoreIcon sx={{ color: "var(--text-secondary)" }} />}>
                  <Typography className="!text-[12.5px] !font-semibold" sx={{ color: "var(--text-primary)" }}>
                    <HighlightText text={faq.question} query={highlightQuery} />
                  </Typography>
                </AccordionSummary>
                <AccordionDetails sx={{ pt: 0, pb: 1.5 }}>
                  <Typography className="!text-[12.5px] leading-relaxed" sx={{ color: "var(--text-secondary)" }}>
                    <HighlightText text={faq.answer} query={highlightQuery} />
                  </Typography>
                </AccordionDetails>
              </Accordion>
            ))}
          </Box>
        </Box>
      ) : null}

      {/* Related articles */}
      {relatedArticles.length > 0 && (
        <Box className="print:hidden">
          <SectionHeading id="related" title="Related Articles" onCopyLink={onCopyLink} copiedTarget={copiedTarget} />
          <Box className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {relatedArticles.map((rel) => (
              <Box
                key={rel.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectArticle(rel.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectArticle(rel.id);
                  }
                }}
                className="rounded-lg px-3 py-2.5 cursor-pointer transition-colors"
                sx={{
                  backgroundColor: "var(--bg-primary)",
                  border: "1px solid var(--border-color)",
                  "&:hover": { borderColor: "var(--color-primary, #e16a3d)" },
                }}
              >
                <Typography className="!text-[10.5px]" sx={{ color: "var(--text-secondary)" }}>
                  {rel.moduleTitle}
                </Typography>
                <Typography className="!text-[12.5px] !font-semibold mt-0.5" sx={{ color: "var(--color-primary, #e16a3d)" }}>
                  {rel.title}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* Prev / Next Navigation */}
      <Divider className="print:hidden" sx={{ my: 4, borderColor: "var(--border-color)" }} />
      <Box className="flex flex-col sm:flex-row justify-between gap-2.5 print:hidden">
        {previousArticle ? (
          <Button
            variant="outlined"
            startIcon={<ArrowBackIcon />}
            onClick={() => onSelectArticle(previousArticle.id)}
            sx={{
              justifyContent: "flex-start",
              textAlign: "left",
              py: 1.2,
              px: 2,
              flex: 1,
              maxWidth: { sm: "48%" },
              borderColor: "var(--border-color)",
              color: "var(--text-primary)",
              "&:hover": { borderColor: "var(--color-primary, #e16a3d)" },
            }}
          >
            <Box className="min-w-0">
              <Typography className="!text-[10px] " sx={{ color: "var(--text-secondary)" }}>
                Previous · {previousArticle.moduleTitle}
              </Typography>
              <Typography className="!text-[12.5px] !font-semibold truncate" sx={{ color: "var(--text-primary)" }}>
                {previousArticle.title}
              </Typography>
            </Box>
          </Button>
        ) : (
          <Box />
        )}

        {nextArticle ? (
          <Button
            variant="outlined"
            endIcon={<ArrowForwardIcon />}
            onClick={() => onSelectArticle(nextArticle.id)}
            sx={{
              justifyContent: "flex-end",
              textAlign: "right",
              py: 1.2,
              px: 2,
              flex: 1,
              maxWidth: { sm: "48%" },
              borderColor: "var(--border-color)",
              color: "var(--text-primary)",
              "&:hover": { borderColor: "var(--color-primary, #e16a3d)" },
            }}
          >
            <Box className="min-w-0">
              <Typography className="!text-[10px] " sx={{ color: "var(--text-secondary)" }}>
                Next · {nextArticle.moduleTitle}
              </Typography>
              <Typography className="!text-[12.5px] !font-semibold truncate" sx={{ color: "var(--text-primary)" }}>
                {nextArticle.title}
              </Typography>
            </Box>
          </Button>
        ) : null}
      </Box>
    </Box>
  );
}
