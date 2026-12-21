"use client";

import React from "react";
import Image from "next/image";

interface TopNavProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenAuth: () => void;
  signedInEmployee?: {
    name: string;
    employeeId: string;
    role: string;
  } | null;
  tokenSecondsLeft?: number | null;
  refreshingToken?: boolean;
  onSignOut?: () => void;
}

function formatCountdown(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function TopNav({
  isDark,
  onToggleTheme,
  onOpenAuth,
  signedInEmployee,
  tokenSecondsLeft,
  refreshingToken,
  onSignOut,
}: TopNavProps) {
  return (
    <header className="w-full px-4 sm:px-6 md:px-10 py-3.5 sm:py-4 flex items-center justify-between text-[13px] relative z-30">
      {/* Left group: wordmark logo */}
      <div className="flex items-center">
        <a
          href="#top"
          className="flex items-center hover:opacity-85 transition-opacity"
        >
          <Image
            src="/logo/wordmark-new.png"
            alt="ample.black"
            width={140}
            height={76}
            priority
            className={`h-8 sm:h-9 w-auto object-contain transition-[filter] duration-300 ${
              isDark ? "" : "invert"
            }`}
          />
        </a>
      </div>

      {/* Right group */}
      <div className="flex items-center gap-2.5 sm:gap-4 md:gap-5">
        <a
          href="https://www.ample.black"
          target="_blank"
          rel="noopener noreferrer"
          className={`hidden sm:inline-block transition-colors font-medium ${
            isDark
              ? "text-zinc-200 hover:text-white"
              : "text-zinc-700 hover:text-black"
          }`}
        >
          Ample.Black
        </a>

        {/* Dark / Light theme toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
          title={isDark ? "Switch to light theme" : "Switch to dark theme"}
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            isDark
              ? "text-zinc-300 hover:text-white hover:bg-white/10"
              : "text-zinc-700 hover:text-black hover:bg-black/5"
          }`}
        >
          {isDark ? (
            <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
              <circle cx="8" cy="8" r="3" stroke="currentColor" strokeWidth="1.4" />
              <path
                d="M8 1.5V3M8 13V14.5M1.5 8H3M13 8H14.5M3.4 3.4L4.45 4.45M11.55 11.55L12.6 12.6M12.6 3.4L11.55 4.45M4.45 11.55L3.4 12.6"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
              <path
                d="M13.5 9.8A5.5 5.5 0 0 1 6.2 2.5a5.5 5.5 0 1 0 7.3 7.3Z"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </button>

        {signedInEmployee ? (
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
            {tokenSecondsLeft !== undefined && tokenSecondsLeft !== null && (
              <span
                title="Access token expiry (auto-refreshes before expiry)"
                className={`text-[11px] sm:text-xs font-mono tabular-nums px-2.5 py-1.5 rounded-full whitespace-nowrap ${
                  refreshingToken
                    ? isDark
                      ? "bg-amber-500/15 text-amber-300"
                      : "bg-amber-500/15 text-amber-700"
                    : tokenSecondsLeft <= 30
                      ? isDark
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-amber-500/15 text-amber-700"
                      : isDark
                        ? "bg-white/10 text-zinc-300"
                        : "bg-black/5 text-zinc-700"
                }`}
              >
                {refreshingToken ? "Refreshing..." : formatCountdown(tokenSecondsLeft)}
              </span>
            )}
            <span
              className={`text-xs sm:text-[13px] font-medium truncate max-w-[120px] sm:max-w-[200px] px-3 py-1.5 rounded-full ${
                isDark
                  ? "bg-white/10 text-zinc-100"
                  : "bg-black/5 text-zinc-900"
              }`}
            >
              {signedInEmployee.name}
            </span>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className={`text-xs px-3 py-2 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                  isDark
                    ? "bg-white/10 text-zinc-300 hover:text-white hover:bg-white/15"
                    : "bg-black/5 text-zinc-700 hover:text-black hover:bg-black/10"
                }`}
              >
                Sign out
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className={`font-semibold text-xs sm:text-[13px] px-4 py-2 rounded-full transition-colors cursor-pointer ${
              isDark
                ? "bg-white text-black hover:bg-zinc-200"
                : "bg-black text-white hover:bg-zinc-800"
            }`}
          >
            Sign in
          </button>
        )}
      </div>
    </header>
  );
}
