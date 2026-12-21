"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TopNav } from "./TopNav";
import {
  getAccessTokenRemainingSeconds,
  getSystemSession,
  logoutSystemSession,
  refreshSystemSession,
  SystemApiError,
  systemFetch,
  type SystemAuthSession,
} from "../lib/systemAuth";

interface LogTarget {
  asrId?: string;
  storeName?: string;
  label?: string;
  id?: string;
}

interface ActivityLogItem {
  logId: string;
  timestamp: string;
  action: string;
  target: LogTarget;
  employee: {
    employeeId: string | null;
    name: string | null;
  };
  outcome: string;
}

interface ExpandedLogDetail extends ActivityLogItem {
  description: string | null;
  sessionId: string | null;
  requestId: string | null;
  shopName: string | null;
  registryStatus: string | null;
  checksum: string;
}

interface LogsResponse {
  items: ActivityLogItem[];
  nextBefore: string | null;
  latestId: string | null;
}

function formatIstDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatTarget(target: LogTarget): string {
  if (target.asrId && target.storeName) {
    return `${target.asrId} · ${target.storeName}`;
  }
  if (target.asrId) return `ASR ${target.asrId}`;
  if (target.label) return target.label;
  if (target.id) return target.id;
  return "—";
}

export function LogsClient() {
  const router = useRouter();
  const [isDark, setIsDark] = useState(true);
  const [session, setSession] = useState<SystemAuthSession | null>(null);
  const [tokenSecondsLeft, setTokenSecondsLeft] = useState<number | null>(null);

  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [latestId, setLatestId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [adminScope, setAdminScope] = useState<"me" | "all">("me");
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [asrFilter, setAsrFilter] = useState("");

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detailsCache, setDetailsCache] = useState<
    Record<string, ExpandedLogDetail>
  >({});
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);

  const buildLogsUrl = useCallback(
    (opts?: { before?: string; after?: string }) => {
      const params = new URLSearchParams({ limit: "20" });
      if (asrFilter.trim()) params.set("asrId", asrFilter.trim());
      if (opts?.before) params.set("before", opts.before);
      if (opts?.after) params.set("after", opts.after);

      if (session?.employee.role === "admin" && adminScope === "all") {
        if (employeeFilter.trim()) {
          params.set("employeeId", employeeFilter.trim());
        }
        return `/logs?${params.toString()}`;
      }
      return `/logs/me?${params.toString()}`;
    },
    [asrFilter, employeeFilter, adminScope, session]
  );

  const fetchInitialLogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await systemFetch<LogsResponse>(buildLogsUrl());
      setLogs(res.items);
      setNextBefore(res.nextBefore);
      setLatestId(res.latestId);
    } catch (err) {
      setErrorMsg(
        err instanceof SystemApiError
          ? err.message
          : "Failed to load activity logs."
      );
    } finally {
      setLoading(false);
    }
  }, [buildLogsUrl]);

  useEffect(() => {
    const saved = window.localStorage.getItem("ample-theme");
    if (saved === "light") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsDark(false);
    }

    const current = getSystemSession();
    if (!current) {
      router.push("/");
      return;
    }
    setSession(current);
    setTokenSecondsLeft(getAccessTokenRemainingSeconds(current));
  }, [router]);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    systemFetch<LogsResponse>(buildLogsUrl())
      .then((res) => {
        if (cancelled) return;
        setLogs(res.items);
        setNextBefore(res.nextBefore);
        setLatestId(res.latestId);
        setErrorMsg(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(
          err instanceof SystemApiError
            ? err.message
            : "Failed to load activity logs."
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [session, buildLogsUrl]);

  useEffect(() => {
    if (!session) return;
    let refreshing = false;
    const interval = window.setInterval(async () => {
      const latest = getSystemSession();
      if (!latest) return;
      const remaining = getAccessTokenRemainingSeconds(latest);
      setTokenSecondsLeft(remaining);
      if (remaining !== null && remaining <= 15 && !refreshing) {
        refreshing = true;
        const refreshed = await refreshSystemSession();
        if (refreshed) {
          setSession(refreshed);
          setTokenSecondsLeft(getAccessTokenRemainingSeconds(refreshed));
        } else {
          router.push("/");
        }
        refreshing = false;
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [session, router]);

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      window.localStorage.setItem("ample-theme", next ? "dark" : "light");
      return next;
    });
  };

  const handlePollNewer = async () => {
    if (!latestId) {
      await fetchInitialLogs();
      return;
    }
    try {
      const res = await systemFetch<LogsResponse>(
        buildLogsUrl({ after: latestId })
      );
      if (res.items.length > 0) {
        setLogs((prev) => {
          const seen = new Set(prev.map((l) => l.logId));
          const fresh = res.items.filter((i) => !seen.has(i.logId));
          return [...fresh, ...prev];
        });
        setLatestId(res.latestId ?? latestId);
      }
    } catch {
      // Non-blocking poll error
    }
  };

  const handleLoadOlder = async () => {
    if (!nextBefore || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await systemFetch<LogsResponse>(
        buildLogsUrl({ before: nextBefore })
      );
      setLogs((prev) => {
        const seen = new Set(prev.map((l) => l.logId));
        return [...prev, ...res.items.filter((i) => !seen.has(i.logId))];
      });
      setNextBefore(res.nextBefore);
    } catch (err) {
      setErrorMsg(
        err instanceof SystemApiError
          ? err.message
          : "Failed to load older logs."
      );
    } finally {
      setLoadingMore(false);
    }
  };

  const toggleRow = async (logId: string) => {
    if (expandedId === logId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(logId);
    if (detailsCache[logId]) return;

    setLoadingDetailId(logId);
    try {
      const detail = await systemFetch<ExpandedLogDetail>(`/logs/${logId}`);
      setDetailsCache((prev) => ({ ...prev, [logId]: detail }));
    } catch (err) {
      setErrorMsg(
        err instanceof SystemApiError ? err.message : "Failed to load log detail."
      );
    } finally {
      setLoadingDetailId(null);
    }
  };

  const isAdmin = session?.employee.role === "admin";

  return (
    <div
      id="top"
      className={`min-h-screen flex flex-col transition-colors duration-300 ${
        isDark ? "bg-black text-white" : "bg-white text-black"
      }`}
    >
      <TopNav
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onOpenAuth={() => router.push("/")}
        signedInEmployee={session?.employee ?? null}
        tokenSecondsLeft={tokenSecondsLeft}
        onSignOut={async () => {
          await logoutSystemSession();
          router.push("/");
        }}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 md:px-10 pt-6 sm:pt-8 pb-16 sm:pb-20">
        {/* Top Bar */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <Link
              href="/options"
              className={`inline-block text-xs tracking-wider uppercase mb-3 transition-colors ${
                isDark
                  ? "text-zinc-500 hover:text-white"
                  : "text-zinc-500 hover:text-black"
              }`}
            >
              ← Back to Options
            </Link>
            <h1 className="text-2xl font-medium tracking-tight">
              Activity Logs
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <div className="flex items-center gap-1">
                {(["me", "all"] as const).map((scope) => (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => setAdminScope(scope)}
                    className={`px-3 py-1.5 text-xs uppercase tracking-wider cursor-pointer transition-colors ${
                      adminScope === scope
                        ? isDark
                          ? "bg-white text-black font-medium"
                          : "bg-black text-white font-medium"
                        : isDark
                          ? "bg-zinc-900 text-zinc-400 hover:text-white"
                          : "bg-zinc-100 text-zinc-600 hover:text-black"
                    }`}
                  >
                    {scope === "me" ? "My Logs" : "All Staff"}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => void handlePollNewer()}
              className={`px-3.5 py-1.5 text-xs uppercase tracking-wider cursor-pointer transition-colors ${
                isDark
                  ? "bg-zinc-900 text-zinc-300 hover:text-white"
                  : "bg-zinc-100 text-zinc-700 hover:text-black"
              }`}
            >
              Refresh
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchInitialLogs();
          }}
          className="mb-6 flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={asrFilter}
            onChange={(e) => setAsrFilter(e.target.value)}
            placeholder="Filter by ASR ID (e.g. 61842)"
            className={`min-w-0 flex-1 rounded-none px-3.5 py-2.5 text-xs tabular-nums focus:outline-none ${
              isDark
                ? "bg-zinc-900 text-white placeholder:text-zinc-600"
                : "bg-zinc-100 text-black placeholder:text-zinc-400"
            }`}
          />
          {isAdmin && adminScope === "all" && (
            <input
              type="text"
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              placeholder="Filter by Employee ID (optional)"
              className={`min-w-0 flex-1 rounded-none px-3.5 py-2.5 text-xs uppercase focus:outline-none ${
                isDark
                  ? "bg-zinc-900 text-white placeholder:text-zinc-600"
                  : "bg-zinc-100 text-black placeholder:text-zinc-400"
              }`}
            />
          )}
          <button
            type="submit"
            className={`px-5 py-2.5 text-xs font-semibold uppercase tracking-widest cursor-pointer ${
              isDark
                ? "bg-white text-black hover:bg-zinc-200"
                : "bg-black text-white hover:bg-zinc-800"
            }`}
          >
            Apply
          </button>
        </form>

        {errorMsg && (
          <div className="mb-4 px-4 py-3 bg-red-500/10 text-red-400 text-xs">
            {errorMsg}
          </div>
        )}

        {/* Table Header Row */}
        <div
          className={`hidden md:grid grid-cols-12 gap-4 px-4 py-2.5 text-[10px] uppercase tracking-widest ${
            isDark ? "text-zinc-500" : "text-zinc-400"
          }`}
        >
          <div className="col-span-3">Timestamp (IST)</div>
          <div className="col-span-2">Action</div>
          <div className="col-span-4">Target</div>
          <div className="col-span-2">Log ID</div>
          <div className="col-span-1 text-right">View</div>
        </div>

        {/* Expandable Rows */}
        {loading ? (
          <div
            className={`p-8 text-center text-xs ${
              isDark ? "bg-zinc-900 text-zinc-400" : "bg-zinc-100 text-zinc-500"
            }`}
          >
            Loading activity logs...
          </div>
        ) : logs.length === 0 ? (
          <div
            className={`p-8 text-center text-xs ${
              isDark ? "bg-zinc-900 text-zinc-400" : "bg-zinc-100 text-zinc-500"
            }`}
          >
            No activity logs found.
          </div>
        ) : (
          <div className="space-y-2">
            {logs.map((entry) => {
              const isExpanded = expandedId === entry.logId;
              const detail = detailsCache[entry.logId];
              return (
                <div
                  key={entry.logId}
                  className={`transition-colors ${
                    isDark ? "bg-zinc-900/90" : "bg-zinc-100"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void toggleRow(entry.logId)}
                    aria-expanded={isExpanded}
                    className={`w-full text-left px-4 py-3.5 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 items-center transition-colors cursor-pointer ${
                      isDark ? "hover:bg-zinc-800/80" : "hover:bg-zinc-200/70"
                    }`}
                  >
                    <div
                      className={`md:col-span-3 text-xs tabular-nums ${
                        isDark ? "text-zinc-400" : "text-zinc-600"
                      }`}
                    >
                      {formatIstDateTime(entry.timestamp)}
                    </div>

                    <div className="md:col-span-2 flex items-center gap-2">
                      <span
                        className={`inline-block px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                          isDark
                            ? "bg-black text-zinc-200"
                            : "bg-white text-zinc-800"
                        }`}
                      >
                        {entry.action}
                      </span>
                    </div>

                    <div className="md:col-span-4 text-sm font-medium truncate">
                      {formatTarget(entry.target)}
                    </div>

                    <div className="md:col-span-2 text-xs tabular-nums text-zinc-500">
                      {entry.logId}
                    </div>

                    <div className="md:col-span-1 flex justify-end">
                      <svg
                        viewBox="0 0 12 12"
                        fill="none"
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          isDark ? "text-zinc-400" : "text-zinc-500"
                        } ${isExpanded ? "rotate-180" : ""}`}
                      >
                        <path
                          d="M2.5 4.5L6 8L9.5 4.5"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  </button>

                  {isExpanded && (
                    <div
                      className={`px-4 pb-4 pt-2 ${
                        isDark ? "bg-zinc-950/60" : "bg-zinc-50"
                      }`}
                    >
                      {loadingDetailId === entry.logId && !detail ? (
                        <p className="text-xs text-zinc-500 py-2">
                          Loading log details...
                        </p>
                      ) : detail ? (
                        <>
                          {detail.description && (
                            <p
                              className={`text-xs mb-3 ${
                                isDark ? "text-zinc-300" : "text-zinc-700"
                              }`}
                            >
                              {detail.description}
                            </p>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                            <div
                              className={`p-3 ${
                                isDark ? "bg-zinc-900" : "bg-white"
                              }`}
                            >
                              <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-0.5">
                                Employee
                              </span>
                              <span>
                                {detail.employee.name ?? "—"} (
                                {detail.employee.employeeId ?? "—"})
                              </span>
                            </div>

                            <div
                              className={`p-3 ${
                                isDark ? "bg-zinc-900" : "bg-white"
                              }`}
                            >
                              <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-0.5">
                                Session / Request
                              </span>
                              <span className="tabular-nums">
                                {detail.sessionId ?? "—"} ·{" "}
                                {detail.requestId ?? "—"}
                              </span>
                            </div>

                            <div
                              className={`p-3 ${
                                isDark ? "bg-zinc-900" : "bg-white"
                              }`}
                            >
                              <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-0.5">
                                Outcome
                              </span>
                              <span className="uppercase">{detail.outcome}</span>
                            </div>

                            <div
                              className={`p-3 sm:col-span-2 lg:col-span-3 ${
                                isDark ? "bg-zinc-900" : "bg-white"
                              }`}
                            >
                              <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-0.5">
                                Immutable Checksum
                              </span>
                              <span className="font-mono text-[11px] break-all">
                                {detail.checksum}
                              </span>
                            </div>
                          </div>
                        </>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {nextBefore && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void handleLoadOlder()}
              className={`px-5 py-2.5 text-xs font-medium uppercase tracking-wider cursor-pointer disabled:opacity-50 ${
                isDark
                  ? "bg-zinc-900 text-zinc-300 hover:text-white"
                  : "bg-zinc-100 text-zinc-700 hover:text-black"
              }`}
            >
              {loadingMore ? "Loading..." : "Load Older Logs"}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
