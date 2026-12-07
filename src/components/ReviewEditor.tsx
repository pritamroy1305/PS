"use client";

import { useState, type FormEvent } from "react";
import { Check, Loader2, AlertCircle } from "lucide-react";
import type { Employee, Review, ReviewCheckResult } from "@/lib/types";
import {
  DIMENSIONS,
  SCORE_LABELS,
  formatDelta,
  formatMonth,
  formatShortDate,
  reviewAverage,
  scoreBadgeClass,
  scoreDelta,
  type DimensionKey,
} from "@/lib/scores";
import { saveReview } from "@/lib/supabase";

interface ReviewEditorProps {
  employee: Employee;
  reviewMonth: string;
  existingReview: Review | null;
  employeeReviews: Review[];
  reviewerName: string;
  onSaved: (review: Review) => void;
}

export function ReviewEditor({
  employee,
  reviewMonth,
  existingReview,
  employeeReviews,
  reviewerName,
  onSaved,
}: ReviewEditorProps) {
  const [scores, setScores] = useState<Record<DimensionKey, number | null>>({
    output_quality: existingReview?.output_quality ?? null,
    attendance: existingReview?.attendance ?? null,
    teamwork: existingReview?.teamwork ?? null,
  });
  const [comment, setComment] = useState(existingReview?.comment ?? "");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<ReviewCheckResult | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);

  const priorReviews = [...employeeReviews]
    .filter((r) => r.review_month < reviewMonth)
    .sort((a, b) => b.review_month.localeCompare(a.review_month));
  const priorMonthReview = priorReviews[0] ?? null;

  const allScored =
    scores.output_quality !== null &&
    scores.attendance !== null &&
    scores.teamwork !== null;

  const draftAvg = allScored
    ? reviewAverage({
        output_quality: scores.output_quality!,
        attendance: scores.attendance!,
        teamwork: scores.teamwork!,
      })
    : null;

  const prevAvg = priorMonthReview ? reviewAverage(priorMonthReview) : null;
  const draftDelta =
    draftAvg !== null && prevAvg !== null ? scoreDelta(draftAvg, prevAvg) : null;

  function setDimensionScore(key: DimensionKey, value: number) {
    setScores((prev) => ({ ...prev, [key]: value }));
    setCheckResult(null);
    setSavedAt(null);
  }

  function handleApplySuggestion() {
    if (!checkResult?.suggestedComment) return;
    setComment(checkResult.suggestedComment);
    setSavedAt(null);
    // Keep follow-up action visible if one was also suggested
    setCheckResult(
      checkResult.followUpAction
        ? {
            ...checkResult,
            aligned: true,
            alignmentNote: "Draft updated with suggested wording.",
            suggestedComment: null,
          }
        : null
    );
  }

  function handleAppendFollowUp() {
    if (!checkResult?.followUpAction) return;
    const action = checkResult.followUpAction;
    setComment((prev) =>
      prev.trim() ? `${prev.trim()} Next step: ${action}` : `Next step: ${action}`
    );
    setSavedAt(null);
    setCheckResult(
      checkResult.suggestedComment
        ? { ...checkResult, followUpAction: null }
        : null
    );
  }

  async function handleRunCheck() {
    if (!allScored || comment.trim().length < 3) return;
    setChecking(true);
    setCheckError(null);
    try {
      const res = await fetch("/api/ai/review-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeName: employee.name,
          role: employee.role,
          scores: {
            output_quality: scores.output_quality,
            attendance: scores.attendance,
            teamwork: scores.teamwork,
          },
          comment: comment.trim(),
          recentReviews: priorReviews.slice(0, 3).map((r) => ({
            review_month: r.review_month,
            output_quality: r.output_quality,
            attendance: r.attendance,
            teamwork: r.teamwork,
            comment: r.comment,
          })),
        }),
      });
      const data = (await res.json()) as ReviewCheckResult & { error?: string };
      if (!res.ok) throw new Error(data.error || "Review check failed.");
      setCheckResult(data);
    } catch (err) {
      setCheckError(
        err instanceof Error ? err.message : "Could not run review check."
      );
    } finally {
      setChecking(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!allScored) {
      setSaveError("Select a 1–5 score for all three dimensions.");
      return;
    }
    if (comment.trim().length < 3) {
      setSaveError("Add a written comment before saving.");
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const saved = await saveReview({
        employee_id: employee.id,
        review_month: reviewMonth,
        output_quality: scores.output_quality!,
        attendance: scores.attendance!,
        teamwork: scores.teamwork!,
        comment: comment.trim(),
        reviewed_by: reviewerName,
      });
      setSavedAt(saved.updated_at);
      onSaved(saved);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Failed to save review."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex items-center justify-between border-b border-stone-100 pb-3">
        <div>
          <p className="text-xs font-medium text-zinc-900">
            {formatMonth(reviewMonth, "long")} check-in
          </p>
          <p className="text-[11px] text-zinc-500">
            {existingReview
              ? `Saved ${formatShortDate(existingReview.updated_at || existingReview.created_at)}`
              : "Not submitted yet"}
          </p>
        </div>

        {draftAvg !== null && (
          <div className="flex items-center gap-2">
            {draftDelta !== null && draftDelta !== 0 && (
              <span
                className={`font-mono text-xs font-medium tabular-nums ${
                  draftDelta > 0 ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {formatDelta(draftDelta)}
              </span>
            )}
            <span
              className={`rounded border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${scoreBadgeClass(
                draftAvg
              )}`}
            >
              {draftAvg.toFixed(1)} / 5
            </span>
          </div>
        )}
      </div>

      <div className="space-y-4">
        {DIMENSIONS.map((dim) => {
          const current = scores[dim.key];
          const prevVal = priorMonthReview ? priorMonthReview[dim.key] : null;
          return (
            <div key={dim.key}>
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <span
                  id={`dim-label-${dim.key}`}
                  className="text-xs font-medium text-zinc-800"
                >
                  {dim.label}
                </span>
                <div className="flex items-center gap-2 text-[11px]">
                  {current !== null && (
                    <span className="text-zinc-600">{SCORE_LABELS[current]}</span>
                  )}
                  {prevVal !== null && (
                    <span className="font-mono text-zinc-400 tabular-nums">
                      Prev: {prevVal}
                    </span>
                  )}
                </div>
              </div>

              <div
                role="group"
                aria-labelledby={`dim-label-${dim.key}`}
                className="grid grid-cols-5 gap-1.5"
              >
                {[1, 2, 3, 4, 5].map((value) => {
                  const selected = current === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setDimensionScore(dim.key, value)}
                      aria-pressed={selected}
                      title={SCORE_LABELS[value]}
                      className={`h-9 rounded-md border font-mono text-sm font-medium tabular-nums transition-colors ${
                        selected
                          ? "border-zinc-900 bg-zinc-900 text-white"
                          : "border-stone-200 bg-white text-zinc-700 hover:border-stone-300 hover:bg-stone-50"
                      }`}
                    >
                      {value}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label
            htmlFor="manager-comment"
            className="text-xs font-medium text-zinc-800"
          >
            Written feedback
          </label>
          <span className="text-[11px] text-zinc-400">
            Visible to {employee.name.split(" ")[0]}
          </span>
        </div>
        <textarea
          id="manager-comment"
          rows={4}
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            setSavedAt(null);
          }}
          placeholder="Note concrete work delivered, habits observed, or expectations for next month..."
          className="block w-full resize-y rounded-md border border-stone-300 bg-white px-3 py-2 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
        />
      </div>

      {checkError && (
        <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{checkError}</span>
        </div>
      )}

      {checkResult && (
        <div className="space-y-3 rounded-md border border-stone-200 bg-stone-50/90 p-3.5 text-xs">
          <div className="flex items-start gap-2">
            <span
              className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                checkResult.aligned ? "bg-emerald-600" : "bg-amber-600"
              }`}
            />
            <div>
              <p className="font-medium text-zinc-900">
                {checkResult.aligned
                  ? "Scores and comment align"
                  : "Possible mismatch between scores and comment"}
              </p>
              <p className="mt-0.5 leading-relaxed text-zinc-600">
                {checkResult.alignmentNote}
              </p>
            </div>
          </div>

          {checkResult.suggestedComment && (
            <div className="rounded-md border border-stone-200 bg-white p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-zinc-500">
                  {checkResult.aligned
                    ? "More specific phrasing"
                    : "Suggested revision"}
                </span>
                <button
                  type="button"
                  onClick={handleApplySuggestion}
                  className="text-[11px] font-medium text-teal-800 hover:underline"
                >
                  Use this wording
                </button>
              </div>
              <p className="mt-1 leading-relaxed text-zinc-800">
                {checkResult.suggestedComment}
              </p>
            </div>
          )}

          {checkResult.followUpAction && (
            <div className="border-t border-stone-200 pt-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-zinc-500">
                  Suggested follow-up
                </span>
                <button
                  type="button"
                  onClick={handleAppendFollowUp}
                  className="text-[11px] font-medium text-teal-800 hover:underline"
                >
                  Append to note
                </button>
              </div>
              <p className="mt-1 leading-relaxed text-zinc-700">
                {checkResult.followUpAction}
              </p>
            </div>
          )}
        </div>
      )}

      {saveError && (
        <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {saveError}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={handleRunCheck}
          disabled={!allScored || comment.trim().length < 3 || checking || saving}
          className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-zinc-800 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {checking ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-500" />
              Checking...
            </>
          ) : (
            "Check review"
          )}
        </button>

        <div className="flex items-center gap-3">
          {savedAt && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <Check className="h-3.5 w-3.5" />
              Saved
            </span>
          )}
          <button
            type="submit"
            disabled={!allScored || comment.trim().length < 3 || saving}
            className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {saving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Saving...
              </>
            ) : existingReview ? (
              "Update review"
            ) : (
              "Submit review"
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
