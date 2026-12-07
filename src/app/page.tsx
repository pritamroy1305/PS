"use client";

import { useState, useEffect } from "react";
import type { UserSession } from "@/lib/types";
import { isSupabaseConfigured } from "@/lib/supabase";
import { LoginScreen } from "@/components/LoginScreen";
import { ManagerDashboard } from "@/components/ManagerDashboard";
import { EmployeeDashboard } from "@/components/EmployeeDashboard";

const SESSION_KEY = "crystal_people_session";

export default function HomePage() {
  const [user, setUser] = useState<UserSession | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(SESSION_KEY);
      if (stored) {
        setUser(JSON.parse(stored) as UserSession);
      }
    } catch {
      // Ignore corrupted localStorage values
    } finally {
      setHydrated(true);
    }
  }, []);

  function handleSelectUser(next: UserSession) {
    setUser(next);
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  }

  function handleSignOut() {
    setUser(null);
    window.localStorage.removeItem(SESSION_KEY);
  }

  if (!isSupabaseConfigured()) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg rounded-lg border border-stone-200 bg-white p-6">
          <h1 className="text-base font-semibold text-zinc-900">
            Supabase environment variables missing
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600">
            Add your Supabase project credentials to{" "}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs">
              .env.local
            </code>{" "}
            (or Vercel Project Settings) and run{" "}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs">
              supabase/schema.sql
            </code>{" "}
            in the Supabase SQL Editor.
          </p>
          <pre className="mt-4 overflow-x-auto rounded-md border border-stone-200 bg-stone-50 p-3 font-mono text-xs text-zinc-800">
{`NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
GROQ_API_KEY=gsk_your_free_groq_key`}
          </pre>
        </div>
      </main>
    );
  }

  if (!hydrated) {
    return null;
  }

  if (!user) {
    return <LoginScreen onLogin={handleSelectUser} />;
  }

  if (user.role === "manager") {
    return (
      <ManagerDashboard
        user={user}
        onSwitchUser={handleSelectUser}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <EmployeeDashboard
      user={user}
      onSwitchUser={handleSelectUser}
      onSignOut={handleSignOut}
    />
  );
}
