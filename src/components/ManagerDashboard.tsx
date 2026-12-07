"use client";

import { useState, useEffect, useMemo, type FormEvent } from "react";
import { Search, Loader2, X, AlertCircle } from "lucide-react";
import type { Employee, Review, TeamAskResult, UserSession } from "@/lib/types";
import { fetchAllReviews, fetchEmployees } from "@/lib/supabase";
import {
  formatMonth,
  formatShortDate,
  getCurrentMonth,
  reviewAverage,
  scoreBadgeClass,
  scoreTextClass,
  shiftMonth,
} from "@/lib/scores";
import { TopBar } from "./TopBar";
import { ReviewEditor } from "./ReviewEditor";
import { ReviewTimeline } from "./ReviewTimeline";
import { ScoreChart } from "./ScoreChart";

interface ManagerDashboardProps {
  user: UserSession;
  onSwitchUser: (user: UserSession) => void;
  onSignOut: () => void;
}

type StatusFilter = "all" | "pending" | "reviewed" | "attention";

const QUICK_QUESTIONS = [
  "Who hasn't been reviewed this month?",
  "Who dropped compared to last month?",
  "Who has repeated low scores in attendance or output?",
];

export function ManagerDashboard({
  user,
  onSwitchUser,
  onSignOut,
}: ManagerDashboardProps) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"review" | "history">("review");

  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [askResult, setAskResult] = useState<TeamAskResult | null>(null);
  const [askError, setAskError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const [empData, revData] = await Promise.all([
          fetchEmployees(),
          fetchAllReviews(),
        ]);
        if (!active) return;
        setEmployees(empData);
        setReviews(revData);
        if (empData.length > 0) {
          setSelectedEmployeeId((prev) => prev ?? empData[0].id);
        }
      } catch (err) {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : "Could not load team data from Supabase."
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const reviewsByEmployee = useMemo(() => {
    const map = new Map<string, Review[]>();
    for (const r of reviews) {
      const list = map.get(r.employee_id) ?? [];
      list.push(r);
      map.set(r.employee_id, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => b.review_month.localeCompare(a.review_month));
    }
    return map;
  }, [reviews]);

  const departments = useMemo(() => {
    return Array.from(new Set(employees.map((e) => e.department))).sort();
  }, [employees]);

  const prevMonth = shiftMonth(selectedMonth, -1);

  const monthStats = useMemo(() => {
    let reviewedCount = 0;
    let scoreSum = 0;
    let belowThree = 0;

    for (const emp of employees) {
      const list = reviewsByEmployee.get(emp.id) ?? [];
      const current = list.find((r) => r.review_month === selectedMonth);
      if (current) {
        reviewedCount += 1;
        const avg = reviewAverage(current);
        scoreSum += avg;
        if (avg < 3) belowThree += 1;
      }
    }

    return {
      total: employees.length,
      reviewed: reviewedCount,
      pending: Math.max(0, employees.length - reviewedCount),
      avg: reviewedCount > 0 ? Math.round((scoreSum / reviewedCount) * 10) / 10 : null,
      belowThree,
    };
  }, [employees, reviewsByEmployee, selectedMonth]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      if (department !== "all" && emp.department !== department) return false;
      if (
        q &&
        !emp.name.toLowerCase().includes(q) &&
        !emp.role.toLowerCase().includes(q) &&
        !emp.department.toLowerCase().includes(q)
      ) {
        return false;
      }

      const list = reviewsByEmployee.get(emp.id) ?? [];
      const current = list.find((r) => r.review_month === selectedMonth);

      if (statusFilter === "pending") return !current;
      if (statusFilter === "reviewed") return Boolean(current);
      if (statusFilter === "attention") {
        return Boolean(current && reviewAverage(current) < 3);
      }
      return true;
    });
  }, [employees, department, search, statusFilter, reviewsByEmployee, selectedMonth]);

  const selectedEmployee =
    employees.find((e) => e.id === selectedEmployeeId) ?? null;
  const selectedReviews = selectedEmployee
    ? reviewsByEmployee.get(selectedEmployee.id) ?? []
    : [];
  const currentMonthReview =
    selectedReviews.find((r) => r.review_month === selectedMonth) ?? null;

  function handleReviewSaved(saved: Review) {
    setReviews((prev) => {
      const idx = prev.findIndex(
        (r) =>
          r.employee_id === saved.employee_id &&
          r.review_month === saved.review_month
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [saved, ...prev];
    });
  }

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
      setAskError(err instanceof Error ? err.message : "Could not answer question.");
    } finally {
      setAsking(false);
    }
  }

  function handleAskSubmit(e: FormEvent) {
    e.preventDefault();
    runTeamQuestion(question);
  }

  const progressPct =
    monthStats.total > 0
      ? Math.round((monthStats.reviewed / monthStats.total) * 100)
      : 0;

  return (
    <div className="min-h-screen">
      <TopBar
        user={user}
        selectedMonth={selectedMonth}
        onMonthChange={(m) => {
          setSelectedMonth(m);
          setAskResult(null);
        }}
        onSwitchUser={onSwitchUser}
        onSignOut={onSignOut}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {loadError && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">Unable to load Supabase data</p>
              <p className="mt-0.5 text-xs text-rose-700">{loadError}</p>
            </div>
          </div>
        )}

        {/* Month progress + plain-English team query bar */}
        <section className="mb-5 rounded-lg border border-stone-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-[220px] flex-1">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="text-sm font-semibold text-zinc-900">
                  {formatMonth(selectedMonth, "long")} Check-ins
                </h1>
                <span className="font-mono text-xs text-zinc-600 tabular-nums">
                  {monthStats.reviewed} / {monthStats.total} reviewed
                </span>
                {monthStats.avg !== null && (
                  <span className="text-xs text-zinc-500">
                    · Team avg{" "}
                    <strong className="font-mono font-semibold text-zinc-800 tabular-nums">
                      {monthStats.avg.toFixed(1)}
                    </strong>
                  </span>
                )}
                {monthStats.belowThree > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setStatusFilter(
                        statusFilter === "attention" ? "all" : "attention"
                      )
                    }
                    className="text-xs font-medium text-rose-700 hover:underline"
                  >
                    · {monthStats.belowThree} below 3.0
                  </button>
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
                <input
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
                        onClick={() => {
                          setSelectedEmployeeId(id);
                          setActiveTab("review");
                        }}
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

        {/* Master-detail split workspace */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Team roster table */}
          <section className="lg:col-span-7">
            <div className="overflow-hidden rounded-lg border border-stone-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-stone-200 p-3">
                <div className="flex items-center gap-1">
                  {(
                    [
                      { key: "all", label: `All (${monthStats.total})` },
                      { key: "pending", label: `Pending (${monthStats.pending})` },
                      { key: "reviewed", label: `Reviewed (${monthStats.reviewed})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setStatusFilter(tab.key)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        statusFilter === tab.key
                          ? "bg-zinc-900 text-white"
                          : "text-zinc-600 hover:bg-stone-100 hover:text-zinc-900"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                  {statusFilter === "attention" && (
                    <button
                      type="button"
                      onClick={() => setStatusFilter("all")}
                      className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2.5 py-1 text-xs font-medium text-rose-800"
                    >
                      Below 3.0
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <div className="flex flex-1 items-center justify-end gap-2">
                  <div className="relative w-full max-w-[190px]">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Filter name..."
                      className="w-full rounded-md border border-stone-200 bg-stone-50/50 py-1 pl-7 pr-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <select
                    aria-label="Filter by department"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="rounded-md border border-stone-200 bg-white px-2 py-1 text-xs text-zinc-700 focus:border-zinc-900 focus:outline-none"
                  >
                    <option value="all">All teams</option>
                    {departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {loading ? (
                <div className="flex items-center justify-center gap-2 py-16 text-xs text-zinc-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading team roster...
                </div>
              ) : filteredEmployees.length === 0 ? (
                <div className="py-12 text-center text-xs text-zinc-500">
                  No employees match the current filter.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-stone-200 bg-stone-50/70 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                        <th className="py-2.5 pl-4 pr-3">Employee</th>
                        <th className="px-2 py-2.5 text-center font-mono">Out</th>
                        <th className="px-2 py-2.5 text-center font-mono">Att</th>
                        <th className="px-2 py-2.5 text-center font-mono">Team</th>
                        <th className="py-2.5 pl-2 pr-4 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 text-sm">
                      {filteredEmployees.map((emp) => {
                        const list = reviewsByEmployee.get(emp.id) ?? [];
                        const current = list.find(
                          (r) => r.review_month === selectedMonth
                        );
                        const previous = list.find(
                          (r) => r.review_month === prevMonth
                        );
                        const avg = current ? reviewAverage(current) : null;
                        const delta =
                          avg !== null && previous
                            ? Math.round((avg - reviewAverage(previous)) * 10) / 10
                            : null;
                        const isSelected = emp.id === selectedEmployeeId;

                        return (
                          <tr
                            key={emp.id}
                            onClick={() => setSelectedEmployeeId(emp.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? "bg-stone-100/90"
                                : "hover:bg-stone-50/80"
                            }`}
                          >
                            <td
                              className={`py-2.5 pl-3.5 pr-3 ${
                                isSelected
                                  ? "border-l-2 border-l-zinc-900"
                                  : "border-l-2 border-l-transparent"
                              }`}
                            >
                              <p className="text-xs font-medium text-zinc-900">
                                {emp.name}
                              </p>
                              <p className="text-[11px] text-zinc-500">
                                {emp.role} · {emp.department}
                              </p>
                            </td>

                            <td className="px-2 py-2.5 text-center font-mono text-xs tabular-nums">
                              {current ? (
                                <span className={scoreTextClass(current.output_quality)}>
                                  {current.output_quality}
                                </span>
                              ) : (
                                <span className="text-zinc-300">—</span>
                              )}
                            </td>

                            <td className="px-2 py-2.5 text-center font-mono text-xs tabular-nums">
                              {current ? (
                                <span className={scoreTextClass(current.attendance)}>
                                  {current.attendance}
                                </span>
                              ) : (
                                <span className="text-zinc-300">—</span>
                              )}
                            </td>

                            <td className="px-2 py-2.5 text-center font-mono text-xs tabular-nums">
                              {current ? (
                                <span className={scoreTextClass(current.teamwork)}>
                                  {current.teamwork}
                                </span>
                              ) : (
                                <span className="text-zinc-300">—</span>
                              )}
                            </td>

                            <td className="py-2.5 pl-2 pr-4 text-right">
                              {avg !== null ? (
                                <div className="inline-flex items-center gap-1.5">
                                  {delta !== null && delta !== 0 && (
                                    <span
                                      className={`hidden font-mono text-[11px] tabular-nums sm:inline ${
                                        delta > 0
                                          ? "text-emerald-700"
                                          : "text-rose-700"
                                      }`}
                                    >
                                      {delta > 0
                                        ? `+${delta.toFixed(1)}`
                                        : delta.toFixed(1)}
                                    </span>
                                  )}
                                  <span
                                    className={`inline-block min-w-[40px] rounded border px-1.5 py-0.5 text-center font-mono text-xs font-semibold tabular-nums ${scoreBadgeClass(
                                      avg
                                    )}`}
                                  >
                                    {avg.toFixed(1)}
                                  </span>
                                </div>
                              ) : (
                                <span className="inline-block rounded border border-stone-200 bg-stone-50 px-2 py-0.5 text-[11px] font-medium text-zinc-500">
                                  Pending
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          {/* Selected employee review editor & history */}
          <aside className="lg:col-span-5">
            <div className="sticky top-20 rounded-lg border border-stone-200 bg-white">
              {selectedEmployee ? (
                <>
                  <div className="border-b border-stone-200 px-5 pt-4 pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-base font-semibold text-zinc-900">
                          {selectedEmployee.name}
                        </h2>
                        <p className="text-xs text-zinc-500">
                          {selectedEmployee.role} · {selectedEmployee.department}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] text-zinc-400">
                        Joined {formatShortDate(selectedEmployee.joined_on)}
                      </span>
                    </div>

                    <div className="mt-4 flex gap-5">
                      <button
                        type="button"
                        onClick={() => setActiveTab("review")}
                        className={`border-b-2 pb-2.5 text-xs font-medium transition-colors ${
                          activeTab === "review"
                            ? "border-zinc-900 text-zinc-900"
                            : "border-transparent text-zinc-500 hover:text-zinc-800"
                        }`}
                      >
                        Review ({formatMonth(selectedMonth, "short")})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("history")}
                        className={`border-b-2 pb-2.5 text-xs font-medium transition-colors ${
                          activeTab === "history"
                            ? "border-zinc-900 text-zinc-900"
                            : "border-transparent text-zinc-500 hover:text-zinc-800"
                        }`}
                      >
                        History ({selectedReviews.length})
                      </button>
                    </div>
                  </div>

                  <div className="p-5">
                    {activeTab === "review" ? (
                      <ReviewEditor
                        employee={selectedEmployee}
                        reviewMonth={selectedMonth}
                        existingReview={currentMonthReview}
                        previousReviews={selectedReviews}
                        reviewerName={user.name}
                        onSaved={handleReviewSaved}
                      />
                    ) : (
                      <div className="space-y-4">
                        <ScoreChart reviews={selectedReviews} />
                        <ReviewTimeline
                          employeeId={selectedEmployee.id}
                          reviews={selectedReviews}
                          viewerRole="manager"
                          compact
                        />
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="p-8 text-center text-xs text-zinc-500">
                  Select a team member from the left to submit or inspect reviews.
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
