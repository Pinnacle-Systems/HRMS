import { useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Box,
  ClickAwayListener,
  Collapse,
  Grow,
  IconButton,
  List,
  ListItemButton,
  Paper,
  Popper,
} from "@mui/material";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CloseIcon from "@mui/icons-material/Close";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import StorageOutlinedIcon from "@mui/icons-material/StorageOutlined";
import SwapHorizOutlinedIcon from "@mui/icons-material/SwapHorizOutlined";

// const BLUE = "#1d63d8";
const BLUE_TINT = "rgba(29, 99, 216, 0.12)";
/** Light gray (about #F1F2F4 on white) that stays readable in dark mode. */
const ACTIVE_BG = "rgba(148, 163, 184, 0.14)";
/** Mild sky blue for the active main menu; submenu items stay gray. */
const MAIN_ACTIVE_BG = "rgba(14, 165, 233, 0.14)";

interface MasterMenuEntry {
  id: string;
  label: string;
  icon: ReactNode;
  /** Set on entries that open a page directly instead of expanding. */
  path?: string;
  children: { label: string; path: string }[];
}

const ENTRIES: MasterMenuEntry[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: <DashboardOutlinedIcon fontSize="small" className="!w-3.5" />,
    path: "/insurance",
    children: [],
  },
  {
    id: "master-data",
    label: "Masters",
    icon: <StorageOutlinedIcon fontSize="small" className="!w-3.5" />,
    children: [
      { label: "Vehicle Master", path: "/insurance/vehicle-master" },
      { label: "Machine Master", path: "/insurance/machine-master" },
      { label: "Property Master", path: "/insurance/building-master" },
      { label: "Property Type", path: "/insurance/property-type" },
      { label: "Property Category", path: "/insurance/property-category" },
      { label: "Property Usage", path: "/insurance/property-usage" },
      { label: "Vehicle Type", path: "/insurance/vehicle-type" },
      { label: "Vehicle Category", path: "/insurance/vehicle-category" },
      { label: "Fuel Type", path: "/insurance/fuel-type" },
      { label: "Owner Type", path: "/insurance/owner-type" },
      { label: "Machine Group", path: "/insurance/machine-group" },
      { label: "Department", path: "/settings/employee/department-settings" },
      { label: "Manufacturer", path: "/insurance/manufacturer" },
      { label: "Supplier", path: "/insurance/supplier" },
      { label: "Machine Categories", path: "/insurance/machine-category" },
      { label: "Machine Type", path: "/insurance/machine-type" },
      { label: "Capacity Unit", path: "/insurance/capacity-unit" },
      { label: "Coverage", path: "/insurance/coverage" },
      { label: "Coverage Category", path: "/insurance/coverage-group" },
    ],
  },
  {
    id: "transaction",
    label: "Transaction",
    icon: <SwapHorizOutlinedIcon fontSize="small" className="!w-4" />,
    children: [{ label: "Document Management", path: "/insurance/insurance" }],
  },
  {
    id: "settings",
    label: "Configuration",
    icon: <SettingsOutlinedIcon fontSize="small" className="!w-4" />,
    children: [
      { label: "Document Page Config", path: "/insurance/insurance-configuration" },
    ],
  },
];

/** The Insurance list also owns its add/edit URLs and may carry a trailing slash. */
const isCurrentPage = (path: string, pathname: string) => {
  const current = pathname.replace(/\/+$/, "");
  return current === path || (path === "/insurance/insurance" && /^\/insurance\/(add|edit)(\/|$)/.test(current));
};

const rowSx = {
  gap: 1.5,
  px: 1.5,
  py: 0.75,
  borderRadius: 1.5,
  fontSize: 12,
};

export default function MasterMenu() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState(ENTRIES[0].id);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggle = () => {
    if (!open) {
      // Reopen on the section that holds the current page.
      const current = ENTRIES.find((e) =>
        e.path ? isCurrentPage(e.path, pathname) : e.children.some((c) => isCurrentPage(c.path, pathname)),
      );
      setActiveId((current ?? ENTRIES[0]).id);
      setExpandedId(current?.id ?? null);
    }
    setOpen(!open);
  };

  const close = () => setOpen(false);

  const goTo = (path: string) => {
    close();
    navigate(path);
  };

  return (
    <ClickAwayListener onClickAway={() => open && close()}>
      <Box
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            close();
            triggerRef.current?.focus();
          }
        }}
        sx={{ position: "absolute", top: 16, right: { xs: 8, md: 40 }, zIndex: "drawer" }}
      >
        <IconButton
          ref={triggerRef}
          onClick={toggle}
          aria-label={open ? "Close menu and settings" : "Open menu and settings"}
          aria-haspopup="true"
          aria-expanded={open}
          sx={{
            width: 32,
            height: 32,
            color: "#fff",
            background: "linear-gradient(135deg, #093aeb 0%, #826e95 50%, #e14b24 100%)",
            boxShadow: "0 3px 10px rgba(225, 106, 61, 0.35)",
            transition: "all 0.3s ease",
            "&:hover": {
              background: "linear-gradient(135deg, #093aeb 10%, #8645ff 50%, #e85a2c 100%)",
              boxShadow: "0 4px 14px rgba(225, 106, 61, 0.5)",
              transform: "translateY(-1px)",
            },
          }}
        >
          {open ? <CloseIcon fontSize="small" /> : <SettingsOutlinedIcon fontSize="small" />}
        </IconButton>

        <Popper
          open={open}
          anchorEl={() => triggerRef.current!}
          placement="bottom-end"
          transition
          sx={{ zIndex: "modal" }}
          modifiers={[{ name: "offset", options: { offset: [8, 6] } }]}
        >
          {({ TransitionProps }) => (
            <Grow {...TransitionProps} style={{ transformOrigin: "right top" }}>
              <Paper
                role="dialog"
                aria-label="Menu & Settings"
                sx={{
                  width: 240,
                  maxWidth: "calc(100vw - 16px)",
                  maxHeight: "calc(100vh - 120px)",
                  overflowY: "auto",
                  p: 1,
                  borderRadius: 2.5,
                  bgcolor: "var(--bg-primary)",
                  boxShadow: "0 8px 28px rgba(15, 23, 42, 0.16)",
                }}
              >
                <div className="flex items-start gap-2 px-1.5 pt-1 pb-2">
                  <SettingsOutlinedIcon sx={{ fontSize: 18 }} className="text-gray-500" />
                  <div>
                    <div className="text-[12px] font-bold text-gray-800">
                      Menu &amp; Settings
                    </div>
                    <div className="text-[10px] text-gray-500">
                      Manage application menus and settings
                    </div>
                  </div>
                </div>

                <List disablePadding>
                  {ENTRIES.map((entry) => {
                    const expanded = expandedId === entry.id;
                    const active = expanded || activeId === entry.id;
                    return (
                      <li key={entry.id}>
                        <ListItemButton
                          onClick={() =>
                            entry.path ? goTo(entry.path) : setExpandedId(expanded ? null : entry.id)
                          }
                          onMouseEnter={() => setActiveId(entry.id)}
                          onFocus={() => setActiveId(entry.id)}
                          aria-expanded={entry.path ? undefined : expanded}
                          aria-current={
                            entry.path && isCurrentPage(entry.path, pathname) ? "page" : undefined
                          }
                          sx={{
                            ...rowSx,
                            bgcolor: active ? MAIN_ACTIVE_BG : "transparent",
                            "&:hover": { bgcolor: BLUE_TINT },
                          }}
                        >
                          <Box
                            component="span"
                            className={active ? "" : "text-gray-500"}
                            sx={{ display: "flex", color: active ? "var(--color-primary)" : undefined }}
                          >
                            {entry.icon}
                          </Box>
                          <span className="flex-1 text-gray-800">{entry.label}</span>
                          {!entry.path && (
                            <ChevronRightIcon
                              className="text-gray-500"
                              sx={{
                                fontSize: 18,
                                transform: expanded ? "rotate(90deg)" : "none",
                                transition: "transform 0.2s",
                              }}
                            />
                          )}
                        </ListItemButton>

                        <Collapse in={expanded} unmountOnExit>
                          {entry.children.map((child) => (
                            <ListItemButton
                              key={child.path}
                              onClick={() => goTo(child.path)}
                              aria-current={isCurrentPage(child.path, pathname) ? "page" : undefined}
                              sx={{
                                ...rowSx,
                                pl: 6,
                                py: 0.5,
                                mt: 0.75,
                                '&[aria-current="page"]': { bgcolor: ACTIVE_BG, fontWeight: 600 },
                              }}
                            >
                              <span className="text-[11px] text-gray-800">{child.label}</span>
                            </ListItemButton>
                          ))}
                        </Collapse>
                      </li>
                    );
                  })}
                </List>
              </Paper>
            </Grow>
          )}
        </Popper>
      </Box>
    </ClickAwayListener>
  );
}
