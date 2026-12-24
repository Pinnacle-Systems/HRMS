
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Avatar, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, Paper, Stack, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Tooltip, Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import LogoutIcon from "@mui/icons-material/Logout";
import DirectionsCarFilledOutlinedIcon from "@mui/icons-material/DirectionsCarFilledOutlined";
import DownloadIcon from "@mui/icons-material/Download";
import CameraAltOutlinedIcon from "@mui/icons-material/CameraAltOutlined";
import ApartmentOutlinedIcon from "@mui/icons-material/ApartmentOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";

import { useUI } from "../../context/Snackbar";
import { getRowColor } from "../const";
import NewVisitorDialog from "./NewVisitorDialog";
import { RESUME_CHECK_IN_KEY } from "../../utils/httpsHandoff";
import { QrImage, useQrDataUrl } from "./VisitorQr";
import {
  downloadDataUrl, formatElapsed, formatIstDate,
  formatIstDateTime, getInitials, type VisitorRecord,
} from "./visitorData";
import { visitorService } from "../../services/modules/visitors";

const PAGE_SIZE = 15;

const STATUS_STYLE = { bg: "#fef3c7", fg: "#92400e" }; // "Pending"

export default function VisitorsPage() {
  const { showSnackbar } = useUI();

  // Visitors come only from the backend API — nothing is read from browser storage.
  const [rows, setRows] = useState<VisitorRecord[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [page, setPage] = useState(1);
  // "Go to Visitors Inside" shows only visitors who have not checked out yet.
  const [insideOnly, setInsideOnly] = useState(false);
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

  // Newest check-in first.
  const sorted = useMemo(
    () =>
      rows
        .filter((r) => !insideOnly || !r.checkedOutAt)
        .sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt)),
    [rows, insideOnly],
  );
  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const stats = useMemo(
    () => ({ total: rows.length, inside: rows.filter((r) => !r.checkedOutAt).length }),
    [rows],
  );

  // Check-out must be saved on the server; until that endpoint is wired up, don't pretend to save it.
  const handleCheckOut = (record: VisitorRecord) => {
    showSnackbar(
      `Check-out for ${record.name} is not connected to the server yet.`,
      "warning",
    );
  };

  return (
    <Box className="p-1.5">
      <div className="mb-4">
        <div className="!font-bold !text-gray-800 text-[12px]">Visitors</div>
        <div className="text-gray-500 text-[12px]">
          Register visitors at the gate, issue access passes and track who is inside.
        </div>
      </div>

      <Paper variant="outlined" className="!rounded-md mb-1.5 px-2 py-1.5 !bg-white">
        <div className="flex items-center justify-between gap-2">
          <Stack direction="row" spacing={0.5}>
            <MiniStat label="Total" value={String(stats.total)} />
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
            )}
          </Stack>
          <Button
            variant="contained"
            size="small"
            startIcon={<AddIcon fontSize="small" />}
            onClick={() => setAddOpen(true)}
            className="!text-[11px] !h-7 !min-w-0 !px-2 !bg-primary"
          >
            New Visitor
          </Button>
        </div>
      </Paper>

      {/* Horizontal scroll stays inside the table container only */}
      <TableContainer
        className="!rounded-md !border !border-gray-200"
        sx={{ maxHeight: "calc(100vh - 220px)", overflowX: "auto", maxWidth: "100%" }}
      >
        <Table size="small" stickyHeader sx={{ minWidth: 1500 }}>
          <TableHead>
            <TableRow>
              {[
                "S.No", "Visitor & Ref", "Visitor ID", "Mobile No", "QR Code", "Company",
                "Person to Meet", "Purpose & Vehicle", "Checked In (IST)", "Entered Date",
                "Elapsed", "Staff Status", "Gate Status",
              ].map((h) => (
                <TableCell key={h} className="!font-bold !whitespace-nowrap">
                  {h}
                </TableCell>
              ))}
              <TableCell align="center" className="!font-bold !whitespace-nowrap" sx={{ width: 80 }}>
                Action
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={14} align="center" className="!py-8">
                  <Typography className="!text-[12px] !text-gray-500 py-6">
                    {loadError ? "Could not load visitors" : "No visitors found"}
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
                  <TableCell>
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
                  <TableCell className="!text-[11px] !text-gray-600 !whitespace-nowrap">
                    {formatIstDate(r.checkedInAt)}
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
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {sorted.length > 0 && (
        <div className="flex items-center justify-between mt-1.5 px-1">
          <div className="text-[11px] text-gray-600">
            Page <b>{safePage}</b> of <b>{totalPages}</b>{" "}
            <span className="text-gray-400">({sorted.length} total)</span>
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
          setInsideOnly(true);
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

function MiniStat({ label, value, tone = "gray" }: { label: string; value: string; tone?: "gray" | "green" }) {
  const map = { gray: "text-gray-600", green: "text-green-700" } as const;
  return (
    <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-gray-50 border border-gray-200">
      <span className="text-[10px] uppercase text-gray-400 font-semibold">{label}</span>
      <span className={`text-[12px] font-semibold tabular-nums ${map[tone]}`}>{value}</span>
    </div>
  );
}
