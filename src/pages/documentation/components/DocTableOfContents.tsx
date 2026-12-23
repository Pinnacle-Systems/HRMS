import { Box, Typography } from "@mui/material";
import type { DocTocSection } from "../types";

interface DocTableOfContentsProps {
  sections: DocTocSection[];
  activeSectionId: string;
  onNavigateSection: (sectionId: string) => void;
}

export default function DocTableOfContents({
  sections,
  activeSectionId,
  onNavigateSection,
}: DocTableOfContentsProps) {
  if (sections.length === 0) return null;

  return (
    <Box
      component="nav"
      aria-label="On this page"
      className="hidden xl:block shrink-0 print:hidden sticky top-[128px] self-start pl-3"
      sx={{ width: 210 }}
    >
      <Typography
        component="h2"
        className="!text-[11px] !font-semibold uppercase tracking-wide mb-2"
        sx={{ color: "var(--text-secondary)" }}
      >
        On this page
      </Typography>
      <Box
        component="ul"
        className="space-y-1 m-0 p-0 list-none"
        sx={{ borderLeft: "1px solid var(--border-color)" }}
      >
        {sections.map((section) => {
          const isActive = section.id === activeSectionId;
          return (
            <li key={section.id}>
              <button
                type="button"
                onClick={() => onNavigateSection(section.id)}
                className="w-full text-left pl-3 pr-1 py-1 text-[11.5px] transition-colors cursor-pointer bg-transparent border-0"
                style={{
                  borderLeft: isActive
                    ? "2px solid var(--color-primary, #e16a3d)"
                    : "2px solid transparent",
                  marginLeft: "-1px",
                  color: isActive ? "var(--color-primary, #e16a3d)" : "var(--text-secondary)",
                  fontWeight: isActive ? 600 : 400,
                }}
              >
                {section.label}
              </button>
            </li>
          );
        })}
      </Box>
    </Box>
  );
}
