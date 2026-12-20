"use client";

import React from "react";
import Image from "next/image";

interface TopNavProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenAuth: () => void;
}

export function TopNav({
  isDark,
  onToggleTheme,
  onOpenAuth,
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
      </div>
    </header>
  );
}
