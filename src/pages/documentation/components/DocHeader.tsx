import React, { useEffect, useRef, useState } from "react";
import {
  Box,
  Breadcrumbs,
  Button,
  ClickAwayListener,
  IconButton,
  InputAdornment,
  Link,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Popper,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import PrintOutlinedIcon from "@mui/icons-material/PrintOutlined";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import HelpOutlineOutlinedIcon from "@mui/icons-material/HelpOutlineOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import type { DocSearchResult } from "../types";

interface DocHeaderProps {
  moduleTitle: string;
  articleTitle: string;
  lastUpdated: string;
  searchQuery: string;
  searchResults: DocSearchResult[];
  onSearchChange: (query: string) => void;
  onSelectSearchResult: (result: DocSearchResult) => void;
  onPrint: () => void;
  onExportArticlePdf: () => void;
  onExportModulePdf: () => void;
  onOpenFaq: () => void;
  onOpenSidebar: () => void;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
}

export default function DocHeader({
  moduleTitle,
  articleTitle,
  lastUpdated,
  searchQuery,
  searchResults,
  onSearchChange,
  onSelectSearchResult,
  onPrint,
  onExportArticlePdf,
  onExportModulePdf,
  onOpenFaq,
  onOpenSidebar,
  sidebarCollapsed,
  onExpandSidebar,
}: DocHeaderProps) {
  const [searchAnchorEl, setSearchAnchorEl] = useState<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [pdfAnchor, setPdfAnchor] = useState<HTMLElement | null>(null);

  // Slash shortcut focuses documentation search when not typing in an input
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === "Escape" && searchFocused) {
        setSearchFocused(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [searchFocused]);

  const showResults = searchFocused && searchQuery.trim().length >= 2;

  return (
    <Box
      component="header"
      className="print:hidden sticky top-0 z-20 px-2 sm:px-4 py-2"
      sx={{
        backgroundColor: "#10154a",
        borderBottom: "1px solid gray",
      }}
    >
      <Box className="flex flex-wrap items-center justify-between gap-2">
        <Box className="flex items-center gap-2 min-w-0">
          <IconButton
            size="small"
            onClick={onOpenSidebar}
            className="lg:!hidden"
            aria-label="Open documentation menu"
          >
            <MenuIcon fontSize="small" className="!text-white" />
          </IconButton>

          {sidebarCollapsed && (
            <Tooltip title="Show navigation sidebar">
              <IconButton
                size="small"
                onClick={onExpandSidebar}
                className="!hidden lg:!inline-flex"
                aria-label="Show documentation sidebar"
              >
                <MenuIcon fontSize="small" className="!text-white" />
              </IconButton>
            </Tooltip>
          )}

          <Box
            className="flex items-center justify-center rounded-md shrink-0"
            sx={{
              width: 30,
              height: 30,
              backgroundColor: "rgba(225, 106, 61, 0.12)",
              color: "var(--color-primary, #e16a3d)",
            }}
          >
            <MenuBookOutlinedIcon sx={{ fontSize: 18 }} />
          </Box>

          <Box className="min-w-0">
            <Box className="flex items-center gap-2">
              <Typography
                component="h1"
                className="!text-[14px] !font-semibold text-white"

              >
                HRMS Help Center
              </Typography>
              <Typography
                component="span"
                className="hidden sm:inline-block !text-[10.5px] px-1.5 py-0.5 rounded"
                sx={{
                  // backgroundColor: "var(--head)",
                  color: "orange",
                }}
              >
                Updated {lastUpdated}
              </Typography>
            </Box>
            <Breadcrumbs
              separator={<ChevronRightIcon className="text-white" />}
              aria-label="documentation breadcrumb"
              sx={{ "& .MuiBreadcrumbs-ol": { flexWrap: "nowrap" } }}
            >
              <Link
                component="span"
                underline="none"
                className="!text-[11px] whitespace-nowrap !text-gray-100"

              >
                Docs
              </Link>
              <Typography
                className="!text-[11px] truncate max-w-[140px] sm:max-w-[200px] text-white"

              >
                {moduleTitle}
              </Typography>
              <Typography
                className="!text-[11px] !font-medium truncate max-w-[150px] sm:max-w-[260px]"
                sx={{ color: "var(--color-primary, #e16a3d)" }}
              >
                {articleTitle}
              </Typography>
            </Breadcrumbs>
          </Box>
        </Box>

        {/* Right: search + action buttons */}
        <Box className="flex items-center gap-1.5 w-full sm:w-auto">
          <ClickAwayListener onClickAway={() => setSearchFocused(false)}>
            <Box ref={setSearchAnchorEl} className="relative flex-1 sm:flex-none sm:w-[260px] md:w-[300px]">
              <TextField
                inputRef={inputRef}
                size="small"
                fullWidth
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search docs, fields, rules... (/)"
                sx={{
                  "& .MuiOutlinedInput-root": {
                    height: 32,
                    minHeight: 32,
                    background: "transparent",
                    color: "white",
                    "& .MuiOutlinedInput-notchedOutline": {
                      border: "1px solid gray !important"
                    },
                  },
                  "& .MuiOutlinedInput-input": {
                    color: "white",
                    "&::placeholder": {
                      color: "#ffffff8f",
                      opacity: 1,
                    },
                  },
                }}
                slotProps={{
                  input: {
                    endAdornment: searchQuery ? (
                      <InputAdornment position="end">
                        <IconButton
                          size="small"
                          onClick={() => onSearchChange("")}
                          aria-label="Clear search"
                          sx={{ p: 1 }}
                        >
                          <CloseOutlinedIcon className="!w-4 !text-error" />
                        </IconButton>
                      </InputAdornment>
                    ) : undefined,
                  },
                }}
              />

              <Popper
                open={showResults && Boolean(searchAnchorEl)}
                anchorEl={searchAnchorEl}
                placement="bottom-end"
                style={{ zIndex: 1400, width: Math.max(searchAnchorEl?.clientWidth ?? 320, 320) }}
              >
                <Paper
                  elevation={4}
                  sx={{
                    mt: 0.5,
                    maxHeight: 380,
                    overflowY: "auto",
                    backgroundColor: "var(--bg-primary)",
                    color: "var(--text-primary)",
                    border: "1px solid var(--border-color)",
                  }}
                >
                  <Box
                    className="px-3 py-1.5 flex items-center justify-between"
                    sx={{ borderBottom: "1px solid var(--border-color)", backgroundColor: "var(--head)" }}
                  >
                    <Typography className="!text-[11px] !font-medium" sx={{ color: "var(--text-secondary)" }}>
                      {searchResults.length} match{searchResults.length === 1 ? "" : "es"}
                    </Typography>
                    <Typography className="!text-[10px]" sx={{ color: "var(--text-secondary)" }}>
                      ESC to close
                    </Typography>
                  </Box>

                  {searchResults.length === 0 ? (
                    <Box className="p-4 text-center">
                      <Typography className="!text-[12px]" sx={{ color: "var(--text-secondary)" }}>
                        No documentation matches "{searchQuery}".
                      </Typography>
                    </Box>
                  ) : (
                    searchResults.slice(0, 20).map((result, idx) => (
                      <Box
                        key={`${result.articleId}-${result.matchedIn}-${idx}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          onSelectSearchResult(result);
                          setSearchFocused(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelectSearchResult(result);
                            setSearchFocused(false);
                          }
                        }}
                        className="px-3 py-2 cursor-pointer transition-colors"
                        sx={{
                          borderBottom: "1px solid var(--border-color)",
                          "&:hover": { backgroundColor: "var(--head)" },
                        }}
                      >
                        <Box className="flex items-center justify-between gap-2">
                          <Typography className="!text-[12px] !font-semibold truncate" sx={{ color: "var(--text-primary)" }}>
                            {result.articleTitle}
                          </Typography>
                          <Typography
                            className="!text-[10px] shrink-0 px-1.5 py-0.5 rounded"
                            sx={{
                              backgroundColor: "rgba(225, 106, 61, 0.12)",
                              color: "var(--color-primary, #e16a3d)",
                            }}
                          >
                            {result.matchedIn}
                          </Typography>
                        </Box>
                        <Typography className="!text-[10.5px]" sx={{ color: "var(--text-secondary)" }}>
                          {result.moduleTitle}
                        </Typography>
                        <Typography
                          className="!text-[11px] mt-0.5 line-clamp-2"
                          sx={{ color: "var(--text-secondary)" }}
                        >
                          {result.snippet}
                        </Typography>
                      </Box>
                    ))
                  )}
                </Paper>
              </Popper>
            </Box>
          </ClickAwayListener>

          <Tooltip title="Print current guide">
            <IconButton
              size="small"
              onClick={onPrint}
              aria-label="Print documentation"
              sx={{ border: "1px solid gray", borderRadius: "6px" }}
            >
              <PrintOutlinedIcon className="!w-4 text-blue-500" />
            </IconButton>
          </Tooltip>

          <Tooltip title="Download PDF">
            <Button
              size="small"
              variant="outlined"
              startIcon={<PictureAsPdfOutlinedIcon className="!w-4 !text-error" />}
              onClick={(e) => setPdfAnchor(e.currentTarget)}
              sx={{
                minWidth: 0,
                px: 1.2,
                py: 0.45,
                borderColor: "gray",
                color: "white",
                "&:hover": { borderColor: "var(--color-primary, #e16a3d)" },
              }}
            >
              <span className="hidden md:inline">PDF</span>
            </Button>
          </Tooltip>
          <Menu
            anchorEl={pdfAnchor}
            open={Boolean(pdfAnchor)}
            onClose={() => setPdfAnchor(null)}
            slotProps={{ paper: { sx: { minWidth: 210 } } }}
          >
            <MenuItem
              onClick={() => {
                setPdfAnchor(null);
                onExportArticlePdf();
              }}
            >
              <ListItemIcon>
                <DescriptionOutlinedIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText primary="Current article (PDF)" />
            </MenuItem>
            <MenuItem
              onClick={() => {
                setPdfAnchor(null);
                onExportModulePdf();
              }}
            >
              <ListItemIcon>
                <FolderOutlinedIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText primary="Entire module (PDF)" />
            </MenuItem>
          </Menu>

          <Tooltip title="Troubleshooting & FAQs">
            <IconButton
              size="small"
              onClick={onOpenFaq}
              aria-label="Open FAQ"
              sx={{
                border: "1px solid gray",
                borderRadius: "6px",
                color: "var(--color-primary, #e16a3d)",
              }}
            >
              <HelpOutlineOutlinedIcon sx={{ fontSize: 17 }} />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
    </Box>
  );
}
