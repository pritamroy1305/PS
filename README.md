# Crystal People (Lite)

Internal monthly performance check-in tool for a 20-person team at Crystal Group.

Built with Next.js (App Router), TypeScript, Tailwind CSS, Supabase (Postgres), and Groq (`llama-3.3-70b-versatile`) for server-side AI features.

## Features

- **Simple role-based sign-in**: Hardcoded accounts for 1 manager and 20 employees (plus a quick user switcher in the top bar for testing both roles).
- **Manager workspace**:
  - Month-by-month roster of all 20 employees with filter tabs (`All`, `Pending`, `Reviewed`, `Below 3.0`), department filter, and completion progress bar.
  - Inline check-in form to score `Output Quality`, `Attendance`, and `Teamwork` (1–5) alongside previous month's scores, write feedback, and save/update directly in Supabase.
  - Pre-submit **Check review** helper that flags mismatches between numeric scores and written notes, suggests sharper phrasing when feedback is too vague, and proposes a concrete next step when a score is low (2 or below) or drops sharply.
  - **Ask about team reviews** query box to answer plain-English HR questions (e.g. *"Who hasn't been reviewed this month?"*) grounded in live Supabase records, with direct links to mentioned employees.
- **Employee view**:
  - Personal monthly score chart across the three dimensions, chronological check-in timeline with month-over-month deltas, and an on-demand plain-English 3-month trend summary.

## Local Setup

### 1. Create the Supabase tables & seed data

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor**, paste the contents of `supabase/schema.sql`, and run it.
   - This creates `employees` and `reviews` (with a unique constraint on `(employee_id, review_month)` and 1–5 score checks).
   - It seeds 20 employees and 4 months of reviews relative to the current calendar month (13 reviewed for the current month and 7 left pending so pending-review flows work immediately).

### 2. Get a free Groq API key

1. Sign up at [console.groq.com](https://console.groq.com) (free tier, no credit card required).
2. Create an API key under **API Keys**.

### 3. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your values:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
GROQ_API_KEY=gsk_your_groq_api_key
```

`GROQ_API_KEY` is only read in Next.js API route handlers (`src/app/api/ai/*`) and is never exposed to the browser.

### 4. Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Demo Accounts

All hardcoded accounts share the demo password `crystal2026` (or use the quick demo switcher on the sign-in screen and top bar):

- **Manager**: `manager@crystalgroup.in` (Rajeshwari Sen)
- **Employees** (20 total), for example:
  - `meera@crystalgroup.in` — steady high performer
  - `devansh@crystalgroup.in` — clear upward trend over 4 months
  - `arjun@crystalgroup.in` — declining attendance trend (useful for testing trend summaries & coaching suggestions)
  - `vikram@crystalgroup.in` — pending review for the current month

## Deployment (Vercel)

1. Push this repository to GitHub.
2. Import the repository in [vercel.com](https://vercel.com).
3. Add the three environment variables from `.env.example` in **Project Settings -> Environment Variables**.
4. Deploy.

---

## Note: Why I used AI this way, and what I would improve with more time

### Why I used AI this way

Most HR tools bolt on a generic chatbot or an auto-write button that generates hollow manager feedback. That actually makes performance reviews worse because employees immediately recognize canned text.

Instead, I focused the AI integration on three small, practical jobs where a language model genuinely helps without taking judgment away from the manager:

1. **Catching bad reviews before they are saved (`/api/ai/review-check`)**: Managers often rush monthly check-ins—either writing vague notes ("good job this month") or leaving a positive comment next to a 2/5 score. Running a quick structured check before submission catches score-vs-comment contradictions, offers a tighter draft only when needed, and suggests a concrete follow-up action when a score drops or falls at/below 2. The manager always stays in control and decides whether to accept or ignore it.
2. **Plain-English team questions (`/api/ai/ask`)**: Managers often just want quick answers like *"Who haven't I reviewed yet?"* or *"Whose attendance slipped this quarter?"* without stacking four filters. Because a 20-person team's 4-month history fits cleanly in a single prompt (~2–3k tokens), the API route fetches live rows directly from Supabase on the server, formats a compact table with explicit reviewed/pending flags for the active month, and returns grounded answers with clickable employee links—no fragile RAG pipeline needed at this scale.
3. **3-month trend summaries (`/api/ai/trend`)**: Summarizes recent scores and comments into 2–3 plain sentences so both managers preparing for a 1:1 and employees looking at their timeline can spot patterns quickly.

### What I would improve with more time

- **Real authentication and strict RLS**: Replace the hardcoded login with Supabase Auth and lock down Postgres Row-Level Security policies using JWT role claims so employees can only read their own rows at the database level and only managers can write reviews.
- **Caching & rate limiting on AI routes**: Cache employee trend summaries keyed on `(employee_id, latest_review_updated_at)` so repeated views don't re-hit the LLM, and add basic rate limiting on `/api/ai/*` routes.
- **Two-way check-ins**: Add an optional short employee self-reflection field and an "Acknowledged" timestamp so feedback feels like a conversation rather than a one-way form.
- **Cycle management & audit history**: Support closing past review months (read-only lock), automated month-end reminders for pending reviews, and a lightweight edit log if a past score is revised.
