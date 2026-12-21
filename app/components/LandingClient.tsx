"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { TopNav } from "./TopNav";
import { PrismI } from "./PrismI";
import { QrScannerModal } from "./QrScannerModal";
import { IosSpinnerOverlay } from "./IosSpinner";
import {
  getSystemSession,
  logoutSystemSession,
  manualSignIn,
  scanBadge,
  SystemApiError,
  type SystemAuthSession,
  verifyScannedId,
} from "../lib/systemAuth";

const PIN_LENGTH = 4;

export function LandingClient() {
  const router = useRouter();
  const [isDark, setIsDark] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [pinDigits, setPinDigits] = useState<string[]>(() =>
    Array(PIN_LENGTH).fill("")
  );
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSubmitting, setPinSubmitting] = useState(false);
  const [scanId, setScanId] = useState<string | null>(null);
  const [scannedEmployeeId, setScannedEmployeeId] = useState<string | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const [manualEmployeeId, setManualEmployeeId] = useState("");
  const [signedInSession, setSignedInSession] =
    useState<SystemAuthSession | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [postScanLoading, setPostScanLoading] = useState(false);
  const scannedPayloadRef = useRef<string | null>(null);
  const pinInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    const existing = getSystemSession();
    if (existing) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSignedInSession(existing);
    }
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem("ample-theme");
    if (saved === "light") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsDark(false);
    }
  }, []);

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      window.localStorage.setItem("ample-theme", next ? "dark" : "light");
      return next;
    });
  };

  useEffect(() => {
    if (!pinOpen) return;
    const focusTimer = window.setTimeout(() => {
      pinInputRefs.current[0]?.focus();
    }, 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPinOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [pinOpen]);

  useEffect(() => {
    if (!postScanLoading) return;
    const timer = setTimeout(() => {
      router.push("/options");
    }, 2200);
    return () => clearTimeout(timer);
  }, [postScanLoading, router]);

  const handleQrDetected = (value: string) => {
    scannedPayloadRef.current = value.trim();
  };

  const handleScannerClose = async () => {
    setAuthOpen(false);
    const qrPayload = scannedPayloadRef.current;
    if (!qrPayload) return;
    scannedPayloadRef.current = null;

    setPinDigits(Array(PIN_LENGTH).fill(""));
    setPinError(null);
    setManualMode(false);
    setScanId(null);
    setScannedEmployeeId(null);

    try {
      const res = await scanBadge(qrPayload);
      setScanId(res.scanId);
      setScannedEmployeeId(res.employeeId);
      setPinOpen(true);
    } catch (err) {
      const message =
        err instanceof SystemApiError
          ? err.message
          : "Unable to verify badge. Please try manual sign-in.";
      setManualMode(true);
      setPinError(message);
      setPinOpen(true);
    }
  };

  const handlePinChange = (index: number, rawValue: string) => {
    const numeric = rawValue.replace(/\D/g, "");
    setPinError(null);

    if (!numeric) {
      setPinDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    if (numeric.length > 1) {
      const chars = numeric.slice(0, PIN_LENGTH).split("");
      setPinDigits((prev) => {
        const next = [...prev];
        chars.forEach((ch, offset) => {
          if (index + offset < PIN_LENGTH) {
            next[index + offset] = ch;
          }
        });
        return next;
      });
      const focusIdx = Math.min(index + chars.length, PIN_LENGTH - 1);
      pinInputRefs.current[focusIdx]?.focus();
      return;
    }

    setPinDigits((prev) => {
      const next = [...prev];
      next[index] = numeric;
      return next;
    });

    if (index < PIN_LENGTH - 1) {
      pinInputRefs.current[index + 1]?.focus();
    }
  };

  const handlePinKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !pinDigits[index] && index > 0) {
      pinInputRefs.current[index - 1]?.focus();
    }
  };

  const handlePinPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, PIN_LENGTH);
    if (!pasted) return;

    const next = Array(PIN_LENGTH).fill("");
    pasted.split("").forEach((ch, i) => {
      next[i] = ch;
    });
    setPinDigits(next);
    setPinError(null);
    pinInputRefs.current[Math.min(pasted.length, PIN_LENGTH - 1)]?.focus();
  };

  const handlePinSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const pin = pinDigits.join("");
    if (pin.length < PIN_LENGTH) {
      setPinError("Please enter all 4 digits to continue.");
      const firstEmpty = pinDigits.findIndex((d) => !d);
      if (firstEmpty >= 0) pinInputRefs.current[firstEmpty]?.focus();
      return;
    }

    if (manualMode && !manualEmployeeId.trim()) {
      setPinError("Please enter your Employee ID.");
      return;
    }

    setPinError(null);
    setPinSubmitting(true);

    try {
      const session =
        manualMode || !scanId
          ? await manualSignIn(manualEmployeeId.trim(), pin)
          : await verifyScannedId(scanId, pin);
      setPinDigits(Array(PIN_LENGTH).fill(""));
      setScanId(null);
      setPinOpen(false);
      setSignedInSession(session);
    } catch (err) {
      if (err instanceof SystemApiError) {
        if (err.code === "SCAN_EXPIRED") {
          setScanId(null);
          setManualMode(true);
        }
        setPinError(err.message);
      } else {
        setPinError("Unable to reach the server. Please try again.");
      }
    } finally {
      setPinSubmitting(false);
    }
  };

  return (
    <div
      id="top"
      className={`relative min-h-dvh flex flex-col overflow-hidden transition-colors duration-300 ${
        isDark ? "bg-black text-white" : "bg-white text-black"
      }`}
    >
      {/* Subtle Background Watermark in empty space */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none fixed inset-x-0 bottom-[-4vw] flex justify-end pr-6 md:pr-12 z-0"
      >
        <span
          className={`font-display font-bold uppercase tracking-[-0.03em] text-[clamp(6rem,18vw,17rem)] leading-none transition-colors duration-300 ${
            isDark ? "text-white/[0.04]" : "text-black/[0.035]"
          }`}
        >
          AMPLE.BLACK
        </span>
      </div>

      {/* Top Navigation */}
      <TopNav
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onOpenAuth={() => setAuthOpen(true)}
        signedInEmployee={signedInSession?.employee ?? null}
        onSignOut={async () => {
          if (signingOut) return;
          setSigningOut(true);
          await logoutSystemSession();
          setSignedInSession(null);
          setSigningOut(false);
        }}
      />

      {/* Main Container */}
      <main className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-10 flex flex-col items-center justify-center">
        {/* Hero Section */}
        <section className="w-full -mt-8 sm:-mt-12 md:-mt-16 flex flex-col items-center justify-center text-center">
          <div className="select-none flex flex-col items-center">
            <h1
              className={`font-display font-bold uppercase tracking-[-0.02em] leading-[0.86] transition-colors duration-300 ${
                isDark ? "text-white" : "text-black"
              }`}
            >
              {/* Line 1: AMPLE */}
              <span className="block text-[clamp(2.85rem,11.5vw,10.5rem)] animate-title-line-1">
                AMPLE
              </span>

              {/* Line 2: REG [PrismI] STRY */}
              <span className="flex items-center justify-center flex-nowrap text-[clamp(2.85rem,11.5vw,10.5rem)] mt-[0.04em] animate-title-line-2">
                <span>REG</span>
                <PrismI className="mx-[0.04em] h-[0.78em] w-[1.15em] shrink-0" />
                <span>STRY</span>
              </span>
            </h1>

            {signedInSession ? (
              <div className="mt-8 animate-title-line-2 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setPostScanLoading(true);
                    router.push("/options");
                  }}
                  className={`inline-flex items-center gap-2.5 rounded-full px-7 py-3.5 text-sm font-semibold transition-colors cursor-pointer ${
                    isDark
                      ? "bg-white text-black hover:bg-zinc-200"
                      : "bg-black text-white hover:bg-zinc-800"
                  }`}
                >
                  <span>Go to Options &rarr;</span>
                </button>
              </div>
            ) : (
              <div className="mt-8 animate-title-line-2 flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className={`inline-flex items-center gap-2.5 rounded-full px-7 py-3.5 text-sm font-semibold transition-colors cursor-pointer ${
                    isDark
                      ? "bg-white text-black hover:bg-zinc-200"
                      : "bg-black text-white hover:bg-zinc-800"
                  }`}
                >
                  <span>Sign in</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScanId(null);
                    setScannedEmployeeId(null);
                    setManualMode(true);
                    setPinDigits(Array(PIN_LENGTH).fill(""));
                    setPinError(null);
                    setPinOpen(true);
                  }}
                  className={`text-xs underline underline-offset-4 transition-colors cursor-pointer ${
                    isDark
                      ? "text-zinc-400 hover:text-white"
                      : "text-zinc-500 hover:text-black"
                  }`}
                >
                  Manual sign-in with Employee ID
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Borderless Realtime QR Code Scanner */}
      <QrScannerModal
        open={authOpen}
        onDetected={handleQrDetected}
        onClose={handleScannerClose}
      />

      {/* 4-Digit PIN Verification Modal (after QR scan) */}
      {pinOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pin-modal-title"
          onClick={() => setPinOpen(false)}
        >
          <div
            className={`w-full max-w-sm max-h-[90dvh] overflow-y-auto p-6 sm:p-7 shadow-2xl ${
              isDark ? "bg-zinc-900 text-white" : "bg-white text-black"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] uppercase tracking-[0.14em] text-zinc-500">
                {manualMode
                  ? "Manual Sign-in"
                  : scannedEmployeeId
                    ? `QR Verified · ${scannedEmployeeId}`
                    : "QR Verified · Security PIN"}
              </span>
              <button
                type="button"
                onClick={() => setPinOpen(false)}
                className={`text-xs px-2.5 py-1 cursor-pointer ${
                  isDark
                    ? "bg-black text-zinc-400 hover:text-white"
                    : "bg-zinc-100 text-zinc-500 hover:text-black"
                }`}
              >
                ESC
              </button>
            </div>

            <h2
              id="pin-modal-title"
              className="mt-4 text-xl font-medium tracking-tight"
            >
              {manualMode ? "Sign in with Employee ID" : "Enter 4-digit PIN"}
            </h2>
            <p
              className={`mt-1.5 text-xs leading-relaxed ${
                isDark ? "text-zinc-400" : "text-zinc-500"
              }`}
            >
              Enter your 4-digit security PIN code to load your registry
              workspace.
            </p>

            <form onSubmit={handlePinSubmit} className="mt-5">
              {manualMode && (
                <div className="mb-4">
                  <label
                    htmlFor="manual-employee-id"
                    className={`block text-[11px] uppercase tracking-wider mb-1.5 ${
                      isDark ? "text-zinc-400" : "text-zinc-600"
                    }`}
                  >
                    Employee ID
                  </label>
                  <input
                    id="manual-employee-id"
                    type="text"
                    value={manualEmployeeId}
                    onChange={(e) => {
                      setManualEmployeeId(e.target.value);
                      setPinError(null);
                    }}
                    placeholder="AB-27-00001-A"
                    autoComplete="username"
                    className={`h-11 w-full rounded-none px-3 text-sm font-medium focus:outline-none transition-colors ${
                      isDark
                        ? "bg-black text-white placeholder:text-zinc-600 focus:ring-1 focus:ring-white"
                        : "bg-zinc-100 text-black placeholder:text-zinc-400 focus:ring-1 focus:ring-black"
                    }`}
                  />
                </div>
              )}
              <div
                className="grid grid-cols-4 gap-2.5"
                role="group"
                aria-label="4-digit PIN code"
              >
                {pinDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      pinInputRefs.current[idx] = el;
                    }}
                    type="password"
                    inputMode="numeric"
                    maxLength={PIN_LENGTH}
                    value={digit}
                    aria-label={`PIN digit ${idx + 1}`}
                    onChange={(e) => handlePinChange(idx, e.target.value)}
                    onKeyDown={(e) => handlePinKeyDown(idx, e)}
                    onPaste={handlePinPaste}
                    className={`h-14 w-full rounded-none text-center text-xl font-semibold tabular-nums focus:outline-none transition-colors ${
                      isDark
                        ? "bg-black text-white focus:ring-1 focus:ring-white"
                        : "bg-zinc-100 text-black focus:ring-1 focus:ring-black"
                    }`}
                  />
                ))}
              </div>

              {pinError && (
                <p className="mt-3 text-xs text-red-400">{pinError}</p>
              )}

              <button
                type="submit"
                disabled={pinSubmitting}
                className={`mt-6 w-full py-3 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-50 ${
                  isDark
                    ? "bg-white text-black hover:bg-zinc-200"
                    : "bg-black text-white hover:bg-zinc-800"
                }`}
              >
                {pinSubmitting ? "Verifying..." : "Verify PIN & Continue →"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Centered iOS Loading Animation with Background Blur */}
      <IosSpinnerOverlay open={postScanLoading} isDark={isDark} />
    </div>
  );
}
