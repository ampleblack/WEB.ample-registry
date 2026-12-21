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

interface FormState {
  shopName: string;
  locality: string;
  address: string;
  mainProducts: string;
  primaryMobile: string;
  secondaryMobile: string;
  email: string;
  interviewedName: string;
  role: string;
}

const INITIAL_FORM: FormState = {
  shopName: "",
  locality: "",
  address: "",
  mainProducts: "",
  primaryMobile: "",
  secondaryMobile: "",
  email: "",
  interviewedName: "",
  role: "",
};

interface GeneratedAsr {
  asrId: string;
  generationId: string;
  state: "generated";
  expiresAt: string;
}

interface LockedAsr {
  asrId: string;
  lockId: string;
  state: "locked";
  lockedBy: string;
  lockedAt: string;
}

interface CreatedAsrResult {
  asrId: string;
  storeName: string;
  sellerId: string;
  state: string;
  registryStatus: string;
  invitationVerified: boolean;
  businessStatus: string;
  registeredAt: string;
  createdBy: string;
}

function playSuccessChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.4, now);
    masterGain.connect(ctx.destination);

    const notes = [
      { freq: 783.99, start: 0, duration: 0.14, gain: 0.42 },
      { freq: 1046.5, start: 0.09, duration: 0.42, gain: 0.48 },
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const envGain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      envGain.gain.setValueAtTime(0.0001, now + note.start);
      envGain.gain.exponentialRampToValueAtTime(
        note.gain,
        now + note.start + 0.015
      );
      envGain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + note.start + note.duration
      );

      osc.connect(envGain);
      envGain.connect(masterGain);

      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration + 0.02);
    }

    setTimeout(() => {
      try {
        if (ctx.state === "running") {
          void ctx.close().catch(() => {});
        }
      } catch {
        // Ignore AudioContext close errors
      }
    }, 800);
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}

export function CreateAsrClient() {
  const router = useRouter();
  const [isDark, setIsDark] = useState(true);
  const [session, setSession] = useState<SystemAuthSession | null>(null);
  const [tokenSecondsLeft, setTokenSecondsLeft] = useState<number | null>(null);

  const [asrId, setAsrId] = useState<string>("");
  const [generationId, setGenerationId] = useState<string | null>(null);
  const [lockId, setLockId] = useState<string | null>(null);
  const [idLocked, setIdLocked] = useState(false);
  const [savedLocks, setSavedLocks] = useState<LockedAsr[]>([]);

  const [asrBusy, setAsrBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [createdResult, setCreatedResult] = useState<CreatedAsrResult | null>(
    null
  );

  const generateNewCandidate = useCallback(async () => {
    setAsrBusy(true);
    setErrorMsg(null);
    try {
      const data = await systemFetch<GeneratedAsr>("/asr-codes/generate", {
        method: "POST",
      });
      setAsrId(data.asrId);
      setGenerationId(data.generationId);
      setLockId(null);
      setIdLocked(false);
    } catch (err) {
      setErrorMsg(
        err instanceof SystemApiError
          ? err.message
          : "Failed to generate ASR code."
      );
    } finally {
      setAsrBusy(false);
    }
  }, []);

  const loadLocks = useCallback(async () => {
    try {
      const data = await systemFetch<{ items: LockedAsr[] }>("/asr-codes/locks");
      setSavedLocks(data.items);
    } catch {
      // Ignore lock recovery failure on initial load
    }
  }, []);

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
    void loadLocks();
    void generateNewCandidate();
  }, [router, loadLocks, generateNewCandidate]);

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

  const updateField = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errorMsg) setErrorMsg(null);
  };

  const handleLockToggle = async () => {
    if (!asrId || asrBusy) return;
    setAsrBusy(true);
    setErrorMsg(null);

    try {
      if (!idLocked) {
        if (!generationId) {
          throw new Error("Generate an ASR preview first.");
        }
        const locked = await systemFetch<LockedAsr>(
          `/asr-codes/${asrId}/lock`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ generationId }),
          }
        );
        setLockId(locked.lockId);
        setIdLocked(true);
        void loadLocks();
      } else {
        if (!lockId) return;
        await systemFetch<{ asrId: string; state: string }>(
          `/asr-codes/${asrId}/unlock`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ lockId }),
          }
        );
        setLockId(null);
        setIdLocked(false);
        void loadLocks();
        await generateNewCandidate();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof SystemApiError || err instanceof Error
          ? err.message
          : "Unable to update ASR lock."
      );
    } finally {
      setAsrBusy(false);
    }
  };

  const handleRestoreLock = (item: LockedAsr) => {
    setAsrId(item.asrId);
    setLockId(item.lockId);
    setGenerationId(null);
    setIdLocked(true);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    const mainProducts = form.mainProducts
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);

    if (mainProducts.length === 0) {
      setErrorMsg("Enter at least one main product.");
      return;
    }

    setSubmitting(true);
    try {
      let activeLockId = lockId;
      if (!idLocked || !activeLockId) {
        if (!asrId || !generationId) {
          throw new Error("Generate and lock an ASR ID first.");
        }
        const locked = await systemFetch<LockedAsr>(
          `/asr-codes/${asrId}/lock`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ generationId }),
          }
        );
        activeLockId = locked.lockId;
        setLockId(activeLockId);
        setIdLocked(true);
      }

      const cleanPrimary = form.primaryMobile.replace(/\s+/g, "");
      const cleanSecondary = form.secondaryMobile.replace(/\s+/g, "");

      const created = await systemFetch<CreatedAsrResult>("/asrs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asrId,
          lockId: activeLockId,
          shop: {
            name: form.shopName.trim(),
            locality: form.locality.trim(),
            address: form.address.trim(),
            mainProducts,
          },
          contact: {
            primaryMobile: cleanPrimary,
            secondaryMobile: cleanSecondary || null,
            primaryEmail: form.email.trim(),
            interviewedPerson: {
              name: form.interviewedName.trim(),
              role: form.role.trim(),
            },
          },
        }),
      });

      playSuccessChime();
      setCreatedResult(created);
      setLockId(null);
      setGenerationId(null);
      setIdLocked(false);
      void loadLocks();
    } catch (err) {
      setErrorMsg(
        err instanceof SystemApiError || err instanceof Error
          ? err.message
          : "Failed to create ASR."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setForm(INITIAL_FORM);
    setCreatedResult(null);
    setErrorMsg(null);
    void generateNewCandidate();
  };

  const inputClass = `w-full rounded-none px-3.5 py-2.5 text-sm focus:outline-none transition-colors ${
    isDark
      ? "bg-zinc-900 text-white placeholder:text-zinc-600 focus:bg-zinc-800"
      : "bg-zinc-100 text-black placeholder:text-zinc-400 focus:bg-zinc-200/80"
  }`;

  const labelClass = `block text-xs font-medium tracking-wide mb-1.5 ${
    isDark ? "text-zinc-400" : "text-zinc-600"
  }`;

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

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 md:px-10 pt-6 sm:pt-8 pb-16 sm:pb-20">
        {/* Top Bar */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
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
            <h1 className="text-2xl font-medium tracking-tight">Create ASR</h1>
          </div>

          {/* 5-Digit ASR ID Container */}
          <div
            className={`rounded-none pl-4 pr-2 py-2 flex items-center justify-between sm:justify-start gap-4 w-full sm:w-auto ${
              isDark ? "bg-zinc-900" : "bg-zinc-100"
            }`}
          >
            <div>
              <span className="block text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                {idLocked ? "ASR ID · Locked" : "ASR ID · Preview"}
              </span>
              <span className="text-lg font-medium tabular-nums tracking-[0.16em]">
                {asrId || "—————"}
              </span>
            </div>

            <div className="flex items-center gap-1">
              {!idLocked && (
                <button
                  type="button"
                  disabled={asrBusy}
                  onClick={() => void generateNewCandidate()}
                  aria-label="Regenerate ASR ID"
                  title="Regenerate ASR ID"
                  className={`rounded-none w-8 h-8 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 ${
                    isDark
                      ? "text-zinc-400 hover:text-white hover:bg-black"
                      : "text-zinc-500 hover:text-black hover:bg-white"
                  }`}
                >
                  <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5">
                    <path
                      d="M13 8A5 5 0 1 1 11.5 4.46M13 2.5V5.5H10"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              )}

              <button
                type="button"
                disabled={asrBusy || !asrId}
                onClick={() => void handleLockToggle()}
                aria-label={idLocked ? "Unlock ASR ID" : "Lock ASR ID"}
                title={idLocked ? "Unlock ASR ID" : "Lock ASR ID"}
                className={`rounded-none w-8 h-8 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 ${
                  idLocked
                    ? isDark
                      ? "bg-white text-black"
                      : "bg-black text-white"
                    : isDark
                      ? "text-zinc-400 hover:text-white hover:bg-black"
                      : "text-zinc-500 hover:text-black hover:bg-white"
                }`}
              >
                {idLocked ? (
                  <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5">
                    <rect
                      x="3"
                      y="7"
                      width="10"
                      height="7"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M5.5 7V5C5.5 3.62 6.62 2.5 8 2.5C9.38 2.5 10.5 3.62 10.5 5V7"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                  </svg>
                ) : (
                  <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5">
                    <rect
                      x="3"
                      y="7"
                      width="10"
                      height="7"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M5.5 7V5C5.5 3.62 6.62 2.5 8 2.5C9.15 2.5 10.12 3.28 10.41 4.35"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Saved Locks Recovery */}
        {!createdResult && savedLocks.length > 0 && (
          <div
            className={`mb-6 px-4 py-3 flex flex-wrap items-center gap-2 text-xs ${
              isDark ? "bg-zinc-900/70 text-zinc-300" : "bg-zinc-100 text-zinc-700"
            }`}
          >
            <span className="uppercase tracking-wider text-[10px] text-zinc-500 mr-1">
              Your locks:
            </span>
            {savedLocks.map((item) => (
              <button
                key={item.lockId}
                type="button"
                onClick={() => handleRestoreLock(item)}
                className={`px-2.5 py-1 font-mono tabular-nums transition-colors cursor-pointer ${
                  asrId === item.asrId && idLocked
                    ? isDark
                      ? "bg-white text-black"
                      : "bg-black text-white"
                    : isDark
                      ? "bg-black text-zinc-300 hover:text-white"
                      : "bg-white text-zinc-700 hover:text-black"
                }`}
              >
                {item.asrId}
              </button>
            ))}
          </div>
        )}

        {errorMsg && (
          <div className="mb-6 px-4 py-3 bg-red-500/10 text-red-400 text-xs">
            {errorMsg}
          </div>
        )}

        {createdResult ? (
          <div
            className={`rounded-none py-14 px-6 flex flex-col items-center justify-center text-center ${
              isDark ? "bg-zinc-900" : "bg-zinc-100"
            }`}
          >
            <div
              className={`animate-success-ring w-16 h-16 flex items-center justify-center mb-6 ${
                isDark ? "bg-white text-black" : "bg-black text-white"
              }`}
            >
              <svg viewBox="0 0 32 32" fill="none" className="w-8 h-8">
                <path
                  d="M7 16.5L13 22.5L25 10.5"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  className="animate-success-tick"
                />
              </svg>
            </div>

            <span className="text-[10px] uppercase tracking-[0.2em] mb-2 text-zinc-500">
              ASR Created · {createdResult.sellerId}
            </span>

            <p className="text-3xl sm:text-4xl font-medium tabular-nums tracking-[0.16em]">
              {createdResult.asrId}
            </p>
            <p
              className={`mt-2 text-sm ${
                isDark ? "text-zinc-400" : "text-zinc-600"
              }`}
            >
              {createdResult.storeName} · {createdResult.businessStatus}
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mt-8 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleReset}
                className={`rounded-none px-5 py-2.5 text-xs font-medium uppercase tracking-wider transition-colors cursor-pointer text-center ${
                  isDark
                    ? "bg-white text-black hover:bg-zinc-200"
                    : "bg-black text-white hover:bg-zinc-800"
                }`}
              >
                Create Another
              </button>
              <Link
                href="/options"
                className={`rounded-none px-5 py-2.5 text-xs font-medium uppercase tracking-wider transition-colors text-center ${
                  isDark
                    ? "bg-black text-zinc-300 hover:text-white"
                    : "bg-white text-zinc-700 hover:text-black"
                }`}
              >
                Done
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-10">
            {/* Section 1: Shop details */}
            <section className="space-y-5">
              <div className="flex items-baseline justify-between pb-1">
                <h2 className="text-sm font-medium uppercase tracking-wider">
                  1. Shop details
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="shopName" className={labelClass}>
                    Shop or establishment name
                  </label>
                  <input
                    id="shopName"
                    type="text"
                    required
                    value={form.shopName}
                    onChange={(e) => updateField("shopName", e.target.value)}
                    placeholder="e.g. Urban Sole Studio"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="locality" className={labelClass}>
                    Shop locality or market
                  </label>
                  <input
                    id="locality"
                    type="text"
                    required
                    value={form.locality}
                    onChange={(e) => updateField("locality", e.target.value)}
                    placeholder="e.g. Linking Road, Bandra"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="address" className={labelClass}>
                  Business address
                </label>
                <textarea
                  id="address"
                  required
                  rows={2}
                  value={form.address}
                  onChange={(e) => updateField("address", e.target.value)}
                  placeholder="Full street address, floor, landmark"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="mainProducts" className={labelClass}>
                  Main products sold
                </label>
                <input
                  id="mainProducts"
                  type="text"
                  required
                  value={form.mainProducts}
                  onChange={(e) => updateField("mainProducts", e.target.value)}
                  placeholder="e.g. Sneakers, Leather loafers, Shoe care kits"
                  className={inputClass}
                />
              </div>
            </section>

            {/* Section 2: Merchant contact */}
            <section className="space-y-5">
              <div className="flex items-baseline justify-between pb-1">
                <h2 className="text-sm font-medium uppercase tracking-wider">
                  2. Merchant contact
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="primaryMobile" className={labelClass}>
                    Primary business mobile number
                  </label>
                  <input
                    id="primaryMobile"
                    type="tel"
                    required
                    value={form.primaryMobile}
                    onChange={(e) =>
                      updateField("primaryMobile", e.target.value)
                    }
                    placeholder="+919820455190"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="secondaryMobile" className={labelClass}>
                    Secondary business mobile number
                  </label>
                  <input
                    id="secondaryMobile"
                    type="tel"
                    value={form.secondaryMobile}
                    onChange={(e) =>
                      updateField("secondaryMobile", e.target.value)
                    }
                    placeholder="Optional"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="email" className={labelClass}>
                  Primary business email address
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="store@urbansole.in"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="interviewedName" className={labelClass}>
                    Name of person interviewed
                  </label>
                  <input
                    id="interviewedName"
                    type="text"
                    required
                    value={form.interviewedName}
                    onChange={(e) =>
                      updateField("interviewedName", e.target.value)
                    }
                    placeholder="Full name"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="role" className={labelClass}>
                    Role in the business
                  </label>
                  <input
                    id="role"
                    type="text"
                    required
                    value={form.role}
                    onChange={(e) => updateField("role", e.target.value)}
                    placeholder="e.g. Owner, Store Manager"
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            {/* Submit Bar */}
            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="submit"
                disabled={submitting || asrBusy}
                className={`w-full sm:w-auto rounded-none px-7 py-3 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-50 ${
                  isDark
                    ? "bg-white text-black hover:bg-zinc-200"
                    : "bg-black text-white hover:bg-zinc-800"
                }`}
              >
                {submitting ? "Creating..." : "Create ASR"}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
