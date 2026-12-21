"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { TopNav } from "./TopNav";
import { QrScannerModal } from "./QrScannerModal";
import { OnboardingModal } from "./OnboardingModal";
import {
  getAccessTokenRemainingSeconds,
  getSystemSession,
  logoutSystemSession,
  refreshSystemSession,
  SystemApiError,
  systemFetch,
  type SystemAuthSession,
} from "../lib/systemAuth";

interface OptionCard {
  id: string;
  code: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}

interface OptionSection {
  number: string;
  title: string;
  cards: OptionCard[];
}

const SECTIONS: OptionSection[] = [
  {
    number: "01",
    title: "Seller Actions",
    cards: [
      {
        id: "create-asr",
        code: "001",
        title: "Create ASR",
        description: "Register a new seller record in the registry.",
        icon: (
          <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
            <path
              d="M8 3.5V12.5M3.5 8H12.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        ),
      },
      {
        id: "map-asr",
        code: "002",
        title: "Map ASR",
        description: "Capture store photos and map manual coordinates.",
        icon: (
          <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
            <circle
              cx="4"
              cy="4"
              r="1.75"
              stroke="currentColor"
              strokeWidth="1.3"
            />
            <circle
              cx="12"
              cy="12"
              r="1.75"
              stroke="currentColor"
              strokeWidth="1.3"
            />
            <path
              d="M5.75 4H9.5C10.88 4 12 5.12 12 6.5V10.25"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
          </svg>
        ),
      },
      {
        id: "onboarding",
        code: "003",
        title: "Digital Onboarding",
        description: "Start and manage seller onboarding applications.",
        icon: (
          <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
            <circle
              cx="6.5"
              cy="5.5"
              r="2.5"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path
              d="M2.5 13C2.5 10.8 4.3 9.2 6.5 9.2C8.7 9.2 10.5 10.8 10.5 13"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M12.5 5.5V9.5M10.5 7.5H14.5"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        ),
      },
      {
        id: "find-asr",
        code: "004",
        title: "Find ASR",
        description: "Search active seller records by ID or domain.",
        icon: (
          <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
            <circle
              cx="7"
              cy="7"
              r="4.25"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path
              d="M10.2 10.2L13 13"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        ),
      },
      {
        id: "find-location",
        code: "005",
        title: "Find Location",
        description: "Locate sellers by locality, market, or address.",
        icon: (
          <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
            <path
              d="M8 14S12.5 9.8 12.5 6.5A4.5 4.5 0 1 0 3.5 6.5C3.5 9.8 8 14 8 14Z"
              stroke="currentColor"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            <circle
              cx="8"
              cy="6.5"
              r="1.5"
              stroke="currentColor"
              strokeWidth="1.3"
            />
          </svg>
        ),
      },
      {
        id: "logs",
        code: "006",
        title: "Logs",
        description: "Inspect real-time audit trail and activity.",
        icon: (
          <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
            <path
              d="M3 4.5H13M3 8H10.5M3 11.5H8"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        ),
      },
    ],
  },
  {
    number: "02",
    title: "Merchant Management",
    cards: [
      {
        id: "active-merchants",
        code: "007",
        title: "Active Merchants",
        description:
          "View active merchants, seller profiles, onboarding data, categories, and products.",
        icon: (
          <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
            <rect
              x="2.5"
              y="3"
              width="11"
              height="10"
              rx="1.5"
              stroke="currentColor"
              strokeWidth="1.35"
            />
            <path
              d="M5.5 7H10.5M5.5 9.8H8.5"
              stroke="currentColor"
              strokeWidth="1.35"
              strokeLinecap="round"
            />
          </svg>
        ),
      },
      {
        id: "pending-approvals",
        code: "008",
        title: "Approval Pending",
        description:
          "Separate queue for pending initiations, onboarding verification, and approvals.",
        icon: (
          <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
            <circle
              cx="8"
              cy="8"
              r="5.25"
              stroke="currentColor"
              strokeWidth="1.35"
            />
            <path
              d="M8 5V8.2L10.2 9.6"
              stroke="currentColor"
              strokeWidth="1.35"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ),
      },
      {
        id: "merchant-catalog",
        code: "009",
        title: "Categories & Products",
        description:
          "Inspect all merchant product categories, SKUs, pricing, and stock status.",
        icon: (
          <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
            <rect
              x="2.5"
              y="2.5"
              width="4.5"
              height="4.5"
              rx="1"
              stroke="currentColor"
              strokeWidth="1.3"
            />
            <rect
              x="9"
              y="2.5"
              width="4.5"
              height="4.5"
              rx="1"
              stroke="currentColor"
              strokeWidth="1.3"
            />
            <rect
              x="2.5"
              y="9"
              width="4.5"
              height="4.5"
              rx="1"
              stroke="currentColor"
              strokeWidth="1.3"
            />
            <rect
              x="9"
              y="9"
              width="4.5"
              height="4.5"
              rx="1"
              stroke="currentColor"
              strokeWidth="1.3"
            />
          </svg>
        ),
      },
      {
        id: "category-mapping",
        code: "010",
        title: "Category Mapping",
        description:
          "Map seller product categories to central Ample marketplace categories.",
        icon: (
          <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
            <rect
              x="2"
              y="3"
              width="4.5"
              height="3.5"
              rx="1"
              stroke="currentColor"
              strokeWidth="1.3"
            />
            <rect
              x="9.5"
              y="3"
              width="4.5"
              height="3.5"
              rx="1"
              stroke="currentColor"
              strokeWidth="1.3"
            />
            <rect
              x="9.5"
              y="9.5"
              width="4.5"
              height="3.5"
              rx="1"
              stroke="currentColor"
              strokeWidth="1.3"
            />
            <path
              d="M6.5 4.75H9.5M6.5 4.75C8 4.75 8 11.25 9.5 11.25"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
          </svg>
        ),
      },
    ],
  },
];

export function OptionsClient() {
  const router = useRouter();
  const [isDark, setIsDark] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [selected, setSelected] = useState<{
    section: string;
    card: OptionCard;
  } | null>(null);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [locationAsrInput, setLocationAsrInput] = useState("");
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locationNotMappedAsr, setLocationNotMappedAsr] = useState<string | null>(
    null
  );
  const [locationChecking, setLocationChecking] = useState(false);
  const [recentAsrIds, setRecentAsrIds] = useState<string[]>([]);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [session, setSession] = useState<SystemAuthSession | null>(null);
  const [tokenSecondsLeft, setTokenSecondsLeft] = useState<number | null>(null);
  const [refreshingToken, setRefreshingToken] = useState(false);
  const refreshingRef = useRef(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("ample-theme");
    if (saved === "light") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsDark(false);
    }

    const current = getSystemSession();
    if (!current) {
      router.replace("/");
      return;
    }
    setSession(current);
    setTokenSecondsLeft(getAccessTokenRemainingSeconds(current));
    void systemFetch<{ items: string[] }>("/asrs/recent?limit=5")
      .then((res) => setRecentAsrIds(res.items))
      .catch(() => {});
  }, [router]);

  useEffect(() => {
    if (!session) return;

    const tick = async () => {
      const latest = getSystemSession();
      if (!latest) {
        setSession(null);
        setTokenSecondsLeft(null);
        router.replace("/");
        return;
      }

      const remaining = getAccessTokenRemainingSeconds(latest);
      setTokenSecondsLeft(remaining);

      if (remaining !== null && remaining <= 15 && !refreshingRef.current) {
        refreshingRef.current = true;
        setRefreshingToken(true);
        try {
          const refreshed = await refreshSystemSession();
          if (refreshed) {
            setSession(refreshed);
            setTokenSecondsLeft(getAccessTokenRemainingSeconds(refreshed));
          } else {
            setSession(null);
            setTokenSecondsLeft(null);
            router.push("/");
          }
        } finally {
          refreshingRef.current = false;
          setRefreshingToken(false);
        }
      }
    };

    const interval = window.setInterval(() => {
      void tick();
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

  if (!session) return null;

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
        refreshingToken={refreshingToken}
        onSignOut={async () => {
          await logoutSystemSession();
          setSession(null);
          setTokenSecondsLeft(null);
          router.push("/");
        }}
      />

      <main className="flex-1 w-full px-4 sm:px-6 md:px-10 pt-6 sm:pt-8 pb-16 sm:pb-20 space-y-10 sm:space-y-12">
        {SECTIONS.map((section) => (
          <section key={section.number} className="w-full">
            <div className="flex items-baseline justify-between mb-5">
              <h1 className="text-lg font-medium tracking-tight">
                {section.title}
              </h1>
              <span
                className={`text-[11px] font-medium tracking-widest uppercase ${
                  isDark ? "text-zinc-500" : "text-zinc-400"
                }`}
              >
                {section.number}
              </span>
            </div>

            {/* Full-Width Borderless Card Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
              {section.cards.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    if (card.id === "create-asr") {
                      router.push("/options/create_asr");
                      return;
                    }
                    if (card.id === "find-asr") {
                      router.push("/options/find_asr");
                      return;
                    }
                    if (card.id === "find-location") {
                      setLocationAsrInput("");
                      setLocationError(null);
                      setLocationNotMappedAsr(null);
                      setLocationModalOpen(true);
                      return;
                    }
                    if (card.id === "logs") {
                      router.push("/options/logs");
                      return;
                    }
                    if (card.id === "onboarding") {
                      setOnboardingOpen(true);
                      return;
                    }
                    if (card.id === "map-asr") {
                      router.push("/options/map_asr");
                      return;
                    }
                    if (card.id === "active-merchants") {
                      router.push("/options/merchants");
                      return;
                    }
                    if (card.id === "pending-approvals") {
                      router.push("/options/merchants/pending");
                      return;
                    }
                    if (card.id === "merchant-catalog") {
                      router.push("/options/merchants/catalog");
                      return;
                    }
                    if (card.id === "category-mapping") {
                      router.push("/options/merchants/categories");
                      return;
                    }
                    setSelected({ section: section.title, card });
                  }}
                  className={`group text-left rounded-[18px] p-5 flex flex-col justify-between min-h-[156px] transition-all duration-200 cursor-pointer hover:-translate-y-0.5 ${
                    isDark
                      ? "bg-zinc-900/80 hover:bg-zinc-800/90"
                      : "bg-zinc-100 hover:bg-zinc-200/80"
                  }`}
                >
                  {/* Top Row: Code + Icon Badge */}
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[11px] font-medium tracking-wider ${
                        isDark ? "text-zinc-500" : "text-zinc-400"
                      }`}
                    >
                      {card.code}
                    </span>
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                        isDark
                          ? "bg-white/[0.08] text-zinc-200 group-hover:bg-white group-hover:text-black"
                          : "bg-white text-black group-hover:bg-black group-hover:text-white"
                      }`}
                    >
                      {card.icon}
                    </div>
                  </div>

                  {/* Title + Description */}
                  <div className="mt-5">
                    <h2 className="text-[18px] font-medium tracking-tight leading-snug">
                      {card.title}
                    </h2>
                    <div className="mt-2.5 flex items-end justify-between gap-2">
                      <p
                        className={`text-[12px] leading-[1.45] ${
                          isDark ? "text-zinc-400" : "text-zinc-500"
                        }`}
                      >
                        {card.description}
                      </p>
                      <span
                        className={`text-xs shrink-0 transition-transform group-hover:translate-x-0.5 ${
                          isDark ? "text-zinc-500" : "text-zinc-400"
                        }`}
                      >
                        →
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ))}
      </main>

      {/* Quick Action Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className={`w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl p-5 sm:p-6 shadow-2xl ${
              isDark ? "bg-zinc-900 text-white" : "bg-white text-black"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <span
                className={`text-[11px] uppercase tracking-[0.14em] ${
                  isDark ? "text-zinc-400" : "text-zinc-500"
                }`}
              >
                {selected.section} · {selected.card.code}
              </span>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className={`text-xs px-2 py-1 rounded cursor-pointer ${
                  isDark
                    ? "text-zinc-400 hover:text-white bg-white/5"
                    : "text-zinc-500 hover:text-black bg-black/5"
                }`}
              >
                ESC
              </button>
            </div>
            <h3 className="text-lg font-medium tracking-tight">
              {selected.card.title}
            </h3>
            <p
              className={`mt-1.5 text-sm leading-relaxed ${
                isDark ? "text-zinc-400" : "text-zinc-500"
              }`}
            >
              {selected.card.description}
            </p>
          </div>
        </div>
      )}

      {/* Find Location by ASR ID Modal */}
      {locationModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLocationModalOpen(false)}
        >
          <div
            className={`w-full max-w-sm max-h-[90dvh] overflow-y-auto p-5 sm:p-6 shadow-2xl ${
              isDark ? "bg-zinc-900 text-white" : "bg-white text-black"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <span
                className={`text-[11px] uppercase tracking-[0.14em] ${
                  isDark ? "text-zinc-400" : "text-zinc-500"
                }`}
              >
                Find Location · ASR ID
              </span>
              <button
                type="button"
                onClick={() => setLocationModalOpen(false)}
                className={`text-xs px-2 py-1 cursor-pointer ${
                  isDark
                    ? "text-zinc-400 hover:text-white bg-black"
                    : "text-zinc-500 hover:text-black bg-zinc-100"
                }`}
              >
                ESC
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const clean = locationAsrInput.replace(/\s+/g, "");
                if (!/^\d{5}$/.test(clean)) {
                  setLocationError("Enter five numeric digits (10000–99999).");
                  setLocationNotMappedAsr(null);
                  return;
                }
                setLocationError(null);
                setLocationNotMappedAsr(null);
                setLocationChecking(true);
                try {
                  await systemFetch(`/asrs/${clean}/location`);
                  setLocationModalOpen(false);
                  router.push(`/options/geo/coordinates?id=${clean}`);
                } catch (err) {
                  if (err instanceof SystemApiError) {
                    if (err.code === "LOCATION_NOT_MAPPED") {
                      setLocationNotMappedAsr(clean);
                    }
                    setLocationError(err.message);
                  } else {
                    setLocationError("Unable to look up ASR location.");
                  }
                } finally {
                  setLocationChecking(false);
                }
              }}
              className="space-y-3"
            >
              <input
                type="text"
                autoFocus
                value={locationAsrInput}
                onChange={(e) => {
                  setLocationAsrInput(e.target.value);
                  if (locationError) setLocationError(null);
                  if (locationNotMappedAsr) setLocationNotMappedAsr(null);
                }}
                placeholder="Enter 5-digit ASR ID (e.g. 61842)"
                className={`w-full rounded-none px-3.5 py-2.5 text-sm tabular-nums tracking-wider focus:outline-none ${
                  isDark
                    ? "bg-black text-white placeholder:text-zinc-600"
                    : "bg-zinc-100 text-black placeholder:text-zinc-400"
                }`}
              />

              {/* Quick recent IDs */}
              {recentAsrIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {recentAsrIds.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setLocationAsrInput(id);
                        setLocationError(null);
                        setLocationNotMappedAsr(null);
                      }}
                      className={`px-2 py-1 text-[11px] tabular-nums tracking-wider cursor-pointer ${
                        isDark
                          ? "bg-black text-zinc-400 hover:text-white"
                          : "bg-zinc-100 text-zinc-600 hover:text-black"
                      }`}
                    >
                      {id}
                    </button>
                  ))}
                </div>
              )}

              {locationError && (
                <div className="space-y-2">
                  <p className="text-xs text-red-400">{locationError}</p>
                  {locationNotMappedAsr && (
                    <button
                      type="button"
                      onClick={() => {
                        setLocationModalOpen(false);
                        router.push(`/options/map_asr?id=${locationNotMappedAsr}`);
                      }}
                      className={`text-xs underline underline-offset-4 cursor-pointer ${
                        isDark ? "text-white" : "text-black"
                      }`}
                    >
                      Map ASR {locationNotMappedAsr} &rarr;
                    </button>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={locationChecking}
                className={`w-full py-2.5 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-50 ${
                  isDark
                    ? "bg-white text-black hover:bg-zinc-200"
                    : "bg-black text-white hover:bg-zinc-800"
                }`}
              >
                {locationChecking ? "Checking..." : "Open Coordinates"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Borderless Realtime QR Code Scanner */}
      <QrScannerModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
      />

      {/* 3-Step Onboarding Verification Modal */}
      <OnboardingModal
        open={onboardingOpen}
        isDark={isDark}
        onClose={() => setOnboardingOpen(false)}
      />
    </div>
  );
}
