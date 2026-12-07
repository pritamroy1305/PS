"use client";

import { useState, useEffect, useMemo } from "react";
import { Loader2, AlertCircle } from "lucide-react";
import type { Employee, Review, UserSession } from "@/lib/types";
import { fetchEmployeeById, fetchEmployeeReviews } from "@/lib/supabase";
import {
  formatMonth,
  reviewAverage,
  roundOneDecimal,
  scoreBadgeClass,
} from "@/lib/scores";
import { TopBar } from "./TopBar";
import { ScoreChart } from "./ScoreChart";
import { ReviewTimeline } from "./ReviewTimeline";

interface EmployeeDashboardProps {
  user: UserSession;
  onSwitchUser: (user: UserSession) => void;
  onSignOut: () => void;
}

export function EmployeeDashboard({
  user,
  onSwitchUser,
  onSignOut,
}: EmployeeDashboardProps) {
  const [profile, setProfile] = useState<Employee | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [empProfile, empReviews] = await Promise.all([
          fetchEmployeeById(user.id),
          fetchEmployeeReviews(user.id),
        ]);
        if (!active) return;
        setProfile(empProfile);
        setReviews(empReviews);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Could not load your check-in history."
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user.id]);

  const stats = useMemo(() => {
    const sorted = [...reviews].sort((a, b) =>
      b.review_month.localeCompare(a.review_month)
    );
    const latest = sorted[0] ?? null;
    const recentThree = sorted.slice(0, 3);
    const threeMonthAvg =
      recentThree.length > 0
        ? roundOneDecimal(
            recentThree.reduce((sum, r) => sum + reviewAverage(r), 0) /
              recentThree.length
          )
        : null;

    return {
      latest,
      latestAvg: latest ? reviewAverage(latest) : null,
      threeMonthAvg,
      count: sorted.length,
    };
  }, [reviews]);

  return (
    <div className="min-h-screen">
      <TopBar
        user={user}
        onSwitchUser={onSwitchUser}
        onSignOut={onSignOut}
      />

      <main className="mx-auto max-w-3xl px-4 py-7 sm:px-6">
        <section className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-5">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
              {profile?.name ?? user.name}
            </h1>
            <p className="mt-0.5 text-sm text-zinc-500">
              {profile ? `${profile.role} · ${profile.department}` : user.title}
            </p>
          </div>

          {!loading && stats.latestAvg !== null && (
            <div className="flex items-center gap-5 text-xs">
              <div>
                <p className="text-[11px] text-zinc-400">
                  Latest ({formatMonth(stats.latest!.review_month, "short")})
                </p>
                <span
                  className={`mt-1 inline-block rounded border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${scoreBadgeClass(
                    stats.latestAvg
                  )}`}
                >
                  {stats.latestAvg.toFixed(1)} / 5
                </span>
              </div>
              {stats.threeMonthAvg !== null && (
                <div>
                  <p className="text-[11px] text-zinc-400">3-month avg</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-zinc-900 tabular-nums">
                    {stats.threeMonthAvg.toFixed(1)}
                  </p>
                </div>
              )}
              <div>
                <p className="text-[11px] text-zinc-400">Check-ins</p>
                <p className="mt-1 font-mono text-sm font-semibold text-zinc-900 tabular-nums">
                  {stats.count}
                </p>
              </div>
            </div>
          )}
        </section>

        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-xs text-zinc-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading your review history...
          </div>
        ) : (
          <div className="space-y-6">
            <ScoreChart reviews={reviews} />
            <ReviewTimeline
              key={user.id}
              employeeId={user.id}
              reviews={reviews}
              viewerRole="employee"
            />
          </div>
        )}
      </main>
    </div>
  );
}
