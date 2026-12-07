"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import type { Review, TrendSummaryResult, UserRole } from "@/lib/types";
import {
  DIMENSIONS,
  formatDelta,
  formatMonth,
  formatShortDate,
  reviewAverage,
  scoreBadgeClass,
  scoreBarClass,
  scoreDelta,
} from "@/lib/scores";

interface ReviewTimelineProps {
  employeeId: string;
  reviews: Review[];
  viewerRole: UserRole;
  compact?: boolean;
}

export function ReviewTimeline({
  employeeId,
  reviews,
  viewerRole,
  compact = false,
}: ReviewTimelineProps) {
  const [summary, setSummary] = useState<string | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const sorted = [...reviews].sort((a, b) =>
    b.review_month.localeCompare(a.review_month)
  );

  async function handleGenerateTrend() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const res = await fetch("/api/ai/trend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ employeeId, viewerRole }),
      });
      const data = (await res.json()) as Partial<TrendSummaryResult> & {
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Could not summarize trend.");
      setSummary(data.summary ?? null);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setSummaryError(
        err instanceof Error ? err.message : "Could not generate summary."
      );
    } finally {
      if (!controller.signal.aborted) {
        setSummaryLoading(false);
      }
    }
  }

  if (sorted.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-stone-300 bg-white px-5 py-8 text-center">
        <p className="text-sm font-medium text-zinc-700">No check-ins recorded yet</p>
        <p className="mt-1 text-xs text-zinc-500">
          Monthly scores and written feedback will appear here once submitted.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-stone-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Trend summary
            </h3>
            {!summary && !summaryError && (
              <p className="mt-0.5 text-xs text-zinc-500">
                Plain-English recap across the last {Math.min(sorted.length, 4)} check-in
                {sorted.length === 1 ? "" : "s"}.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleGenerateTrend}
            disabled={summaryLoading}
            className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 hover:bg-stone-50 disabled:opacity-50"
          >
            {summaryLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-500" />
                Summarizing...
              </>
            ) : summary ? (
              <>
                <RefreshCw className="h-3 w-3 text-zinc-500" />
                Refresh
              </>
            ) : (
              "Summarize trend"
            )}
          </button>
        </div>

        {summary && (
          <p className="mt-3 border-t border-stone-100 pt-3 text-sm leading-relaxed text-zinc-700">
            {summary}
          </p>
        )}

        {summaryError && (
          <p className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {summaryError}
          </p>
        )}
      </div>

      <ol className="relative space-y-4 border-l border-stone-200 pl-5">
        {sorted.map((review, index) => {
          const avg = reviewAverage(review);
          const prev = sorted[index + 1];
          const delta = prev ? scoreDelta(avg, reviewAverage(prev)) : null;

          return (
            <li key={review.id} className="relative">
              <span
                aria-hidden="true"
                className={`absolute -left-[25px] top-4 h-2.5 w-2.5 rounded-full border-2 border-[#F7F7F5] ${
                  index === 0 ? "bg-zinc-900" : "bg-stone-400"
                }`}
              />

              <article className="rounded-lg border border-stone-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-zinc-900">
                      {formatMonth(review.review_month, "long")}
                    </h4>
                    <p className="text-[11px] text-zinc-500">
                      Reviewed {formatShortDate(review.updated_at || review.created_at)} by{" "}
                      {review.reviewed_by}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {delta !== null && delta !== 0 && (
                      <span
                        className={`font-mono text-xs font-medium tabular-nums ${
                          delta > 0 ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {formatDelta(delta)}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${scoreBadgeClass(
                        avg
                      )}`}
                    >
                      {avg.toFixed(1)} / 5
                    </span>
                  </div>
                </div>

                <div
                  className={`mt-3 grid gap-2.5 ${
                    compact ? "grid-cols-3" : "grid-cols-1 sm:grid-cols-3"
                  }`}
                >
                  {DIMENSIONS.map((dim) => {
                    const val = review[dim.key];
                    return (
                      <div
                        key={dim.key}
                        className="rounded-md border border-stone-100 bg-stone-50/70 px-2.5 py-2"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-zinc-500">
                            {compact ? dim.short : dim.label}
                          </span>
                          <span className="font-mono font-semibold text-zinc-900 tabular-nums">
                            {val}/5
                          </span>
                        </div>
                        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-stone-200">
                          <div
                            className={`h-full rounded-full ${scoreBarClass(val)}`}
                            style={{ width: `${(val / 5) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <p className="mt-3 text-sm leading-relaxed text-zinc-700">
                  {review.comment}
                </p>
              </article>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
