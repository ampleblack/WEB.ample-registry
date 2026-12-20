"use client";

import React from "react";

interface IosSpinnerOverlayProps {
  open: boolean;
  isDark?: boolean;
}

const SPOKES = Array.from({ length: 12 }, (_, i) => i);

export function IosSpinnerOverlay({
  open,
  isDark = true,
}: IosSpinnerOverlayProps) {
  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 z-50 backdrop-blur-md flex items-center justify-center transition-opacity duration-200 ${
        isDark ? "bg-black/55" : "bg-white/55"
      }`}
      role="status"
      aria-live="polite"
      aria-label="Loading"
    >
      <div className="relative w-10 h-10">
        {SPOKES.map((index) => (
          <span
            key={index}
            className="ios-spinner-spoke absolute left-1/2 top-0 w-[3px] h-[26%] -ml-[1.5px] rounded-full"
            style={{
              backgroundColor: isDark ? "#ffffff" : "#000000",
              transform: `rotate(${index * 30}deg)`,
              transformOrigin: "50% 192%",
              animationDelay: `${-((11 - index) / 12).toFixed(4)}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
