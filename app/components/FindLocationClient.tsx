"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { TopNav } from "./TopNav";
import { QrScannerModal } from "./QrScannerModal";
import {
  AsrRecord,
  SAMPLE_ASR_RECORDS,
  getAllAsrRecords,
} from "../lib/asrStore";

export function FindLocationClient() {
  const [isDark, setIsDark] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [records, setRecords] = useState<AsrRecord[]>(SAMPLE_ASR_RECORDS);

  useEffect(() => {
    const saved = window.localStorage.getItem("ample-theme");
    if (saved === "light") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsDark(false);
    }
    setRecords(getAllAsrRecords());
  }, []);

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      window.localStorage.setItem("ample-theme", next ? "dark" : "light");
      return next;
    });
  };

  const localities = Array.from(
    new Set(records.map((r) => r.locality.trim()).filter(Boolean))
  );

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = normalizedQuery
    ? records.filter(
        (r) =>
          r.locality.toLowerCase().includes(normalizedQuery) ||
          r.address.toLowerCase().includes(normalizedQuery) ||
          r.shopName.toLowerCase().includes(normalizedQuery)
      )
    : records;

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
        onOpenAuth={() => setAuthOpen(true)}
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 md:px-10 pt-6 sm:pt-8 pb-16 sm:pb-20">
        {/* Top Bar */}
        <div className="mb-8">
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
          <h1 className="text-2xl font-medium tracking-tight">Find Location</h1>
        </div>

        {/* Location Search Input */}
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by locality, market, street, or shop..."
            className={`min-w-0 flex-1 rounded-none px-4 py-3 text-sm focus:outline-none transition-colors ${
              isDark
                ? "bg-zinc-900 text-white placeholder:text-zinc-600 focus:bg-zinc-800"
                : "bg-zinc-100 text-black placeholder:text-zinc-400 focus:bg-zinc-200/80"
            }`}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className={`w-full sm:w-auto rounded-none px-5 py-3 text-xs font-medium uppercase tracking-wider transition-colors cursor-pointer ${
                isDark
                  ? "bg-zinc-900 text-zinc-400 hover:text-white"
                  : "bg-zinc-100 text-zinc-600 hover:text-black"
              }`}
            >
              Clear
            </button>
          )}
        </div>

        {/* Locality Filter Pills */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span
            className={`text-[11px] uppercase tracking-wider ${
              isDark ? "text-zinc-500" : "text-zinc-400"
            }`}
          >
            Markets:
          </span>
          {localities.map((loc) => {
            const active = query.toLowerCase() === loc.toLowerCase();
            return (
              <button
                key={loc}
                type="button"
                onClick={() => setQuery(active ? "" : loc)}
                className={`rounded-full px-3 py-1 text-[11px] transition-colors cursor-pointer ${
                  active
                    ? isDark
                      ? "bg-white text-black font-medium"
                      : "bg-black text-white font-medium"
                    : isDark
                      ? "bg-zinc-900 text-zinc-400 hover:text-white"
                      : "bg-zinc-100 text-zinc-600 hover:text-black"
                }`}
              >
                {loc}
              </button>
            );
          })}
        </div>

        {/* Results */}
        <div className="mt-8 space-y-3">
          {filtered.length > 0 ? (
            filtered.map((rec) => (
              <div
                key={rec.id}
                className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isDark ? "bg-zinc-900" : "bg-zinc-100"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-base font-medium tracking-tight">
                      {rec.shopName}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] ${
                        isDark
                          ? "bg-black text-zinc-300"
                          : "bg-white text-zinc-700"
                      }`}
                    >
                      {rec.locality}
                    </span>
                    <span
                      className={`text-[11px] tabular-nums tracking-wider ${
                        isDark ? "text-zinc-500" : "text-zinc-500"
                      }`}
                    >
                      {rec.id.slice(0, 4)} {rec.id.slice(4)}
                    </span>
                  </div>

                  <p
                    className={`text-xs ${
                      isDark ? "text-zinc-400" : "text-zinc-600"
                    }`}
                  >
                    {rec.address}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${rec.shopName}, ${rec.address}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`px-4 py-2.5 sm:py-2 text-center text-xs font-medium uppercase tracking-wider transition-colors ${
                      isDark
                        ? "bg-black text-zinc-200 hover:text-white"
                        : "bg-white text-zinc-800 hover:text-black"
                    }`}
                  >
                    Directions
                  </a>
                  <Link
                    href={`/options/find_asr`}
                    className={`px-4 py-2.5 sm:py-2 text-center text-xs font-semibold uppercase tracking-wider transition-colors ${
                      isDark
                        ? "bg-white text-black hover:bg-zinc-200"
                        : "bg-black text-white hover:bg-zinc-800"
                    }`}
                  >
                    Profile
                  </Link>
                </div>
              </div>
            ))
          ) : (
            <div
              className={`p-8 text-center ${
                isDark ? "bg-zinc-900" : "bg-zinc-100"
              }`}
            >
              <p className="text-sm font-medium">
                No locations matching &ldquo;{query}&rdquo;
              </p>
              <p
                className={`mt-1 text-xs ${
                  isDark ? "text-zinc-400" : "text-zinc-500"
                }`}
              >
                Try another market, street name, or clear the filter.
              </p>
            </div>
          )}
        </div>
      </main>

      {/* Borderless Realtime QR Code Scanner */}
      <QrScannerModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
