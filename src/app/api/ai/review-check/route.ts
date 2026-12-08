import { NextResponse } from "next/server";
import { callGroqJson, errorStatus, readJsonBody } from "@/lib/groq";
import { reviewAverage, scoreDelta } from "@/lib/scores";
import type { ReviewCheckResult } from "@/lib/types";

export const maxDuration = 30;

interface PriorReviewInput {
  review_month: string;
  output_quality: number;
  attendance: number;
  teamwork: number;
  comment: string;
}

function isValidScore(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 5;
}

function parseBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return fallback;
}

function parsePriorReviews(raw: unknown): PriorReviewInput[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is PriorReviewInput => {
      if (!item || typeof item !== "object") return false;
      const r = item as Record<string, unknown>;
      return (
        typeof r.review_month === "string" &&
        isValidScore(r.output_quality) &&
        isValidScore(r.attendance) &&
        isValidScore(r.teamwork) &&
        typeof r.comment === "string"
      );
    })
    .sort((a, b) => b.review_month.localeCompare(a.review_month))
    .slice(0, 3);
}

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const employeeName =
      typeof body.employeeName === "string" ? body.employeeName.trim() : "";
    const role = typeof body.role === "string" ? body.role.trim() : "";
    const scores =
      body.scores && typeof body.scores === "object"
        ? (body.scores as Record<string, unknown>)
        : null;

    if (
      !employeeName ||
      !scores ||
      !isValidScore(scores.output_quality) ||
      !isValidScore(scores.attendance) ||
      !isValidScore(scores.teamwork)
    ) {
      return NextResponse.json(
        { error: "Employee name and integer scores (1-5) for all 3 dimensions are required." },
        { status: 400 }
      );
    }

    const trimmedComment = typeof body.comment === "string" ? body.comment.trim() : "";
    if (trimmedComment.length < 3 || trimmedComment.length > 2000) {
      return NextResponse.json(
        { error: "Write a draft comment (3-2000 characters) first so it can be checked." },
        { status: 400 }
      );
    }

    const recentReviews = parsePriorReviews(body.recentReviews);
    const currentAvg = reviewAverage({
      output_quality: scores.output_quality,
      attendance: scores.attendance,
      teamwork: scores.teamwork,
    });

    const latestPrior = recentReviews[0] ?? null;
    const dropFromPrior = latestPrior
      ? scoreDelta(reviewAverage(latestPrior), currentAvg)
      : 0;
    const hasLowScore =
      scores.output_quality <= 2 || scores.attendance <= 2 || scores.teamwork <= 2;
    const needsFollowUp = hasLowScore || dropFromPrior >= 0.7;

    const historyText =
      recentReviews.length > 0
        ? recentReviews
            .map(
              (r) =>
                `- ${r.review_month}: Output ${r.output_quality}, Attendance ${r.attendance}, Teamwork ${r.teamwork} (avg ${reviewAverage(r)}) | "${r.comment.replace(/\s+/g, " ")}"`
            )
            .join("\n")
        : "No prior monthly reviews on record.";

    const system = `You review draft monthly employee check-ins for a manager at a 20-person company.
Be practical, direct, and concise. Avoid corporate buzzwords (never use words like "synergy", "exemplary", "leverage", "holistic").

Return a JSON object with exactly these keys:
- "aligned": boolean — false if the tone/content of the draft comment contradicts the numeric scores (1-5 scale: 1=urgent concern, 2=below expectations, 3=meets, 4=strong, 5=exceptional). For example, giving a 1 or 2 while writing only praise, or giving 5/5/5 while writing negative criticism.
- "alignmentNote": string — one plain sentence explaining whether the scores and comment match, naming the specific dimension if mismatched.
- "isTooVague": boolean — true if the draft is overly generic or too brief to be useful (e.g., "good job", "keep it up", "needs work") without clear specifics or expectations.
- "suggestedComment": string | null — if "aligned" is false OR "isTooVague" is true, write a sharper 1-2 sentence replacement the manager can adapt (stay faithful to the actual scores and any facts mentioned in the draft; do not invent fake projects). Otherwise return null.
- "followUpAction": string | null — ${
      needsFollowUp
        ? "Suggest one concrete next-month action in one sentence to address the low or declining score."
        : "Return null (no low score or sharp drop triggered)."
    }`;

    const user = `Employee: ${employeeName}${role ? ` (${role})` : ""}
Draft scores: Output Quality ${scores.output_quality}/5, Attendance ${scores.attendance}/5, Teamwork ${scores.teamwork}/5 (avg ${currentAvg})
Draft comment: "${trimmedComment}"

Previous months:
${historyText}`;

    const parsed = await callGroqJson<ReviewCheckResult>({
      system,
      user,
      temperature: 0.2,
      maxTokens: 420,
    });

    const result: ReviewCheckResult = {
      aligned: parseBool(parsed.aligned, true),
      alignmentNote:
        typeof parsed.alignmentNote === "string" && parsed.alignmentNote.trim()
          ? parsed.alignmentNote.trim()
          : "Scores and written comment were checked.",
      isTooVague: parseBool(parsed.isTooVague, false),
      suggestedComment:
        typeof parsed.suggestedComment === "string" && parsed.suggestedComment.trim()
          ? parsed.suggestedComment.trim()
          : null,
      followUpAction:
        needsFollowUp &&
        typeof parsed.followUpAction === "string" &&
        parsed.followUpAction.trim()
          ? parsed.followUpAction.trim()
          : null,
    };

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to run review check.";
    return NextResponse.json({ error: message }, { status: errorStatus(err) });
  }
}
