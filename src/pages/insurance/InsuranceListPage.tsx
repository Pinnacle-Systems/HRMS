import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Avatar,
  Box,
  Button,
  IconButton,
  InputAdornment,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import HourglassEmptyOutlinedIcon from "@mui/icons-material/HourglassEmptyOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import CloseIcon from "@mui/icons-material/Close";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";

import { useUI } from "../../context/Snackbar";
import { getRowColor } from "../const";
import { insuranceService } from "../../services/modules/insurance";
import {
  formatInsurancePeriod,
  getInitials,
  type InsuranceRecord,
  type InsuranceStatus,
} from "./insuranceData";
import { ItemLabel, StatusChip } from "./InsuranceShared";
import InsuranceViewDialog from "./InsuranceViewDialog";
import InsuranceFormDialog from "./InsuranceFormDialog";

const PAGE_SIZE = 15;

export interface InsuranceListPageProps {
  /** Opens the Add/Edit modal immediately over the list (used by /insurance/add & /insurance/edit/:id). */
  initialMode?: "add" | "edit";
  initialRecordId?: string;
}

export default function InsuranceListPage({
  initialMode,
  initialRecordId,
}: InsuranceListPageProps = {}) {
  const navigate = useNavigate();
  const { showSnackbar, showConfirmDialog } = useUI();

  const [rows, setRows] = useState<InsuranceRecord[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  const [view, setView] = useState<InsuranceStatus | "all">("all");
  const [page, setPage] = useState(1);
  const [viewFor, setViewFor] = useState<InsuranceRecord | null>(null);
  const [formModal, setFormModal] = useState<{ open: boolean; recordId?: string }>(() => ({
    open: Boolean(initialMode),
    recordId: initialMode === "edit" ? initialRecordId : undefined,
  }));

  useEffect(() => {
    if (initialMode) {
      setFormModal({
        open: true,
        recordId: initialMode === "edit" ? initialRecordId : undefined,
      });
    }
  }, [initialMode, initialRecordId]);

  const closeFormModal = useCallback(() => {
    setFormModal({ open: false, recordId: undefined });
    // /insurance/add and /insurance/edit/:id return to the list once the dialog closes.
    if (initialMode) navigate("/insurance/insurance");
  }, [initialMode, navigate]);

  const openAddModal = useCallback(() => {
    setFormModal({ open: true, recordId: undefined });
  }, []);

  const openEditModal = useCallback((record: InsuranceRecord) => {
    setFormModal({ open: true, recordId: record.id });
  }, []);

  const requestId = useRef(0);
  const reload = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const data = await insuranceService.list();
      if (id !== requestId.current) return;
      setRows(data);
      setLoadError(false);
    } catch (err) {
      if (id !== requestId.current) return;
      const e = err as { response?: { data?: { message?: string } }; message?: string };
      setRows([]);
      setLoadError(true);
      showSnackbar(
        e.response?.data?.message || e.message || "Could not load insurance records.",
        "error",
      );
    }
  }, [showSnackbar]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sorted = [...rows].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    const inView = view === "all" ? sorted : sorted.filter((r) => r.status === view);
    if (!q) return inView;
    return inView.filter((r) => {
      const period = formatInsurancePeriod(r.startDate, r.endDate).toLowerCase();
      return (
        r.proposerName.toLowerCase().includes(q) ||
        r.item.toLowerCase().includes(q) ||
        r.policyNo.toLowerCase().includes(q) ||
        r.claimNo.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q) ||
        period.includes(q)
      );
    });
  }, [rows, search, view]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const stats = useMemo(
    () => ({
      total: rows.length,
      active: rows.filter((r) => r.status === "Active").length,
      pending: rows.filter((r) => r.status === "Pending").length,
      inactive: rows.filter((r) => r.status === "Inactive").length,
    }),
    [rows],
  );

  const showOnly = (next: InsuranceStatus | "all") => {
    setView(next);
    setPage(1);
  };

  // Same card design as the Vehicle Master page.
  const cards = [
    {
      label: "Total Insurance",
      value: stats.total,
      detail: `${pageRows.length} shown on this page`,
      icon: <DescriptionOutlinedIcon />,
      tone: "text-blue-700 bg-blue-50",
      bar: "bg-blue-600",
      onClick: () => {
        setSearch("");
        showOnly("all");
      },
    },
    {
      label: "Active Insurance",
      value: stats.active,
      detail: "Policy status is Active",
      icon: <CheckCircleOutlinedIcon />,
      tone: "text-emerald-700 bg-emerald-50",
      bar: "bg-emerald-500",
      onClick: () => showOnly("Active"),
    },
    {
      label: "Pending Insurance",
      value: stats.pending,
      detail: "Policy status is Pending",
      icon: <HourglassEmptyOutlinedIcon />,
      tone: "text-indigo-700 bg-indigo-50",
      bar: "bg-indigo-500",
      onClick: () => showOnly("Pending"),
    },
    {
      label: "Inactive Insurance",
      value: stats.inactive,
      detail: "Policy status is Inactive",
      icon: <BlockOutlinedIcon />,
      tone: "text-rose-700 bg-rose-50",
      bar: "bg-rose-500",
      onClick: () => showOnly("Inactive"),
    },
  ];

  const handleDelete = (record: InsuranceRecord) => {
    showConfirmDialog({
      title: "Delete Insurance Record",
      message: `Are you sure you want to delete the insurance record for "${record.proposerName}"${
        record.policyNo ? ` (Policy No: ${record.policyNo})` : ""
      }? This action cannot be undone.`,
      confirmText: "Delete",
      cancelText: "Cancel",
      variant: "danger",
      onConfirm: () => {
        void (async () => {
          try {
            await insuranceService.remove(record.id);
            showSnackbar("Insurance record deleted successfully", "success");
            await reload();
          } catch (err) {
            const e = err as { response?: { data?: { message?: string } }; message?: string };
            showSnackbar(
              e.response?.data?.message || e.message || "Could not delete insurance record.",
              "error",
            );
          }
        })();
      },
    });
  };

  return (
    <Box className="p-1.5">
      {/* Right padding keeps the button clear of the floating Menu & Settings icon. */}
      <div className="flex justify-between items-center gap-2 mb-4 pr-10 md:pr-[68px]">
        <div className="flex items-center gap-2 min-w-0">
          <IconButton
            size="small"
            aria-label="Back to Insurance Dashboard"
            onClick={() => navigate("/insurance")}
            className="!p-0.5 !text-gray-700 shrink-0"
          >
            <ChevronLeftIcon sx={{ fontSize: 20 }} />
          </IconButton>
          <div>
            <div className="!font-bold !text-gray-800 text-[12px]">Coverage Management</div>
            <div className="text-gray-500 text-[12px]">
              Manage vehicle, machine, and company insurance policies, periods and claims.
            </div>
          </div>
        </div>
        <Button
          variant="contained"
          startIcon={<AddIcon fontSize="small" />}
          onClick={openAddModal}
          className="!bg-primary !whitespace-nowrap shrink-0 !relative !-top-1.5 md:!left-1.5"
        >
          Add Coverage
        </Button>
      </div>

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
                <div className="text-xl font-semibold tracking-tight text-gray-900">{card.value}</div>
              </div>
              <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg ${card.tone}`}>
                {card.icon}
              </div>
            </div>
            <div className="text-[10px] truncate text-gray-500">{card.detail}</div>
            <div className="absolute bottom-0 left-0 h-1 w-full bg-gray-100">
              <div
                className={`h-full ${card.bar}`}
                style={{ width: `${stats.total ? (card.value / stats.total) * 100 : 0}%` }}
              />
            </div>
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <TextField
          placeholder="Search proposer, policy, claim, item..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="min-w-[240px] flex-1"
          sx={{ minWidth: 240 }}
          slotProps={{
            input: {
              endAdornment: search ? (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    aria-label="clear search"
                    onClick={() => {
                      setSearch("");
                      setPage(1);
                    }}
                    className="!p-0.5"
                  >
                    <CloseIcon sx={{ fontSize: 13 }} className="text-gray-500" />
                  </IconButton>
                </InputAdornment>
              ) : null,
            },
          }}
        />
        <div className="flex shrink-0 items-center overflow-hidden rounded-md border border-gray-300">
          {(["Active", "Pending", "Inactive", "all"] as const).map((v) => (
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
      </div>

      {/* Horizontal scroll stays inside the table container only */}
      <TableContainer
        className="!rounded-md !border !border-gray-200"
        sx={{ maxHeight: "calc(100vh - 335px)", minHeight: 160, overflowX: "auto", maxWidth: "100%" }}
      >
        <Table size="small" stickyHeader sx={{ minWidth: 960 }}>
          <TableHead>
            <TableRow>
              {[
                "S.No",
                "Proposer's Name",
                "Item",
                "Policy No",
                "Period Of Insurance",
                "Claim No",
                "Status",
              ].map((h) => (
                <TableCell key={h} className="!font-bold !whitespace-nowrap">
                  {h}
                </TableCell>
              ))}
              <TableCell align="center" className="!font-bold !whitespace-nowrap" sx={{ width: 120 }}>
                Action
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} align="center" className="!py-8">
                  <Typography className="!text-[12px] !text-gray-500 py-6">
                    {loadError
                      ? "Could not load insurance records"
                      : search.trim() || view !== "all"
                        ? "No matching insurance records found"
                        : "No insurance records found"}
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              pageRows.map((r, i) => (
                <TableRow key={r.id} sx={getRowColor(i)}>
                  <TableCell className="!text-[11px] !text-gray-600">
                    {(safePage - 1) * PAGE_SIZE + i + 1}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <Avatar
                        sx={{
                          width: 24,
                          height: 24,
                          fontSize: 10,
                          bgcolor: "var(--color-primary-100)",
                          color: "var(--color-primary)",
                        }}
                      >
                        {getInitials(r.proposerName)}
                      </Avatar>
                      <span className="text-[11px] font-semibold text-gray-800 uppercase">
                        {r.proposerName}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <ItemLabel item={r.item} />
                  </TableCell>
                  <TableCell className="!text-[11px] !text-gray-700 !whitespace-nowrap">
                    {r.policyNo || "—"}
                  </TableCell>
                  <TableCell className="!text-[11px] !text-gray-600 !whitespace-nowrap">
                    {formatInsurancePeriod(r.startDate, r.endDate)}
                  </TableCell>
                  <TableCell className="!text-[11px] !text-gray-700 !whitespace-nowrap">
                    {r.claimNo || "—"}
                  </TableCell>
                  <TableCell>
                    <StatusChip status={r.status} />
                  </TableCell>
                  <TableCell align="center">
                    <Stack direction="row" spacing={0.25} sx={{ justifyContent: "center" }}>
                      <Tooltip title="View">
                        <IconButton
                          size="small"
                          aria-label={`View ${r.proposerName}`}
                          onClick={() => setViewFor(r)}
                          className="!p-0.5 !text-blue-600"
                        >
                          <VisibilityOutlinedIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Edit">
                        <IconButton
                          size="small"
                          aria-label={`Edit ${r.proposerName}`}
                          onClick={() => openEditModal(r)}
                          className="!p-0.5 !text-amber-600"
                        >
                          <EditOutlinedIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton
                          size="small"
                          aria-label={`Delete ${r.proposerName}`}
                          onClick={() => handleDelete(r)}
                          className="!p-0.5 !text-red-600"
                        >
                          <DeleteOutlineOutlinedIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {filtered.length > 0 && (
        <div className="flex items-center justify-between mt-1.5 px-1">
          <div className="text-[11px] text-gray-600">
            Page <b>{safePage}</b> of <b>{totalPages}</b>{" "}
            <span className="text-gray-400">({filtered.length} total)</span>
          </div>
          <Stack direction="row" spacing={0.5}>
            <Button
              size="small"
              variant="outlined"
              className="!text-gray-800 !border-gray-200 !text-[11px] !min-w-0"
              disabled={safePage <= 1}
              onClick={() => setPage(safePage - 1)}
            >
              Previous
            </Button>
            <Button
              size="small"
              variant="outlined"
              className="!text-gray-800 !border-gray-200 !text-[11px] !min-w-0"
              disabled={safePage >= totalPages}
              onClick={() => setPage(safePage + 1)}
            >
              Next
            </Button>
          </Stack>
        </div>
      )}

      <InsuranceFormDialog
        open={formModal.open}
        recordId={formModal.recordId}
        onClose={closeFormModal}
        onSaved={() => {
          void reload();
          setPage(1);
          closeFormModal();
        }}
      />

      <InsuranceViewDialog
        record={viewFor}
        onClose={() => setViewFor(null)}
        onEdit={(r) => {
          setViewFor(null);
          openEditModal(r);
        }}
      />
    </Box>
  );
}
