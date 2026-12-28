import { useEffect, useMemo, useState } from "react";
import {
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  IconButton, Dialog, DialogContent, DialogActions, TextField,
  Tooltip, FormControl, InputLabel, Select, MenuItem,
  Menu, ListItemIcon, Alert, Button, Link,
} from "@mui/material";
import {
  Refresh as RefreshIcon,
  VisibilityOutlined,
  CloseOutlined,
  ChatBubbleOutlineOutlined,
  ConfirmationNumberOutlined,
  AccessTime as TimeIcon,
  BusinessOutlined,
  AssignmentTurnedInOutlined,
  PlayArrowOutlined,
  CheckCircleOutlineOutlined,
  MoreVert as MoreVertIcon,
  ArrowUpwardOutlined,
  ArrowDownwardOutlined,
  UnfoldMoreOutlined,
  AttachFileOutlined,
} from "@mui/icons-material";
import { ticketService } from "../../services/modules/ticketingSystem";
import { OPENED_STATUSES } from "./const";
import { getRowColor } from "../const";
import { commonsx } from "../employees/const";
import { useAuth } from "../../auth/authContext";
import { useUI } from "../../context/Snackbar";
import {
  PriorityChip, StatusChip, Segmented, compactSelectSx, compactInputSx, T,
} from "./TicketingStyles";
import { useAccess } from "../../hooks/useAccess";

interface Attachment { id: string; url: string; file_name: string; }
interface Reply {
  id: string;
  message: string;
  author_id?: string;
  author_name?: string;
  author_type?: string;   // "SUPPORT" | "CUSTOMER" (Swagger) — normalize case
  reply_type?: string;    // legacy
  created_at: string;
}

interface Ticket {
  id: string;
  ticket_no: string;
  company_id?: string;
  company_name?: string;
  module_name: string;
  issue_place?: string;
  category?: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  assigned_to?: string;
  assigned_to_name?: string;
  completed_at?: string;
  created_at: string;
  updated_at?: string;
  replies?: Reply[];
  attachments?: Attachment[];
}

interface CompanyOption {
  id: string;
  name: string;
  open_tickets: number;
  total_tickets: number;
}

interface HistoryItem {
  id: string;
  action: string;
  note?: string;
  from_value?: string;
  to_value?: string;
  actor_id?: string;
  actor_name?: string;
  created_at: string;
}

type SortKey =
  | "ticket_no" | "company_name" | "module_name" | "subject"
  | "priority" | "status" | "created_at";
type SortOrder = "asc" | "desc";
type SortClause = { key: SortKey; order: SortOrder };

const PRIORITY_RANK: Record<string, number> = { Urgent: 4, High: 3, Medium: 2, Low: 1 };
// Swagger: complete → "Resolved"; "Closed" also terminal.
const CLOSED_STATUSES = ["Resolved", "Completed", "Closed"];
const STATUS_OPTIONS = ["Open", "In Progress", "Resolved", "Closed"];

const getSortValue = (t: Ticket, key: SortKey): string | number => {
  switch (key) {
    case "created_at": return new Date(t.created_at).getTime();
    case "priority": return PRIORITY_RANK[t.priority] ?? 0;
    case "ticket_no": return t.ticket_no;
    case "company_name": return t.company_name || `Company #${t.company_id ?? ""}`;
    case "module_name": return t.module_name;
    case "subject": return t.subject;
    case "status": return t.status;
  }
};

const compareTickets = (a: Ticket, b: Ticket, clauses: SortClause[]): number => {
  for (const { key, order } of clauses) {
    const va = getSortValue(a, key);
    const vb = getSortValue(b, key);
    const cmp = typeof va === "number" && typeof vb === "number"
      ? va - vb
      : String(va).localeCompare(String(vb));
    if (cmp !== 0) return order === "asc" ? cmp : -cmp;
  }
  return 0;
};

// Normalize reply author type across old/new payloads ("SUPPORT" vs "support")
const isSupportReply = (r: Reply) => {
  const raw = (r.author_type || r.reply_type || "").toString().toLowerCase();
  return raw === "support";
};

export default function SupportTickets() {
  const { can } = useAccess();
  const { session } = useAuth();
  const { showSpinner, hideSpinner } = useUI();

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [loading, setLoading] = useState(false);

  const [tab, setTab] = useState<"opened" | "closed">("opened");
  const [companyFilter, setCompanyFilter] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [modules, setModules] = useState<{ id: string; name: string }[]>([]);

  const [sorts, setSorts] = useState<SortClause[]>([{ key: "created_at", order: "desc" }]);

  const [selected, setSelected] = useState<Ticket | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [replyMsg, setReplyMsg] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [menuTicket, setMenuTicket] = useState<Ticket | null>(null);

  /* ── Loaders ── */
  const load = async () => {
    setLoading(true);
    showSpinner();
    try {
      const res = await ticketService.getSupportTickets({});
      const raw = res || res?.data;
      const list: Ticket[] = Array.isArray(raw)
        ? raw
        : raw?.tickets ?? raw?.data ?? [];
      setTickets(list);
    } catch (e: any) {
      setError(e?.response?.data?.message || "Failed to load tickets");
    } finally {
      setLoading(false);
      hideSpinner();
    }
  };

  const loadCompanies = async () => {
    try {
      const res = await ticketService.getSupportCompanies();
      const raw = res || res?.data;
      const list: CompanyOption[] = Array.isArray(raw)
        ? raw
        : raw?.companies ?? raw?.data ?? [];
      setCompanies(list);
    } catch {
      setCompanies([]);
    }
  };

  const loadModules = async () => {
    try {
      const res = await ticketService.getModules({});
      const raw = res ?? res?.data ?? [];
      setModules(Array.isArray(raw) ? raw : []);
    } catch {
      setModules([]);
    }
  };

  useEffect(() => { load(); loadCompanies(); loadModules(); }, []);

  /* ── Sorting ── */
  const toggleSort = (key: SortKey, _event?: React.MouseEvent) => {
    setSorts((prev) => {
      const existingIdx = prev.findIndex((c) => c.key === key);
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = { key, order: next[existingIdx].order === "asc" ? "desc" : "asc" };
        return next;
      }
      return [...prev, { key, order: "asc" }];
    });
  };

  const getSortIcon = (key: SortKey) => {
    const idx = sorts.findIndex((c) => c.key === key);
    if (idx === -1) return <UnfoldMoreOutlined className="!w-3.5 !h-3.5 text-gray-300" />;
    const { order } = sorts[idx];
    return (
      <span className="inline-flex items-center gap-0.5">
        {order === "asc"
          ? <ArrowUpwardOutlined className="!w-3.5 !h-3.5" style={{ color: T.primary }} />
          : <ArrowDownwardOutlined className="!w-3.5 !h-3.5" style={{ color: T.primary }} />}
        {sorts.length > 1 && (
          <span className="text-[9px] font-bold leading-none" style={{ color: T.primary }}>
            {idx + 1}
          </span>
        )}
      </span>
    );
  };

  /* ── Derived list ── */
  const visible = useMemo(() => {
    let list = tickets;
    if (tab === "opened") list = list.filter((t) => OPENED_STATUSES.includes(t.status));
    else list = list.filter((t) => CLOSED_STATUSES.includes(t.status));

    if (companyFilter) {
      const sel = companies.find((c) => String(c.id) === companyFilter);
      list = list.filter((t) =>
        String(t.company_id ?? "") === companyFilter ||
        (sel ? (t.company_name || "") === sel.name : false)
      );
    }
    if (moduleFilter) list = list.filter((t) => t.module_name === moduleFilter);
    if (priorityFilter) list = list.filter((t) => t.priority === priorityFilter);
    if (statusFilter) list = list.filter((t) => t.status === statusFilter);

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (t) =>
          t.ticket_no.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          (t.company_name || "").toLowerCase().includes(q)
      );
    }
    return [...list].sort((a, b) => compareTickets(a, b, sorts));
  }, [tickets, tab, companyFilter, companies, moduleFilter, priorityFilter, statusFilter, search, sorts]);

  const openedCount = tickets.filter((t) => OPENED_STATUSES.includes(t.status)).length;
  const closedCount = tickets.filter((t) => CLOSED_STATUSES.includes(t.status)).length;

  /* ── Detail ── */
  const openDetail = async (id: string) => {
    try {
      const [detail, hist] = await Promise.all([
        ticketService.getSupportTicketById(id),
        ticketService.getTicketHistory(id),
      ]);
      // GET /api/support/tickets/{id} → ticket object with nested replies + attachments
      const ticket: Ticket | undefined = detail?.data?.ticket ?? detail?.data;
      setSelected(ticket ?? null);
      setAttachments(ticket?.attachments ?? detail?.data?.attachments ?? []);
      // GET /api/support/tickets/{id}/history → bare array of history items
      const rawHist = hist?.data;
      const histList: HistoryItem[] = Array.isArray(rawHist)
        ? rawHist
        : rawHist?.history ?? rawHist?.data ?? [];
      setHistory(histList);
      setReplyMsg("");
      setError("");
    } catch (e: any) {
      setError(e?.response?.data?.message || "Failed to load ticket");
    }
  };

  /* ── Actions ── */
  const currentUser = session?.user;

  const takeInProgress = async (id: string) => {
    setBusyId(id);
    try {
      await ticketService.assignTicket(id, {
        assigned_to: currentUser?.email ?? "",
        assigned_to_name:
          currentUser?.email ??
          "",
        note: "Assigned via Support Desk",
      });
      await load();
      if (selected?.id === id) openDetail(id);
    } catch (e: any) {
      setError(e?.response?.data?.message || "Failed to take ticket");
    } finally { setBusyId(null); }
  };

  const markCompleted = async (id: string) => {
    if (!window.confirm("Mark this ticket as COMPLETED?")) return;
    setBusyId(id);
    try {
      // POST /api/support/tickets/{id}/complete — sets status to 'Resolved'
      await ticketService.markTicketCompleted(id, { note: "Resolved via Support Desk" });
      await load();
      if (selected?.id === id) openDetail(id);
    } catch (e: any) {
      setError(e?.response?.data?.message || "Failed to complete ticket");
    } finally { setBusyId(null); }
  };

  const changeStatus = async (id: string, status: string) => {
    setBusyId(id);
    try {
      // PUT /api/support/tickets/{id}/status — body { status, note }
      await ticketService.updateTicketStatus(id, status, { note: "Status changed via Support Desk" });
      await load();
      if (selected?.id === id) openDetail(id);
    } catch (e: any) {
      setError(e?.response?.data?.message || "Failed to update status");
    } finally { setBusyId(null); }
  };

  const sendReply = async () => {
    if (!replyMsg.trim() || !selected) return;
    if (CLOSED_STATUSES.includes(selected.status)) return;
    try {
      // POST /api/support/tickets/{id}/reply — body { message }
      await ticketService.supportReply(selected.id, { message: replyMsg });
      setReplyMsg("");
      openDetail(selected.id);
      load();
    } catch (e: any) {
      setError(e?.response?.data?.message || "Failed to send reply");
    }
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, ticket: Ticket) => {
    setAnchorEl(event.currentTarget);
    setMenuTicket(ticket);
  };
  const handleMenuClose = () => { setAnchorEl(null); setMenuTicket(null); };

  const columns: { label: string; sortKey: SortKey | null; width?: number }[] = [
    { label: "Ticket No", sortKey: "ticket_no", width: 100 },
    { label: "Company", sortKey: "company_name", width: 170 },
    { label: "Module", sortKey: "module_name", width: 110 },
    { label: "Subject", sortKey: "subject", width: 240 },
    { label: "Priority", sortKey: "priority", width: 90 },
    { label: "Status", sortKey: "status", width: 100 },
    { label: "Created", sortKey: "created_at", width: 100 },
    { label: "", sortKey: null, width: 72 },
  ];

  const activeFilters = [companyFilter, moduleFilter, priorityFilter, statusFilter, search].filter(Boolean).length;

  return (
    <div className="flex flex-col min-h-0">
      {/* ── Toolbar ── */}
      <div className="flex items-center justify-between gap-2 mb-3 px-2 py-1.5 rounded-lg bg-white border-gray-200 border">
        <div className="flex items-center gap-2 min-w-0">
          <Segmented
            value={tab}
            onChange={(k) => setTab(k as "opened" | "closed")}
            options={[
              { key: "opened", label: `Opened (${openedCount})` },
              { key: "closed", label: `Closed (${closedCount})` },
            ]}
          />
          <div className="h-5 w-px shrink-0" style={{ background: T.border }} />
          <TextField
            placeholder="Search ticket, subject, company…"
            size="small"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ width: 220 }}
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <FormControl size="small" sx={{ minWidth: 130 }}>
            <InputLabel>Company</InputLabel>
            <Select
              value={companyFilter} label="Company" sx={compactSelectSx}
              onChange={(e) => setCompanyFilter(e.target.value)}
            >
              <MenuItem value="" sx={{ fontSize: 12 }}>All Companies</MenuItem>
              {companies.map((c) => (
                <MenuItem key={c.id} value={String(c.id)} sx={{ fontSize: 12 }}>
                  {c.name} ({c.open_tickets}/{c.total_tickets})
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 110 }}>
            <InputLabel>Module</InputLabel>
            <Select
              value={moduleFilter} label="Module" sx={compactSelectSx}
              onChange={(e) => setModuleFilter(e.target.value)}
            >
              <MenuItem value="" sx={{ fontSize: 12 }}>All Modules</MenuItem>
              {modules.map((m) => (
                <MenuItem key={m.id} value={m.name} sx={{ fontSize: 12 }}>{m.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 96 }}>
            <InputLabel>Priority</InputLabel>
            <Select
              value={priorityFilter} label="Priority" sx={compactSelectSx}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <MenuItem value="" sx={{ fontSize: 12 }}>All</MenuItem>
              {["Low", "Medium", "High", "Urgent"].map((p) => (
                <MenuItem key={p} value={p} sx={{ fontSize: 12 }}>{p}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Status</InputLabel>
            <Select
              value={statusFilter} label="Status" sx={compactSelectSx}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <MenuItem value="" sx={{ fontSize: 12 }}>All</MenuItem>
              {STATUS_OPTIONS.map((s) => (
                <MenuItem key={s} value={s} sx={{ fontSize: 12 }}>{s}</MenuItem>
              ))}
            </Select>
          </FormControl>
          {activeFilters > 0 && (
            <button
              onClick={() => {
                setCompanyFilter(""); setModuleFilter("");
                setPriorityFilter(""); setStatusFilter(""); setSearch("");
              }}
              className="text-[11px] px-1.5 py-0.5 rounded"
              style={{ color: T.primary, background: "#EFF6FF" }}
            >
              Clear ({activeFilters})
            </button>
          )}
          <Button
            variant="outlined" size="small" startIcon={<RefreshIcon />}
            onClick={load} className="border-gray-200 text-gray-800"
          >
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <Alert severity="error" onClose={() => setError("")} sx={{ mb: 2, fontSize: "12px", py: 0.25 }}>
          {error}
        </Alert>
      )}

      {/* ── Table ── */}
      <div className="border border-gray-200 rounded-md bg-white">
        <TableContainer sx={{ maxHeight: "calc(100vh - 340px)" }}>
          <Table stickyHeader size="small">
            <TableHead>
              <TableRow>
                {columns.map((col) => (
                  <TableCell
                    key={col.label || "actions"}
                    onClick={col.sortKey ? (e) => toggleSort(col.sortKey!, e) : undefined}
                  >
                    <div className="flex items-center gap-1 font-bold">
                      {col.label}
                      {col.sortKey && getSortIcon(col.sortKey)}
                    </div>
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.length === 0 && (
                <TableRow>
                  <TableCell colSpan={columns.length} align="center" sx={{ py: 5 }}>
                    <div className="flex flex-col items-center gap-1.5 py-6">
                      <ConfirmationNumberOutlined sx={{ fontSize: 32, color: "#D1D5DB" }} />
                      <span className="text-[12px]">
                        {loading ? "Loading tickets…" : `No ${tab} tickets`}
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              )}
              {visible.map((t, index) => (
                <TableRow key={t.id} hover sx={{ ...getRowColor(index), "&:hover": { bgcolor: T.rowHover } }}>
                  <TableCell>
                    <span className="font-mono font-medium" style={{ color: T.text }}>
                      #{t.ticket_no.replace(/^#/, "")}
                    </span>
                  </TableCell>
                  <TableCell sx={{ color: T.textMuted, whiteSpace: "nowrap" }}>
                    <span className="inline-flex items-center gap-1">
                      <BusinessOutlined sx={{ fontSize: 13, color: T.textFaint }} />
                      {t.company_name || `Company #${t.company_id ?? "—"}`}
                    </span>
                  </TableCell>
                  <TableCell sx={{ color: T.textMuted, whiteSpace: "nowrap" }}>
                    {t.module_name}
                  </TableCell>
                  <TableCell>
                    <div className="text-[12px] font-medium truncate max-w-[230px]" style={{ color: T.text }}>
                      {t.subject}
                    </div>
                    <div className="text-[10.5px] flex items-center gap-1 mt-0.5" style={{ color: T.textFaint }}>
                      <TimeIcon sx={{ fontSize: 12 }} />
                      {new Date(t.created_at).toLocaleDateString(undefined, {
                        year: "numeric", month: "short", day: "numeric",
                      })}
                    </div>
                  </TableCell>
                  <TableCell><PriorityChip value={t.priority} /></TableCell>
                  <TableCell><StatusChip value={t.status} /></TableCell>
                  <TableCell sx={{ color: T.textMuted, whiteSpace: "nowrap" }}>
                    {new Date(t.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="View ticket" arrow>
                      <IconButton size="small" onClick={() => openDetail(t.id)} sx={{ p: 0.5 }}>
                        <VisibilityOutlined sx={{ fontSize: 16, color: T.textMuted }} />
                      </IconButton>
                    </Tooltip>
                    <IconButton size="small" onClick={(e) => handleMenuOpen(e, t)} sx={{ p: 0.5 }}>
                      <MoreVertIcon sx={{ fontSize: 16, color: T.textMuted }} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        {!loading && visible.length > 0 && (
          <div
            className="flex items-center justify-between px-3 py-1.5 text-[11px]"
            style={{ borderTop: `1px solid ${T.borderSoft}`, color: T.textMuted }}
          >
            <span>Showing {visible.length} of {tickets.length} tickets</span>
            <span>
              {sorts.length > 1 ? `${sorts.length} sort levels` : `Sorted by ${sorts[0]?.key.replace("_", " ")}`}
            </span>
          </div>
        )}
      </div>

      {/* ── Action Menu ── */}
      <Menu
        anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleMenuClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        {menuTicket && (
          <>
            <MenuItem dense onClick={() => { openDetail(menuTicket.id); handleMenuClose(); }}>
              <ListItemIcon><VisibilityOutlined sx={{ fontSize: 16, color: T.primary }} /></ListItemIcon>
              <span className="text-[12px]">View Details</span>
            </MenuItem>
            {menuTicket.status === "Open" && (
              can("support-tickets", "EDIT") && (
                <MenuItem
                  dense disabled={busyId === menuTicket.id}
                  onClick={() => { takeInProgress(menuTicket.id); handleMenuClose(); }}
                >
                  <ListItemIcon><PlayArrowOutlined sx={{ fontSize: 16, color: "#D97706" }} /></ListItemIcon>
                  <span className="text-[12px]">Take In Progress</span>
                </MenuItem>
              )
            )}
            {!CLOSED_STATUSES.includes(menuTicket.status) && (
              can("support-tickets", "EDIT") && (
                <MenuItem
                  dense disabled={busyId === menuTicket.id}
                  onClick={() => { markCompleted(menuTicket.id); handleMenuClose(); }}
                >
                  <ListItemIcon><CheckCircleOutlineOutlined sx={{ fontSize: 16, color: "#16A34A" }} /></ListItemIcon>
                  <span className="text-[12px]">Mark Completed</span>
                </MenuItem>
              )
            )}
          </>
        )}
      </Menu>

      {/* ── Detail Dialog ── */}
      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} maxWidth="md" fullWidth sx={commonsx}>
        {selected && (
          <>
            <div className="flex items-center justify-between px-4 py-2.5" style={{ borderBottom: `1px solid ${T.border}` }}>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "#EFF6FF" }}>
                  <ConfirmationNumberOutlined sx={{ fontSize: 18, color: T.primary }} />
                </div>
                <div>
                  <div className="text-[12.5px] font-semibold" style={{ color: T.text }}>
                    #{selected.ticket_no.replace(/^#/, "")} — {selected.subject}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 text-[11px]" style={{ color: T.textMuted }}>
                    <span className="inline-flex items-center gap-1">
                      <BusinessOutlined sx={{ fontSize: 12, color: T.textFaint }} />
                      {selected.company_name || `Company #${selected.company_id ?? "—"}`}
                    </span>
                    <span>·</span>
                    <span>{selected.module_name}</span>
                    <span>·</span>
                    <PriorityChip value={selected.priority} />
                    <StatusChip value={selected.status} />
                  </div>
                </div>
              </div>
              <IconButton size="small" onClick={() => setSelected(null)}>
                <CloseOutlined sx={{ fontSize: 18, color: T.textMuted }} />
              </IconButton>
            </div>

            <DialogContent sx={{ p: "14px 16px !important" }}>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                {/* Left */}
                <div className="md:col-span-3">
                  <p
                    className="text-[12.5px] whitespace-pre-wrap mb-4 p-3 rounded-lg"
                    style={{ color: T.text, background: "#F8FAFC", border: `1px solid ${T.borderSoft}` }}
                  >
                    {selected.description}
                  </p>

                  {/* Status controls */}
                  <div className="flex items-center gap-2 mb-4">
                    <FormControl size="small" sx={{ minWidth: 140 }}>
                      <InputLabel>Status</InputLabel>
                      <Select
                        value={selected.status} label="Status" sx={compactSelectSx}
                        onChange={(e) => changeStatus(selected.id, e.target.value)}
                        disabled={busyId === selected.id}
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <MenuItem key={s} value={s} sx={{ fontSize: 12 }}>{s}</MenuItem>
                        ))}
                      </Select>
                    </FormControl>

                    {selected.status === "Open" && (
                      can("support-tickets", "EDIT") && (
                        <Button
                          variant="contained" size="small" startIcon={<PlayArrowOutlined />}
                          disabled={busyId === selected.id}
                          onClick={() => takeInProgress(selected.id)}
                          sx={{ bgcolor: "#D97706", textTransform: "none", fontSize: "11.5px", height: 32, "&:hover": { bgcolor: "#B45309" } }}
                        >
                          Take In Progress
                        </Button>
                      )
                    )}

                    {!CLOSED_STATUSES.includes(selected.status) && (
                      can("support-tickets", "EDIT") && (
                        <Button
                          variant="contained" size="small" startIcon={<CheckCircleOutlineOutlined />}
                          disabled={busyId === selected.id}
                          onClick={() => markCompleted(selected.id)}
                          sx={{ bgcolor: "#16A34A", textTransform: "none", fontSize: "11.5px", height: 32, "&:hover": { bgcolor: "#15803D" } }}
                        >
                          Mark Completed
                        </Button>
                      )
                    )}
                  </div>

                  {/* Attachments */}
                  {attachments.length > 0 && (
                    <div className="mb-4">
                      <h4
                        className="font-semibold text-[11px] uppercase tracking-wide mb-2 flex items-center gap-1.5"
                        style={{ color: T.textMuted }}
                      >
                        <AttachFileOutlined sx={{ fontSize: 14 }} />
                        Attachments ({attachments.length})
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {attachments.map((a) => (
                          <Link
                            key={a.id}
                            href={a.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            underline="hover"
                            className="text-[11px] px-2 py-1 rounded"
                            style={{ color: T.primary, background: "#EFF6FF" }}
                          >
                            {a.file_name || "file"}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  <h4
                    className="font-semibold text-[11px] uppercase tracking-wide mb-2 flex items-center gap-1.5"
                    style={{ color: T.textMuted }}
                  >
                    <ChatBubbleOutlineOutlined sx={{ fontSize: 14 }} />
                    Conversation
                  </h4>
                  <div className="space-y-2">
                    {(selected.replies || []).map((r) => {
                      const support = isSupportReply(r);
                      return (
                        <div
                          key={r.id}
                          className={`p-2.5 rounded-lg text-[12px] ${support
                            ? "ml-6 border border-blue-100"
                            : "mr-6 border border-gray-200"
                          }`}
                          style={{ background: support ? "#EFF6FF" : "#F9FAFB", color: T.text }}
                        >
                          <div className="text-[10px] mb-1" style={{ color: T.textFaint }}>
                            {support ? "Support" : (r.author_name || "Customer")} ·{" "}
                            {new Date(r.created_at).toLocaleString()}
                          </div>
                          {r.message}
                        </div>
                      );
                    })}
                    {(selected.replies || []).length === 0 && (
                      <p className="text-[11px]" style={{ color: T.textFaint }}>No replies yet</p>
                    )}
                  </div>
                </div>

                {/* Right: metadata + history */}
                <div className="md:col-span-2 space-y-3">
                  <div
                    className="rounded-lg p-3 space-y-2"
                    style={{ background: "#F8FAFC", border: `1px solid ${T.borderSoft}` }}
                  >
                    <MetaRow label="Ticket ID" value={`#${selected.ticket_no.replace(/^#/, "")}`} mono />
                    <MetaRow label="Company" value={selected.company_name || `Company #${selected.company_id ?? "—"}`} />
                    <MetaRow label="Module" value={selected.module_name} />
                    {selected.issue_place && <MetaRow label="Issue Place" value={selected.issue_place} />}
                    <MetaRow label="Priority" value={selected.priority} />
                    <MetaRow label="Status" value={selected.status} />
                    <MetaRow label="Created" value={new Date(selected.created_at).toLocaleString()} />
                    {selected.assigned_to_name && (
                      <MetaRow label="Assigned To" value={selected.assigned_to_name} />
                    )}
                    {selected.completed_at && (
                      <MetaRow label="Completed" value={new Date(selected.completed_at).toLocaleString()} />
                    )}
                  </div>

                  {history.length > 0 && (
                    <div
                      className="rounded-lg p-3"
                      style={{ background: "#F8FAFC", border: `1px solid ${T.borderSoft}` }}
                    >
                      <h4
                        className="font-semibold text-[11px] uppercase tracking-wide mb-2 flex items-center gap-1.5"
                        style={{ color: T.textMuted }}
                      >
                        <AssignmentTurnedInOutlined sx={{ fontSize: 14 }} />
                        Status History
                      </h4>
                      <ul className="text-[11px] space-y-1.5" style={{ color: T.textMuted }}>
                        {history.map((h) => (
                          <li key={h.id} className="flex flex-col">
                            <span className="text-[10px]" style={{ color: T.textFaint }}>
                              {new Date(h.created_at).toLocaleString()}
                              {h.actor_name ? ` · ${h.actor_name}` : ""}
                            </span>
                            <span>
                              {h.action}
                              {h.from_value || h.to_value ? (
                                <>
                                  {" "}
                                  {h.from_value ? `${h.from_value} → ` : ""}
                                  <b style={{ color: T.text }}>{h.to_value}</b>
                                </>
                              ) : null}
                            </span>
                            {h.note && (
                              <span className="text-[10px]" style={{ color: T.textFaint }}>
                                {h.note}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </DialogContent>

            <DialogActions sx={{ p: "10px 16px !important", borderTop: `1px solid ${T.border}`, gap: 1 }}>
              <TextField
                size="small" className="flex-1"
                placeholder={
                  CLOSED_STATUSES.includes(selected.status)
                    ? "This ticket is closed — replies disabled"
                    : "Reply to customer…"
                }
                value={replyMsg}
                onChange={(e) => setReplyMsg(e.target.value)}
                disabled={CLOSED_STATUSES.includes(selected.status)}
                sx={compactInputSx}
              />
              <Button
                variant="contained" size="small" onClick={sendReply}
                disabled={CLOSED_STATUSES.includes(selected.status)}
                sx={{ bgcolor: T.primary, textTransform: "none", fontSize: "12px", height: 32, "&:hover": { bgcolor: "#1D4ED8" } }}
              >
                Send
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </div>
  );
}

function MetaRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-2 text-[11.5px]">
      <span style={{ color: T.textFaint }}>{label}</span>
      <span className={`text-right ${mono ? "font-mono" : ""}`} style={{ color: T.text, fontWeight: 500 }}>
        {value}
      </span>
    </div>
  );
}