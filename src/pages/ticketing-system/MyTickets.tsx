import { useEffect, useMemo, useState } from "react";
import {
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  IconButton, Dialog, DialogContent, DialogActions, TextField,
  Menu, MenuItem, ListItemIcon, Tooltip, Grid,
  FormControl, InputLabel, Select, Button, Link,
} from "@mui/material";
import {
  Add as AddIcon,
  VisibilityOutlined,
  MoreVert as MoreVertIcon,
  CloseOutlined,
  ChatBubbleOutlineOutlined,
  ConfirmationNumberOutlined,
  DeleteForeverOutlined,
  DoneAll as CloseTicketIcon,
  PlaceOutlined,
  ArrowUpwardOutlined,
  ArrowDownwardOutlined,
  UnfoldMoreOutlined,
  AttachFileOutlined,
} from "@mui/icons-material";
import { OPENED_STATUSES, CLOSED_STATUSES } from "./const";
import { ticketService } from "../../services/modules/ticketingSystem";
import { getRowColor } from "../const";
import { commonsx } from "../employees/const";
import {
  CategoryChip, PriorityChip, StatusChip, Segmented,
  compactSelectSx, compactInputSx, T,
} from "./TicketingStyles";
import { useUI } from "../../context/Snackbar";
import { formatDateTime } from "../../utils/dateFormatter";
import { GlobalPagination } from "../../components/GlobalPagination";
import { useAccess } from "../../hooks/useAccess";

const CATEGORIES = ["Bug", "New"] as const;
type TicketCategory = (typeof CATEGORIES)[number];

type SortKey =
  | "ticket_no" | "subject" | "module_name" | "issue_place"
  | "category" | "priority" | "status" | "created_at";

interface ModuleOption { id: string; name: string; }
interface FormOption { id: string; name: string; }
interface Attachment { id: string; url: string; file_name: string; }

interface Reply {
  id: string;
  message: string;
  author_id?: string;
  author_name?: string;
  author_type?: string;      // "support" | "customer"
  reply_type?: string;       // legacy fallback
  created_at: string;
}

interface Ticket {
  id: string;
  ticket_no: string;
  module_name: string;
  issue_place: string;
  category: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  created_at: string;
  updated_at?: string;
  assigned_to?: string;
  assigned_to_name?: string;
  completed_at?: string;
  attachments?: Attachment[];
  replies?: Reply[];
}

const PRIORITY_RANK: Record<string, number> = { Urgent: 4, High: 3, Medium: 2, Low: 1 };

export default function MyTickets() {
  const { can } = useAccess();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [tab, setTab] = useState<"opened" | "closed">("opened");

  const [moduleFilter, setModuleFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [search, setSearch] = useState("");

  const [sortBy, setSortBy] = useState<SortKey>("created_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // ── Pagination state ──
  const [page, setPage] = useState(0);          // 0-based internally
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [serverPaged, setServerPaged] = useState(false);

  const [showRaise, setShowRaise] = useState(false);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [replyMsg, setReplyMsg] = useState("");

  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [menuTicket, setMenuTicket] = useState<Ticket | null>(null);
  const [modules, setModules] = useState<ModuleOption[]>([]);

  const { showSpinner, hideSpinner } = useUI();

  /* ── Load list (server-paged when envelope is returned) ── */
  const load = async () => {
    showSpinner();
    try {
      const params: Record<string, any> = {
        page: page + 1,           // Swagger: 1-based
        size: limit,
        sort: `${sortBy},${sortOrder}`,
      };
      if (moduleFilter) params.module_name = moduleFilter;
      if (priorityFilter) params.priority = priorityFilter;
      if (search.trim()) params.search = search.trim();

      const res = await ticketService.getMyTickets(params);

      // Three possible shapes from the API:
      //   1) bare array          → not server-paged (full list)
      //   2) { pagination, data } → server-paged
      //   3) { tickets }          → legacy envelope
      const raw = res;
      if (Array.isArray(raw)) {
        setTickets(raw);
        setServerPaged(false);
      } else if (raw?.pagination) {
        setTickets(raw.data ?? []);
        setTotal(
          raw.pagination.total ??
          raw.pagination.total_count ??
          raw.pagination.count ??
          (raw.data?.length ?? 0)
        );
        setServerPaged(true);
      } else {
        const rows = raw?.tickets ?? raw?.data ?? [];
        setTickets(rows);
        setServerPaged(false);
      }
    } finally {
      hideSpinner();
    }
  };

  const loadModules = async () => {
    showSpinner();
    try {
      const res = await ticketService.getModules();
      const raw = res || [];
      setModules(Array.isArray(raw) ? raw : []);
    } finally {
      hideSpinner();
    }
  };

  // Reload whenever server-paged inputs change; client-paged list is stable
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit, moduleFilter, priorityFilter, search, sortBy, sortOrder]);
  useEffect(() => { loadModules(); }, []);

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
    else { setSortBy(key); setSortOrder("asc"); }
    setPage(0);
  };

  const getSortIcon = (key: SortKey) => {
    if (sortBy !== key) return <UnfoldMoreOutlined className="!w-3.5 !h-3.5 text-gray-300 cursor-pointer" />;
    return sortOrder === "asc"
      ? <ArrowUpwardOutlined className="!w-3.5 !h-3.5 !text-primary cursor-pointer" />
      : <ArrowDownwardOutlined className="!w-3.5 !h-3.5 !text-primary cursor-pointer" />;
  };

  /* ── Filtered + sorted list (before paging) ── */
  const filtered = useMemo(() => {
    const tabSet = tab === "opened" ? OPENED_STATUSES : CLOSED_STATUSES;
    let list = tickets.filter((t) => tabSet.includes(t.status));
    if (moduleFilter) list = list.filter((t) => t.module_name === moduleFilter);
    if (priorityFilter) list = list.filter((t) => t.priority === priorityFilter);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (t) => t.ticket_no.toLowerCase().includes(q) || t.subject.toLowerCase().includes(q)
      );
    }
    list = [...list].sort((a, b) => {
      let cmp = 0;
      switch (sortBy) {
        case "created_at": cmp = new Date(a.created_at).getTime() - new Date(b.created_at).getTime(); break;
        case "priority": cmp = (PRIORITY_RANK[a.priority] ?? 0) - (PRIORITY_RANK[b.priority] ?? 0); break;
        case "ticket_no": cmp = a.ticket_no.localeCompare(b.ticket_no); break;
        case "subject": cmp = a.subject.localeCompare(b.subject); break;
        case "module_name": cmp = a.module_name.localeCompare(b.module_name); break;
        case "issue_place": cmp = (a.issue_place || "").localeCompare(b.issue_place || ""); break;
        case "category": cmp = (a.category || "").localeCompare(b.category || ""); break;
        case "status": cmp = (a.status || "").localeCompare(b.status || ""); break;
      }
      return sortOrder === "asc" ? cmp : -cmp;
    });
    return list;
  }, [tickets, tab, moduleFilter, priorityFilter, search, sortBy, sortOrder]);

  /* ── Final page slice ── */
  const visible = useMemo(() => {
    if (serverPaged) return filtered; // already a page from the server
    const start = page * limit;
    return filtered.slice(start, start + limit);
  }, [filtered, serverPaged, page, limit]);

  // Client-paged: derive total from filtered; server-paged: keep total from envelope
  const effectiveTotal = serverPaged ? total : filtered.length;

  /* ── Page/tab resets ── */
  const changeTab = (k: "opened" | "closed") => { setTab(k); setPage(0); };
  const changeModule = (v: string) => { setModuleFilter(v); setPage(0); };
  const changePriority = (v: string) => { setPriorityFilter(v); setPage(0); };
  const changeSearch = (v: string) => { setSearch(v); setPage(0); };
  const clearFilters = () => {
    setModuleFilter(""); setPriorityFilter(""); setSearch(""); setPage(0);
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage - 1);
  };

  const handleLimitChange = (newLimit: number) => {
    setLimit(newLimit);
    setPage(0);
  };

  const openedCount = tickets.filter((t) => OPENED_STATUSES.includes(t.status)).length;
  const closedCount = tickets.filter((t) => CLOSED_STATUSES.includes(t.status)).length;

  const openDetail = async (id: string) => {
    const res = await ticketService.getTicketById(id);
    const ticket: Ticket | undefined = res?.data?.ticket ?? res?.data ?? res;
    setSelected(ticket ?? null);
    setReplies(ticket?.replies ?? res?.data?.replies ?? []);
    setAttachments(ticket?.attachments ?? res?.data?.attachments ?? []);
    setReplyMsg("");
  };

  const sendReply = async () => {
    if (!replyMsg.trim() || !selected) return;
    if (CLOSED_STATUSES.includes(selected.status)) return;
    await ticketService.replyToTicket(selected.id, { message: replyMsg });
    setReplyMsg("");
    openDetail(selected.id);
    load();
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, ticket: Ticket) => {
    setAnchorEl(event.currentTarget);
    setMenuTicket(ticket);
  };
  const handleMenuClose = () => { setAnchorEl(null); setMenuTicket(null); };

  const columns: { label: string; sortKey: SortKey | null; width?: number }[] = [
    { label: "S No", sortKey: null, width: 56 },
    { label: "Ticket ID", sortKey: "ticket_no", width: 100 },
    { label: "Title", sortKey: "subject", width: 240 },
    { label: "Module", sortKey: "module_name", width: 110 },
    { label: "Place", sortKey: "issue_place", width: 100 },
    { label: "Category", sortKey: "category", width: 96 },
    { label: "Priority", sortKey: "priority", width: 90 },
    { label: "Status", sortKey: "status", width: 96 },
    { label: "Raised At", sortKey: "created_at", width: 96 },
    { label: "", sortKey: null, width: 72 },
  ];

  const activeFilters = [moduleFilter, priorityFilter, search].filter(Boolean).length;

  return (
    <div className="flex flex-col min-h-0">
      {/* ── Toolbar ── */}
      <div className="flex items-center justify-between gap-2 mb-3 px-2 py-1.5 rounded-lg border border-gray-200 bg-white">
        <div className="flex items-center gap-2 min-w-0">
          <Segmented
            value={tab}
            onChange={(k: any) => changeTab(k as "opened" | "closed")}
            options={[
              { key: "opened", label: `Opened (${openedCount})` },
              { key: "closed", label: `Closed (${closedCount})` },
            ]}
          />
          <div className="h-5 w-px shrink-0" />
          <TextField
            placeholder="Search ticket no / subject…"
            size="small"
            value={search}
            onChange={(e) => changeSearch(e.target.value)}
            sx={{ width: 220 }}
            className="!bg-white"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Module</InputLabel>
            <Select
              value={moduleFilter} label="Module" sx={compactSelectSx}
              onChange={(e) => changeModule(e.target.value)}
            >
              <MenuItem value="" sx={{ fontSize: 12 }}>All Modules</MenuItem>
              {modules.map((m) => (
                <MenuItem key={m.id} value={m.name} sx={{ fontSize: 12 }}>{m.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 100 }}>
            <InputLabel>Priority</InputLabel>
            <Select
              value={priorityFilter} label="Priority" sx={compactSelectSx}
              onChange={(e) => changePriority(e.target.value)}
            >
              <MenuItem value="" sx={{ fontSize: 12 }}>All</MenuItem>
              {["Low", "Medium", "High", "Urgent"].map((p) => (
                <MenuItem key={p} value={p} sx={{ fontSize: 12 }}>{p}</MenuItem>
              ))}
            </Select>
          </FormControl>
          {activeFilters > 0 && (
            <button
              onClick={clearFilters}
              className="text-[12px] px-1.5 py-0.5 rounded whitespace-nowrap"
              style={{ color: T.primary, background: "#EFF6FF" }}
            >
              Clear ({activeFilters})
            </button>
          )}
          {can("support-tickets", "NEW") && (
            <Button
              variant="contained"
              size="small"
              startIcon={<AddIcon />}
              onClick={() => setShowRaise(true)}
              className="!bg-primary whitespace-nowrap !px-10"
            >
              Raise Ticket
            </Button>
          )}
        </div>
      </div>

      {/* ── Table + pagination wrapper ── */}
      <div className="flex flex-col min-h-0 border border-gray-200 rounded-md bg-white-50">
        <TableContainer sx={{ maxHeight: "calc(100vh - 230px)" }}>
          <Table stickyHeader size="small">
            <TableHead>
              <TableRow>
                {columns.map((col) => (
                  <TableCell
                    key={col.label || "actions"}
                    className="!font-semibold"
                    onClick={col.sortKey ? () => toggleSort(col.sortKey!) : undefined}
                  >
                    <div className="flex items-center gap-1">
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
                  <TableCell colSpan={columns.length} align="center">
                    <div className="flex flex-col items-center gap-1.5 py-6" style={{ color: T.textFaint }}>
                      <ConfirmationNumberOutlined sx={{ fontSize: 32, color: "#D1D5DB" }} />
                      <div className="text-[12px]">{`No ${tab} tickets`}</div>
                    </div>
                  </TableCell>
                </TableRow>
              )}
              {visible.map((t, index) => (
                <TableRow key={t.id} sx={{ ...getRowColor(index) }}>
                  <TableCell>
                    {page * limit + index + 1}
                  </TableCell>
                  <TableCell>
                    <span className="font-medium">
                      #{t.ticket_no.replace(/^#/, "")}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="text-[12px] font-medium max-w-[230px]">
                      {t.subject}
                    </div>
                  </TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    {t.module_name}
                  </TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    <span className="inline-flex items-center gap-1">
                      <PlaceOutlined className="!w-3.5 text-blue-500" />
                      {t.issue_place || "—"}
                    </span>
                  </TableCell>
                  <TableCell><CategoryChip value={t.category} /></TableCell>
                  <TableCell><PriorityChip value={t.priority} /></TableCell>
                  <TableCell><StatusChip value={t.status} /></TableCell>
                  <TableCell>
                    {formatDateTime(t.created_at)}
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="View ticket" arrow>
                      <IconButton size="small" onClick={() => openDetail(t.id)} sx={{ p: 0.5 }}>
                        <VisibilityOutlined className="!w-4 text-primary" />
                      </IconButton>
                    </Tooltip>
                    <IconButton size="small" onClick={(e) => handleMenuOpen(e, t)} sx={{ p: 0.5 }}>
                      <MoreVertIcon className="!w-4 text-blue-500" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </div>

       {/* ── Global pagination ── */}
        {effectiveTotal > 0 && (
          <GlobalPagination
            total={effectiveTotal}
            page={page + 1}
            limit={limit}
            onPageChange={handlePageChange}
            onLimitChange={handleLimitChange}
            pageSizeOptions={[10, 20, 50, 100]}
            showTotal={true}
          />
        )}

      {/* ── Actions Menu ── */}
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
            {can("support-tickets", "EDIT") && (
              <MenuItem dense disabled={CLOSED_STATUSES.includes(menuTicket.status)} onClick={handleMenuClose}>
                <ListItemIcon><CloseTicketIcon sx={{ fontSize: 16, color: "#16A34A" }} /></ListItemIcon>
                <span className="text-[12px]">Close Ticket</span>
              </MenuItem>
            )}
            {can("support-tickets", "DELETE") && (
              <MenuItem dense sx={{ color: "error.main" }} onClick={() => { handleMenuClose(); alert("Delete not implemented"); }}>
                <ListItemIcon><DeleteForeverOutlined sx={{ fontSize: 16, color: "#DC2626" }} /></ListItemIcon>
                <span className="text-[12px]">Delete</span>
              </MenuItem>
            )}
          </>
        )}
      </Menu>

      {/* ── Raise Ticket Dialog ── */}
      <RaiseTicketDialog
        open={showRaise}
        onClose={() => setShowRaise(false)}
        onSuccess={() => { setShowRaise(false); setPage(0); load(); }}
        modules={modules}
      />

      {/* ── Detail Dialog ── */}
      <Dialog
        open={Boolean(selected)} onClose={() => setSelected(null)}
        maxWidth="md" fullWidth sx={commonsx}
      >
        {selected && (
          <>
            <div
              className="flex items-center justify-between px-4 py-2.5"
              style={{ borderBottom: `1px solid ${T.border}` }}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{ background: "#EFF6FF" }}
                >
                  <ConfirmationNumberOutlined sx={{ fontSize: 18, color: T.primary }} />
                </div>
                <div>
                  <div className="text-[12.5px] font-semibold" style={{ color: T.text }}>
                    #{selected.ticket_no.replace(/^#/, "")} — {selected.subject}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 text-[12px]" style={{ color: T.textMuted }}>
                    <span>{selected.module_name}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <PlaceOutlined sx={{ fontSize: 12, color: T.textFaint }} />
                      {selected.issue_place || "—"}
                    </span>
                    <span>·</span>
                    <CategoryChip value={selected.category} />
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
                {/* Left: description + conversation */}
                <div className="md:col-span-3">
                  <p
                    className="text-[12.5px] whitespace-pre-wrap mb-4 p-3 rounded-lg"
                    style={{ color: T.text, background: "#F8FAFC", border: `1px solid ${T.borderSoft}` }}
                  >
                    {selected.description}
                  </p>

                  {/* Attachments */}
                  {attachments.length > 0 && (
                    <div className="mb-4">
                      <h4
                        className="font-semibold text-[12px] uppercase tracking-wide mb-2 flex items-center gap-1.5"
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
                            className="text-[11.5px] px-2 py-1 rounded"
                            style={{ color: T.primary, background: "#EFF6FF" }}
                          >
                            {a.file_name || "file"}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  <h4
                    className="font-semibold text-[12px] uppercase tracking-wide mb-2 flex items-center gap-1.5"
                    style={{ color: T.textMuted }}
                  >
                    <ChatBubbleOutlineOutlined sx={{ fontSize: 14 }} />
                    Conversation
                  </h4>
                  <div className="space-y-2">
                    {replies.map((r) => {
                      const isSupport = (r.author_type || r.reply_type) === "support";
                      return (
                        <div
                          key={r.id}
                          className={`p-2.5 rounded-lg text-[12px] ${isSupport
                            ? "ml-6 border border-blue-100"
                            : "mr-6 border border-gray-200"
                            }`}
                          style={{ background: isSupport ? "#EFF6FF" : "#F9FAFB", color: T.text }}
                        >
                          <div className="text-[10px] mb-1" style={{ color: T.textFaint }}>
                            {isSupport ? "Support" : "You"} ·{" "}
                            {new Date(r.created_at).toLocaleString()}
                          </div>
                          {r.message}
                        </div>
                      );
                    })}
                    {replies.length === 0 && (
                      <p className="text-[12px]" style={{ color: T.textFaint }}>No replies yet</p>
                    )}
                  </div>
                </div>

                {/* Right: metadata */}
                <div className="md:col-span-2">
                  <div
                    className="rounded-lg p-3 space-y-2"
                    style={{ background: "#F8FAFC", border: `1px solid ${T.borderSoft}` }}
                  >
                    <MetaRow label="Ticket ID" value={`#${selected.ticket_no.replace(/^#/, "")}`} mono />
                    <MetaRow label="Module" value={selected.module_name} />
                    <MetaRow label="Issue Place" value={selected.issue_place || "—"} />
                    <MetaRow label="Category" value={selected.category || "—"} />
                    <MetaRow label="Priority" value={selected.priority} />
                    <MetaRow label="Status" value={selected.status} />
                    <MetaRow
                      label="Created"
                      value={new Date(selected.created_at).toLocaleString()}
                    />
                    {selected.assigned_to_name && (
                      <MetaRow label="Assigned To" value={selected.assigned_to_name} />
                    )}
                    {selected.completed_at && (
                      <MetaRow
                        label="Completed"
                        value={new Date(selected.completed_at).toLocaleString()}
                      />
                    )}
                  </div>
                </div>
              </div>
            </DialogContent>

            <DialogActions
              sx={{
                p: "10px 16px !important",
                borderTop: `1px solid ${T.border}`,
                gap: 1,
              }}
            >
              <TextField
                size="small" className="flex-1"
                placeholder={
                  CLOSED_STATUSES.includes(selected.status)
                    ? "This ticket is closed — replies disabled"
                    : "Type a reply…"
                }
                value={replyMsg}
                onChange={(e) => setReplyMsg(e.target.value)}
                disabled={CLOSED_STATUSES.includes(selected.status)}
                sx={compactInputSx}
              />
              <Button
                variant="contained" size="small" onClick={sendReply}
                disabled={CLOSED_STATUSES.includes(selected.status)}
                sx={{
                  bgcolor: T.primary, textTransform: "none", fontSize: "12px", height: 32,
                  "&:hover": { bgcolor: "#1D4ED8" },
                }}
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

/* ── Small metadata row ── */
function MetaRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-2 text-[11.5px]">
      <span style={{ color: T.textFaint }}>{label}</span>
      <span
        className={`text-right ${mono ? "font-mono" : ""}`}
        style={{ color: T.text, fontWeight: 500 }}
      >
        {value}
      </span>
    </div>
  );
}

/* ---------------- Raise Ticket Dialog ---------------- */

function RaiseTicketDialog({
  open, onClose, onSuccess, modules,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  modules: ModuleOption[];
}) {
  const [form, setForm] = useState<{
    module_name: string;
    module_id: string;
    issue_place: string;
    category: TicketCategory | "";
    subject: string;
    description: string;
    priority: "Low" | "Medium" | "High" | "Urgent";
  }>({
    module_name: "",
    module_id: "",
    issue_place: "",
    category: "",
    subject: "",
    description: "",
    priority: "Medium",
  });
  const [forms, setForms] = useState<FormOption[]>([]);
  const [formsLoading, setFormsLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { showSpinner, hideSpinner } = useUI();

  const reset = () => {
    setForm({
      module_name: "", module_id: "", issue_place: "", category: "",
      subject: "", description: "", priority: "Medium",
    });
    setForms([]);
    setFile(null);
    setError("");
  };

  const handleClose = () => { if (loading) return; reset(); onClose(); };

  useEffect(() => {
    if (!form.module_id) { setForms([]); return; }
    let cancelled = false;
    const run = async () => {
      setFormsLoading(true);
      try {
        const res = await ticketService.getFormsById(form.module_id);
        const raw = res ?? [];
        if (!cancelled) setForms(Array.isArray(raw) ? raw : []);
      } catch {
        if (!cancelled) setForms([]);
      } finally {
        if (!cancelled) setFormsLoading(false);
      }
    };
    run();
    return () => { cancelled = true; };
  }, [form.module_id]);

  const submit = async () => {
    if (!form.category) return setError("Please select a category");
    if (form.category === "Bug" && !form.module_name) return setError("Please select a module");
    if (form.category === "Bug" && !form.issue_place) return setError("Please select an issue place");
    if (form.subject.trim().length < 3) return setError("Subject must be at least 3 characters");
    if (form.description.trim().length < 10) return setError("Description must be at least 10 characters");
    setError("");
    setLoading(true);
    showSpinner();
    try {
      const payload = {
        module_name: form.module_name,
        issue_place: form.issue_place,
        category: form.category,
        subject: form.subject,
        description: form.description,
        priority: form.priority,
      };
      const res = await ticketService.raiseTicket(payload);
      const ticketId = res?.data?.ticket?.id ?? res?.data?.id ?? res?.id;
      if (file && ticketId) await ticketService.uploadTicketAttachment(ticketId, file);
      reset();
      onSuccess();
    } catch (e: any) {
      setError(e?.response?.data?.message || "Failed to raise ticket");
    } finally {
      setLoading(false);
      hideSpinner();
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth sx={commonsx}>
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-semibold">Raise a Ticket</span>
        </div>
        <IconButton size="small" onClick={handleClose}>
          <CloseOutlined className="!text-gray-800" />
        </IconButton>
      </div>

      <DialogContent sx={{ p: "16px !important" }}>
        <div className="space-y-5">
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 6 }}>
              <FormControl fullWidth size="small" required>
                <InputLabel>Category</InputLabel>
                <Select
                  value={form.category} label="Category" sx={compactSelectSx}
                  onChange={(e) => setForm({ ...form, category: e.target.value as TicketCategory })}
                >
                  <MenuItem value="Bug" sx={{ fontSize: 12 }}>Bug</MenuItem>
                  <MenuItem value="New" sx={{ fontSize: 12 }}>New</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <FormControl fullWidth size="small" required>
                <InputLabel>Priority</InputLabel>
                <Select
                  value={form.priority} label="Priority" sx={compactSelectSx}
                  onChange={(e) => setForm({ ...form, priority: e.target.value as any })}
                >
                  {["Low", "Medium", "High", "Urgent"].map((p) => (
                    <MenuItem key={p} value={p} sx={{ fontSize: 12 }}>{p}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          </Grid>

          {form.category === "Bug" && (
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <FormControl fullWidth size="small" required>
                  <InputLabel>Module</InputLabel>
      
                  <Select
                    value={form.module_name} label="Module" sx={compactSelectSx}
                    onChange={(e) => {
                      const selectedName = e.target.value as string;
                      const mod = modules.find((m) => m.name === selectedName);
                      setForm({
                        ...form,
                        module_name: selectedName,
                        module_id: mod?.id ?? "",
                        issue_place: "",
                      });
                    }}
                  >
                    {modules.map((m) => (
                      <MenuItem key={m.id} value={m.name} sx={{ fontSize: 12 }}>{m.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <FormControl fullWidth size="small" required disabled={!form.module_id || formsLoading}>
                  <InputLabel>
                    {formsLoading ? "Loading forms…" : "Issue Place"}
                  </InputLabel>
                  <Select
                    value={form.issue_place} label={formsLoading ? "Loading forms…" : "Issue Place"} sx={compactSelectSx}
                    onChange={(e) => setForm({ ...form, issue_place: e.target.value })}
                  >
                    {forms.map((f) => (
                      <MenuItem key={f.id} value={f.name} sx={{ fontSize: 12 }}>{f.name}</MenuItem>
                    ))}
                    {!formsLoading && forms.length === 0 && form.module_id && (
                      <MenuItem value="" disabled sx={{ fontSize: 12 }}>
                        No forms for this module
                      </MenuItem>
                    )}
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
          )}

          <TextField
            fullWidth label="Subject" required
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            placeholder="Short summary of the issue"
          />

          <TextField
            fullWidth label="Description" required multiline rows={6}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe the issue in detail…"
          />

          <div>
            <label className="block text-[12px] mb-1">Attachment (optional)</label>
            <input
              type="file"
              className="w-full text-[11.5px] text-gray-800 file:mr-2 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-[11.5px] cursor-pointer"
              onChange={(e: any) => setFile(e.target.files?.[0] || null)}
            />
          </div>

          {error && (
            <div
              className="text-[11.5px] rounded-md px-3 py-2"
              style={{ color: "#B91C1C", background: "#FEF2F2", border: "1px solid #FECACA" }}
            >
              {error}
            </div>
          )}
        </div>
      </DialogContent>

      <DialogActions className="border-t border-gray-200">
        <Button
          variant="outlined" size="small" onClick={handleClose} disabled={loading}
          className="border-gray-200 text-gray-800"
        >
          Cancel
        </Button>
        <Button
          variant="contained" size="small" onClick={submit} disabled={loading}
          className="!bg-primary"
        >
          {loading ? "Submitting…" : "Submit Ticket"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}