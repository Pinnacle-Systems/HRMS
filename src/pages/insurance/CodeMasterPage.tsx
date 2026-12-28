import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton,
  Menu, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlined";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import { Delete, Edit } from "@mui/icons-material";
import dayjs from "dayjs";
import * as XLSX from "xlsx";

import FilterPopup from "../../components/FilterPopup";
import { GlobalPagination } from "../../components/GlobalPagination";
import { useUI } from "../../context/Snackbar";
import type { FilterConfig, FilterField, FilterRule } from "../../types/filter";
import { operatorLabels } from "../../types/filterOperators";
import { applyFiltersToData } from "../../utils/filterUtils";
import { getRowColor } from "../const";
import { isSample, SAMPLE_MESSAGE } from "./sampleData";

/**
 * List, add, edit and delete for a Name / Code / Status master.
 * The caller supplies the records and saves them.
 */

type Status = "Active" | "Inactive";
type View = Status | "all";

export interface CodeRecord {
  id: string;
  name: string;
  code: string;
  status: Status;
  /** Foreign key to a Coverage Category; only coverages have one. */
  categoryId?: string;
}

export type CodeValues = Omit<CodeRecord, "id">;

const STATUS_STYLE: Record<Status, { bg: string; fg: string }> = {
  Active: { bg: "#dcfce7", fg: "#166534" },
  Inactive: { bg: "#f3f4f6", fg: "#374151" },
};

const EMPTY_FORM: CodeValues = { name: "", code: "", status: "Active" };

interface Props {
  /** "Coverage", "Coverage Category": used in titles, buttons and messages. */
  noun: string;
  plural: string;
  /** "Coverages", "Categories": used in the summary card titles. */
  cardNoun: string;
  description: string;
  rows: CodeRecord[];
  /** Static records listed after `rows`; they cannot be edited or deleted. */
  sampleRows?: CodeRecord[];
  /** Names the categories of the sample rows; never offered in the form. */
  sampleCategories?: CodeRecord[];
  loading?: boolean;
  /** Why the records could not be loaded. */
  error?: string;
  onRetry?: () => void;
  /** Creates, or updates when `id` is given. Resolves with the latest records; throws on failure. */
  onSave: (values: CodeValues, id?: string) => Promise<CodeRecord[]>;
  onDelete: (id: string) => Promise<void>;
  /** When given, the form requires one of these to be picked, below the name. */
  categories?: { rows: CodeRecord[]; loading: boolean; error: string };
}

export default function CodeMasterPage({
  noun, plural, cardNoun, description, rows, loading = false, error = "", onRetry, onSave, onDelete, categories,
  sampleRows = [], sampleCategories = [],
}: Props) {
  const { showSnackbar, showConfirmDialog } = useUI();
  const navigate = useNavigate();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState("");
  const [view, setView] = useState<View>("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState<FilterConfig | null>(null);
  const [exportAnchor, setExportAnchor] = useState<null | HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<{ name?: string; categoryId?: string; code?: string }>({});

  // Inactive categories cannot be newly picked, but a saved one stays visible.
  const categoryOptions = categories?.rows.filter((c) => c.status === "Active" || c.id === form.categoryId) ?? [];
  // Empty if nothing is picked, or the saved category has since been deleted.
  const categoryValue = categoryOptions.some((c) => c.id === form.categoryId) ? form.categoryId : "";

  // Everything in the table. The unique-code check still uses only the real `rows`.
  const listed = [...rows, ...sampleRows];
  const active = listed.filter((r) => r.status === "Active").length;
  const unavailable = loading || Boolean(error);
  // "coverage categories" -> "Coverage Categories"
  const pluralTitle = plural.replace(/\b\w/g, (c) => c.toUpperCase());
  // Coverages have an extra Coverage Category column.
  const columnCount = categories ? 6 : 5;
  const storedCategoryName = (id?: string) =>
    [...(categories?.rows ?? []), ...sampleCategories].find((c) => c.id === id)?.name ?? "";
  const categoryName = (id?: string) => storedCategoryName(id) || "—";

  /** The records that pass the status tab, the search box and the filter panel. */
  const applySearch = (list: CodeRecord[]) => {
    const q = search.trim().toLowerCase();
    const found = list
      .filter((r) => view === "all" || r.status === view)
      .map((record) => ({ record, name: record.name, code: record.code, category: storedCategoryName(record.categoryId) }))
      .filter((r) => !q || [r.name, r.category, r.code].some((v) => v.toLowerCase().includes(q)));
    if (!filters) return found.map((r) => r.record);
    // The shared evaluator knows "is empty" but not "is null", which means the same here.
    const rules = filters.rules.map((rule): FilterRule =>
      rule.operator === "isNull"
        ? { ...rule, operator: "isEmpty" }
        : rule.operator === "isNotNull"
          ? { ...rule, operator: "isNotEmpty" }
          : rule,
    );
    return applyFiltersToData(found, { ...filters, rules }).map((r) => r.record);
  };
  const filtered = applySearch(listed);
  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / limit)));
  const offset = (safePage - 1) * limit;
  const pageRows = filtered.slice(offset, offset + limit);

  const filterFields: FilterField[] = [
    { id: "name", label: "Name", type: "text" },
    ...(categories
      ? [{
          id: "category",
          label: "Coverage Category",
          type: "select" as const,
          options: [...new Set(listed.map((r) => storedCategoryName(r.categoryId)).filter(Boolean))]
            .sort()
            .map((v) => ({ label: v, value: v })),
        }]
      : []),
    { id: "code", label: "Code", type: "text" },
  ];

  const handleExport = (format: "csv" | "xlsx") => {
    setExportAnchor(null);
    if (filtered.length === 0) {
      showSnackbar(`No ${plural} to export`, "info");
      return;
    }
    const exportRows = filtered.map((r, i) => ({
      "S.No": i + 1,
      Name: r.name,
      ...(categories ? { "Coverage Category": storedCategoryName(r.categoryId) } : {}),
      Code: r.code,
      Status: r.status,
    }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(exportRows), pluralTitle);
    XLSX.writeFile(workbook, `${plural.replace(/ /g, "-")}-${dayjs().format("YYYY-MM-DD")}.${format}`, { bookType: format });
    showSnackbar(`${pluralTitle} exported as ${format === "csv" ? "CSV" : "Excel"}`, "success");
  };

  const openForm = (record?: CodeRecord) => {
    if (record && isSample(record.id)) {
      showSnackbar(SAMPLE_MESSAGE, "info");
      return;
    }
    setEditId(record?.id ?? null);
    setForm(
      record
        ? { name: record.name, code: record.code, status: record.status, categoryId: record.categoryId }
        : EMPTY_FORM,
    );
    setErrors({});
    setOpen(true);
  };

  const setField = (key: keyof CodeValues, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const close = () => {
    if (!saving) setOpen(false);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const values = { ...form, name: form.name.trim(), code: form.code.trim() };
    const duplicate = rows.some((r) => r.id !== editId && r.code.toLowerCase() === values.code.toLowerCase());
    const found = {
      name: values.name ? undefined : "Name is required",
      categoryId: categories && categoryValue === "" ? "Coverage Category is required" : undefined,
      code: !values.code ? "Code is required" : duplicate ? "This code already exists" : undefined,
    };
    setErrors(found);
    if (found.name || found.categoryId || found.code) return;

    try {
      setSaving(true);
      const latest = await onSave(values, editId ?? undefined);
      // Show the page that holds a new record.
      const index = applySearch([...latest, ...sampleRows]).findIndex((r) => r.code.toLowerCase() === values.code.toLowerCase());
      if (editId === null && index >= 0) setPage(Math.floor(index / limit) + 1);
      showSnackbar(`${noun} ${editId === null ? "saved" : "updated"} successfully`, "success");
      setOpen(false);
    } catch (err) {
      showSnackbar((err as Error).message || `Failed to save ${noun.toLowerCase()}`, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (record: CodeRecord) => {
    if (isSample(record.id)) {
      showSnackbar(SAMPLE_MESSAGE, "info");
      return;
    }
    showConfirmDialog({
      title: `Delete ${noun}`,
      message: `Are you sure you want to delete this ${noun.toLowerCase()}?`,
      confirmText: "Delete",
      variant: "danger",
      onConfirm: async () => {
        try {
          await onDelete(record.id);
          showSnackbar(`${noun} deleted successfully`, "success");
        } catch (err) {
          showSnackbar((err as Error).message || `Failed to delete ${noun.toLowerCase()}`, "error");
        }
      },
    });
  };

  // Same markup and classes as the cards on the Vehicle Master page.
  const cards = [
    {
      label: `Total ${cardNoun}`,
      value: listed.length,
      detail: `${pageRows.length} shown on this page`,
      icon: <ShieldOutlinedIcon />,
      tone: "text-blue-700 bg-blue-50",
      bar: "bg-blue-600",
    },
    {
      label: `Active ${cardNoun}`,
      value: active,
      detail: `${noun} status is Active`,
      icon: <CheckCircleOutlineIcon />,
      tone: "text-emerald-700 bg-emerald-50",
      bar: "bg-emerald-500",
    },
  ];

  return (
    // No padding of its own, to match the Vehicle Master header.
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
            <div className="font-semibold text-gray-800">{noun} Master</div>
            <div className="text-gray-500 text-[12px]">{description}</div>
          </div>
        </div>
        <Button
          variant="contained"
          startIcon={<AddIcon fontSize="small" />}
          onClick={() => openForm()}
          disabled={unavailable}
          className="!bg-primary !whitespace-nowrap shrink-0"
        >
          New {noun}
        </Button>
      </div>

      {filters && (
        <Box sx={{ mb: 1, display: "flex", gap: 1, alignItems: "center", p: 1, bgcolor: "grey.100", borderRadius: 1, overflow: "auto" }}>
          <Typography variant="caption" color="textSecondary">
            Filters ({filters.condition}):
          </Typography>
          {filters.rules.map((rule) => (
            <Chip
              key={rule.id}
              size="small"
              color="primary"
              variant="outlined"
              label={`${filterFields.find((f) => f.id === rule.field)?.label ?? rule.field} ${operatorLabels[rule.operator]} ${String(rule.value ?? "")}`}
              onDelete={() => {
                const rules = filters.rules.filter((x) => x.id !== rule.id);
                setFilters(rules.length ? { ...filters, rules } : null);
                setPage(1);
              }}
            />
          ))}
          <Button size="small" onClick={() => setFilters(null)}>
            Clear All
          </Button>
        </Box>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3 text-[12px]">
        {cards.map((card) => (
          <div
            key={card.label}
            className="relative overflow-hidden rounded-xl border border-gray-200 px-4 py-2 shadow-sm text-left"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium text-gray-500 truncate">{card.label}</div>
                <div className="text-xl font-semibold tracking-tight text-gray-900">
                  {unavailable ? "—" : card.value}
                </div>
              </div>
              <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg ${card.tone}`}>
                {card.icon}
              </div>
            </div>
            <div className="text-[10px] truncate text-gray-500">{card.detail}</div>
            <div className="absolute bottom-0 left-0 h-1 w-full bg-gray-100">
              <div
                className={`h-full ${card.bar}`}
                style={{ width: `${listed.length ? (card.value / listed.length) * 100 : 0}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <TextField
          placeholder={`Search by name, ${categories ? "coverage " : ""}category or code...`}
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
              onClick={() => {
                setView(v);
                setPage(1);
              }}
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
        <Button variant="outlined" startIcon={<DownloadOutlinedIcon />} onClick={(e) => setExportAnchor(e.currentTarget)} disabled={unavailable} sx={{ flexShrink: 0 }}>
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

      <FilterPopup
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        onApply={(next) => {
          setFilters(next.rules.length ? next : null);
          setPage(1);
        }}
        fields={filterFields}
        initialFilters={filters || undefined}
        title={`Filter ${pluralTitle}`}
      />

      <TableContainer
        className="!rounded-md !border !border-gray-200"
        // Leave the same room as Vehicle Master so the pagination stays in view.
        sx={{ maxHeight: `calc(100vh - ${filters ? 380 : 335}px)`, minHeight: 160 }}
      >
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell className="!font-bold" sx={{ width: 72 }}>S.No</TableCell>
              <TableCell className="!font-bold">Name</TableCell>
              {categories && <TableCell className="!font-bold">Coverage Category</TableCell>}
              <TableCell className="!font-bold">Code</TableCell>
              <TableCell className="!font-bold">Status</TableCell>
              <TableCell className="!font-bold" align="right" sx={{ width: 96 }}>Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {unavailable ? (
              <TableRow>
                <TableCell colSpan={columnCount} align="center" className="!py-8">
                  {loading ? (
                    <CircularProgress size={18} />
                  ) : (
                    <>
                      <Typography className="!text-[12px] !text-red-600">{error}</Typography>
                      <Button size="small" className="!text-[11px]" onClick={onRetry}>Retry</Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} align="center" className="!py-8">
                  <Typography className="!text-[12px] !text-gray-500 py-6">No {plural} found</Typography>
                </TableCell>
              </TableRow>
            ) : (
              pageRows.map((r, i) => {
                const style = STATUS_STYLE[r.status];
                return (
                  <TableRow key={r.id} sx={getRowColor(i)}>
                    <TableCell className="!text-[11px] !text-gray-600">{offset + i + 1}</TableCell>
                    <TableCell className="!text-[11px] !text-gray-800 font-medium">{r.name}</TableCell>
                    {categories && (
                      <TableCell className="!text-[11px] !text-gray-600">{categoryName(r.categoryId)}</TableCell>
                    )}
                    <TableCell className="!text-[11px] !text-gray-600">{r.code}</TableCell>
                    <TableCell>
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase"
                        style={{ background: style.bg, color: style.fg }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: style.fg }} />
                        {r.status}
                      </span>
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Edit">
                        <IconButton
                          size="small"
                          aria-label={`Edit ${r.name}`}
                          onClick={() => openForm(r)}
                          className="!p-0.5 !text-amber-600"
                        >
                          <Edit sx={{ fontSize: "15px !important" }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton
                          size="small"
                          color="error"
                          aria-label={`Delete ${r.name}`}
                          onClick={() => handleDelete(r)}
                          className="!p-0.5 !ml-1"
                        >
                          <Delete sx={{ fontSize: "15px !important" }} />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                );
              })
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
        />
      )}

      <Dialog open={open} onClose={close} maxWidth="xs" fullWidth>
        <DialogTitle className="!py-2 !px-3 !border-b border-gray-200">
          <Box className="flex items-center justify-between">
            <span className="text-[12px] text-gray-800">{editId === null ? "Add" : "Edit"} {noun}</span>
            <IconButton size="small" aria-label="close" onClick={close}>
              <CloseIcon fontSize="small" className="text-gray-800 !w-4" />
            </IconButton>
          </Box>
        </DialogTitle>
        {/* noValidate: the messages under the fields replace the browser's own. */}
        <form noValidate onSubmit={handleSubmit} className="contents">
          <DialogContent className="!px-2 !py-4">
            <Stack spacing={2.5}>
              <TextField
                label="Name"
                required
                autoFocus
                value={form.name}
                onChange={(e) => setField("name", e.target.value)}
                error={Boolean(errors.name)}
                helperText={errors.name}
              />
            {categories && (
              <TextField
                select
                label="Coverage Category"
                required
                value={categoryValue}
                onChange={(e) => setField("categoryId", e.target.value)}
                error={Boolean(errors.categoryId)}
                helperText={
                  categories.error
                    ? `Could not load coverage categories: ${categories.error}`
                    : categories.loading
                      ? "Loading categories..."
                      : (errors.categoryId ??
                        (categoryOptions.length === 0
                          ? "No active categories. Add one under Masters > Coverage Category."
                          : undefined))
                }
              >
                {categoryOptions.length === 0 && (
                  <MenuItem value="" disabled>
                    No categories
                  </MenuItem>
                )}
                {categoryOptions.map((c) => (
                  <MenuItem key={c.id} value={c.id}>
                    {c.name}
                  </MenuItem>
                ))}
              </TextField>
            )}
              <TextField
                label="Code"
                required
                value={form.code}
                onChange={(e) => setField("code", e.target.value)}
                error={Boolean(errors.code)}
                helperText={errors.code}
              />
              <TextField
                select
                label="Status"
                value={form.status}
                onChange={(e) => setField("status", e.target.value)}
              >
                <MenuItem value="Active">Active</MenuItem>
                <MenuItem value="Inactive">Inactive</MenuItem>
              </TextField>
            </Stack>
          </DialogContent>
          <DialogActions className="!border-t !border-gray-200">
            <Button size="small" variant="outlined" className="!text-gray-800 !border-gray-200" onClick={close} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" size="small" variant="contained" className="!bg-primary" disabled={saving}>
              {saving ? "Saving..." : editId === null ? "Save" : "Update"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
