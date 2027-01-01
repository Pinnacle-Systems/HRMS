import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Button, Chip, CircularProgress, IconButton, Menu, MenuItem, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TableSortLabel, TextField, Tooltip, Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import PrecisionManufacturingOutlinedIcon from "@mui/icons-material/PrecisionManufacturingOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlined";
import VerifiedUserOutlinedIcon from "@mui/icons-material/VerifiedUserOutlined";
import PauseCircleOutlineIcon from "@mui/icons-material/PauseCircleOutlineOutlined";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import dayjs from "dayjs";
import * as XLSX from "xlsx";

import { useUI } from "../../../context/Snackbar";
import { GlobalPagination } from "../../../components/GlobalPagination";
import FilterPopup from "../../../components/FilterPopup";
import type { FilterConfig, FilterField, FilterRule } from "../../../types/filter";
import { operatorLabels } from "../../../types/filterOperators";
import { insuranceService } from "../../../services/modules/insurance";
import { getRowColor } from "../../const";
import type { InsuranceRecord } from "../insuranceData";
import MachineFormDialog from "./MachineFormDialog";
import MachineViewDialog from "./MachineViewDialog";
import { getMachine, listMachines, removeMachine } from "./machineApi";
import { apiErrorMessage } from "../vehicle-master/vehicleApi";
import {
  ALL_FIELDS, formatAmount, formatDate, insuredMachineIds,
  type MachineFieldKey, type MachineRecord,
} from "./machineData";

type View = "Active" | "Inactive" | "all";
type ColumnKey = MachineFieldKey | "machineId";
type Sort = { key: ColumnKey; direction: "asc" | "desc" } | null;

const COLUMNS: { key: ColumnKey; label: string }[] = [
  { key: "machineId", label: "Machine ID" },
  { key: "machineCode", label: "Machine Number" },
  { key: "machineName", label: "Machine Name" },
  { key: "machineCategory", label: "Machine Category" },
  { key: "manufacturer", label: "Manufacturer" },
  { key: "modelNumber", label: "Model Number" },
  { key: "serialNumber", label: "Serial Number" },
  { key: "department", label: "Department" },
  { key: "purchaseDate", label: "Purchase Date" },
  { key: "insurableValue", label: "Insurable Value" },
  { key: "operationalStatus", label: "Operational Status" },
  { key: "activeStatus", label: "Active Status" },
];
/** S.No and Action as well. */
const COLUMN_COUNT = COLUMNS.length + 2;

const SEARCH_KEYS: ColumnKey[] = [
  "machineId", "machineCode", "machineName", "machineCategory", "manufacturer", "modelNumber",
  "serialNumber", "department",
];

const FILTER_FIELDS: { id: MachineFieldKey; label: string; type: "select" | "date" }[] = [
  { id: "machineCategory", label: "Machine Category", type: "select" },
  { id: "operationalStatus", label: "Operational Status", type: "select" },
  { id: "machineType", label: "Machine Type", type: "select" },
  { id: "department", label: "Department", type: "select" },
  { id: "manufacturer", label: "Manufacturer", type: "select" },
  { id: "purchaseDate", label: "Purchase Date", type: "date" },
];

const STATUS_STYLES: Record<string, string> = {
  Running: "bg-green-50 text-green-700",
  "Under Maintenance": "bg-amber-50 text-amber-700",
  Idle: "bg-blue-50 text-blue-700",
  Decommissioned: "bg-red-50 text-red-700",
  Active: "bg-green-50 text-green-700",
  Inactive: "bg-gray-100 text-gray-600",
};

/** For the operators the popup offers on dropdown and date fields. */
function matchesRule(record: MachineRecord, rule: FilterRule): boolean {
  const toText = (v: unknown) =>
    rule.field === "purchaseDate" && v
      ? dayjs(v as string).format("YYYY-MM-DD")
      : String(v ?? "").toLowerCase();
  const value = toText(record[rule.field as MachineFieldKey]);
  const target = toText(rule.value);
  const list = (Array.isArray(rule.value) ? rule.value : [rule.value]).map(toText);

  switch (rule.operator) {
    case "isEmpty":
    case "isNull":
      return value === "";
    case "isNotEmpty":
    case "isNotNull":
      return value !== "";
    case "equals":
      return value === target;
    case "notEquals":
      return value !== target;
    case "in":
      return list.includes(value);
    case "notIn":
      return !list.includes(value);
    case "before":
      return value !== "" && value < target;
    case "after":
      return value > target;
    case "onOrBefore":
      return value !== "" && value <= target;
    case "onOrAfter":
      return value >= target;
    case "between":
      return value >= target && value <= toText(rule.value2);
    default:
      return true;
  }
}

/** Blank values sort last in either direction. */
function compare(a: MachineRecord, b: MachineRecord, { key, direction }: NonNullable<Sort>): number {
  const [x, y] = [a[key], b[key]];
  if (!x || !y) return x ? -1 : y ? 1 : 0;
  const result =
    key === "insurableValue" ? Number(x) - Number(y) : x.localeCompare(y, undefined, { numeric: true });
  return direction === "asc" ? result : -result;
}

export default function MachineMasterPage() {
  const { showSnackbar, showConfirmDialog } = useUI();
  const navigate = useNavigate();

  const [records, setRecords] = useState<MachineRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = () =>
    listMachines()
      .then(
        (rows) => {
          setRecords(rows);
          setError("");
        },
        (err) => setError(apiErrorMessage(err)),
      )
      .finally(() => setLoading(false));
  useEffect(() => {
    void load();
    // Read once; a save or delete reads it again.
  }, []);
  const retry = () => {
    setLoading(true);
    void load();
  };
  /** The cards have nothing to count until a list has arrived. */
  const unread = loading || (Boolean(error) && records.length === 0);

  const [search, setSearch] = useState("");
  const [view, setView] = useState<View>("all");
  const [insuredOnly, setInsuredOnly] = useState(false);
  const [sort, setSort] = useState<Sort>(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState<FilterConfig | null>(null);
  const [exportAnchor, setExportAnchor] = useState<null | HTMLElement>(null);
  const [viewFor, setViewFor] = useState<MachineRecord | null>(null);
  const [form, setForm] = useState<{ open: boolean; record?: MachineRecord; key: number }>({
    open: false,
    key: 0,
  });

  // Null when the coverage records could not be read.
  const [coverages, setCoverages] = useState<InsuranceRecord[] | null>([]);
  useEffect(() => {
    insuranceService.list().then(setCoverages, () => setCoverages(null));
  }, []);
  const insuredIds = useMemo(() => insuredMachineIds(records, coverages ?? []), [records, coverages]);

  const openForm = (record?: MachineRecord) =>
    setForm((prev) => ({ open: true, record, key: prev.key + 1 }));

  /** The machine being fetched for editing. */
  const [fetchingId, setFetchingId] = useState("");
  const openEdit = async ({ machineId }: MachineRecord) => {
    if (fetchingId) return;
    setFetchingId(machineId);
    try {
      openForm(await getMachine(machineId));
    } catch (err) {
      showSnackbar(`Could not load machine details: ${apiErrorMessage(err)}`, "error");
    } finally {
      setFetchingId("");
    }
  };

  const handleDelete = (record: MachineRecord) =>
    showConfirmDialog({
      title: "Delete Machine",
      message: `Delete machine ${record.machineCode} — ${record.machineName}? This cannot be undone.`,
      confirmText: "Delete",
      variant: "danger",
      onConfirm: async () => {
        try {
          await removeMachine(record);
          setRecords((prev) => prev.filter((r) => r.machineId !== record.machineId));
          showSnackbar("Machine deleted successfully", "success");
        } catch (err) {
          showSnackbar(`Could not delete machine: ${apiErrorMessage(err)}`, "error");
        }
        await load();
      },
    });

  const filterFields = useMemo<FilterField[]>(
    () =>
      FILTER_FIELDS.map((f) => {
        if (f.type !== "select") return f;
        // The fixed lists in full; for master-backed fields, the names in use.
        const fixed = ALL_FIELDS.find((x) => x.key === f.id)?.options ?? [];
        const values = fixed.length
          ? fixed
          : [...new Set(records.map((r) => r[f.id]).filter(Boolean))].sort();
        return { ...f, options: values.map((v) => ({ label: v, value: v })) };
      }),
    [records],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records
      .filter((r) => {
        if (view !== "all" && r.activeStatus !== view) return false;
        if (insuredOnly && !insuredIds.has(r.machineId)) return false;
        if (q && !SEARCH_KEYS.some((key) => r[key].toLowerCase().includes(q))) return false;
        if (!filters?.rules.length) return true;
        const results = filters.rules.map((rule) => matchesRule(r, rule));
        return filters.condition === "OR" ? results.some(Boolean) : results.every(Boolean);
      })
      .sort((a, b) => (sort ? compare(a, b, sort) : b.createdAt.localeCompare(a.createdAt)));
  }, [records, search, view, insuredOnly, insuredIds, filters, sort]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / limit)));
  const pageRows = filtered.slice((safePage - 1) * limit, safePage * limit);

  const showOnly = (nextView: View, nextInsured = false) => {
    setView(nextView);
    setInsuredOnly(nextInsured);
    setPage(1);
  };

  /** Ascending, then descending, then back to newest first. */
  const sortBy = (key: ColumnKey) => {
    setSort((prev) =>
      prev?.key !== key ? { key, direction: "asc" } : prev.direction === "asc" ? { key, direction: "desc" } : null,
    );
    setPage(1);
  };

  const cards = [
    {
      label: "Total Machines",
      value: records.length,
      detail: `${pageRows.length} shown on this page`,
      icon: <PrecisionManufacturingOutlinedIcon />,
      tone: "text-blue-700 bg-blue-50",
      bar: "bg-blue-600",
      onClick: () => {
        setFilters(null);
        setSearch("");
        showOnly("all");
      },
    },
    {
      label: "Active Machines",
      value: records.filter((r) => r.activeStatus === "Active").length,
      detail: "Machine status is Active",
      icon: <CheckCircleOutlineIcon />,
      tone: "text-emerald-700 bg-emerald-50",
      bar: "bg-emerald-500",
      onClick: () => showOnly("Active"),
    },
    {
      label: "Insured Machines",
      value: insuredIds.size,
      unknown: coverages === null,
      detail: coverages === null ? "Coverage records could not be read" : "Has an active insurance document",
      icon: <VerifiedUserOutlinedIcon />,
      tone: "text-indigo-700 bg-indigo-50",
      bar: "bg-indigo-500",
      onClick: () => showOnly("all", true),
    },
    {
      label: "Inactive Machines",
      value: records.filter((r) => r.activeStatus === "Inactive").length,
      detail: "Machine status is Inactive",
      icon: <PauseCircleOutlineIcon />,
      tone: "text-rose-700 bg-rose-50",
      bar: "bg-rose-500",
      onClick: () => showOnly("Inactive"),
    },
  ];

  const handleExport = (format: "csv" | "xlsx") => {
    setExportAnchor(null);
    if (filtered.length === 0) {
      showSnackbar("No machines to export", "info");
      return;
    }
    const exportRows = filtered.map((r, i) => ({
      "S.No": i + 1,
      "Machine ID": r.machineId,
      ...Object.fromEntries(
        ALL_FIELDS.map((f) => [
          f.label,
          // Amounts stay plain numbers so the sheet can total them.
          f.type === "date" && r[f.key] ? formatDate(r[f.key]) : r[f.key],
        ]),
      ),
      "Supporting Documents": r.attachments.map((a) => a.name).join(", "),
    }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(exportRows), "Machines");
    XLSX.writeFile(workbook, `machines-${dayjs().format("YYYY-MM-DD")}.${format}`, { bookType: format });
    showSnackbar(`Machines exported as ${format === "csv" ? "CSV" : "Excel"}`, "success");
  };

  const renderCell = (r: MachineRecord, key: ColumnKey) => {
    if (key === "purchaseDate") return formatDate(r[key]);
    if (key === "insurableValue") return formatAmount(r[key]) || "—";
    if ((key === "operationalStatus" || key === "activeStatus") && r[key]) {
      return (
        <span
          className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase ${STATUS_STYLES[r[key]] ?? STATUS_STYLES.Inactive}`}
        >
          {r[key]}
        </span>
      );
    }
    return r[key] || "—";
  };

  return (
    <Box>
      {/* Right padding keeps the button clear of the floating Menu & Settings icon. */}
      <div className="flex justify-between items-center gap-2 mb-4 pr-10 md:pr-[68px]">
        <div className="flex items-center gap-2 min-w-0">
          <IconButton
            size="small"
            aria-label="Back to Insurance"
            onClick={() => navigate("/insurance")}
            className="!p-0.5 !text-gray-700 shrink-0"
          >
            <ChevronLeftIcon sx={{ fontSize: 20 }} />
          </IconButton>
          <div>
            <div className="font-semibold text-gray-800">Machine Master</div>
            <div className="text-gray-500 text-[12px]">
              Maintain machine details, purchase information, technical specifications and operational status.
            </div>
          </div>
        </div>
        <Button
          variant="contained"
          startIcon={<AddIcon fontSize="small" />}
          onClick={() => openForm()}
          disabled={loading}
          className="!bg-primary !whitespace-nowrap shrink-0"
        >
          Add Machine
        </Button>
      </div>

      {filters && (
        <Box sx={{ mb: 1, display: "flex", gap: 1, alignItems: "center", p: 1, bgcolor: "grey.100", borderRadius: 1, overflow: "auto" }}>
          <Typography variant="caption" color="textSecondary">
            Filters ({filters.condition}):
          </Typography>
          {filters.rules.map((rule) => {
            const field = filterFields.find((f) => f.id === rule.field);
            const show = (v: unknown) =>
              field?.type === "date" && v ? formatDate(dayjs(v as string).format("YYYY-MM-DD")) : String(v ?? "");
            return (
              <Chip
                key={rule.id}
                size="small"
                color="primary"
                variant="outlined"
                label={`${field?.label ?? rule.field} ${operatorLabels[rule.operator]} ${show(rule.value)}${rule.operator === "between" ? ` - ${show(rule.value2)}` : ""}`}
                onDelete={() => {
                  const rules = filters.rules.filter((x) => x.id !== rule.id);
                  setFilters(rules.length ? { ...filters, rules } : null);
                  setPage(1);
                }}
              />
            );
          })}
          <Button size="small" onClick={() => setFilters(null)}>
            Clear All
          </Button>
        </Box>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3 text-[12px]">
        {cards.map((card) => (
          <button
            type="button"
            key={card.label}
            aria-label={card.label}
            onClick={card.onClick}
            className="relative overflow-hidden rounded-xl border border-gray-200 px-4 py-2 shadow-sm text-left cursor-pointer"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium text-gray-500 truncate">{card.label}</div>
                <div className="text-xl font-semibold tracking-tight text-gray-900">
                  {unread || card.unknown ? "—" : card.value}
                </div>
              </div>
              <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg ${card.tone}`}>
                {card.icon}
              </div>
            </div>
            <div className="text-[10px] truncate text-gray-500" title={card.detail}>{card.detail}</div>
            <div className="absolute bottom-0 left-0 h-1 w-full bg-gray-100">
              <div
                className={`h-full ${card.bar}`}
                style={{ width: `${records.length ? (card.value / records.length) * 100 : 0}%` }}
              />
            </div>
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <TextField
          placeholder="Search by machine ID, number, name, category, manufacturer, model, serial number, department..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="min-w-[240px] flex-1"
          sx={{ minWidth: 240 }}
        />
        <div className="flex shrink-0 items-center overflow-hidden rounded-md border border-gray-300">
          {(["Active", "Inactive", "all"] as const).map((v) => (
            <Button
              key={v}
              variant={view === v ? "contained" : "text"}
              onClick={() => showOnly(v)}
              className={view === v ? "!bg-primary !text-white" : "!text-gray-600"}
              sx={{ borderRadius: 0, minWidth: 68, textTransform: "capitalize" }}
            >
              {v === "all" ? "All" : v}
            </Button>
          ))}
        </div>
        <Button variant="outlined" startIcon={<FilterAltOutlinedIcon />} onClick={() => setFilterOpen(true)} sx={{ flexShrink: 0 }}>
          Filters
          {filters && (
            <span className="bg-blue-700 text-white font-bold ml-2 rounded-full px-1.5 min-w-[20px] h-5 flex items-center justify-center text-[11px]">
              {filters.rules.length}
            </span>
          )}
        </Button>      
        
        <Button variant="outlined" startIcon={<DownloadOutlinedIcon />} onClick={(e) => setExportAnchor(e.currentTarget)} sx={{ flexShrink: 0 }}>
          Export
        </Button>
        <Menu anchorEl={exportAnchor} open={Boolean(exportAnchor)} onClose={() => setExportAnchor(null)}>
          <MenuItem className="!text-[12px]" onClick={() => handleExport("csv")}>
            Export as CSV
          </MenuItem>
          <MenuItem className="!text-[12px]" onClick={() => handleExport("xlsx")}>
            Export as Excel
          </MenuItem>
        </Menu>
      </div>

      <TableContainer
        className="!rounded-md !border !border-gray-200"
        sx={{ maxHeight: filters ? "calc(100vh - 380px)" : "calc(100vh - 335px)", minHeight: 160, overflowX: "auto" }}
      >
        <Table
          size="small"
          stickyHeader
          sx={{
            // Narrower than Vehicle Master's cells allow for, so all fourteen columns fit a laptop screen.
            minWidth: 1180,
            "& .MuiTableCell-head": { padding: "10px 4px !important" },
            "& .MuiTableCell-body": { padding: "4px 4px !important" },
            // The sort arrow takes room only on the sorted column; headings may wrap onto two lines.
            "& .MuiTableSortLabel-root:not(.Mui-active) .MuiTableSortLabel-icon": { display: "none" },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell className="!font-bold !whitespace-nowrap">S.No</TableCell>
              {COLUMNS.map(({ key, label }) => (
                <TableCell
                  key={key}
                  className="!font-bold"
                  sortDirection={sort?.key === key ? sort.direction : false}
                >
                  <TableSortLabel
                    active={sort?.key === key}
                    direction={sort?.key === key ? sort.direction : "asc"}
                    onClick={() => sortBy(key)}
                  >
                    {label}
                  </TableSortLabel>
                </TableCell>
              ))}
              <TableCell align="center" className="!font-bold !whitespace-nowrap">Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={COLUMN_COUNT} align="center">
                  {loading ? (
                    <Typography className="!text-[12px] !text-gray-500 py-6">Loading machines...</Typography>
                  ) : error ? (
                    <Box className="py-6">
                      <Typography className="!text-[12px] !text-red-600">Could not load machines: {error}</Typography>
                      <Button size="small" className="!text-[11px]" onClick={retry}>Retry</Button>
                    </Box>
                  ) : (
                    <Typography className="!text-[12px] !text-gray-500 py-6">No machines found</Typography>
                  )}
                </TableCell>
              </TableRow>
            ) : (
              pageRows.map((r, i) => (
                <TableRow key={r.machineId} sx={getRowColor(i)}>
                  <TableCell className="!text-[11px] !text-gray-700">{(safePage - 1) * limit + i + 1}</TableCell>
                  {COLUMNS.map(({ key }) => (
                    <TableCell key={key} className="!text-[11px] !text-gray-700 !whitespace-nowrap">
                      {renderCell(r, key)}
                    </TableCell>
                  ))}
                  <TableCell align="center" className="!whitespace-nowrap">
                    <Tooltip title="View">
                      <IconButton size="small" aria-label={`View ${r.machineCode}`} onClick={() => setViewFor(r)} className="!p-0.5 !text-blue-600">
                        <VisibilityOutlinedIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Edit">
                        <IconButton size="small" aria-label={`Edit ${r.machineCode}`} onClick={() => void openEdit(r)} disabled={Boolean(fetchingId)} className="!p-0.5 !text-amber-600">
                          {fetchingId === r.machineId ? (
                            <CircularProgress size={16} color="inherit" />
                          ) : (
                            <EditOutlinedIcon sx={{ fontSize: 16 }} />
                          )}
                        </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                        <IconButton size="small" aria-label={`Delete ${r.machineCode}`} onClick={() => handleDelete(r)} className="!p-0.5 !text-red-600">
                          <DeleteOutlineOutlinedIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {filtered.length > 0 && (
        <GlobalPagination
          total={filtered.length}
          page={safePage}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next);
            setPage(1);
          }}
          // 5 as well, so paging can be used with only a few machines.
          pageSizeOptions={[5, 10, 20, 50, 100]}
          showTotal
        />
      )}

      <FilterPopup
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        onApply={(next) => {
          setFilters(next.rules.length ? next : null);
          setPage(1);
        }}
        fields={filterFields}
        initialFilters={filters || undefined}
        title="Filter Machines"
      />

      {/* Mounted only while open, so the masters are read again for each opening. */}
      {form.open && (
        <MachineFormDialog
          key={form.key}
          open
          record={form.record}
          machines={records}
          onClose={() => setForm((prev) => ({ ...prev, open: false }))}
          onSaved={() => {
            void load();
            if (!form.record) setPage(1);
            setForm((prev) => ({ ...prev, open: false }));
          }}
        />
      )}

      <MachineViewDialog
        record={viewFor}
        onClose={() => setViewFor(null)}
        onEdit={(r) => {
          setViewFor(null);
          void openEdit(r);
        }}
      />
    </Box>
  );
}
