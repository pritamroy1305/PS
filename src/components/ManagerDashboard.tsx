"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { AlertCircle } from "lucide-react";
import type { Employee, Review, UserSession } from "@/lib/types";
import { fetchAllReviews, fetchEmployees } from "@/lib/supabase";
import {
  formatMonth,
  formatShortDate,
  getCurrentMonth,
  groupReviewsByEmployee,
  reviewAverage,
  roundOneDecimal,
} from "@/lib/scores";
import { TopBar } from "./TopBar";
import { TeamOverviewBar, type MonthStats } from "./TeamOverviewBar";
import { TeamRosterTable, type StatusFilter } from "./TeamRosterTable";
import { ReviewEditor } from "./ReviewEditor";
import { ReviewTimeline } from "./ReviewTimeline";
import { ScoreChart } from "./ScoreChart";

interface ManagerDashboardProps {
  user: UserSession;
  onSwitchUser: (user: UserSession) => void;
  onSignOut: () => void;
}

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
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [rosterResetKey, setRosterResetKey] = useState(0);
  const detailRef = useRef<HTMLElement>(null);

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
          err instanceof Error
            ? err.message
            : "Could not load team data from Supabase."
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

  const reviewsByEmployee = useMemo(
    () => groupReviewsByEmployee(reviews),
    [reviews]
  );

  const currentReviewByEmployee = useMemo(() => {
    const map = new Map<string, Review>();
    for (const [employeeId, list] of reviewsByEmployee.entries()) {
      const match = list.find((r) => r.review_month === selectedMonth);
      if (match) map.set(employeeId, match);
    }
    return map;
  }, [reviewsByEmployee, selectedMonth]);

  const monthStats: MonthStats = useMemo(() => {
    let reviewed = 0;
    let scoreSum = 0;
    let belowThree = 0;

    for (const emp of employees) {
      const current = currentReviewByEmployee.get(emp.id);
      if (current) {
        reviewed += 1;
        const avg = reviewAverage(current);
        scoreSum += avg;
        if (avg < 3) belowThree += 1;
      }
    }

    return {
      total: employees.length,
      reviewed,
      pending: Math.max(0, employees.length - reviewed),
      avg: reviewed > 0 ? roundOneDecimal(scoreSum / reviewed) : null,
      belowThree,
    };
  }, [employees, currentReviewByEmployee]);

  const selectedEmployee =
    employees.find((e) => e.id === selectedEmployeeId) ?? null;
  const selectedReviews = selectedEmployee
    ? reviewsByEmployee.get(selectedEmployee.id) ?? []
    : [];
  const currentMonthReview = selectedEmployee
    ? currentReviewByEmployee.get(selectedEmployee.id) ?? null
    : null;

  function selectEmployee(employeeId: string, openReviewTab = false) {
    setSelectedEmployeeId(employeeId);
    if (openReviewTab) setActiveTab("review");
    // On stacked mobile layouts, scroll the detail panel into view after selecting a row
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function handleToggleAttention() {
    const nextFilter: StatusFilter =
      statusFilter === "attention" ? "all" : "attention";
    setStatusFilter(nextFilter);
    if (nextFilter === "attention") {
      setRosterResetKey((k) => k + 1);
      const firstAttention = employees.find((emp) => {
        const current = currentReviewByEmployee.get(emp.id);
        return Boolean(current && reviewAverage(current) < 3);
      });
      if (firstAttention) {
        setSelectedEmployeeId(firstAttention.id);
      }
    }
  }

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

  return (
    <div className="min-h-screen">
      <TopBar
        user={user}
        selectedMonth={selectedMonth}
        onMonthChange={setSelectedMonth}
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

        <TeamOverviewBar
          key={selectedMonth}
          selectedMonth={selectedMonth}
          stats={monthStats}
          employees={employees}
          loading={loading}
          onToggleAttention={handleToggleAttention}
          onJumpToEmployee={(id) => selectEmployee(id, true)}
        />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <TeamRosterTable
            key={rosterResetKey}
            employees={employees}
            reviewsByEmployee={reviewsByEmployee}
            currentReviewByEmployee={currentReviewByEmployee}
            selectedMonth={selectedMonth}
            selectedEmployeeId={selectedEmployeeId}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            stats={monthStats}
            loading={loading}
            onSelectEmployee={(id) => selectEmployee(id)}
          />

          <aside ref={detailRef} className="scroll-mt-28 lg:col-span-5">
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
                        key={`${selectedEmployee.id}-${selectedMonth}`}
                        employee={selectedEmployee}
                        reviewMonth={selectedMonth}
                        existingReview={currentMonthReview}
                        employeeReviews={selectedReviews}
                        reviewerName={user.name}
                        onSaved={handleReviewSaved}
                      />
                    ) : (
                      <div className="space-y-4">
                        <ScoreChart reviews={selectedReviews} />
                        <ReviewTimeline
                          key={selectedEmployee.id}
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
