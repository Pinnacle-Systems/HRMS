import { Tooltip } from "@mui/material";
import { INSURANCE_ITEMS, type InsuranceRecord } from "./insuranceData";

export interface Bucket {
  short: string;
  long: string;
  records: InsuranceRecord[];
}

/** How far the back of a column is offset from its front, in pixels. */
export interface Depth {
  x: number;
  y: number;
}

interface Props {
  buckets: Bucket[];
  depth: Depth;
  width: number;
  height: number;
  onSelect: (bucket: Bucket) => void;
}

const COLORS = [
  { front: "#6a67b0", light: "#807dbd", top: "#9794c8", side: "#43416f" },
  { front: "#7b9cc7", light: "#8ea9cf", top: "#a2b9d9", side: "#4b607d" },
  { front: "#50739a", light: "#6886a7", top: "#849db9", side: "#32465f" },
  { front: "#c2b6e0", light: "#ccc1e5", top: "#d6cdea", side: "#7a708c" },
];
const TEXT = "#8a7a6c";
const GRID = "#efe7dc";
const FLOOR = "#f5e9dc";
const PAD = { top: 34, right: 30, bottom: 52, left: 46 };
const TICKS = 4;

/** Whole-number axis steps: 1, 2, 5, 10, 20, 50 and so on. */
function axisStep(max: number) {
  const raw = Math.max(1, max / TICKS);
  const power = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((n) => n * power).find((n) => n >= raw)!;
}

function Breakdown({ bucket }: { bucket: Bucket }) {
  return (
    <div className="text-[11px]">
      <div className="font-bold">{bucket.long}</div>
      <div>Policies: {bucket.records.length}</div>
      {INSURANCE_ITEMS.map((item) => {
        const count = bucket.records.filter((r) => r.item === item).length;
        return count ? <div key={item}>{`${item}: ${count}`}</div> : null;
      })}
    </div>
  );
}

/** Flat column chart whose depth is drawn as top and side faces, with no perspective. */
export default function InsuranceColumnSvg({ buckets, depth, width, height, onSelect }: Props) {
  const { x: dx, y: dy } = depth;
  const step = axisStep(Math.max(...buckets.map((b) => b.records.length)));
  const axisMax = step * TICKS;
  const left = PAD.left;
  const right = width - PAD.right;
  const base = height - PAD.bottom;
  const slot = (right - left) / buckets.length;
  const bar = Math.min(54, slot * 0.5);
  const yOf = (value: number) => base - (value / axisMax) * (base - PAD.top);

  return (
    <svg
      width={width}
      height={height}
      role="group"
      aria-label="Policies per month"
      style={{ display: "block", fontFamily: "Georgia, 'Times New Roman', serif" }}
    >
      <text x={6} y={14} fontSize={11} fill={TEXT}>No. of policies</text>

      {Array.from({ length: TICKS + 1 }, (_, i) => i * step).map((value) => (
        <g key={value}>
          <line x1={left} x2={right} y1={yOf(value)} y2={yOf(value)} stroke={GRID} />
          <text x={left - 10} y={yOf(value) + 4} fontSize={11} fill={TEXT} textAnchor="end">{value}</text>
        </g>
      ))}

      {/* The floor the columns stand on */}
      <polygon
        points={`${left},${base} ${left + dx},${base - dy} ${right + dx},${base - dy} ${right},${base}`}
        fill={FLOOR}
      />
      <line x1={left} x2={right} y1={base} y2={base} stroke="#d8c3a8" />

      {buckets.map((bucket, i) => {
        const count = bucket.records.length;
        const centre = left + slot * (i + 0.5);
        const x0 = centre - bar / 2 - dx / 2;
        const x1 = x0 + bar;
        const top = yOf(count);
        const color = COLORS[i % COLORS.length];
        // The visible side is the one the depth leans towards.
        const edge = dx >= 0 ? x1 : x0;
        const select = () => onSelect(bucket);

        return (
          <g key={bucket.long}>
            {count > 0 && (
              <Tooltip title={<Breakdown bucket={bucket} />} followCursor describeChild>
                <g
                  className="insurance-column cursor-pointer outline-none hover:brightness-110 focus-visible:brightness-125"
                  role="button"
                  tabIndex={0}
                  aria-label={`${bucket.long}: ${count} ${count === 1 ? "policy" : "policies"}`}
                  onClick={select}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" && e.key !== " ") return;
                    e.preventDefault();
                    select();
                  }}
                >
                  <rect x={x0} y={top} width={bar} height={base - top} fill={color.front} />
                  <rect x={x0} y={top} width={bar * 0.3} height={base - top} fill={color.light} />
                  {(dx !== 0 || dy !== 0) && (
                    <>
                      <polygon
                        points={`${x0},${top} ${x0 + dx},${top - dy} ${x1 + dx},${top - dy} ${x1},${top}`}
                        fill={color.top}
                      />
                      <polygon
                        points={`${edge},${top} ${edge + dx},${top - dy} ${edge + dx},${base - dy} ${edge},${base}`}
                        fill={color.side}
                      />
                    </>
                  )}
                  <text x={centre} y={top - dy - 7} fontSize={11} fontWeight={700} fill="#1f3a4d" textAnchor="middle">
                    {count}
                  </text>
                </g>
              </Tooltip>
            )}
            <text
              transform={`translate(${centre + 6}, ${base + 14}) rotate(-35)`}
              fontSize={11}
              fill={TEXT}
              textAnchor="end"
            >
              {bucket.short}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
