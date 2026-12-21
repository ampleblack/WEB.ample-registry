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

interface LocationItem {
  asrId: string;
  storeName: string;
  latitude: number;
  longitude: number;
  locality: string;
  address: string;
  mappedAt: string;
  mappedBy: string;
}

export function FindLocationClient() {
  const router = useRouter();
  const [isDark, setIsDark] = useState(true);
  const [session, setSession] = useState<SystemAuthSession | null>(null);
  const [tokenSecondsLeft, setTokenSecondsLeft] = useState<number | null>(null);

  const [query, setQuery] = useState("");
  const [items, setItems] = useState<LocationItem[]>([]);
  const [localities, setLocalities] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadRecentMapped = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const recent = await systemFetch<{ items: string[] }>(
        "/asrs/recent?limit=5"
      );
      const settled = await Promise.allSettled(
        recent.items.map((id) =>
          systemFetch<LocationItem>(`/asrs/${id}/location`)
        )
      );
      const mapped = settled
        .filter(
          (r): r is PromiseFulfilledResult<LocationItem> =>
            r.status === "fulfilled"
        )
        .map((r) => r.value);
      setItems(mapped);
      setLocalities(
        Array.from(new Set(mapped.map((m) => m.locality).filter(Boolean)))
      );
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const searchLocations = useCallback(
    async (qText: string) => {
      const trimmed = qText.trim();
      if (!trimmed) {
        await loadRecentMapped();
        return;
      }
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await systemFetch<{
          items: LocationItem[];
          page: number;
          limit: number;
          total: number;
        }>(`/locations?q=${encodeURIComponent(trimmed)}&page=1&limit=20`);
        setItems(res.items);
        if (res.items.length > 0) {
          setLocalities((prev) =>
            Array.from(
              new Set([...prev, ...res.items.map((i) => i.locality).filter(Boolean)])
            )
          );
        }
      } catch (err) {
        setItems([]);
        setErrorMsg(
          err instanceof SystemApiError
            ? err.message
            : "Failed to search locations."
        );
      } finally {
        setLoading(false);
      }
    },
    [loadRecentMapped]
  );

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
    void loadRecentMapped();
  }, [router, loadRecentMapped]);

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

        {/* Location Search Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void searchLocations(query);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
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
          <button
            type="submit"
            disabled={loading}
            className={`w-full sm:w-auto rounded-none px-6 py-3 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-50 ${
              isDark
                ? "bg-white text-black hover:bg-zinc-200"
                : "bg-black text-white hover:bg-zinc-800"
            }`}
          >
            {loading ? "Searching..." : "Search"}
          </button>
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                void loadRecentMapped();
              }}
              className={`w-full sm:w-auto rounded-none px-5 py-3 text-xs font-medium uppercase tracking-wider transition-colors cursor-pointer ${
                isDark
                  ? "bg-zinc-900 text-zinc-400 hover:text-white"
                  : "bg-zinc-100 text-zinc-600 hover:text-black"
              }`}
            >
              Clear
            </button>
          )}
        </form>

        {/* Locality Filter Pills */}
        {localities.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span
              className={`text-[11px] uppercase tracking-wider ${
                isDark ? "text-zinc-500" : "text-zinc-400"
              }`}
            >
              Markets:
            </span>
            {localities.map((loc) => {
              const active = query.trim().toLowerCase() === loc.toLowerCase();
              return (
                <button
                  key={loc}
                  type="button"
                  onClick={() => {
                    const next = active ? "" : loc;
                    setQuery(next);
                    void searchLocations(next);
                  }}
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
        )}

        {errorMsg && (
          <p className="mt-4 text-xs text-red-400">{errorMsg}</p>
        )}

        {/* Results */}
        <div className="mt-8 space-y-3">
          {items.length > 0 ? (
            items.map((rec) => (
              <div
                key={rec.asrId}
                className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isDark ? "bg-zinc-900" : "bg-zinc-100"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-base font-medium tracking-tight">
                      {rec.storeName}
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
                    <span className="text-[11px] tabular-nums tracking-wider text-zinc-500">
                      {rec.asrId}
                    </span>
                  </div>

                  <p
                    className={`text-xs ${
                      isDark ? "text-zinc-400" : "text-zinc-600"
                    }`}
                  >
                    {rec.address} · {rec.latitude.toFixed(4)}° N,{" "}
                    {rec.longitude.toFixed(4)}° E
                  </p>
                </div>

                <div className="grid grid-cols-3 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
                  <Link
                    href={`/options/geo/coordinates?id=${rec.asrId}`}
                    className={`px-3.5 py-2.5 sm:py-2 text-center text-xs font-medium uppercase tracking-wider transition-colors ${
                      isDark
                        ? "bg-black text-zinc-200 hover:text-white"
                        : "bg-white text-zinc-800 hover:text-black"
                    }`}
                  >
                    Map
                  </Link>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${rec.latitude},${rec.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`px-3.5 py-2.5 sm:py-2 text-center text-xs font-medium uppercase tracking-wider transition-colors ${
                      isDark
                        ? "bg-black text-zinc-200 hover:text-white"
                        : "bg-white text-zinc-800 hover:text-black"
                    }`}
                  >
                    Directions
                  </a>
                  <Link
                    href="/options/find_asr"
                    className={`px-3.5 py-2.5 sm:py-2 text-center text-xs font-semibold uppercase tracking-wider transition-colors ${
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
                {loading
                  ? "Loading mapped locations..."
                  : query
                    ? `No locations matching "${query}"`
                    : "No mapped locations in recent ASRs yet"}
              </p>
              <p
                className={`mt-1 text-xs ${
                  isDark ? "text-zinc-400" : "text-zinc-500"
                }`}
              >
                Search by locality, market, or street address, or map a store in Map ASR.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
