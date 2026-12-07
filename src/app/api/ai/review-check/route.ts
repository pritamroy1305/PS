import { NextResponse } from "next/server";
import { callGroq } from "@/lib/groq";
import type { ReviewCheckResult } from "@/lib/types";

interface ReviewCheckBody {
  employeeName?: string;
  role?: string;
  scores?: {
    output_quality?: number;
    attendance?: number;
    teamwork?: number;
  };
  comment?: string;
  recentReviews?: Array<{
    review_month: string;
    output_quality: number;
    attendance: number;
    teamwork: number;
    comment: string;
  }>;
}

function validScore(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 5;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ReviewCheckBody;
    const { employeeName, role, scores, comment, recentReviews = [] } = body;

    if (
      !employeeName ||
      !scores ||
      !validScore(scores.output_quality) ||
      !validScore(scores.attendance) ||
      !validScore(scores.teamwork)
    ) {
      return NextResponse.json(
        { error: "Employee name and integer scores (1-5) for all 3 dimensions are required." },
        { status: 400 }
      );
    }

    const trimmedComment = (comment ?? "").trim();
    if (trimmedComment.length < 3) {
      return NextResponse.json(
        { error: "Write a short draft comment first so it can be checked against the scores." },
        { status: 400 }
      );
    }

    const currentAvg = Number(
      ((scores.output_quality + scores.attendance + scores.teamwork) / 3).toFixed(1)
    );

    const historyText =
      recentReviews.length > 0
        ? recentReviews
            .slice(0, 3)
            .map(
              (r) =>
                `- ${r.review_month}: Output ${r.output_quality}, Attendance ${r.attendance}, Teamwork ${r.teamwork} | "${r.comment}"`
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
- "followUpAction": string | null — ONLY if any score is 2 or lower, OR if the current average dropped by 0.7+ compared to the immediately previous month, suggest one concrete next-month action in one sentence. Otherwise return null.`;

    const user = `Employee: ${employeeName}${role ? ` (${role})` : ""}
Draft scores: Output Quality ${scores.output_quality}/5, Attendance ${scores.attendance}/5, Teamwork ${scores.teamwork}/5 (avg ${currentAvg})
Draft comment: "${trimmedComment}"

Previous months:
${historyText}`;

    const raw = await callGroq({
      system,
      user,
      jsonMode: true,
      temperature: 0.2,
      maxTokens: 420,
    });

    const parsed = JSON.parse(raw) as Partial<ReviewCheckResult>;

    const result: ReviewCheckResult = {
      aligned: Boolean(parsed.aligned),
      alignmentNote:
        typeof parsed.alignmentNote === "string" && parsed.alignmentNote.trim()
          ? parsed.alignmentNote.trim()
          : "Scores and written comment were checked.",
      isTooVague: Boolean(parsed.isTooVague),
      suggestedComment:
        typeof parsed.suggestedComment === "string" && parsed.suggestedComment.trim()
          ? parsed.suggestedComment.trim()
          : null,
      followUpAction:
        typeof parsed.followUpAction === "string" && parsed.followUpAction.trim()
          ? parsed.followUpAction.trim()
          : null,
    };

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to run review check.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
