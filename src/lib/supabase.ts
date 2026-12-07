import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Employee, Review, ReviewInput } from "./types";
import { isValidMonth } from "./scores";

let cachedClient: SupabaseClient | null = null;

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  // Support both legacy anon keys and Supabase's newer publishable key env name
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )?.trim();

  if (!url || !key) return null;
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export function getSupabase(): SupabaseClient {
  const config = getSupabaseConfig();
  if (!config) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  if (!cachedClient) {
    cachedClient = createClient(config.url, config.key);
  }
  return cachedClient;
}

export async function fetchEmployees(): Promise<Employee[]> {
  const { data, error } = await getSupabase()
    .from("employees")
    .select("*")
    .order("name", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as Employee[];
}

export async function fetchEmployeeById(
  employeeId: string
): Promise<Employee | null> {
  const { data, error } = await getSupabase()
    .from("employees")
    .select("*")
    .eq("id", employeeId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as Employee | null) ?? null;
}

export async function fetchAllReviews(): Promise<Review[]> {
  const { data, error } = await getSupabase()
    .from("reviews")
    .select("*")
    .order("review_month", { ascending: false })
    .order("id", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as Review[];
}

export async function fetchEmployeeReviews(
  employeeId: string
): Promise<Review[]> {
  const { data, error } = await getSupabase()
    .from("reviews")
    .select("*")
    .eq("employee_id", employeeId)
    .order("review_month", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as Review[];
}

function isScore(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 5;
}

export async function saveReview(input: ReviewInput): Promise<Review> {
  const comment = input.comment.trim();
  if (!isValidMonth(input.review_month)) {
    throw new Error("Invalid review month.");
  }
  if (
    !isScore(input.output_quality) ||
    !isScore(input.attendance) ||
    !isScore(input.teamwork)
  ) {
    throw new Error("All three scores must be whole numbers from 1 to 5.");
  }
  if (comment.length === 0) {
    throw new Error("Written feedback cannot be empty.");
  }

  const payload = {
    employee_id: input.employee_id,
    review_month: input.review_month,
    output_quality: input.output_quality,
    attendance: input.attendance,
    teamwork: input.teamwork,
    comment,
    reviewed_by: input.reviewed_by,
    updated_at: new Date().toISOString(),
  };

  // Upsert on (employee_id, review_month) so editing a month's review never creates duplicates
  const { data, error } = await getSupabase()
    .from("reviews")
    .upsert(payload, { onConflict: "employee_id,review_month" })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as Review;
}
