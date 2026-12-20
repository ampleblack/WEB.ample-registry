"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { TopNav } from "./TopNav";
import { QrScannerModal } from "./QrScannerModal";
import { saveAsrRecord } from "../lib/asrStore";
import { appendImmutableLog } from "../lib/logStore";

const DIGITS = "0123456789";
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";

function generateAsrId(): string {
  const chars: string[] = [];
  for (let i = 0; i < 6; i++) {
    chars.push(DIGITS[Math.floor(Math.random() * DIGITS.length)]);
  }
  for (let i = 0; i < 2; i++) {
    chars.push(LETTERS[Math.floor(Math.random() * LETTERS.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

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
      { freq: 783.99, start: 0, duration: 0.14, gain: 0.42 }, // G5
      { freq: 1046.5, start: 0.09, duration: 0.42, gain: 0.48 }, // C6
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
      void ctx.close();
    }, 800);
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}

export function CreateAsrClient() {
  const [isDark, setIsDark] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [asrId, setAsrId] = useState<string>("");
  const [idLocked, setIdLocked] = useState(false);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("ample-theme");
    if (saved === "light") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsDark(false);
    }
    setAsrId(generateAsrId());
  }, []);

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      window.localStorage.setItem("ample-theme", next ? "dark" : "light");
      return next;
    });
  };

  const updateField = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveAsrRecord({
      id: asrId,
      shopName: form.shopName,
      locality: form.locality,
      address: form.address,
      mainProducts: form.mainProducts,
      primaryMobile: form.primaryMobile,
      secondaryMobile: form.secondaryMobile,
      email: form.email,
      interviewedName: form.interviewedName,
      role: form.role,
      createdAt: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      status: "Active",
    });
    appendImmutableLog({
      action: "CREATE_ASR",
      target: `${asrId.slice(0, 4)} ${asrId.slice(4)} · ${form.shopName}`,
      summary: "Registered new ASR record in registry",
      metadata: {
        "Shop Name": form.shopName,
        Locality: form.locality,
        Contact: `${form.interviewedName} (${form.role})`,
      },
    });
    playSuccessChime();
    setSubmitted(true);
  };

  const handleReset = () => {
    setForm(INITIAL_FORM);
    if (!idLocked) {
      setAsrId(generateAsrId());
    }
    setSubmitted(false);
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
        onOpenAuth={() => setAuthOpen(true)}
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

          {/* Simple & Unique ASR ID Container */}
          <div
            className={`rounded-none pl-4 pr-2 py-2 flex items-center justify-between sm:justify-start gap-4 w-full sm:w-auto ${
              isDark ? "bg-zinc-900" : "bg-zinc-100"
            }`}
          >
            <div>
              <span
                className={`block text-[10px] uppercase tracking-[0.14em] ${
                  isDark ? "text-zinc-500" : "text-zinc-500"
                }`}
              >
                {idLocked ? "ASR ID · Locked" : "ASR ID"}
              </span>
              <span className="text-lg font-medium tabular-nums tracking-[0.14em]">
                {asrId ? `${asrId.slice(0, 4)} ${asrId.slice(4)}` : "———— ————"}
              </span>
            </div>

            <div className="flex items-center gap-1">
              {!idLocked && (
                <button
                  type="button"
                  onClick={() => setAsrId(generateAsrId())}
                  aria-label="Regenerate ASR ID"
                  title="Regenerate ASR ID"
                  className={`rounded-none w-8 h-8 flex items-center justify-center transition-colors cursor-pointer ${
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
                onClick={() => setIdLocked((prev) => !prev)}
                aria-label={idLocked ? "Unlock ASR ID" : "Lock ASR ID"}
                title={idLocked ? "Unlock ASR ID" : "Lock ASR ID"}
                className={`rounded-none w-8 h-8 flex items-center justify-center transition-colors cursor-pointer ${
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

        {submitted ? (
          <div
            className={`rounded-none py-14 px-6 flex flex-col items-center justify-center text-center ${
              isDark ? "bg-zinc-900" : "bg-zinc-100"
            }`}
          >
            {/* Animated Success Tick */}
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

            <span
              className={`text-[10px] uppercase tracking-[0.2em] mb-2 ${
                isDark ? "text-zinc-500" : "text-zinc-500"
              }`}
            >
              ASR Created
            </span>

            <p className="text-3xl sm:text-4xl font-medium tabular-nums tracking-[0.16em]">
              {asrId ? `${asrId.slice(0, 4)} ${asrId.slice(4)}` : ""}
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
                    placeholder="e.g. Sharma Electronics"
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
                    placeholder="e.g. Lajpat Nagar Market"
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
                  placeholder="e.g. Apparel, footwear, accessories"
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
                    placeholder="+91 98765 43210"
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
                  placeholder="contact@business.com"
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
                className={`w-full sm:w-auto rounded-none px-7 py-3 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer ${
                  isDark
                    ? "bg-white text-black hover:bg-zinc-200"
                    : "bg-black text-white hover:bg-zinc-800"
                }`}
              >
                Create ASR
              </button>
            </div>
          </form>
        )}
      </main>

      {/* Borderless Realtime QR Code Scanner */}
      <QrScannerModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
