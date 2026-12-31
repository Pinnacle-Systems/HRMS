import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Button, Chip, CircularProgress, IconButton, Menu, MenuItem, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import DirectionsCarFilledOutlinedIcon from "@mui/icons-material/DirectionsCarFilledOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlined";
import VerifiedUserOutlinedIcon from "@mui/icons-material/VerifiedUserOutlined";
import EventBusyOutlinedIcon from "@mui/icons-material/EventBusyOutlined";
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
import { getRowColor } from "../../const";
import VehicleFormDialog from "./VehicleFormDialog";
import VehicleViewDialog from "./VehicleViewDialog";
import { apiErrorMessage, getVehicle, listVehicles, vehicleImageSrc, removeVehicle } from "./vehicleApi";
import {
  ALL_SECTIONS, formatDate, isInsuranceExpired, isInsured,
  type VehicleFieldKey, type VehicleRecord,
} from "./vehicleData";
import { MASTER_FIELDS, MASTER_FIELD_KEYS, useVehicleMasters } from "./vehicleMasters";

type View = "Active" | "Inactive" | "all";
type CardFilter = "insured" | "expired" | null;

const FILTER_FIELDS: { id: VehicleFieldKey; label: string; type: "text" | "select" | "date" }[] = [
  { id: "vehicleType", label: "Vehicle Type", type: "select" },
  { id: "vehicleCategory", label: "Vehicle Category", type: "select" },
  { id: "fuelType", label: "Fuel Type", type: "select" },
  { id: "make", label: "Make / Manufacturer", type: "text" },
  { id: "manufacturingYear", label: "Manufacturing Year", type: "text" },
  { id: "insuranceCompany", label: "Insurance Company", type: "text" },
  { id: "policyExpiryDate", label: "Policy Expiry Date", type: "date" },
];

function matchesRule(record: VehicleRecord, rule: FilterRule): boolean {
  const isDate = rule.field === "policyExpiryDate";
  const toText = (v: unknown) =>
    isDate && v ? dayjs(v as string).format("YYYY-MM-DD") : String(v ?? "").trim().toLowerCase();
  const value = toText(record[rule.field as VehicleFieldKey]);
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
    case "contains":
      return value.includes(target);
    case "notContains":
      return !value.includes(target);
    case "startsWith":
      return value.startsWith(target);
    case "endsWith":
      return value.endsWith(target);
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

export default function VehicleMasterPage() {
  const { showSnackbar, showConfirmDialog } = useUI();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [view, setView] = useState<View>("all");
  const [cardFilter, setCardFilter] = useState<CardFilter>(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState<FilterConfig | null>(null);
  const [exportAnchor, setExportAnchor] = useState<null | HTMLElement>(null);
  const [viewFor, setViewFor] = useState<VehicleRecord | null>(null);
  const [form, setForm] = useState<{ open: boolean; record?: VehicleRecord; key: number }>({
    open: false,
    key: 0,
  });

  const masters = useVehicleMasters();
  const [serverRows, setServerRows] = useState<VehicleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [fetching, setFetching] = useState<{ id: string; mode: "view" | "edit" } | null>(null);
  const loadServer = useCallback(() => {
    listVehicles()
      .then(
        (list) => {
          setServerRows(list);
          setLoadError("");
        },
        (err) => setLoadError(apiErrorMessage(err)),
      )
      .finally(() => setLoading(false));
  }, []);
  useEffect(loadServer, [loadServer]);
  const retry = () => {
    setLoading(true);
    loadServer();
  };
  // Nothing to count or list yet.
  const unavailable = serverRows.length === 0 && (loading || Boolean(loadError));

  // Show the masters' current names, so a rename there is reflected here.
  const rows = useMemo(
    () =>
      serverRows.map((record) => {
        const shown = { ...record };
        MASTER_FIELD_KEYS.forEach((key) => {
          const id = record[MASTER_FIELDS[key].idKey];
          shown[key] = masters.options[key].find((o) => o.id === id)?.name ?? record[key];
        });
        return shown;
      }),
    [serverRows, masters.options],
  );
  /** Opens Add, or Edit when a record is given. */
  const openForm = (record?: VehicleRecord) => {
    masters.reload();
    setForm((prev) => ({ open: true, record, key: prev.key + 1 }));
  };
  // The ref blocks a second request at once; the state greys out the row's icon.
  const deleteRequests = useRef(new Set<string>());
  const [deletingIds, setDeletingIds] = useState<string[]>([]);

  const deleteRow = async (row: VehicleRecord) => {
    if (deleteRequests.current.has(row.id)) return;
    deleteRequests.current.add(row.id);
    setDeletingIds([...deleteRequests.current]);
    try {
      await removeVehicle(row.id);
      // The table and the summary cards are both worked out from this list.
      setServerRows((list) => list.filter((r) => r.id !== row.id));
      showSnackbar("Vehicle deleted successfully.", "success");
    } catch (err) {
      showSnackbar(apiErrorMessage(err), "error");
    } finally {
      deleteRequests.current.delete(row.id);
      setDeletingIds([...deleteRequests.current]);
    }
  };

  const confirmDelete = (row: VehicleRecord) =>
    showConfirmDialog({
      title: "Delete Vehicle?",
      message: "Are you sure you want to delete this vehicle?",
      confirmText: "Delete",
      cancelText: "Cancel",
      variant: "danger",
      onConfirm: () => void deleteRow(row),
    });

  /** Reads the vehicle again by its Vehicle ID, so the popup shows what the server holds now. */
  const openWithDetails = async (row: VehicleRecord, mode: "view" | "edit") => {
    setFetching({ id: row.id, mode });
    try {
      if (!row.vehicleId) throw new Error("This record has no Vehicle ID");
      // The list's database id is kept, in case the reply leaves it out.
      const record = { ...(await getVehicle(row.vehicleId)), id: row.id };
      if (mode === "view") setViewFor(record);
      else openForm(record);
    } catch (err) {
      showSnackbar(`Could not load vehicle details: ${apiErrorMessage(err)}`, "error");
    } finally {
      setFetching(null);
    }
  };

  const filterFields = useMemo<FilterField[]>(
    () =>
      FILTER_FIELDS.map((f) => ({
        ...f,
        options:
          f.type === "select"
            ? [...new Set(rows.map((r) => r[f.id]).filter(Boolean))]
                .sort()
                .map((v) => ({ label: v, value: v }))
            : undefined,
      })),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows
      .filter((r) => {
        if (view !== "all" && r.status !== view) return false;
        if (cardFilter === "insured" && !isInsured(r)) return false;
        if (cardFilter === "expired" && !isInsuranceExpired(r)) return false;
        if (
          q &&
          ![r.vehicleNumber, r.vehicleId, r.ownerName, r.mobile, r.policyNumber].some((v) =>
            (v || "").toLowerCase().includes(q),
          )
        ) {
          return false;
        }
        if (!filters?.rules.length) return true;
        const results = filters.rules.map((rule) => matchesRule(r, rule));
        return filters.condition === "OR" ? results.some(Boolean) : results.every(Boolean);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [rows, search, view, cardFilter, filters]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / limit)));
  const pageRows = filtered.slice((safePage - 1) * limit, safePage * limit);

  const showOnly = (nextView: View, nextCard: CardFilter) => {
    setView(nextView);
    setCardFilter(nextCard);
    setPage(1);
  };

  const cards = [
    {
      label: "Total Vehicles",
      value: rows.length,
      detail: `${pageRows.length} shown on this page`,
      icon: <DirectionsCarFilledOutlinedIcon />,
      tone: "text-blue-700 bg-blue-50",
      bar: "bg-blue-600",
      onClick: () => {
        setFilters(null);
        setSearch("");
        showOnly("all", null);
      },
    },
    {
      label: "Active Vehicles",
      value: rows.filter((r) => r.status === "Active").length,
      detail: "Vehicle status is Active",
      icon: <CheckCircleOutlineIcon />,
      tone: "text-emerald-700 bg-emerald-50",
      bar: "bg-emerald-500",
      onClick: () => showOnly("Active", null),
    },
    {
      label: "Insured Vehicles",
      value: rows.filter(isInsured).length,
      detail: "Policy not yet expired",
      icon: <VerifiedUserOutlinedIcon />,
      tone: "text-indigo-700 bg-indigo-50",
      bar: "bg-indigo-500",
      onClick: () => showOnly("all", "insured"),
    },
    {
      label: "Insurance Expired Vehicles",
      value: rows.filter(isInsuranceExpired).length,
      detail: "Policy expiry date has passed",
      icon: <EventBusyOutlinedIcon />,
      tone: "text-rose-700 bg-rose-50",
      bar: "bg-rose-500",
      onClick: () => showOnly("all", "expired"),
    },
  ];

  const handleExport = (format: "csv" | "xlsx") => {
    setExportAnchor(null);
    if (filtered.length === 0) {
      showSnackbar("No vehicles to export", "info");
      return;
    }
    const exportRows = filtered.map((r, i) => ({
      "S.No": i + 1,
      "Vehicle ID": r.vehicleId,
      ...Object.fromEntries(
        ALL_SECTIONS.flatMap((s) => s.fields).map((f) => [
          f.label,
          f.type === "date" && r[f.key] ? formatDate(r[f.key]) : r[f.key],
        ]),
      ),
    }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(exportRows), "Vehicles");
    XLSX.writeFile(workbook, `vehicles-${dayjs().format("YYYY-MM-DD")}.${format}`, { bookType: format });
    showSnackbar(`Vehicles exported as ${format === "csv" ? "CSV" : "Excel"}`, "success");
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
            <div className="font-semibold text-gray-800">Vehicle Master</div>
            <div className="text-gray-500 text-[12px]">
              Maintain vehicle, owner, registration and insurance details.
            </div>
          </div>
        </div>
        <Button
          variant="contained"
          startIcon={<AddIcon fontSize="small" />}
          onClick={() => openForm()}
          className="!bg-primary !whitespace-nowrap shrink-0"
        >
          Add Vehicle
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
            onClick={card.onClick}
            className="relative overflow-hidden rounded-xl border border-gray-200 px-4 py-2 shadow-sm text-left cursor-pointer"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium text-gray-500 truncate">{card.label}</div>
                <div className="text-xl font-semibold tracking-tight text-gray-900">{unavailable ? "—" : card.value}</div>
              </div>
              <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg ${card.tone}`}>
                {card.icon}
              </div>
            </div>
            <div className="text-[10px] truncate text-gray-500">{card.detail}</div>
            <div className="absolute bottom-0 left-0 h-1 w-full bg-gray-100">
              <div
                className={`h-full ${card.bar}`}
                style={{ width: `${rows.length ? (card.value / rows.length) * 100 : 0}%` }}
              />
            </div>
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <TextField
          placeholder="Search by vehicle number, vehicle ID, owner name, mobile number, policy number..."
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
              onClick={() => showOnly(v, null)}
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
            minWidth: 1300,
            "& .MuiTableCell-head": { padding: "10px 8px !important" },
            "& .MuiTableCell-body": { padding: "4px 8px !important" },
          }}
        >
          <TableHead>
            <TableRow>
              {[
                "S.No", "Vehicle ID", "Vehicle Number", "Vehicle Type", "Make / Manufacturer",
                "Model", "Manufacturing Year", "Owner Name", "Mobile Number", "Insurance Company",
                "Policy Expiry Date", "Vehicle Status", "Action",
              ].map((h) => (
                <TableCell key={h} align={h === "Action" ? "center" : "left"} className="!font-bold !whitespace-nowrap">
                  {h}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {unavailable ? (
              <TableRow>
                <TableCell colSpan={13} align="center" className="!py-8">
                  {loading ? (
                    <CircularProgress size={18} />
                  ) : (
                    <>
                      <Typography className="!text-[12px] !text-red-600">Could not load vehicles: {loadError}</Typography>
                      <Button size="small" className="!text-[11px]" onClick={retry}>Retry</Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ) : pageRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={13} align="center">
                  <Typography className="!text-[12px] !text-gray-500 py-6">
                    No vehicles found
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              pageRows.map((r, i) => (
                <TableRow key={r.id} sx={getRowColor(i)}>
                  {[
                    (safePage - 1) * limit + i + 1, r.vehicleId, r.vehicleNumber, r.vehicleType, r.make,
                    r.model, r.manufacturingYear, r.ownerName, r.mobile, r.insuranceCompany,
                  ].map((value, col) => (
                    <TableCell key={col} className="!text-[11px] !text-gray-700 !whitespace-nowrap">
                      {/* The picture sits beside the Vehicle Number. */}
                      {col === 2 && r.vehicleImageUrl && (
                        <img
                          src={vehicleImageSrc(r.vehicleImageUrl)}
                          alt=""
                          className="mr-1.5 inline-block h-6 w-8 rounded border border-gray-200 object-cover align-middle"
                        />
                      )}
                      {value || "—"}
                    </TableCell>
                  ))}
                  <TableCell className={`!text-[11px] !whitespace-nowrap ${isInsuranceExpired(r) ? "!text-red-600 !font-semibold" : "!text-gray-700"}`}>
                    {formatDate(r.policyExpiryDate)}
                  </TableCell>
                  <TableCell>
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase ${r.status === "Active" ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-600"}`}
                    >
                      {r.status}
                    </span>
                  </TableCell>
                  <TableCell align="center" className="!whitespace-nowrap">
                    <Tooltip title="View">
                      <IconButton size="small" aria-label={`View ${r.vehicleNumber}`} onClick={() => void openWithDetails(r, "view")} disabled={Boolean(fetching)} className="!p-0.5 !text-blue-600">
                        {fetching?.id === r.id && fetching.mode === "view" ? <CircularProgress size={14} /> : <VisibilityOutlinedIcon sx={{ fontSize: 16 }} />}
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Edit">
                      <IconButton size="small" aria-label={`Edit ${r.vehicleNumber}`} onClick={() => void openWithDetails(r, "edit")} disabled={Boolean(fetching)} className="!p-0.5 !text-amber-600">
                        {fetching?.id === r.id && fetching.mode === "edit" ? <CircularProgress size={14} /> : <EditOutlinedIcon sx={{ fontSize: 16 }} />}
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" aria-label={`Delete ${r.vehicleNumber}`} onClick={() => confirmDelete(r)} disabled={deletingIds.includes(r.id)} className="!p-0.5 !text-red-600">
                        {deletingIds.includes(r.id) ? <CircularProgress size={14} /> : <DeleteOutlineOutlinedIcon sx={{ fontSize: 16 }} />}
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
          pageSizeOptions={[10, 20, 50, 100]}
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
        title="Filter Vehicles"
      />

      <VehicleFormDialog
        key={form.key}
        open={form.open}
        record={form.record}
        vehicles={rows}
        masters={masters}
        onClose={() => setForm((prev) => ({ ...prev, open: false }))}
        onSaved={(saved) => {
          // Shown at once, then replaced by the server's list.
          setServerRows((prev) =>
            prev.some((r) => r.id === saved.id) ? prev.map((r) => (r.id === saved.id ? saved : r)) : [saved, ...prev],
          );
          loadServer();
          if (!form.record) setPage(1);
          setForm((prev) => ({ ...prev, open: false }));
        }}
      />

      <VehicleViewDialog
        record={viewFor}
        onClose={() => setViewFor(null)}
        onEdit={(r) => {
          setViewFor(null);
          void openWithDetails(r, "edit");
        }}
      />
    </Box>
  );
}
