import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Avatar, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, Menu, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import LogoutIcon from "@mui/icons-material/Logout";
import DirectionsCarFilledOutlinedIcon from "@mui/icons-material/DirectionsCarFilledOutlined";
import DownloadIcon from "@mui/icons-material/Download";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import CameraAltOutlinedIcon from "@mui/icons-material/CameraAltOutlined";
import ApartmentOutlinedIcon from "@mui/icons-material/ApartmentOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import HowToRegOutlinedIcon from "@mui/icons-material/HowToRegOutlined";
import ExitToAppOutlinedIcon from "@mui/icons-material/ExitToAppOutlined";
import TodayOutlinedIcon from "@mui/icons-material/TodayOutlined";
import dayjs from "dayjs";
import * as XLSX from "xlsx";

import { useUI } from "../../context/Snackbar";
import { GlobalPagination } from "../../components/GlobalPagination";
import FilterPopup from "../../components/FilterPopup";
import type { FilterConfig, FilterField, FilterRule } from "../../types/filter";
import { operatorLabels } from "../../types/filterOperators";
import { getRowColor } from "../const";
import NewVisitorDialog from "./NewVisitorDialog";
import { RESUME_CHECK_IN_KEY } from "../../utils/httpsHandoff";
import { QrImage, useQrDataUrl } from "./VisitorQr";
import {
  downloadDataUrl, formatElapsed, formatIstDate,
  formatIstDateTime, getInitials, type VisitorRecord,
} from "./visitorData";
import { visitorService } from "../../services/modules/visitors";
import { useAccess } from "../../hooks/useAccess";

type StatusView = "inside" | "checkedOut" | "all";

const STATUS_STYLE = { bg: "#fef3c7", fg: "#92400e" }; // "Pending"
const IST = "Asia/Kolkata";

/** Returns "YYYY-MM-DD" in IST for comparing calendar days accurately. */
function toIstDateKey(iso: string | number | Date): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

function getFilterFieldValue(record: VisitorRecord, fieldId: string): unknown {
  switch (fieldId) {
    case "company":
      return record.company || "";
    case "employeeName":
      return record.employeeName || "";
    case "department":
      return record.department || "";
    case "purpose":
      return record.purpose || "";
    case "hasVehicle":
      return record.hasVehicle;
    case "staffStatus":
      return record.staffStatus || "";
    case "gateStatus":
      return record.gateStatus || "";
    case "checkedInDate":
      return toIstDateKey(record.checkedInAt);
    default:
      return "";
  }
}

function matchesRule(record: VisitorRecord, rule: FilterRule): boolean {
  const raw = getFilterFieldValue(record, rule.field);
  const valStr = String(raw ?? "").trim().toLowerCase();
  const targetStr = String(rule.value ?? "").trim().toLowerCase();

  switch (rule.operator) {
    case "isEmpty":
    case "isNull":
      return valStr === "";
    case "isNotEmpty":
    case "isNotNull":
      return valStr !== "";
    case "true":
    case "yes":
      return Boolean(raw) === true;
    case "false":
    case "no":
      return Boolean(raw) === false;
    case "equals": {
      if (rule.field === "checkedInDate" && rule.value) {
        return valStr === dayjs(rule.value).format("YYYY-MM-DD");
      }
      return valStr === targetStr;
    }
    case "notEquals": {
      if (rule.field === "checkedInDate" && rule.value) {
        return valStr !== dayjs(rule.value).format("YYYY-MM-DD");
      }
      return valStr !== targetStr;
    }
    case "contains":
      return valStr.includes(targetStr);
    case "notContains":
      return !valStr.includes(targetStr);
    case "startsWith":
      return valStr.startsWith(targetStr);
    case "endsWith":
      return valStr.endsWith(targetStr);
    case "before":
    case "lessThan":
      return rule.value ? valStr < dayjs(rule.value).format("YYYY-MM-DD") : true;
    case "after":
    case "greaterThan":
      return rule.value ? valStr > dayjs(rule.value).format("YYYY-MM-DD") : true;
    case "onOrBefore":
    case "lessThanOrEqual":
      return rule.value ? valStr <= dayjs(rule.value).format("YYYY-MM-DD") : true;
    case "onOrAfter":
    case "greaterThanOrEqual":
      return rule.value ? valStr >= dayjs(rule.value).format("YYYY-MM-DD") : true;
    case "between": {
      if (!rule.value || !rule.value2) return true;
      const start = dayjs(rule.value).format("YYYY-MM-DD");
      const end = dayjs(rule.value2).format("YYYY-MM-DD");
      return valStr >= start && valStr <= end;
    }
    case "in":
      return Array.isArray(rule.value)
        ? rule.value.map((v) => String(v).toLowerCase()).includes(valStr)
        : valStr === targetStr;
    case "notIn":
      return Array.isArray(rule.value)
        ? !rule.value.map((v) => String(v).toLowerCase()).includes(valStr)
        : valStr !== targetStr;
    default:
      return true;
  }
}

export default function VisitorsPage() {
  const { can } = useAccess();
  const { showSnackbar } = useUI();

  // Visitors come only from the backend API — nothing is read from browser storage.
  const [rows, setRows] = useState<VisitorRecord[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusView, setStatusView] = useState<StatusView>("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [activeFilters, setActiveFilters] = useState<FilterConfig | null>(null);
  const [exportAnchorEl, setExportAnchorEl] = useState<null | HTMLElement>(null);

  // Set when arriving from the check-in's "secure (https) address" link.
  const [resumeId, setResumeId] = useState(
    () => sessionStorage.getItem(RESUME_CHECK_IN_KEY) ?? undefined,
  );
  const [addOpen, setAddOpen] = useState(() => Boolean(resumeId));
  useEffect(() => sessionStorage.removeItem(RESUME_CHECK_IN_KEY), []);
  if (!addOpen && resumeId) setResumeId(undefined); // resume only once
  const [qrFor, setQrFor] = useState<VisitorRecord | null>(null);
  const [photoFor, setPhotoFor] = useState<VisitorRecord | null>(null);
  // Re-render periodically so "Elapsed" keeps counting for visitors inside.
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const requestId = useRef(0);
  const reload = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const data = await visitorService.list();
      if (id !== requestId.current) return; // a newer request superseded this one
      setRows(data);
      setLoadError(false);
    } catch (err) {
      if (id !== requestId.current) return;
      const e = err as { response?: { data?: { message?: string } }; message?: string };
      setRows([]);
      setLoadError(true);
      showSnackbar(
        e.response?.data?.message || e.message || "Could not load visitors. Please try again.",
        "error",
      );
    }
  }, [showSnackbar]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const filterFields = useMemo<FilterField[]>(() => {
    const unique = (vals: string[]) =>
      [...new Set(vals.filter(Boolean))].sort().map((v) => ({ label: v, value: v }));
    return [
      { id: "company", label: "Company", type: "text", placeholder: "Company name" },
      { id: "employeeName", label: "Person to Meet", type: "text", placeholder: "Employee name" },
      { id: "department", label: "Department", type: "select", options: unique(rows.map((r) => r.department)) },
      { id: "purpose", label: "Purpose", type: "text", placeholder: "Visit purpose" },
      { id: "hasVehicle", label: "Vehicle Coming", type: "boolean" },
      { id: "staffStatus", label: "Staff Status", type: "select", options: unique(rows.map((r) => r.staffStatus)) },
      { id: "gateStatus", label: "Gate Status", type: "select", options: unique(rows.map((r) => r.gateStatus)) },
      { id: "checkedInDate", label: "Entered Date", type: "date" },
    ];
  }, [rows]);

  // Apply status toggle, search query, and advanced filters, newest check-in first.
  const sorted = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rows
      .filter((r) => {
        if (statusView === "inside" && r.checkedOutAt) return false;
        if (statusView === "checkedOut" && !r.checkedOutAt) return false;
        if (q) {
          const matchesSearch =
            r.name.toLowerCase().includes(q) ||
            r.visitorId.toLowerCase().includes(q) ||
            r.mobile.toLowerCase().includes(q) ||
            r.company.toLowerCase().includes(q) ||
            r.employeeName.toLowerCase().includes(q) ||
            r.purpose.toLowerCase().includes(q) ||
            r.vehicleNumber.toLowerCase().includes(q);
          if (!matchesSearch) return false;
        }
        if (activeFilters && activeFilters.rules.length > 0) {
          const results = activeFilters.rules.map((rule) => matchesRule(r, rule));
          const pass =
            activeFilters.condition === "OR"
              ? results.some(Boolean)
              : results.every(Boolean);
          if (!pass) return false;
        }
        return true;
      })
      .sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt));
  }, [rows, statusView, searchTerm, activeFilters]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / limit));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * limit, safePage * limit);

  const todayKey = toIstDateKey(now);
  const stats = useMemo(() => {
    const total = rows.length;
    const inside = rows.filter((r) => !r.checkedOutAt).length;
    const checkedOut = rows.filter((r) => Boolean(r.checkedOutAt)).length;
    const today = rows.filter((r) => toIstDateKey(r.checkedInAt) === todayKey).length;
    return {
      total,
      inside,
      checkedOut,
      today,
      insideRate: total ? Math.round((inside / total) * 100) : 0,
    };
  }, [rows, todayKey]);

  const summaryCards = [
    {
      label: "Total Visitors",
      value: stats.total,
      detail: `${pageRows.length} shown on this page`,
      icon: <GroupsOutlinedIcon />,
      tone: "text-blue-700 bg-blue-50",
      bar: "bg-blue-600",
      onClick: () => {
        setStatusView("all");
        setActiveFilters(null);
        setPage(1);
      },
    },
    {
      label: "Inside Visitors",
      value: stats.inside,
      detail: `${stats.insideRate}% of total visitors`,
      icon: <HowToRegOutlinedIcon />,
      tone: "text-emerald-700 bg-emerald-50",
      bar: "bg-emerald-500",
      onClick: () => {
        setStatusView("inside");
        setPage(1);
      },
    },
    {
      label: "Checked Out Visitors",
      value: stats.checkedOut,
      detail: statusView !== "inside" ? "Included in this view" : "Select Checked Out to view",
      icon: <ExitToAppOutlinedIcon />,
      tone: "text-rose-700 bg-rose-50",
      bar: "bg-rose-500",
      onClick: () => {
        setStatusView("checkedOut");
        setPage(1);
      },
    },
    {
      label: "Today's Visitors",
      value: stats.today,
      detail: `Checked in on ${formatIstDate(new Date(now).toISOString())}`,
      icon: <TodayOutlinedIcon />,
      tone: "text-indigo-700 bg-indigo-50",
      bar: "bg-indigo-500",
      onClick: () => {
        setActiveFilters({
          condition: "AND",
          rules: [
            {
              id: "today-rule",
              field: "checkedInDate",
              operator: "equals",
              value: todayKey,
            },
          ],
        });
        setPage(1);
      },
    },
  ];

  // Check-out must be saved on the server; until that endpoint is wired up, don't pretend to save it.
  const handleCheckOut = (record: VisitorRecord) => {
    showSnackbar(
      `Check-out for ${record.name} is not connected to the server yet.`,
      "warning",
    );
  };

  // ---------- Filters ----------
  const handleApplyFilters = (filters: FilterConfig) => {
    setActiveFilters(filters.rules.length > 0 ? filters : null);
    setPage(1);
  };

  const removeFilter = (ruleId: string) => {
    if (!activeFilters) return;
    const remaining = activeFilters.rules.filter((rule) => rule.id !== ruleId);
    setActiveFilters(remaining.length > 0 ? { ...activeFilters, rules: remaining } : null);
    setPage(1);
  };

  const clearAllFilters = () => {
    setActiveFilters(null);
    setPage(1);
  };

  const activeFilterCount = activeFilters?.rules.length ?? 0;

  // ---------- Export ----------
  const handleExport = (format: "csv" | "xlsx") => {
    setExportAnchorEl(null);
    if (sorted.length === 0) {
      showSnackbar("No visitors to export", "info");
      return;
    }

    const exportRows = sorted.map((r, i) => ({
      "S.No": i + 1,
      "Visitor Name": r.name,
      "Visitor ID": r.visitorId,
      "Mobile No": r.mobile,
      Company: r.company || "",
      "Person to Meet": r.employeeName
        ? r.department
          ? `${r.employeeName} (${r.department})`
          : r.employeeName
        : "N/A",
      Purpose: r.purpose,
      "Vehicle No": r.hasVehicle ? r.vehicleNumber : "",
      "Checked In (IST)": formatIstDateTime(r.checkedInAt),
      "Entered Date": formatIstDate(r.checkedInAt),
      Elapsed: formatElapsed(r.checkedInAt, r.checkedOutAt ? new Date(r.checkedOutAt).getTime() : now),
      "Staff Status": r.staffStatus,
      "Gate Status": r.gateStatus,
      "Checked Out (IST)": r.checkedOutAt ? formatIstDateTime(r.checkedOutAt) : "",
    }));

    const stamp = toIstDateKey(new Date());
    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Visitors");

    if (format === "csv") {
      XLSX.writeFile(workbook, `visitors-${stamp}.csv`, { bookType: "csv" });
      showSnackbar("Visitors exported as CSV", "success");
    } else {
      XLSX.writeFile(workbook, `visitors-${stamp}.xlsx`, { bookType: "xlsx" });
      showSnackbar("Visitors exported as Excel", "success");
    }
  };

  return (
    <Box>
      {/* Page Header */}
      <div className="flex justify-between items-center gap-2 mb-4 pr-10">
        <div className="min-w-0">
          <div className="font-semibold text-gray-800">Security</div>
          <div className="text-gray-500 text-[12px]">
            Register visitors at the gate, issue access passes and track who is inside.
          </div>
        </div>
      </div>

      <Paper variant="outlined" className="!rounded-md mb-1.5 px-2 py-1.5 !bg-white">
        <div className="flex items-center justify-between gap-2">
          <Stack direction="row" spacing={0.5}>
            {/* <MiniStat label="Total" value={String(stats.total)} />
            <MiniStat label="Inside" value={String(stats.inside)} tone="green" />
            {insideOnly && (
              <Button
                size="small"
                variant="outlined"
                onClick={() => {
                  setInsideOnly(false);
                  setPage(1);
                }}
                className="!text-[10px] !h-[22px] !min-w-0 !px-1.5 !text-gray-800 !border-gray-200"
              >
                Showing visitors inside · Show all
              </Button>
            )} */}
          </Stack>
          {can("visitor-management", "NEW") && (
            <Button
              variant="contained"
              size="small"
              startIcon={<AddIcon fontSize="small" />}
              onClick={() => setAddOpen(true)}
              className="!text-[11px] !h-7 !min-w-0 !px-2 !bg-primary"
            >
              New Visitor
            </Button>
          )}
        </div>
      </Paper>

      {/* Active Filters Display */}
      {activeFilters && activeFilters.rules.length > 0 && (
        <Box
          sx={{
            mb: 1,
            display: "flex",
            gap: 1,
            alignItems: "center",
            p: 1,
            bgcolor: "grey.100",
            borderRadius: 1,
            overflow: "auto",
          }}
        >
          <Typography variant="caption" color="textSecondary">
            Filters ({activeFilters.condition}):
          </Typography>
          {activeFilters.rules.map((rule) => {
            const field = filterFields.find((f) => f.id === rule.field);
            const displayValue =
              field?.type === "boolean"
                ? rule.value === true || rule.value === "true" || rule.value === "yes"
                  ? "Yes"
                  : "No"
                : field?.type === "date" && rule.value
                  ? rule.operator === "between" && rule.value2
                    ? `${dayjs(rule.value).format("DD/MM/YYYY")} - ${dayjs(rule.value2).format("DD/MM/YYYY")}`
                    : dayjs(rule.value).format("DD/MM/YYYY")
                  : rule.value ?? "";
            const operatorLabel = operatorLabels[rule.operator] || rule.operator;
            return (
              <Chip
                key={rule.id}
                label={`${field?.label || rule.field} ${operatorLabel} ${displayValue}`}
                onDelete={() => removeFilter(rule.id)}
                size="small"
                color="primary"
                variant="outlined"
              />
            );
          })}
          <Button size="small" onClick={clearAllFilters}>
            Clear All
          </Button>
        </Box>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3 text-[12px]">
        {summaryCards.map((card) => (
          <div
            key={card.label}
            className="relative overflow-hidden rounded-xl border border-gray-200 px-4 py-2 shadow-sm transition-shadow cursor-pointer"
            onClick={card.onClick}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-medium text-gray-500 whitespace-nowrap">
                  {card.label}
                </div>
                <div className="text-xl font-semibold tracking-tight text-gray-900">
                  {card.value}
                </div>
              </div>
              <div
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg ${card.tone}`}
              >
                {card.icon}
              </div>
            </div>
            <div className="text-[10px] truncate text-gray-500" title={card.detail}>
              {card.detail}
            </div>
            <div className="absolute bottom-0 left-0 h-1 w-full bg-gray-100">
              <div
                className={`h-full ${card.bar}`}
                style={{
                  width: `${stats.total ? Math.min((card.value / stats.total) * 100, 100) : 0}%`,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Search and Filter Bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <TextField
          variant="outlined"
          placeholder="Search by visitor name, visitor ID, mobile number, company..."
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setPage(1);
          }}
          className="min-w-[240px] flex-1"
          sx={{ minWidth: 240 }}
        />
        <div className="flex shrink-0 items-center overflow-hidden rounded-md border border-gray-300">
          {(["inside", "checkedOut", "all"] as const).map((view) => (
            <Button
              key={view}
              variant={statusView === view ? "contained" : "text"}
              onClick={() => {
                setStatusView(view);
                setPage(1);
              }}
              className={statusView === view ? "!bg-primary !text-white" : "!text-gray-600"}
              sx={{
                borderRadius: 0,
                minWidth: view === "checkedOut" ? 96 : 68,
                textTransform: "capitalize",
                whiteSpace: "nowrap",
              }}
            >
              {view === "inside" ? "Inside" : view === "checkedOut" ? "Checked Out" : "All"}
            </Button>
          ))}
        </div>
        <Button
          variant="outlined"
          startIcon={<FilterAltOutlinedIcon />}
          onClick={() => setFilterOpen(true)}
          sx={{ position: "relative", flexShrink: 0 }}
        >
          <div>Filters</div>
          {activeFilterCount > 0 && (
            <div className="bg-blue-700 text-white font-bold ml-2 rounded-full px-1.5 min-w-[20px] h-5 flex items-center justify-center text-[11px]">
              {activeFilterCount}
            </div>
          )}
        </Button>

        <Button
          variant="outlined"
          startIcon={<DownloadOutlinedIcon />}
          onClick={(e) => setExportAnchorEl(e.currentTarget)}
          sx={{ flexShrink: 0 }}
        >
          Export
        </Button>

        <Menu
          anchorEl={exportAnchorEl}
          open={Boolean(exportAnchorEl)}
          onClose={() => setExportAnchorEl(null)}
        >
          <MenuItem className="!text-[12px]" onClick={() => handleExport("csv")}>
            Export as CSV
          </MenuItem>
          <MenuItem className="!text-[12px]" onClick={() => handleExport("xlsx")}>
            Export as Excel
          </MenuItem>
        </Menu>
      </div>

      {/* Horizontal scroll stays inside the table container only */}
      <TableContainer
        className="!rounded-md !border !border-gray-200"
        sx={{
          maxHeight: activeFilterCount > 0 ? "calc(100vh - 380px)" : "calc(100vh - 335px)",
          overflowX: "auto",
          maxWidth: "100%",
        }}
      >
        <Table
          size="small"
          stickyHeader
          sx={{
            minWidth: 1050,
            "& .MuiTableCell-head": {
              padding: "10px 8px !important",
            },
            "& .MuiTableCell-body": {
              padding: "4px 8px !important",
            },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell
                align="center"
                className="!font-bold !whitespace-nowrap"
                sx={{ width: 44, paddingLeft: "6px !important", paddingRight: "6px !important" }}
              >
                S.No
              </TableCell>
              <TableCell className="!font-bold !whitespace-nowrap">Visitor & Ref</TableCell>
              <TableCell className="!font-bold !whitespace-nowrap">Visitor ID</TableCell>
              <TableCell className="!font-bold !whitespace-nowrap">Mobile No</TableCell>
              <TableCell
                align="center"
                className="!font-bold !whitespace-nowrap"
                sx={{ width: 44, paddingLeft: "6px !important", paddingRight: "6px !important" }}
              >
                QR
              </TableCell>
              {[
                "Company", "Person to Meet", "Purpose & Vehicle", "Checked In (IST)",
                "Elapsed", "Staff Status", "Gate Status",
              ].map((h) => (
                <TableCell key={h} className="!font-bold !whitespace-nowrap">
                  {h}
                </TableCell>
              ))}
              <TableCell align="center" className="!font-bold !whitespace-nowrap" sx={{ width: 64 }}>
                Action
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={13} align="center" className="!py-8">
                  <Typography className="!text-[12px] !text-gray-500 py-6">
                    {loadError ? "Could not load visitors" : "No visitors found"}
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              pageRows.map((r, i) => (
                <TableRow key={r.id} sx={getRowColor(i)}>
                  <TableCell
                    align="center"
                    className="!text-[11px] !text-gray-600"
                    sx={{ width: 44, paddingLeft: "6px !important", paddingRight: "6px !important" }}
                  >
                    {(safePage - 1) * limit + i + 1}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <Avatar
                        src={r.photo}
                        alt={r.name}
                        onClick={r.photo ? () => setPhotoFor(r) : undefined}
                        role={r.photo ? "button" : undefined}
                        tabIndex={r.photo ? 0 : undefined}
                        aria-label={r.photo ? `View photo of ${r.name}` : undefined}
                        onKeyDown={
                          r.photo
                            ? (e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setPhotoFor(r);
                                }
                              }
                            : undefined
                        }
                        sx={{
                          width: 24, height: 24, fontSize: 10,
                          bgcolor: "var(--color-primary-100)", color: "var(--color-primary)",
                          cursor: r.photo ? "pointer" : "default",
                        }}
                      >
                        {getInitials(r.name)}
                      </Avatar>
                      <span className="text-[11px] font-semibold text-gray-800 uppercase">{r.name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="!text-[11px] !text-gray-700 !whitespace-nowrap">{r.visitorId}</TableCell>
                  <TableCell className="!text-[11px] !text-gray-600">{r.mobile}</TableCell>
                  <TableCell
                    align="center"
                    sx={{ width: 44, paddingLeft: "6px !important", paddingRight: "6px !important" }}
                  >
                    <Tooltip title="View QR code">
                      <IconButton
                        size="small"
                        aria-label={`QR code for ${r.visitorId}`}
                        onClick={() => setQrFor(r)}
                        className="!p-0.5"
                      >
                        <QrCode2Icon sx={{ fontSize: 18 }} className="text-gray-700" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                  <TableCell className="!text-[11px] !text-gray-600 uppercase">{r.company || "—"}</TableCell>
                  <TableCell className="!text-[11px] !text-gray-800 !whitespace-nowrap">
                    <span className="font-semibold uppercase">{r.employeeName || "N/A"}</span>
                    {r.employeeName && r.department && (
                      <span className="text-gray-500"> ({r.department})</span>
                    )}
                  </TableCell>
                  <TableCell className="!text-[11px] !text-gray-600">
                    <div className="uppercase">{r.purpose}</div>
                    {r.hasVehicle && (
                      <div className="inline-flex items-center gap-0.5 text-gray-500">
                        <DirectionsCarFilledOutlinedIcon sx={{ fontSize: 12 }} />
                        {r.vehicleNumber}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="!text-[11px] !text-gray-600 !whitespace-nowrap">
                    {formatIstDateTime(r.checkedInAt)}
                  </TableCell>
                  <TableCell className="!text-[11px] !font-semibold !text-gray-800 !whitespace-nowrap">
                    {formatElapsed(r.checkedInAt, r.checkedOutAt ? new Date(r.checkedOutAt).getTime() : now)}
                  </TableCell>
                  <TableCell><StatusChip label={r.staffStatus} /></TableCell>
                  <TableCell><StatusChip label={r.gateStatus} /></TableCell>
                  <TableCell align="center">
                    {r.checkedOutAt ? (
                      <Tooltip title={`Checked out ${formatIstDateTime(r.checkedOutAt)}`}>
                        <span className="text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                          Out
                        </span>
                      </Tooltip>
                    ) : (
                      can("visitor-management", "EDIT") && (
                        <Tooltip title="Check out">
                          <IconButton
                            size="small"
                            aria-label={`Check out ${r.name}`}
                            onClick={() => handleCheckOut(r)}
                            className="!p-0.5 !text-green-700"
                          >
                            <LogoutIcon sx={{ fontSize: 16 }} />
                          </IconButton>
                        </Tooltip>
                      )
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Pagination */}
      {sorted.length > 0 && (
        <GlobalPagination
          total={sorted.length}
          page={safePage}
          limit={limit}
          onPageChange={(newPage) => setPage(newPage)}
          onLimitChange={(newLimit) => {
            setLimit(newLimit);
            setPage(1);
          }}
          pageSizeOptions={[10, 20, 50, 100]}
          showTotal={true}
        />
      )}

      <FilterPopup
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        onApply={handleApplyFilters}
        fields={filterFields}
        initialFilters={activeFilters || undefined}
        title="Filter Visitors"
      />

      <NewVisitorDialog
        open={addOpen}
        resumeRecordId={resumeId}
        onClose={() => setAddOpen(false)}
        onSaved={() => {
          /* the list is refreshed from the API once registration completes */
        }}
        onCompleted={() => {
          void reload();
          setPage(1);
          setAddOpen(false);
        }}
        onViewInside={() => {
          setStatusView("inside");
          setPage(1);
          setAddOpen(false);
        }}
      />

      <QrDialog record={qrFor} onClose={() => setQrFor(null)} />
      <PhotoDialog record={photoFor} onClose={() => setPhotoFor(null)} />
    </Box>
  );
}

function QrDialog({ record, onClose }: { record: VisitorRecord | null; onClose: () => void }) {
  const { url } = useQrDataUrl(record?.visitorId ?? "", 480);

  // Keep the last record while the dialog fades out so the content doesn't blank mid-transition.
  const [shown, setShown] = useState<VisitorRecord | null>(record);
  useEffect(() => {
    if (record) setShown(record);
  }, [record]);
  const r = record ?? shown;

  // "21 Dec 2026, 10:16 am" — reuse the IST formatter, lower-case the meridiem.
  const checkedIn = r
    ? formatIstDateTime(r.checkedInAt).replace(/\b(AM|PM)\b/, (m) => m.toLowerCase())
    : "";

  return (
    <Dialog
      open={Boolean(record)}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      slotProps={{ backdrop: { sx: { backgroundColor: "rgba(15, 23, 42, 0.55)" } } }}
    >
      {/* Header */}
      <DialogTitle className="!px-4 !py-3 !border-b !border-gray-200">
        <Box className="flex items-center gap-2">
          <span
            className="flex items-center justify-center shrink-0 rounded-lg"
            style={{ width: 36, height: 36, background: NAVY }}
          >
            <QrCode2Icon sx={{ fontSize: 20, color: "#fff" }} />
          </span>
          <div className="flex-1 min-w-0">
            <div className="text-[14px] font-bold leading-tight" style={{ color: NAVY }}>
              Visitor QR Pass
            </div>
            <div className="text-[11px] text-gray-500 truncate">{r?.visitorId}</div>
          </div>
          <IconButton size="small" aria-label="close" onClick={onClose}>
            <CloseIcon fontSize="small" className="text-gray-500 !w-4" />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent className="!px-4 !pt-5 !pb-3">
        {r && (
          <div className="flex flex-col items-center">
            <div
              className="rounded-2xl bg-white p-3 border border-gray-200"
              style={{ boxShadow: "0 4px 16px rgba(15, 23, 42, 0.08)" }}
            >
              <QrImage value={r.visitorId} size={200} />
            </div>

            <div
              className="mt-3 text-[14px] font-bold uppercase text-center break-words max-w-full"
              style={{ color: NAVY }}
            >
              {r.name}
            </div>
            <div className="text-[11px] text-gray-500 text-center">
              Scan with a mobile camera to verify this visitor record
            </div>

            <div className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 flex flex-col gap-1.5">
              <InfoRow label="Company" value={r.company ? r.company.toUpperCase() : "—"} />
              <InfoRow label="Person to Meet" value={r.employeeName || "N/A"} />
              <InfoRow label="Checked In (IST)" value={checkedIn} />
            </div>
          </div>
        )}
      </DialogContent>

      {/* Footer */}
      <DialogActions className="!px-4 !pb-4 !pt-1 !gap-2">
        <Button
          variant="outlined"
          onClick={onClose}
          className="!flex-1 !normal-case !font-semibold !text-[12px] !rounded-lg !py-1.5"
          sx={{ color: NAVY, borderColor: "#cbd5e1", "&:hover": { borderColor: NAVY, bgcolor: "#f8fafc" } }}
        >
          Close
        </Button>
        <Button
          variant="contained"
          disableElevation
          startIcon={<DownloadIcon fontSize="small" />}
          disabled={!url}
          onClick={() => r && url && downloadDataUrl(url, `${r.visitorId}-QR.png`)}
          className="!flex-1 !normal-case !font-semibold !text-[12px] !rounded-lg !py-1.5 !m-0"
          sx={{ bgcolor: NAVY, "&:hover": { bgcolor: "#1e293b" } }}
        >
          Download PNG
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function PhotoDialog({ record, onClose }: { record: VisitorRecord | null; onClose: () => void }) {
  // Keep the last record while the dialog fades out so the content doesn't blank mid-transition.
  const [shown, setShown] = useState<VisitorRecord | null>(record);
  useEffect(() => {
    if (record) setShown(record);
  }, [record]);
  const r = record ?? shown;

  return (
    <Dialog
      open={Boolean(record)}
      onClose={onClose} // backdrop click + Escape
      maxWidth="xs"
      fullWidth
      slotProps={{
        backdrop: { sx: { backgroundColor: "rgba(15, 23, 42, 0.55)" } },
        // Same rendered size as the QR pass dialog (measured: 444px wide via maxWidth="xs" +
        // fullWidth, 519.5px tall). The Paper's default max-height still clamps it on short
        // viewports, exactly like the QR dialog.
        paper: { style: { height: QR_DIALOG_HEIGHT } },
      }}
    >
      <DialogTitle className="!px-4 !py-3 !border-b !border-gray-100">
        <Box className="flex items-center gap-2.5">
          <span
            className="flex items-center justify-center shrink-0 rounded-lg"
            style={{ width: 36, height: 36, background: "#e8f0fe" }}
          >
            <CameraAltOutlinedIcon sx={{ fontSize: 20, color: "#2563eb" }} />
          </span>
          <div className="flex-1 min-w-0">
            <div className="text-[14px] font-bold uppercase leading-tight truncate" style={{ color: NAVY }}>
              {r?.name}
            </div>
            <div className="text-[11px] text-gray-500 truncate">
              {r?.mobile} • {r?.visitorId}
            </div>
          </div>
          <IconButton size="small" aria-label="close" onClick={onClose}>
            <CloseIcon fontSize="small" className="text-gray-500 !w-4" />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent className="!px-4 !pt-4 !pb-2 !flex !flex-col !min-h-0">
        {r && (
          <div className="flex flex-col gap-3 flex-1 min-h-0">
            <div className="relative flex-1 min-h-0 rounded-xl border border-gray-200 bg-slate-50 overflow-hidden flex items-center justify-center">
              {r.photo ? (
                <img
                  src={r.photo}
                  alt={r.name}
                  className="absolute inset-0 h-full w-full"
                  style={{ objectFit: "cover" }}
                />
              ) : (
                <span className="text-[12px] text-gray-400">No photo available</span>
              )}
            </div>

            <div className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 flex flex-wrap items-center gap-x-6 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium uppercase min-w-0" style={{ color: "#334155" }}>
                <ApartmentOutlinedIcon sx={{ fontSize: 15, color: "#94a3b8" }} />
                <span className="truncate">{r.company || "—"}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium min-w-0" style={{ color: "#334155" }}>
                <PersonOutlineOutlinedIcon sx={{ fontSize: 15, color: "#94a3b8" }} />
                <span className="truncate">{r.employeeName || "N/A"}</span>
              </span>
            </div>
          </div>
        )}
      </DialogContent>

      <DialogActions className="!px-4 !pb-4 !pt-2">
        <Button
          variant="outlined"
          onClick={onClose}
          className="!normal-case !font-semibold !text-[12px] !rounded-lg !px-4 !py-1.5"
          sx={{ color: NAVY, borderColor: "#cbd5e1", "&:hover": { borderColor: NAVY, bgcolor: "#f8fafc" } }}
        >
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const NAVY = "#0f172a";

/** Rendered height (px) of the QR pass dialog at full size; keep the photo dialog identical. */
const QR_DIALOG_HEIGHT = 519.5;

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 text-[12px]">
      <span className="text-gray-500 whitespace-nowrap">{label}</span>
      <span className="font-semibold text-right break-words min-w-0" style={{ color: NAVY }}>
        {value}
      </span>
    </div>
  );
}

function StatusChip({ label }: { label: string }) {
  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase whitespace-nowrap"
      style={{ background: STATUS_STYLE.bg, color: STATUS_STYLE.fg }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: STATUS_STYLE.fg }} />
      {label}
    </span>
  );
}
