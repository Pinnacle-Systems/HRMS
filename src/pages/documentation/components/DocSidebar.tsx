import React from "react";
import {
  Box,
  Button,
  Collapse,
  Drawer,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import UnfoldMoreIcon from "@mui/icons-material/UnfoldMore";
import UnfoldLessIcon from "@mui/icons-material/UnfoldLess";
import RocketLaunchOutlinedIcon from "@mui/icons-material/RocketLaunchOutlined";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import BusinessOutlinedIcon from "@mui/icons-material/BusinessOutlined";
import ScheduleOutlinedIcon from "@mui/icons-material/ScheduleOutlined";
import EventNoteOutlinedIcon from "@mui/icons-material/EventNoteOutlined";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import PolicyOutlinedIcon from "@mui/icons-material/PolicyOutlined";
import HubOutlinedIcon from "@mui/icons-material/HubOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import HowToRegOutlinedIcon from "@mui/icons-material/HowToRegOutlined";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import SupportAgentOutlinedIcon from "@mui/icons-material/SupportAgentOutlined";
import HelpOutlineOutlinedIcon from "@mui/icons-material/HelpOutlineOutlined";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import type { DocIconKey, DocModule } from "../types";

export const DOC_SIDEBAR_WIDTH = 264;

const MODULE_ICONS: Record<DocIconKey, React.ReactElement> = {
  rocket: <RocketLaunchOutlinedIcon fontSize="small" />,
  dashboard: <DashboardOutlinedIcon fontSize="small" />,
  people: <PeopleAltOutlinedIcon fontSize="small" />,
  business: <BusinessOutlinedIcon fontSize="small" />,
  schedule: <ScheduleOutlinedIcon fontSize="small" />,
  event: <EventNoteOutlinedIcon fontSize="small" />,
  payments: <PaymentsOutlinedIcon fontSize="small" />,
  verified: <VerifiedOutlinedIcon fontSize="small" />,
  policy: <PolicyOutlinedIcon fontSize="small" />,
  workflow: <HubOutlinedIcon fontSize="small" />,
  person: <PersonOutlineOutlinedIcon fontSize="small" />,
  security: <AdminPanelSettingsOutlinedIcon fontSize="small" />,
  settings: <SettingsOutlinedIcon fontSize="small" />,
  onboarding: <HowToRegOutlinedIcon fontSize="small" />,
  analytics: <AssessmentOutlinedIcon fontSize="small" />,
  history: <HistoryOutlinedIcon fontSize="small" />,
  support: <SupportAgentOutlinedIcon fontSize="small" />,
  help: <HelpOutlineOutlinedIcon fontSize="small" />,
};

interface DocSidebarProps {
  modules: DocModule[];
  activeArticleId: string;
  expandedModules: Record<string, boolean>;
  filterText: string;
  onFilterChange: (value: string) => void;
  onToggleModule: (moduleId: string) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onSelectArticle: (articleId: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

function SidebarContent({
  modules,
  activeArticleId,
  expandedModules,
  filterText,
  onFilterChange,
  onToggleModule,
  onExpandAll,
  onCollapseAll,
  onSelectArticle,
  onToggleCollapse,
  isMobile,
}: Omit<DocSidebarProps, "collapsed" | "mobileOpen" | "onMobileClose"> & { isMobile?: boolean }) {
  const normalizedFilter = filterText.trim().toLowerCase();

  const visibleModules = modules
    .map((mod) => {
      if (!normalizedFilter) return mod;
      const modMatches = mod.title.toLowerCase().includes(normalizedFilter);
      const matchingArticles = mod.articles.filter(
        (article) =>
          article.title.toLowerCase().includes(normalizedFilter) ||
          article.summary.toLowerCase().includes(normalizedFilter) ||
          (article.route?.toLowerCase().includes(normalizedFilter) ?? false),
      );
      if (modMatches) return mod;
      if (matchingArticles.length > 0) return { ...mod, articles: matchingArticles };
      return null;
    })
    .filter((mod): mod is DocModule => mod !== null);

  return (
    <Box
      className="flex flex-col h-full select-none"
      sx={{
        backgroundColor: "#10154a",
        color: "var(--text-primary)",
        // borderRight: "1px solid var(--border-color)",
      }}
    >
      {/* Sidebar top controls */}
      <Box
        className="px-3 pt-3 pb-2 shrink-0 !border-b !border-gray-600"
      >
        <Box className="flex items-center justify-between gap-1 mb-2">
          <Typography
            component="span"
            className="!text-[12px] !font-semibold text-white"
          >
            Contents ({modules.length})
          </Typography>
          <Box className="flex items-center gap-0.5">
            <Tooltip title="Expand all modules">
              <IconButton size="small" onClick={onExpandAll} aria-label="Expand all">
                <UnfoldMoreIcon className="text-white !w-4" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Collapse all modules">
              <IconButton size="small" onClick={onCollapseAll} aria-label="Collapse all">
                <UnfoldLessIcon className="text-white !w-4" />
              </IconButton>
            </Tooltip>
            {!isMobile && (
              <Tooltip title="Collapse sidebar">
                <IconButton size="small" onClick={onToggleCollapse} aria-label="Collapse sidebar" className="!bg-gray-100/20">
                  <ChevronLeftIcon className="!w-4 text-white" />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        </Box>

        <TextField
          size="small"
          fullWidth
          value={filterText}
          onChange={(e) => onFilterChange(e.target.value)}
          placeholder="Filter modules..."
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
              // startAdornment: (
              //   <InputAdornment position="start">
              //     <SearchOutlinedIcon sx={{ fontSize: 15, color: "var(--text-secondary)" }} />
              //   </InputAdornment>
              // ),
              endAdornment: filterText ? (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    onClick={() => onFilterChange("")}
                    aria-label="Clear filter"
                    sx={{ p: 0.25 }}
                  >
                    <CloseOutlinedIcon sx={{ fontSize: 14 }} />
                  </IconButton>
                </InputAdornment>
              ) : undefined,
            },
          }}
        />
      </Box>

      {/* Module list */}
      <Box className="flex-1 overflow-y-auto px-1.5 py-2">
        {visibleModules.length === 0 ? (
          <Box className="px-3 py-6 text-center">
            <Typography className="!text-[12px] text-white">
              No modules match "{filterText}".
            </Typography>
            <Button size="small" onClick={() => onFilterChange("")} sx={{ mt: 1, color: "var(--color-primary)" }}>
              Clear filter
            </Button>
          </Box>
        ) : (
          <List dense disablePadding className="space-y-0.5 !border-n">
            {visibleModules.map((mod) => {
              const hasActiveArticle = mod.articles.some((a) => a.id === activeArticleId);
              const isOpen = Boolean(normalizedFilter) || Boolean(expandedModules[mod.id]);

              return (
                <Box key={mod.id}>
                  <ListItemButton
                    onClick={() => onToggleModule(mod.id)}
                    sx={{
                      borderRadius: "6px",
                      py: 0.6,
                      px: 1,
                      minHeight: 32,
                      backgroundColor: hasActiveArticle ? "rgba(225, 106, 61, 0.08)" : "transparent",
                      "&:hover": {
                        backgroundColor: hasActiveArticle ? "" : "var(--color-primary)",
                      },
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: 26,
                        color: hasActiveArticle ? "var(--color-primary, #e16a3d)" : "white",
                        "& svg": { fontSize: 16 },
                      }}
                    >
                      {MODULE_ICONS[mod.icon]}
                    </ListItemIcon>
                    <ListItemText
                      primary={`${mod.order}. ${mod.title}`}
                      slotProps={{
                        primary: {
                          sx: {
                            fontSize: "12px",
                            fontWeight: hasActiveArticle ? 600 : 500,
                            color: hasActiveArticle ? "var(--color-primary, #e16a3d)" : "white",
                            lineHeight: 1.3,
                          },
                        },
                      }}
                    />
                    {isOpen ? (
                      <ExpandMoreIcon className="!w-4 text-white" />
                    ) : (
                      <ChevronRightIcon className="!w-4 text-white" />
                    )}
                  </ListItemButton>

                  <Collapse in={isOpen} timeout="auto" unmountOnExit>
                    <List
                      dense
                      disablePadding
                      sx={{
                        ml: 2.2,
                        pl: 1,
                        my: 0.25,
                        borderLeft: "1px solid var(--border-color)",
                      }}
                    >
                      {mod.articles.map((article) => {
                        const isActive = article.id === activeArticleId;
                        return (
                          <ListItemButton
                            key={article.id}
                            onClick={() => onSelectArticle(article.id)}
                            sx={{
                              borderRadius: "5px",
                              py: 0.45,
                              px: 1,
                              minHeight: 28,
                              mb: 0.15,
                              backgroundColor: isActive ? "var(--color-primary, #e16a3d)" : "transparent",
                              "&:hover": {
                                backgroundColor: isActive
                                  ? "#05478e"
                                  : "#00728393",
                              },
                            }}
                          >
                            <ListItemText
                              primary={article.title}
                              slotProps={{
                                primary: {
                                  sx: {
                                    fontSize: "11.5px",
                                    fontWeight: isActive ? 600 : 400,
                                    color: isActive ? "#ffffff" : "white",
                                    lineHeight: 1.5,
                                  },
                                },
                              }}
                            />
                          </ListItemButton>
                        );
                      })}
                    </List>
                  </Collapse>
                </Box>
              );
            })}
          </List>
        )}
      </Box>
    </Box>
  );
}

export default function DocSidebar(props: DocSidebarProps) {
  const { collapsed, mobileOpen, onMobileClose, onSelectArticle } = props;

  return (
    <>
      {/* Desktop sticky sidebar */}
      {!collapsed && (
        <Box
          // component="aside"
          className="hidden lg:block shrink-0 print:hidden sticky self-start"
          sx={{
            width: DOC_SIDEBAR_WIDTH,
            // height: "calc(100vh - 100px)",
          }}
        >
          <SidebarContent {...props} />
        </Box>
      )}

      {/* Mobile / tablet drawer */}
      <Drawer
        anchor="left"
        open={mobileOpen}
        onClose={onMobileClose}
        className="lg:hidden print:hidden"
        slotProps={{
          paper: {
            sx: {
              width: 284,
              backgroundColor: "var(--bg-primary)",
              color: "var(--text-primary)",
            },
          },
        }}
      >
        <Box
          className="flex items-center justify-between px-3 py-2"
          sx={{ borderBottom: "1px solid var(--border-color)" }}
        >
          <Typography className="!text-[13px] !font-semibold" sx={{ color: "var(--text-primary)" }}>
            HRMS Docs
          </Typography>
          <IconButton size="small" onClick={onMobileClose} aria-label="Close navigation">
            <CloseOutlinedIcon fontSize="small" />
          </IconButton>
        </Box>
        <Box className="flex-1 overflow-hidden">
          <SidebarContent
            {...props}
            isMobile
            onSelectArticle={(id) => {
              onSelectArticle(id);
              onMobileClose();
            }}
          />
        </Box>
      </Drawer>
    </>
  );
}
