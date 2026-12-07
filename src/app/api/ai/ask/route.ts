import { NextResponse } from "next/server";
import { callGroq } from "@/lib/groq";
import { getSupabase } from "@/lib/supabase";
import { getCurrentMonth, reviewAverage } from "@/lib/scores";
import type { Employee, Review, TeamAskResult } from "@/lib/types";

interface AskBody {
  question?: string;
  currentMonth?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AskBody;
    const question = (body.question ?? "").trim();
    const currentMonth = body.currentMonth || getCurrentMonth();

    if (question.length < 3) {
      return NextResponse.json({ error: "Enter a question about the team." }, { status: 400 });
    }

    const supabase = getSupabase();
    const [{ data: employees, error: empErr }, { data: reviews, error: revErr }] =
      await Promise.all([
        supabase.from("employees").select("*").order("name", { ascending: true }),
        supabase
          .from("reviews")
          .select("*")
          .order("review_month", { ascending: false })
          .limit(120),
      ]);

    if (empErr) return NextResponse.json({ error: empErr.message }, { status: 500 });
    if (revErr) return NextResponse.json({ error: revErr.message }, { status: 500 });

    const employeeList = (employees ?? []) as Employee[];
    const reviewList = (reviews ?? []) as Review[];

    const byEmployee = new Map<string, Review[]>();
    for (const review of reviewList) {
      const existing = byEmployee.get(review.employee_id) ?? [];
      existing.push(review);
      byEmployee.set(review.employee_id, existing);
    }

    const pendingNames: string[] = [];
    const rosterLines = employeeList.map((emp) => {
      const empReviews = (byEmployee.get(emp.id) ?? []).slice(0, 4);
      const hasCurrent = empReviews.some((r) => r.review_month === currentMonth);
      if (!hasCurrent) pendingNames.push(`${emp.name} (${emp.id})`);

      const history =
        empReviews.length > 0
          ? empReviews
              .map(
                (r) =>
                  `${r.review_month}[Out:${r.output_quality},Att:${r.attendance},Team:${r.teamwork},Avg:${reviewAverage(r)} "${r.comment.slice(0, 120)}"]`
              )
              .join(" ; ")
          : "no reviews";

      return `${emp.id} | ${emp.name} | ${emp.role} | ${emp.department} | ${currentMonth}:${hasCurrent ? "REVIEWED" : "PENDING"} | ${history}`;
    });

    const system = `You answer internal HR and team check-in questions for a manager of a 20-person team at Crystal Group.
Use ONLY the structured employee review data provided below. Do not invent people, scores, or facts.
If the data cannot answer the question, say so plainly.

Return a JSON object with:
- "answer": string — clear, concise plain-English response (typically 2-5 sentences, or brief newline-separated lines when listing names). Include concrete scores and months where helpful. Avoid markdown formatting and filler intros like "Sure!" or "Based on the data provided".
- "mentionedEmployeeIds": string[] — array of exact employee IDs (e.g. ["emp-11", "emp-17"]) for any employees specifically named in your answer.`;

    const user = `Active review month: ${currentMonth}
Not yet reviewed in ${currentMonth} (${pendingNames.length}): ${pendingNames.join(", ") || "None"}

Team dataset (one employee per line):
${rosterLines.join("\n")}

Manager question: ${question}`;

    const raw = await callGroq({
      system,
      user,
      jsonMode: true,
      temperature: 0.15,
      maxTokens: 500,
    });

    const parsed = JSON.parse(raw) as Partial<TeamAskResult>;
    const validIds = new Set(employeeList.map((e) => e.id));
    const mentionedEmployeeIds = Array.isArray(parsed.mentionedEmployeeIds)
      ? parsed.mentionedEmployeeIds.filter(
          (id): id is string => typeof id === "string" && validIds.has(id)
        )
      : [];

    const result: TeamAskResult = {
      answer:
        typeof parsed.answer === "string" && parsed.answer.trim()
          ? parsed.answer.trim()
          : "No answer could be generated from the current review data.",
      mentionedEmployeeIds,
    };

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to answer question.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
