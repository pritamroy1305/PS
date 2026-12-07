"use client";

import { useState, type FormEvent } from "react";
import type { UserSession } from "@/lib/types";
import {
  authenticateUser,
  DEMO_PASSWORD,
  EMPLOYEE_ACCOUNTS,
  MANAGER_ACCOUNT,
} from "@/lib/users";

interface LoginScreenProps {
  onLogin: (user: UserSession) => void;
}

export function LoginScreen({ onLogin }: LoginScreenProps) {
  const [email, setEmail] = useState(MANAGER_ACCOUNT.email);
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [error, setError] = useState<string | null>(null);
  const [pickedEmployeeId, setPickedEmployeeId] = useState(
    () => EMPLOYEE_ACCOUNTS.find((e) => e.id === "emp-02")?.id ?? EMPLOYEE_ACCOUNTS[0].id
  );

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const user = authenticateUser(email, password);
    if (!user) {
      setError(`Account not found or wrong password. Demo password is "${DEMO_PASSWORD}".`);
      return;
    }
    setError(null);
    onLogin(user);
  }

  function handleEmployeeQuickLogin() {
    const account = EMPLOYEE_ACCOUNTS.find((emp) => emp.id === pickedEmployeeId);
    if (account) onLogin(account);
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 text-xs font-semibold text-white">
            C
          </span>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-zinc-900">
              Crystal People
            </h1>
            <p className="text-xs text-zinc-500">
              Monthly check-ins · Crystal Group
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-stone-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-zinc-900">Sign in</h2>
          <p className="mt-1 text-xs text-zinc-500">
            Use any team email with demo password{" "}
            <code className="rounded bg-stone-100 px-1 py-0.5 font-mono text-[11px] text-zinc-800">
              {DEMO_PASSWORD}
            </code>
            .
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-zinc-700"
              >
                Work email
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="manager@crystalgroup.in"
                className="mt-1 block w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-zinc-700"
              >
                Password
              </label>
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 block w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
              />
            </div>

            {error && (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-md bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-zinc-800"
            >
              Continue
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-stone-200" />
            <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
              Quick demo access
            </span>
            <div className="h-px flex-1 bg-stone-200" />
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onLogin(MANAGER_ACCOUNT)}
              className="flex w-full items-center justify-between rounded-md border border-stone-200 bg-stone-50/80 px-3 py-2 text-left text-xs hover:border-stone-300 hover:bg-stone-100/80"
            >
              <div>
                <span className="font-medium text-zinc-900">
                  {MANAGER_ACCOUNT.name}
                </span>
                <span className="ml-1.5 text-zinc-500">Team Manager</span>
              </div>
              <span className="font-medium text-teal-800">Open manager view &rarr;</span>
            </button>

            <div className="flex gap-2">
              <label htmlFor="quick-employee" className="sr-only">
                Choose an employee account
              </label>
              <select
                id="quick-employee"
                value={pickedEmployeeId}
                onChange={(e) => setPickedEmployeeId(e.target.value)}
                className="min-w-0 flex-1 rounded-md border border-stone-200 bg-white px-2.5 py-2 text-xs text-zinc-800 focus:border-zinc-900 focus:outline-none"
              >
                {EMPLOYEE_ACCOUNTS.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} — {emp.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleEmployeeQuickLogin}
                className="shrink-0 rounded-md border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-zinc-800 hover:bg-stone-50"
              >
                Employee view
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
