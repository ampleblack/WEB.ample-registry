"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { TopNav } from "./TopNav";
import { QrScannerModal } from "./QrScannerModal";
import {
  CURRENT_EMPLOYEE,
  ImmutableLogEntry,
  SEED_LOGS,
  getImmutableLogs,
} from "../lib/logStore";

export function LogsClient() {
  const [isDark, setIsDark] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [logs, setLogs] = useState<readonly ImmutableLogEntry[]>(SEED_LOGS);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem("ample-theme");
    if (saved === "light") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsDark(false);
    }
    setLogs(getImmutableLogs());
  }, []);

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      window.localStorage.setItem("ample-theme", next ? "dark" : "light");
      return next;
    });
  };

  const toggleRow = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div
      id="top"
      className={`min-h-screen flex flex-col transition-colors duration-300 ${isDark ? "bg-black text-white" : "bg-white text-black"
        }`}
    >
      <TopNav
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 md:px-10 pt-6 sm:pt-8 pb-16 sm:pb-20">
        {/* Top Bar */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <Link
              href="/options"
              className={`inline-block text-xs tracking-wider uppercase mb-3 transition-colors ${isDark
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
            <span
              className={`rounded-full px-3.5 py-1 text-xs ${isDark
                ? "bg-zinc-900 text-zinc-300"
                : "bg-zinc-100 text-zinc-700"
                }`}
            >
              {CURRENT_EMPLOYEE.name} · {CURRENT_EMPLOYEE.id}
            </span>

          </div>
        </div>

        {/* Table Header Row */}
        <div
          className={`hidden md:grid grid-cols-12 gap-4 px-4 py-2.5 text-[10px] uppercase tracking-widest ${isDark ? "text-zinc-500" : "text-zinc-400"
            }`}
        >
          <div className="col-span-3">Timestamp</div>
          <div className="col-span-2">Action</div>
          <div className="col-span-4">Target</div>
          <div className="col-span-2">Log ID</div>
          <div className="col-span-1 text-right">View</div>
        </div>

        {/* Expandable-Only Immutable Rows */}
        <div className="space-y-2">
          {logs.map((entry) => {
            const isExpanded = expandedId === entry.id;
            return (
              <div
                key={entry.id}
                className={`transition-colors ${isDark ? "bg-zinc-900/90" : "bg-zinc-100"
                  }`}
              >
                {/* Clickable Row */}
                <button
                  type="button"
                  onClick={() => toggleRow(entry.id)}
                  aria-expanded={isExpanded}
                  className={`w-full text-left px-4 py-3.5 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 items-center transition-colors cursor-pointer ${isDark ? "hover:bg-zinc-800/80" : "hover:bg-zinc-200/70"
                    }`}
                >
                  <div
                    className={`md:col-span-3 text-xs tabular-nums ${isDark ? "text-zinc-400" : "text-zinc-600"
                      }`}
                  >
                    {entry.timestamp}
                  </div>

                  <div className="md:col-span-2">
                    <span
                      className={`inline-block px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${isDark
                        ? "bg-black text-zinc-200"
                        : "bg-white text-zinc-800"
                        }`}
                    >
                      {entry.action}
                    </span>
                  </div>

                  <div className="md:col-span-4 text-sm font-medium truncate">
                    {entry.target}
                  </div>

                  <div
                    className={`md:col-span-2 text-xs tabular-nums ${isDark ? "text-zinc-500" : "text-zinc-500"
                      }`}
                  >
                    {entry.id}
                  </div>

                  <div className="md:col-span-1 flex justify-end">
                    <svg
                      viewBox="0 0 12 12"
                      fill="none"
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${isDark ? "text-zinc-400" : "text-zinc-500"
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

                {/* Expanded Read-Only Details */}
                {isExpanded && (
                  <div
                    className={`px-4 pb-4 pt-2 ${isDark ? "bg-zinc-950/60" : "bg-zinc-50"
                      }`}
                  >
                    <p
                      className={`text-xs mb-3 ${isDark ? "text-zinc-300" : "text-zinc-700"
                        }`}
                    >
                      {entry.summary}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                      <div
                        className={`p-3 ${isDark ? "bg-zinc-900" : "bg-white"
                          }`}
                      >
                        <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-0.5">
                          Employee
                        </span>
                        <span>
                          {entry.actorName} ({entry.actorId})
                        </span>
                      </div>

                      <div
                        className={`p-3 ${isDark ? "bg-zinc-900" : "bg-white"
                          }`}
                      >
                        <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-0.5">
                          Session ID
                        </span>
                        <span className="tabular-nums">{entry.sessionId}</span>
                      </div>

                      <div
                        className={`p-3 ${isDark ? "bg-zinc-900" : "bg-white"
                          }`}
                      >
                        <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-0.5">
                          Immutable Checksum
                        </span>
                        <span className="tabular-nums truncate block">
                          {entry.checksum}
                        </span>
                      </div>

                      {Object.entries(entry.metadata).map(([k, v]) => (
                        <div
                          key={k}
                          className={`p-3 ${isDark ? "bg-zinc-900" : "bg-white"
                            }`}
                        >
                          <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-0.5">
                            {k}
                          </span>
                          <span>{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </main>

      {/* Borderless Realtime QR Code Scanner */}
      <QrScannerModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
