import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Box, Dialog, DialogContent, DialogTitle, IconButton } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import KeyboardArrowLeftIcon from "@mui/icons-material/KeyboardArrowLeft";
import KeyboardArrowRightIcon from "@mui/icons-material/KeyboardArrowRight";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import ZoomInIcon from "@mui/icons-material/ZoomIn";
import ZoomOutIcon from "@mui/icons-material/ZoomOut";
import PlayArrowOutlinedIcon from "@mui/icons-material/PlayArrowOutlined";
import PauseOutlinedIcon from "@mui/icons-material/PauseOutlined";
import ReplayIcon from "@mui/icons-material/Replay";
import MinimizeIcon from "@mui/icons-material/Minimize";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import FullscreenExitIcon from "@mui/icons-material/FullscreenExit";
import dayjs from "dayjs";

import {
  INSURANCE_ITEMS,
  formatInsurancePeriod,
  policyDate,
  type InsuranceItem,
  type InsuranceRecord,
} from "./insuranceData";
import { ItemLabel, StatusChip } from "./InsuranceShared";
import InsuranceColumnSvg, { type Bucket, type Depth } from "./InsuranceColumnSvg";

type Filter = "Month" | InsuranceItem;

const FILTERS: Filter[] = ["Month", ...INSURANCE_ITEMS];
/** Offset of the column faces; rotating changes it. */
const HOME: Depth = { x: 16, y: 10 };
const FLAT: Depth = { x: 0, y: 0 };
const LEAN = { min: -22, max: 22 };
const RISE = { min: 3, max: 18 };
const ZOOM = { min: 0.75, max: 2.5, step: 0.25 };
/** Below this width the month labels collide, so the chart scrolls sideways instead. */
const MIN_WIDTH = 560;

const clamp = (value: number, { min, max }: { min: number; max: number }) =>
  Math.min(max, Math.max(min, value));

/** Financial years run April to March and are named by their starting year. */
const financialYearOf = (date: dayjs.Dayjs) => (date.month() >= 3 ? date.year() : date.year() - 1);

/** `period` is "cal-2026" (January to December) or "fy-2026" (April 2026 to March 2027). */
function buildBuckets(records: InsuranceRecord[], period: string, filter: Filter): Bucket[] {
  const [kind, year] = period.split("-");
  const first = dayjs(`${year}-${kind === "fy" ? "04" : "01"}-01`);
  const shown = filter === "Month" ? records : records.filter((r) => r.item === filter);
  return Array.from({ length: 12 }, (_, i) => {
    const month = first.add(i, "month");
    return {
      short: month.format("MMM"),
      long: month.format("MMMM YYYY"),
      records: shown.filter((r) => dayjs(policyDate(r)).isSame(month, "month")),
    };
  });
}

function ToolButton({
  label,
  onClick,
  disabled,
  active,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-6 min-w-[26px] items-center justify-center rounded px-1 text-[11px] font-bold cursor-pointer disabled:opacity-35 disabled:cursor-default ${active ? "bg-teal-700 text-white" : "text-teal-800 hover:bg-teal-50"}`}
    >
      {children}
    </button>
  );
}

const Group = ({ children }: { children: ReactNode }) => (
  <div className="flex items-center gap-0.5 rounded-md border border-gray-200 p-0.5">{children}</div>
);

const icon = { fontSize: 16 };

export default function InsuranceMonthChart({ records }: { records: InsuranceRecord[] }) {
  const [period, setPeriod] = useState(() => `cal-${dayjs().year()}`);
  const [filter, setFilter] = useState<Filter>("Month");
  const [is3D, setIs3D] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [selected, setSelected] = useState<Bucket | null>(null);
  const [depth, setDepth] = useState<Depth>(HOME);
  // State rather than a ref: the node changes when the chart moves in or out of full screen.
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const frame = useRef(0);
  const drag = useRef<{ x: number; y: number; from: Depth; moved: boolean } | null>(null);
  const dragged = useRef(false);

  const buckets = useMemo(() => buildBuckets(records, period, filter), [records, period, filter]);
  const total = buckets.reduce((sum, b) => sum + b.records.length, 0);

  const years = useMemo(() => {
    const dates = [dayjs(), ...records.map((r) => dayjs(policyDate(r)))].filter((d) => d.isValid());
    const unique = (list: number[]) => [...new Set(list)].sort((a, b) => b - a);
    return { calendar: unique(dates.map((d) => d.year())), financial: unique(dates.map(financialYearOf)) };
  }, [records]);

  useEffect(() => {
    if (!scroller) return;
    const observer = new ResizeObserver(() =>
      setSize({ width: scroller.clientWidth, height: scroller.offsetHeight }),
    );
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [scroller]);

  const width = Math.max(size.width, MIN_WIDTH) * zoom;
  const height = Math.max(0, size.height * zoom - 4);

  // Keep the middle and the baseline of a zoomed chart in view.
  useEffect(() => {
    if (scroller && zoom !== 1) {
      scroller.scrollTo({ left: (scroller.scrollWidth - scroller.clientWidth) / 2, top: scroller.scrollHeight });
    }
  }, [scroller, zoom]);

  // Playback swings the column faces from side to side.
  useEffect(() => {
    if (!playing) return;
    let started = 0;
    const step = (now: number) => {
      started ||= now;
      const x = 18 * Math.cos((now - started) / 900);
      setDepth((d) => ({ ...d, x }));
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame.current);
  }, [playing]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const stopMotion = () => {
    cancelAnimationFrame(frame.current);
    setPlaying(false);
  };

  const animateTo = (target: Depth) => {
    stopMotion();
    const from = depth;
    let started = 0;
    const step = (now: number) => {
      started ||= now;
      const t = Math.min(1, (now - started) / 300);
      const eased = 1 - (1 - t) ** 3;
      setDepth({ x: from.x + (target.x - from.x) * eased, y: from.y + (target.y - from.y) * eased });
      if (t < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  const rotate = (lean: number, rise: number) =>
    animateTo({ x: clamp(depth.x + lean, LEAN), y: clamp(depth.y + rise, RISE) });

  const reset = () => {
    setZoom(1);
    setIs3D(true);
    scroller?.scrollTo({ left: 0, top: 0 });
    animateTo(HOME);
  };

  const setMode = (next: boolean) => {
    stopMotion();
    setIs3D(next);
  };

  const card = (
    <Box
      className={`bg-white rounded-xl border border-gray-200 shadow-sm p-3 text-[12px] ${maximized ? "h-full" : ""}`}
    >
      <div className="flex flex-wrap items-center justify-end gap-1.5 mb-2">
        {!minimized && (
          <>
            <Group>
              <ToolButton label="2D view" active={!is3D} onClick={() => setMode(false)}>2D</ToolButton>
              <ToolButton label="3D view" active={is3D} onClick={() => setMode(true)}>3D</ToolButton>
            </Group>
            <Group>
              <ToolButton label="Rotate left" disabled={!is3D} onClick={() => rotate(-6, 0)}>
                <KeyboardArrowLeftIcon sx={icon} />
              </ToolButton>
              <ToolButton label="Rotate right" disabled={!is3D} onClick={() => rotate(6, 0)}>
                <KeyboardArrowRightIcon sx={icon} />
              </ToolButton>
              <ToolButton label="Rotate up" disabled={!is3D} onClick={() => rotate(0, 3)}>
                <KeyboardArrowUpIcon sx={icon} />
              </ToolButton>
              <ToolButton label="Rotate down" disabled={!is3D} onClick={() => rotate(0, -3)}>
                <KeyboardArrowDownIcon sx={icon} />
              </ToolButton>
            </Group>
            <Group>
              <ToolButton label="Zoom out" disabled={zoom <= ZOOM.min} onClick={() => setZoom((z) => clamp(z - ZOOM.step, ZOOM))}>
                <ZoomOutIcon sx={icon} />
              </ToolButton>
              <ToolButton label="Reset zoom" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</ToolButton>
              <ToolButton label="Zoom in" disabled={zoom >= ZOOM.max} onClick={() => setZoom((z) => clamp(z + ZOOM.step, ZOOM))}>
                <ZoomInIcon sx={icon} />
              </ToolButton>
            </Group>
            <Group>
              <ToolButton label={playing ? "Pause" : "Play"} disabled={!is3D} onClick={() => setPlaying((p) => !p)}>
                {playing ? <PauseOutlinedIcon sx={icon} /> : <PlayArrowOutlinedIcon sx={icon} />}
              </ToolButton>
              <ToolButton label="Reset view" onClick={reset}>
                <ReplayIcon sx={icon} />
              </ToolButton>
            </Group>
          </>
        )}
        <Group>
          {!maximized && (
            <ToolButton
              label={minimized ? "Restore chart" : "Minimize chart"}
              onClick={() => {
                setPlaying(false);
                setMinimized((m) => !m);
              }}
            >
              {minimized ? <ExpandMoreIcon sx={icon} /> : <MinimizeIcon sx={icon} />}
            </ToolButton>
          )}
          <ToolButton
            label={maximized ? "Restore size" : "Maximize chart"}
            onClick={() => {
              setMinimized(false);
              setMaximized((m) => !m);
            }}
          >
            {maximized ? <FullscreenExitIcon sx={icon} /> : <FullscreenIcon sx={icon} />}
          </ToolButton>
        </Group>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="font-bold text-gray-800">Month-wise Insurance Overview</div>
          <div className="text-[11px] text-gray-500">Monthly distribution of insurance policies</div>
        </div>
        {!minimized && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Year"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="h-7 rounded-md border border-gray-200 bg-transparent px-1.5 text-[11px] text-gray-700"
            >
              <optgroup label="Calendar year">
                {years.calendar.map((y) => (
                  <option key={y} value={`cal-${y}`}>{y} (Jan - Dec)</option>
                ))}
              </optgroup>
              <optgroup label="Financial year">
                {years.financial.map((y) => (
                  <option key={y} value={`fy-${y}`}>FY {y}-{String(y + 1).slice(2)}</option>
                ))}
              </optgroup>
            </select>
            <div className="flex overflow-hidden rounded-md border border-gray-200">
              {FILTERS.map((f) => (
                <button
                  type="button"
                  key={f}
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                  className={`h-7 px-2.5 text-[11px] font-semibold cursor-pointer ${filter === f ? "bg-teal-700 text-white" : "text-teal-800 hover:bg-teal-50"}`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {!minimized && (
        <>
          <div
            ref={setScroller}
            className="overflow-auto mt-2"
            style={{ height: maximized ? "calc(100vh - 160px)" : 320 }}
          >
            <div
              style={{ width: "max-content", userSelect: "none", cursor: is3D ? "grab" : "default", touchAction: zoom > 1 ? "pan-x pan-y" : "pan-y" }}
              onPointerDown={(e) => {
                dragged.current = false;
                if (!is3D) return;
                stopMotion();
                drag.current = { x: e.clientX, y: e.clientY, from: depth, moved: false };
              }}
              onPointerMove={(e) => {
                const start = drag.current;
                if (!start) return;
                const moveX = e.clientX - start.x;
                const moveY = e.clientY - start.y;
                if (!start.moved) {
                  if (Math.hypot(moveX, moveY) < 5) return;
                  start.moved = true;
                  dragged.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                }
                setDepth({
                  x: clamp(start.from.x + moveX / 5, LEAN),
                  y: clamp(start.from.y - moveY / 5, RISE),
                });
              }}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
              onPointerLeave={() => (drag.current = null)}
            >
              {size.width > 0 && (
                <InsuranceColumnSvg
                  buckets={buckets}
                  depth={is3D ? depth : FLAT}
                  width={width}
                  height={height}
                  onSelect={(bucket) => {
                    // A click that ends a drag-to-rotate must not open the details.
                    if (!dragged.current) setSelected(bucket);
                  }}
                />
              )}
            </div>
          </div>
          <div className="text-center text-[11px] text-gray-500">
            {total === 0
              ? "No policies for this selection."
              : `${total} ${total === 1 ? "policy" : "policies"}. Click a bar for details${is3D ? ", drag to rotate" : ""}.`}
          </div>
        </>
      )}
    </Box>
  );

  return (
    <>
      {maximized ? (
        <Dialog fullScreen open onClose={() => setMaximized(false)}>
          <div className="h-full p-2">{card}</div>
        </Dialog>
      ) : (
        card
      )}

      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} maxWidth="sm" fullWidth>
        <DialogTitle className="!flex !items-center !justify-between !px-4 !py-2 !text-[13px] !font-bold">
          {selected?.long} - {selected?.records.length ?? 0} {selected?.records.length === 1 ? "policy" : "policies"}
          <IconButton size="small" aria-label="Close" onClick={() => setSelected(null)}>
            <CloseIcon sx={icon} />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers className="!p-0">
          {selected?.records.length ? (
            selected.records.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-2">
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-gray-800 uppercase truncate">{r.proposerName}</div>
                  <div className="text-[11px] text-gray-500">
                    Policy {r.policyNo || "—"} · {formatInsurancePeriod(r.startDate, r.endDate)}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <ItemLabel item={r.item} />
                  <StatusChip status={r.status} />
                </div>
              </div>
            ))
          ) : (
            <div className="py-6 text-center text-[12px] text-gray-500">No policies in this month.</div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
