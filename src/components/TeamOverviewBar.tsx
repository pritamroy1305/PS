"use client";

import { useState, type FormEvent } from "react";
import { Loader2, X } from "lucide-react";
import type { Employee, TeamAskResult } from "@/lib/types";
import { formatMonth } from "@/lib/scores";

export interface MonthStats {
  total: number;
  reviewed: number;
  pending: number;
  avg: number | null;
  belowThree: number;
}

interface TeamOverviewBarProps {
  selectedMonth: string;
  stats: MonthStats;
  employees: Employee[];
  loading: boolean;
  onToggleAttention: () => void;
  onJumpToEmployee: (employeeId: string) => void;
}

const QUICK_QUESTIONS = [
  "Who hasn't been reviewed this month?",
  "Who dropped compared to last month?",
  "Who has repeated low scores in attendance or output?",
];

export function TeamOverviewBar({
  selectedMonth,
  stats,
  employees,
  loading,
  onToggleAttention,
  onJumpToEmployee,
}: TeamOverviewBarProps) {
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [askResult, setAskResult] = useState<TeamAskResult | null>(null);
  const [askError, setAskError] = useState<string | null>(null);

  const progressPct =
    stats.total > 0 ? Math.round((stats.reviewed / stats.total) * 100) : 0;

  async function runTeamQuestion(text: string) {
    const cleaned = text.trim();
    if (cleaned.length < 3) return;
    setQuestion(cleaned);
    setAsking(true);
    setAskError(null);
    try {
      const res = await fetch("/api/ai/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: cleaned, currentMonth: selectedMonth }),
      });
      const data = (await res.json()) as TeamAskResult & { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not answer question.");
      setAskResult(data);
    } catch (err) {
      setAskError(
        err instanceof Error ? err.message : "Could not answer question."
      );
    } finally {
      setAsking(false);
    }
  }

  function handleAskSubmit(e: FormEvent) {
    e.preventDefault();
    runTeamQuestion(question);
  }

  return (
    <section className="mb-5 rounded-lg border border-stone-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-[220px] flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-sm font-semibold text-zinc-900">
              {formatMonth(selectedMonth, "long")} Check-ins
            </h1>
            {!loading && (
              <>
                <span className="font-mono text-xs text-zinc-600 tabular-nums">
                  {stats.reviewed} / {stats.total} reviewed
                </span>
                {stats.avg !== null && (
                  <span className="text-xs text-zinc-500">
                    Team avg{" "}
                    <strong className="font-mono font-semibold text-zinc-800 tabular-nums">
                      {stats.avg.toFixed(1)}
                    </strong>
                  </span>
                )}
                {stats.belowThree > 0 && (
                  <button
                    type="button"
                    onClick={onToggleAttention}
                    className="text-xs font-medium text-rose-700 hover:underline"
                  >
                    {stats.belowThree} below 3.0
                  </button>
                )}
              </>
            )}
          </div>
          <div className="mt-2 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-stone-200">
            <div
              className="h-full rounded-full bg-zinc-900 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <form
          onSubmit={handleAskSubmit}
          className="flex w-full max-w-lg items-center gap-2"
        >
          <div className="relative flex-1">
            <label htmlFor="team-ask-input" className="sr-only">
              Ask about team reviews
            </label>
            <input
              id="team-ask-input"
              name="question"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder='Ask about team reviews, e.g. "Who hasn&apos;t been reviewed?"'
              className="w-full rounded-md border border-stone-300 bg-stone-50/50 px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={asking || question.trim().length < 3}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-stone-50 disabled:opacity-45"
          >
            {asking ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-500" />
            ) : (
              "Ask"
            )}
          </button>
        </form>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-zinc-400">Try:</span>
        {QUICK_QUESTIONS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={asking}
            onClick={() => runTeamQuestion(prompt)}
            className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[11px] text-zinc-600 hover:border-stone-300 hover:bg-stone-100 hover:text-zinc-900"
          >
            {prompt}
          </button>
        ))}
      </div>

      {askError && (
        <p className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {askError}
        </p>
      )}

      {askResult && (
        <div className="mt-3 rounded-md border border-stone-200 bg-stone-50/80 p-3.5">
          <div className="flex items-start justify-between gap-3">
            <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-800">
              {askResult.answer}
            </p>
            <button
              type="button"
              onClick={() => setAskResult(null)}
              className="rounded p-1 text-zinc-400 hover:bg-stone-200/70 hover:text-zinc-700"
              aria-label="Close answer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {askResult.mentionedEmployeeIds.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-stone-200/80 pt-2.5">
              <span className="text-[11px] text-zinc-400">Jump to:</span>
              {askResult.mentionedEmployeeIds.map((id) => {
                const emp = employees.find((e) => e.id === id);
                if (!emp) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onJumpToEmployee(id)}
                    className="rounded border border-stone-300 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-800 hover:border-zinc-900"
                  >
                    {emp.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
