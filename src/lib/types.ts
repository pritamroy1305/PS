export type UserRole = "manager" | "employee";

export interface Employee {
  id: string;
  name: string;
  email: string;
  role: string;
  department: string;
  joined_on: string;
}

export interface Review {
  id: string;
  employee_id: string;
  review_month: string; // YYYY-MM
  output_quality: number;
  attendance: number;
  teamwork: number;
  comment: string;
  reviewed_by: string;
  created_at: string;
  updated_at: string;
}

export interface ReviewInput {
  employee_id: string;
  review_month: string;
  output_quality: number;
  attendance: number;
  teamwork: number;
  comment: string;
  reviewed_by: string;
}

export interface UserSession {
  role: UserRole;
  id: string;
  name: string;
  email: string;
  title: string;
}

export interface ReviewCheckResult {
  aligned: boolean;
  alignmentNote: string;
  isTooVague: boolean;
  suggestedComment: string | null;
  followUpAction: string | null;
}

export interface TeamAskResult {
  answer: string;
  mentionedEmployeeIds: string[];
}

export interface TrendSummaryResult {
  summary: string;
  monthsCovered: number;
}
