"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronLeft, ChevronRight, ArrowLeftRight, LogOut } from "lucide-react";
import type { UserSession } from "@/lib/types";
import { ALL_ACCOUNTS } from "@/lib/users";
import { formatMonth, getCurrentMonth, shiftMonth } from "@/lib/scores";

interface TopBarProps {
  user: UserSession;
  selectedMonth?: string;
  onMonthChange?: (month: string) => void;
  onSwitchUser: (user: UserSession) => void;
  onSignOut: () => void;
}

export function TopBar({
  user,
  selectedMonth,
  onMonthChange,
  onSwitchUser,
  onSignOut,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const currentMonth = getCurrentMonth();

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
      return () => document.removeEventListener("mousedown", handleOutsideClick);
    }
  }, [menuOpen]);

  const monthPicker =
    selectedMonth && onMonthChange ? (
      <div className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50/70 p-0.5">
        <button
          type="button"
          onClick={() => onMonthChange(shiftMonth(selectedMonth, -1))}
          className="rounded p-1 text-zinc-600 hover:bg-white hover:text-zinc-900"
          aria-label="Previous month"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="min-w-[118px] text-center text-xs font-medium text-zinc-900 tabular-nums">
          {formatMonth(selectedMonth, "long")}
        </span>
        <button
          type="button"
          onClick={() => onMonthChange(shiftMonth(selectedMonth, 1))}
          disabled={selectedMonth >= currentMonth}
          className="rounded p-1 text-zinc-600 hover:bg-white hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-35"
          aria-label="Next month"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        {selectedMonth !== currentMonth && (
          <button
            type="button"
            onClick={() => onMonthChange(currentMonth)}
            className="ml-0.5 rounded px-1.5 py-0.5 text-[11px] font-medium text-teal-800 hover:bg-white"
          >
            Current
          </button>
        )}
      </div>
    ) : null;

  return (
    <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex shrink-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-6 w-6 items-center justify-center rounded-md bg-zinc-900 text-xs font-semibold text-white"
          >
            C
          </span>
          <span className="whitespace-nowrap text-sm font-semibold tracking-tight text-zinc-900">
            Crystal People
          </span>
          <span className="hidden rounded border border-stone-200 bg-stone-50 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600 sm:inline-block">
            {user.role === "manager" ? "Manager" : "Employee"}
          </span>
        </div>

        {monthPicker && <div className="hidden md:flex">{monthPicker}</div>}

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden text-right lg:block">
            <p className="text-xs font-medium leading-tight text-zinc-900">
              {user.name}
            </p>
            <p className="text-[11px] leading-tight text-zinc-500">
              {user.title}
            </p>
          </div>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Switch user"
              aria-expanded={menuOpen}
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:border-stone-300 hover:bg-stone-50"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-zinc-500" />
              <span className="hidden sm:inline">Switch user</span>
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-1.5 w-64 rounded-lg border border-stone-200 bg-white p-1.5 shadow-md">
                <p className="px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  Demo accounts
                </p>
                <div className="max-h-72 overflow-y-auto">
                  {ALL_ACCOUNTS.map((account) => {
                    const active = account.id === user.id;
                    return (
                      <button
                        key={account.id}
                        type="button"
                        onClick={() => {
                          onSwitchUser(account);
                          setMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs ${
                          active
                            ? "bg-stone-100 font-medium text-zinc-900"
                            : "text-zinc-700 hover:bg-stone-50"
                        }`}
                      >
                        <span className="truncate">
                          {account.name}
                          <span className="ml-1.5 text-[11px] text-zinc-400">
                            {account.role === "manager" ? "Manager" : account.title}
                          </span>
                        </span>
                        {active && (
                          <span className="ml-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-700" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center rounded-md border border-stone-200 bg-white p-1.5 text-zinc-500 hover:border-stone-300 hover:bg-stone-50 hover:text-zinc-800"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* On narrow screens, place the month picker in its own row so header buttons never clip */}
      {monthPicker && (
        <div className="flex justify-center border-t border-stone-100 px-4 py-1.5 md:hidden">
          {monthPicker}
        </div>
      )}
    </header>
  );
}
