import type { Review } from "./types";

export const DIMENSIONS = [
  { key: "output_quality", label: "Output Quality", short: "Output" },
  { key: "attendance", label: "Attendance", short: "Attend." },
  { key: "teamwork", label: "Teamwork", short: "Team" },
] as const;

export type DimensionKey = (typeof DIMENSIONS)[number]["key"];

export const SCORE_LABELS: Record<number, string> = {
  1: "Needs urgent attention",
  2: "Below expectations",
  3: "Meets expectations",
  4: "Strong",
  5: "Exceptional",
};

export function getCurrentMonth(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function formatMonth(monthKey: string, style: "long" | "short" = "long"): string {
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return monthKey;
  return new Intl.DateTimeFormat("en-US", {
    month: style,
    year: "numeric",
  }).format(new Date(y, m - 1, 1));
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

export function reviewAverage(
  review: Pick<Review, "output_quality" | "attendance" | "teamwork">
): number {
  const avg = (review.output_quality + review.attendance + review.teamwork) / 3;
  return Math.round(avg * 10) / 10;
}

export function scoreBadgeClass(score: number): string {
  if (score >= 4) return "bg-emerald-50 text-emerald-800 border-emerald-200";
  if (score >= 3) return "bg-amber-50 text-amber-800 border-amber-200";
  return "bg-rose-50 text-rose-800 border-rose-200";
}

export function scoreTextClass(score: number): string {
  if (score >= 4) return "text-emerald-700";
  if (score >= 3) return "text-amber-700";
  return "text-rose-700";
}
