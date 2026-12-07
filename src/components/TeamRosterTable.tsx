"use client";

import { useMemo, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import type { Employee, Review } from "@/lib/types";
import {
  DIMENSIONS,
  formatDelta,
  reviewAverage,
  scoreBadgeClass,
  scoreDelta,
  scoreTextClass,
  shiftMonth,
} from "@/lib/scores";
import type { MonthStats } from "./TeamOverviewBar";

export type StatusFilter = "all" | "pending" | "reviewed" | "attention";

interface TeamRosterTableProps {
  employees: Employee[];
  reviewsByEmployee: Map<string, Review[]>;
  currentReviewByEmployee: Map<string, Review>;
  selectedMonth: string;
  selectedEmployeeId: string | null;
  statusFilter: StatusFilter;
  onStatusFilterChange: (next: StatusFilter) => void;
  stats: MonthStats;
  loading: boolean;
  onSelectEmployee: (employeeId: string) => void;
}

export function TeamRosterTable({
  employees,
  reviewsByEmployee,
  currentReviewByEmployee,
  selectedMonth,
  selectedEmployeeId,
  statusFilter,
  onStatusFilterChange,
  stats,
  loading,
  onSelectEmployee,
}: TeamRosterTableProps) {
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("all");

  const prevMonth = shiftMonth(selectedMonth, -1);

  const departments = useMemo(() => {
    return Array.from(new Set(employees.map((e) => e.department))).sort();
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      if (department !== "all" && emp.department !== department) return false;
      if (
        q &&
        !emp.name.toLowerCase().includes(q) &&
        !emp.role.toLowerCase().includes(q) &&
        !emp.department.toLowerCase().includes(q)
      ) {
        return false;
      }

      const current = currentReviewByEmployee.get(emp.id);
      if (statusFilter === "pending") return !current;
      if (statusFilter === "reviewed") return Boolean(current);
      if (statusFilter === "attention") {
        return Boolean(current && reviewAverage(current) < 3);
      }
      return true;
    });
  }, [employees, department, search, statusFilter, currentReviewByEmployee]);

  return (
    <section className="lg:col-span-7">
      <div className="overflow-hidden rounded-lg border border-stone-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-stone-200 p-3">
          <div className="flex items-center gap-1">
            {(
              [
                { key: "all", label: `All (${stats.total})` },
                { key: "pending", label: `Pending (${stats.pending})` },
                { key: "reviewed", label: `Reviewed (${stats.reviewed})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => onStatusFilterChange(tab.key)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  statusFilter === tab.key
                    ? "bg-zinc-900 text-white"
                    : "text-zinc-600 hover:bg-stone-100 hover:text-zinc-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
            {statusFilter === "attention" && (
              <button
                type="button"
                onClick={() => onStatusFilterChange("all")}
                className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2.5 py-1 text-xs font-medium text-rose-800"
              >
                Below 3.0
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="flex flex-1 items-center justify-end gap-2">
            <div className="relative w-full max-w-[190px]">
              <label htmlFor="roster-search" className="sr-only">
                Filter employees by name
              </label>
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                id="roster-search"
                name="search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter name..."
                className="w-full rounded-md border border-stone-200 bg-stone-50/50 py-1 pl-7 pr-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none"
              />
            </div>
            <label htmlFor="roster-department" className="sr-only">
              Filter by department
            </label>
            <select
              id="roster-department"
              name="department"
              aria-label="Filter by department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="rounded-md border border-stone-200 bg-white px-2 py-1 text-xs text-zinc-700 focus:border-zinc-900 focus:outline-none"
            >
              <option value="all">All departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-xs text-zinc-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading team roster...
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="py-12 text-center text-xs text-zinc-500">
            No employees match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50/70 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  <th className="py-2.5 pl-4 pr-3">Employee</th>
                  {DIMENSIONS.map((dim) => (
                    <th key={dim.key} className="px-2 py-2.5 text-center font-mono">
                      {dim.short}
                    </th>
                  ))}
                  <th className="py-2.5 pl-2 pr-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-sm">
                {filteredEmployees.map((emp) => {
                  const current = currentReviewByEmployee.get(emp.id);
                  const previous = (reviewsByEmployee.get(emp.id) ?? []).find(
                    (r) => r.review_month === prevMonth
                  );
                  const avg = current ? reviewAverage(current) : null;
                  const delta =
                    avg !== null && previous
                      ? scoreDelta(avg, reviewAverage(previous))
                      : null;
                  const isSelected = emp.id === selectedEmployeeId;

                  return (
                    <tr
                      key={emp.id}
                      onClick={() => onSelectEmployee(emp.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? "bg-stone-100/90" : "hover:bg-stone-50/80"
                      }`}
                    >
                      <td
                        className={`py-2.5 pl-3.5 pr-3 ${
                          isSelected
                            ? "border-l-2 border-l-zinc-900"
                            : "border-l-2 border-l-transparent"
                        }`}
                      >
                        <p className="text-xs font-medium text-zinc-900">
                          {emp.name}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          {emp.role} · {emp.department}
                        </p>
                      </td>

                      {DIMENSIONS.map((dim) => (
                        <td
                          key={dim.key}
                          className="px-2 py-2.5 text-center font-mono text-xs tabular-nums"
                        >
                          {current ? (
                            <span className={scoreTextClass(current[dim.key])}>
                              {current[dim.key]}
                            </span>
                          ) : (
                            <span className="text-zinc-300">—</span>
                          )}
                        </td>
                      ))}

                      <td className="py-2.5 pl-2 pr-4 text-right">
                        {avg !== null ? (
                          <div className="inline-flex items-center gap-1.5">
                            {delta !== null && delta !== 0 && (
                              <span
                                className={`hidden font-mono text-[11px] tabular-nums sm:inline ${
                                  delta > 0 ? "text-emerald-700" : "text-rose-700"
                                }`}
                              >
                                {formatDelta(delta)}
                              </span>
                            )}
                            <span
                              className={`inline-block min-w-[40px] rounded border px-1.5 py-0.5 text-center font-mono text-xs font-semibold tabular-nums ${scoreBadgeClass(
                                avg
                              )}`}
                            >
                              {avg.toFixed(1)}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-block rounded border border-stone-200 bg-stone-50 px-2 py-0.5 text-[11px] font-medium text-zinc-500">
                            Pending
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
