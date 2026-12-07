import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Employee, Review, ReviewInput } from "./types";

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function getSupabase(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  if (!cachedClient) {
    cachedClient = createClient(url, anonKey);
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

export async function fetchAllReviews(): Promise<Review[]> {
  const { data, error } = await getSupabase()
    .from("reviews")
    .select("*")
    .order("review_month", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as Review[];
}

export async function fetchEmployeeReviews(employeeId: string): Promise<Review[]> {
  const { data, error } = await getSupabase()
    .from("reviews")
    .select("*")
    .eq("employee_id", employeeId)
    .order("review_month", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as Review[];
}

export async function saveReview(input: ReviewInput): Promise<Review> {
  const payload = {
    ...input,
    comment: input.comment.trim(),
    updated_at: new Date().toISOString(),
  };

  // Upsert on (employee_id, review_month) so editing a month's review never creates duplicate rows.
  const { data, error } = await getSupabase()
    .from("reviews")
    .upsert(payload, { onConflict: "employee_id,review_month" })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as Review;
}
