"use client";

import type { Review } from "@/lib/types";
import { formatMonth } from "@/lib/scores";

interface ScoreChartProps {
  reviews: Review[];
}

const SERIES = [
  { key: "output_quality", label: "Output Quality", color: "#18181B" },
  { key: "attendance", label: "Attendance", color: "#0F766E" },
  { key: "teamwork", label: "Teamwork", color: "#B45309" },
] as const;

export function ScoreChart({ reviews }: ScoreChartProps) {
  // Show up to the latest 6 reviews in chronological order (oldest -> newest)
  const points = [...reviews]
    .sort((a, b) => a.review_month.localeCompare(b.review_month))
    .slice(-6);

  if (points.length === 0) {
    return null;
  }

  const width = 460;
  const height = 168;
  const padLeft = 28;
  const padRight = 22;
  const padTop = 16;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const xFor = (idx: number) => {
    if (points.length === 1) return padLeft + plotW / 2;
    return padLeft + (idx / (points.length - 1)) * plotW;
  };

  const yFor = (score: number) => {
    // Score 5 at top, 1 at bottom
    return padTop + ((5 - score) / 4) * plotH;
  };

  return (
    <div className="rounded-lg border border-stone-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Score history (1–5)
        </h3>
        <div className="flex items-center gap-3.5 text-[11px] text-zinc-600">
          {SERIES.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: s.color }}
              />
              {s.label}
            </span>
          ))}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-40 w-full overflow-visible"
        role="img"
        aria-label="Monthly performance scores across Output Quality, Attendance, and Teamwork"
      >
        {[1, 2, 3, 4, 5].map((tick) => {
          const y = yFor(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke={tick === 3 ? "#D6D3D1" : "#ECEAE6"}
                strokeDasharray={tick === 3 ? "3 3" : undefined}
                strokeWidth="1"
              />
              <text
                x={padLeft - 10}
                y={y + 3.5}
                textAnchor="end"
                className="fill-zinc-400 font-mono text-[10px]"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {SERIES.map((series, sIdx) => {
          // Slight vertical offset (+/- 1.2px) prevents identical scores from completely hiding each other
          const jitter = (sIdx - 1) * 1.4;
          const coords = points.map((rev, i) => ({
            x: xFor(i),
            y: yFor(rev[series.key]) + jitter,
            value: rev[series.key],
            month: rev.review_month,
          }));

          const path = coords
            .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x} ${c.y}`)
            .join(" ");

          return (
            <g key={series.key}>
              {coords.length > 1 && (
                <path
                  d={path}
                  fill="none"
                  stroke={series.color}
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {coords.map((c) => (
                <circle
                  key={`${series.key}-${c.month}`}
                  cx={c.x}
                  cy={c.y}
                  r="3.2"
                  fill="#FFFFFF"
                  stroke={series.color}
                  strokeWidth="1.8"
                >
                  <title>{`${formatMonth(c.month, "short")} — ${series.label}: ${c.value}/5`}</title>
                </circle>
              ))}
            </g>
          );
        })}

        {points.map((rev, idx) => (
          <text
            key={rev.review_month}
            x={xFor(idx)}
            y={height - 6}
            textAnchor="middle"
            className="fill-zinc-500 font-mono text-[10px]"
          >
            {formatMonth(rev.review_month, "short")}
          </text>
        ))}
      </svg>
    </div>
  );
}
