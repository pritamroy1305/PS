import type { Review } from "./types";

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const DIMENSIONS = [
  { key: "output_quality", label: "Output Quality", short: "Out", color: "#18181B" },
  { key: "attendance", label: "Attendance", short: "Att", color: "#0F766E" },
  { key: "teamwork", label: "Teamwork", short: "Team", color: "#B45309" },
] as const;

export type DimensionKey = (typeof DIMENSIONS)[number]["key"];

export const SCORE_LABELS: Record<number, string> = {
  1: "Needs urgent attention",
  2: "Below expectations",
  3: "Meets expectations",
  4: "Strong",
  5: "Exceptional",
};

export function isValidMonth(monthKey: string): boolean {
  return MONTH_RE.test(monthKey);
}

export function getCurrentMonth(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function shiftMonth(monthKey: string, delta: number): string {
  const match = MONTH_RE.exec(monthKey);
  if (!match || !Number.isInteger(delta)) return monthKey;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function formatMonth(monthKey: string, style: "long" | "short" = "long"): string {
  const match = MONTH_RE.exec(monthKey);
  if (!match) return monthKey;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return new Intl.DateTimeFormat("en-US", {
    month: style,
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

export function formatShortDate(iso: string): string {
  // Parse YYYY-MM-DD date-only values in local time so timezones west of UTC don't shift back a day
  const dateOnly = DATE_ONLY_RE.exec(iso);
  const d = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

export function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function reviewAverage(
  review: Pick<Review, "output_quality" | "attendance" | "teamwork">
): number {
  return roundOneDecimal(
    (review.output_quality + review.attendance + review.teamwork) / 3
  );
}

export function scoreDelta(current: number, previous: number): number {
  return roundOneDecimal(current - previous);
}

export function formatDelta(delta: number): string {
  return delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1);
}

export function groupReviewsByEmployee(reviews: Review[]): Map<string, Review[]> {
  const map = new Map<string, Review[]>();
  for (const review of reviews) {
    const list = map.get(review.employee_id) ?? [];
    list.push(review);
    map.set(review.employee_id, list);
  }
  for (const list of map.values()) {
    list.sort((a, b) => b.review_month.localeCompare(a.review_month));
  }
  return map;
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

export function scoreBarClass(score: number): string {
  if (score >= 4) return "bg-emerald-600";
  if (score >= 3) return "bg-amber-500";
  return "bg-rose-600";
}
