import { NextResponse } from "next/server";
import { callGroq } from "@/lib/groq";
import { getSupabase } from "@/lib/supabase";
import { reviewAverage } from "@/lib/scores";
import type { Employee, Review } from "@/lib/types";

interface TrendBody {
  employeeId?: string;
  viewerRole?: "manager" | "employee";
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as TrendBody;
    const { employeeId, viewerRole = "manager" } = body;

    if (!employeeId) {
      return NextResponse.json({ error: "employeeId is required." }, { status: 400 });
    }

    const supabase = getSupabase();

    const [{ data: employee, error: empErr }, { data: reviews, error: revErr }] =
      await Promise.all([
        supabase.from("employees").select("*").eq("id", employeeId).single(),
        supabase
          .from("reviews")
          .select("*")
          .eq("employee_id", employeeId)
          .order("review_month", { ascending: false })
          .limit(4),
      ]);

    if (empErr || !employee) {
      return NextResponse.json(
        { error: empErr?.message || "Employee not found." },
        { status: 404 }
      );
    }

    if (revErr) {
      return NextResponse.json({ error: revErr.message }, { status: 500 });
    }

    const typedEmployee = employee as Employee;
    const recent = ((reviews ?? []) as Review[]).reverse(); // chronological order

    if (recent.length === 0) {
      return NextResponse.json({
        summary: "No monthly check-ins have been recorded yet.",
        monthsCovered: 0,
      });
    }

    const lines = recent
      .map(
        (r) =>
          `${r.review_month}: Output ${r.output_quality}/5, Attendance ${r.attendance}/5, Teamwork ${r.teamwork}/5 (avg ${reviewAverage(r)}) — "${r.comment}"`
      )
      .join("\n");

    const perspective =
      viewerRole === "employee"
        ? `Address the employee directly in second person ("Your output quality..."). Be supportive, clear, and honest.`
        : `Write for their manager in third person using their first name (${typedEmployee.name.split(" ")[0]}). Be direct and factual.`;

    const system = `Summarize this employee's performance trend over the available months in plain English.
${perspective}
Keep it to 2-3 clear sentences as a single paragraph. No bullet points, no headings, no clichés or filler phrases. Cite the actual shifts in Output Quality, Attendance, or Teamwork and any recurring theme from the notes.`;

    const user = `Employee: ${typedEmployee.name} — ${typedEmployee.role} (${typedEmployee.department})
Reviews (oldest to newest):
${lines}`;

    const summary = await callGroq({
      system,
      user,
      temperature: 0.25,
      maxTokens: 240,
    });

    return NextResponse.json({
      summary,
      monthsCovered: recent.length,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to summarize trend.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
