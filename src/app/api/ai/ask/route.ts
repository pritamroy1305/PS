import { NextResponse } from "next/server";
import { callGroqJson, errorStatus, readJsonBody } from "@/lib/groq";
import { getSupabase } from "@/lib/supabase";
import {
  getCurrentMonth,
  groupReviewsByEmployee,
  isValidMonth,
  reviewAverage,
  shiftMonth,
} from "@/lib/scores";
import type { Employee, Review, TeamAskResult } from "@/lib/types";

export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const question = typeof body.question === "string" ? body.question.trim() : "";
    if (question.length < 3 || question.length > 500) {
      return NextResponse.json(
        { error: "Enter a question between 3 and 500 characters." },
        { status: 400 }
      );
    }

    const rawMonth =
      typeof body.currentMonth === "string" && body.currentMonth.trim()
        ? body.currentMonth.trim()
        : getCurrentMonth();
    if (!isValidMonth(rawMonth)) {
      return NextResponse.json(
        { error: "currentMonth must be formatted as YYYY-MM." },
        { status: 400 }
      );
    }
    const currentMonth = rawMonth;
    const windowStart = shiftMonth(currentMonth, -5);

    const supabase = getSupabase();
    const [{ data: employees, error: empErr }, { data: reviews, error: revErr }] =
      await Promise.all([
        supabase.from("employees").select("*").order("name", { ascending: true }),
        supabase
          .from("reviews")
          .select("*")
          .lte("review_month", currentMonth)
          .gte("review_month", windowStart)
          .order("review_month", { ascending: false }),
      ]);

    if (empErr) return NextResponse.json({ error: empErr.message }, { status: 500 });
    if (revErr) return NextResponse.json({ error: revErr.message }, { status: 500 });

    const employeeList = (employees ?? []) as Employee[];
    const byEmployee = groupReviewsByEmployee((reviews ?? []) as Review[]);

    const pendingNames: string[] = [];
    const rosterLines = employeeList.map((emp) => {
      const allEmpReviews = byEmployee.get(emp.id) ?? [];
      const hasCurrent = allEmpReviews.some((r) => r.review_month === currentMonth);
      if (!hasCurrent) pendingNames.push(emp.name);

      const recent = allEmpReviews.slice(0, 4);
      const history =
        recent.length > 0
          ? recent
              .map((r) => {
                const oneLineComment = r.comment.replace(/\s+/g, " ").slice(0, 120);
                return `${r.review_month}[Out:${r.output_quality},Att:${r.attendance},Team:${r.teamwork},Avg:${reviewAverage(r)} "${oneLineComment}"]`;
              })
              .join(" ; ")
          : "no reviews";

      return `${emp.id} | ${emp.name} | ${emp.role} | ${emp.department} | ${currentMonth}:${hasCurrent ? "REVIEWED" : "PENDING"} | ${history}`;
    });

    const system = `You answer internal HR and team check-in questions for a manager of a ${employeeList.length}-person team at Crystal Group.
Use ONLY the structured employee review data provided below. Do not invent people, scores, or facts.
If the data cannot answer the question, say so plainly.

Return a JSON object with:
- "answer": string — clear, concise plain-English response (typically 2-5 sentences, or brief newline-separated lines when listing names). Include concrete scores and months where helpful. Use employee names only (NEVER include internal IDs like "(emp-06)" in the answer text). Avoid markdown formatting and filler intros like "Sure!" or "Based on the data provided".
- "mentionedEmployeeIds": string[] — array of exact employee IDs (e.g. ["emp-11", "emp-17"]) for any employees specifically named in your answer.`;

    const user = `Active review month: ${currentMonth}
Not yet reviewed in ${currentMonth} (${pendingNames.length}): ${pendingNames.join(", ") || "None"}

Team dataset (one employee per line):
${rosterLines.join("\n")}

Manager question: ${question}`;

    const parsed = await callGroqJson<TeamAskResult>({
      system,
      user,
      temperature: 0.15,
      maxTokens: 500,
    });

    const validIds = new Set(employeeList.map((e) => e.id));
    const mentionedEmployeeIds = Array.isArray(parsed.mentionedEmployeeIds)
      ? Array.from(
          new Set(
            parsed.mentionedEmployeeIds.filter(
              (id): id is string => typeof id === "string" && validIds.has(id)
            )
          )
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
    return NextResponse.json({ error: message }, { status: errorStatus(err) });
  }
}
