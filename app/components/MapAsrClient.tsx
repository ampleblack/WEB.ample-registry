"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { TopNav } from "./TopNav";
import { QrScannerModal } from "./QrScannerModal";
import {
  AsrRecord,
  SAMPLE_ASR_RECORDS,
  getAllAsrRecords,
  normalizeAsrId,
  updateAsrMapping,
} from "../lib/asrStore";
import { appendImmutableLog } from "../lib/logStore";

function playMapSuccessChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    if (ctx.state === "suspended") void ctx.resume();

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.4, now);
    master.connect(ctx.destination);

    const notes = [
      { freq: 783.99, start: 0, duration: 0.14, gain: 0.42 }, // G5
      { freq: 1046.5, start: 0.09, duration: 0.42, gain: 0.48 }, // C6
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(note.freq, now + note.start);
      env.gain.setValueAtTime(0.0001, now + note.start);
      env.gain.exponentialRampToValueAtTime(note.gain, now + note.start + 0.015);
      env.gain.exponentialRampToValueAtTime(
        0.0001,
        now + note.start + note.duration
      );
      osc.connect(env);
      env.connect(master);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration + 0.02);
    }

    setTimeout(() => {
      void ctx.close();
    }, 800);
  } catch {
    // Ignore audio errors
  }
}

export function MapAsrClient() {
  const searchParams = useSearchParams();
  const idParam = searchParams.get("id") || "";
  const returnTo = searchParams.get("returnTo") || "";

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isDark, setIsDark] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);

  const [records, setRecords] = useState<AsrRecord[]>(SAMPLE_ASR_RECORDS);
  const [asrInput, setAsrInput] = useState("");
  const [matchedRecord, setMatchedRecord] = useState<AsrRecord | null>(null);
  const [asrError, setAsrError] = useState<string | null>(null);

  const [activeShot, setActiveShot] = useState<"outside" | "inside">("outside");
  const [outsidePhoto, setOutsidePhoto] = useState<string | null>(null);
  const [insidePhoto, setInsidePhoto] = useState<string | null>(null);
  const [camError, setCamError] = useState<string | null>(null);

  const [latInput, setLatInput] = useState("");
  const [lngInput, setLngInput] = useState("");
  const [coordError, setCoordError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("ample-theme");
    if (saved === "light") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsDark(false);
    }
    const all = getAllAsrRecords();
    setRecords(all);

    if (idParam) {
      const target = normalizeAsrId(idParam);
      const preselected = all.find((r) => normalizeAsrId(r.id) === target);
      if (preselected) {
        setAsrInput(`${preselected.id.slice(0, 4)} ${preselected.id.slice(4)}`);
        setMatchedRecord(preselected);
        setOutsidePhoto(preselected.photos?.outside ?? null);
        setInsidePhoto(preselected.photos?.inside ?? null);
        setLatInput(
          preselected.coordinates ? String(preselected.coordinates.lat) : ""
        );
        setLngInput(
          preselected.coordinates ? String(preselected.coordinates.lng) : ""
        );
      }
    }
  }, [idParam]);

  // Open camera on top once ASR ID is matched and not yet done
  useEffect(() => {
    if (!matchedRecord || done) return;

    let stream: MediaStream | null = null;
    let cancelled = false;

    async function startCamera() {
      setCamError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamError("Camera access is not supported in this browser.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch {
        if (!cancelled) {
          setCamError("Camera permission denied or unavailable.");
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [matchedRecord, done]);

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      window.localStorage.setItem("ample-theme", next ? "dark" : "light");
      return next;
    });
  };

  const handleFindAsr = (e: React.FormEvent) => {
    e.preventDefault();
    const target = normalizeAsrId(asrInput);
    if (!target) {
      setAsrError("Please enter an ASR ID.");
      return;
    }
    const latest = getAllAsrRecords();
    setRecords(latest);
    const found = latest.find((r) => normalizeAsrId(r.id) === target);
    if (!found) {
      setAsrError("No ASR record found for this ID.");
      return;
    }
    setAsrError(null);
    setMatchedRecord(found);
    setOutsidePhoto(found.photos?.outside ?? null);
    setInsidePhoto(found.photos?.inside ?? null);
    setLatInput(found.coordinates ? String(found.coordinates.lat) : "");
    setLngInput(found.coordinates ? String(found.coordinates.lng) : "");
    setActiveShot("outside");
    setDone(false);
  };

  const handleCapture = (slot: "outside" | "inside") => {
    const vid = videoRef.current;
    const canvas = canvasRef.current;
    if (!vid || !canvas || vid.videoWidth === 0) return;

    canvas.width = vid.videoWidth;
    canvas.height = vid.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    if (slot === "outside") {
      setOutsidePhoto(dataUrl);
      if (!insidePhoto) setActiveShot("inside");
    } else {
      setInsidePhoto(dataUrl);
    }
  };

  const handleSaveMapping = (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchedRecord) return;

    const lat = parseFloat(latInput);
    const lng = parseFloat(lngInput);
    if (
      Number.isNaN(lat) ||
      Number.isNaN(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      setCoordError("Enter valid latitude (-90 to 90) and longitude (-180 to 180).");
      return;
    }

    setCoordError(null);
    updateAsrMapping(matchedRecord.id, {
      coordinates: {
        lat,
        lng,
        zone: matchedRecord.locality,
      },
      photos: {
        outside: outsidePhoto ?? undefined,
        inside: insidePhoto ?? undefined,
      },
    });

    appendImmutableLog({
      action: "MAP_ASR",
      target: `${matchedRecord.id.slice(0, 4)} ${matchedRecord.id.slice(4)} · ${matchedRecord.shopName}`,
      summary: "Mapped store outside/inside photos & manual coordinates",
      metadata: {
        Coordinates: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        "Outside Photo": outsidePhoto ? "Captured" : "Skipped",
        "Inside Photo": insidePhoto ? "Captured" : "Skipped",
      },
    });

    playMapSuccessChime();
    setDone(true);
  };

  const inputClass = `w-full rounded-none px-3.5 py-2.5 text-sm focus:outline-none transition-colors ${
    isDark
      ? "bg-zinc-900 text-white placeholder:text-zinc-600 focus:bg-zinc-800"
      : "bg-zinc-100 text-black placeholder:text-zinc-400 focus:bg-zinc-200/80"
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
          <h1 className="text-2xl font-medium tracking-tight">Map ASR</h1>
        </div>

        {/* Step 1: Enter ASR ID */}
        {!matchedRecord && (
          <div className="space-y-4">
            <form onSubmit={handleFindAsr} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                autoFocus
                value={asrInput}
                onChange={(e) => {
                  setAsrInput(e.target.value);
                  if (asrError) setAsrError(null);
                }}
                placeholder="Enter ASR ID (e.g. 48K2 9M73)"
                className={`min-w-0 flex-1 rounded-none px-4 py-3 text-sm tabular-nums tracking-wider uppercase focus:outline-none ${
                  isDark
                    ? "bg-zinc-900 text-white placeholder:text-zinc-600 focus:bg-zinc-800"
                    : "bg-zinc-100 text-black placeholder:text-zinc-400 focus:bg-zinc-200/80"
                }`}
              />
              <button
                type="submit"
                className={`w-full sm:w-auto rounded-none px-6 py-3 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer ${
                  isDark
                    ? "bg-white text-black hover:bg-zinc-200"
                    : "bg-black text-white hover:bg-zinc-800"
                }`}
              >
                Continue
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-[11px] uppercase tracking-wider ${
                  isDark ? "text-zinc-500" : "text-zinc-400"
                }`}
              >
                Recent IDs:
              </span>
              {records.slice(0, 5).map((rec) => (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => {
                    setAsrInput(`${rec.id.slice(0, 4)} ${rec.id.slice(4)}`);
                    setAsrError(null);
                  }}
                  className={`px-2.5 py-1 text-[11px] tabular-nums tracking-wider cursor-pointer ${
                    isDark
                      ? "bg-zinc-900 text-zinc-400 hover:text-white"
                      : "bg-zinc-100 text-zinc-600 hover:text-black"
                  }`}
                >
                  {rec.id.slice(0, 4)} {rec.id.slice(4)}
                </button>
              ))}
            </div>

            {asrError && <p className="text-xs text-red-400">{asrError}</p>}
          </div>
        )}

        {/* Step 2: Camera on Top (Outside & Inside) + Manual Coordinates */}
        {matchedRecord && !done && (
          <div className="space-y-8">
            {/* Selected Store Strip */}
            <div
              className={`p-4 flex flex-wrap items-center justify-between gap-3 ${
                isDark ? "bg-zinc-900" : "bg-zinc-100"
              }`}
            >
              <div className="min-w-0">
                <span className="text-[10px] uppercase tracking-widest text-zinc-500">
                  {matchedRecord.id.slice(0, 4)} {matchedRecord.id.slice(4)}
                </span>
                <p className="truncate text-base font-medium">{matchedRecord.shopName}</p>
              </div>
              <button
                type="button"
                onClick={() => setMatchedRecord(null)}
                className={`shrink-0 px-3 py-1.5 text-xs uppercase tracking-wider cursor-pointer ${
                  isDark
                    ? "bg-black text-zinc-400 hover:text-white"
                    : "bg-white text-zinc-600 hover:text-black"
                }`}
              >
                Change ID
              </button>
            </div>

            {/* Camera on Top */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium uppercase tracking-wider">
                  1. Capture Store Pictures
                </h2>
                <div className="flex gap-1.5">
                  {(["outside", "inside"] as const).map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setActiveShot(slot)}
                      className={`px-3 py-1 text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${
                        activeShot === slot
                          ? isDark
                            ? "bg-white text-black font-medium"
                            : "bg-black text-white font-medium"
                          : isDark
                            ? "bg-zinc-900 text-zinc-400 hover:text-white"
                            : "bg-zinc-100 text-zinc-600 hover:text-black"
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Camera Feed */}
              <div className="relative w-full aspect-[4/3] sm:aspect-[16/9] bg-black overflow-hidden">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <canvas ref={canvasRef} className="hidden" />

                {camError && (
                  <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
                    <p className="text-xs text-zinc-300">{camError}</p>
                  </div>
                )}

                <div className="absolute bottom-3 inset-x-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="px-3 py-1 text-[11px] uppercase tracking-wider bg-black/75 text-white">
                    Capturing: {activeShot}
                  </span>
                  <button
                    type="button"
                    disabled={Boolean(camError)}
                    onClick={() => handleCapture(activeShot)}
                    className="px-4 sm:px-5 py-2 text-xs font-semibold uppercase tracking-wider bg-white text-black hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-40"
                  >
                    Capture {activeShot}
                  </button>
                </div>
              </div>

              {/* Outside & Inside Captured Previews */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(
                  [
                    { key: "outside", label: "Outside Picture", src: outsidePhoto },
                    { key: "inside", label: "Inside Picture", src: insidePhoto },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className={`p-3 space-y-2 ${
                      isDark ? "bg-zinc-900" : "bg-zinc-100"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">{item.label}</span>
                      {item.src && (
                        <button
                          type="button"
                          onClick={() => {
                            if (item.key === "outside") setOutsidePhoto(null);
                            else setInsidePhoto(null);
                            setActiveShot(item.key);
                          }}
                          className="text-[11px] uppercase tracking-wider text-zinc-400 hover:text-white cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div
                      className={`aspect-[16/10] flex items-center justify-center overflow-hidden ${
                        isDark ? "bg-black" : "bg-white"
                      }`}
                    >
                      {item.src ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={item.src}
                          alt={item.label}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-[11px] text-zinc-500 uppercase tracking-wider">
                          Not captured
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Manual Coordinates Form */}
            <form onSubmit={handleSaveMapping} className="space-y-5">
              <h2 className="text-sm font-medium uppercase tracking-wider">
                2. Enter Coordinates Manually
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="latInput"
                    className={`block text-xs font-medium mb-1.5 ${
                      isDark ? "text-zinc-400" : "text-zinc-600"
                    }`}
                  >
                    Latitude
                  </label>
                  <input
                    id="latInput"
                    type="number"
                    step="any"
                    required
                    value={latInput}
                    onChange={(e) => setLatInput(e.target.value)}
                    placeholder="e.g. 26.6013"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="lngInput"
                    className={`block text-xs font-medium mb-1.5 ${
                      isDark ? "text-zinc-400" : "text-zinc-600"
                    }`}
                  >
                    Longitude
                  </label>
                  <input
                    id="lngInput"
                    type="number"
                    step="any"
                    required
                    value={lngInput}
                    onChange={(e) => setLngInput(e.target.value)}
                    placeholder="e.g. 91.5161"
                    className={inputClass}
                  />
                </div>
              </div>

              {coordError && (
                <p className="text-xs text-red-400">{coordError}</p>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className={`w-full sm:w-auto rounded-none px-7 py-3 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer ${
                    isDark
                      ? "bg-white text-black hover:bg-zinc-200"
                      : "bg-black text-white hover:bg-zinc-800"
                  }`}
                >
                  Done
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Done State */}
        {matchedRecord && done && (
          <div
            className={`py-14 px-6 flex flex-col items-center justify-center text-center ${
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

            <span className="text-[10px] uppercase tracking-[0.2em] text-zinc-500 mb-2">
              ASR Mapped
            </span>
            <p className="text-2xl font-medium tracking-tight">
              {matchedRecord.shopName}
            </p>
            <p className="mt-1 text-xs tabular-nums text-zinc-400">
              {parseFloat(latInput).toFixed(4)}° N,{" "}
              {parseFloat(lngInput).toFixed(4)}° E
            </p>

            <div className="flex items-center gap-3 mt-8">
              {returnTo ? (
                <Link
                  href={returnTo}
                  className={`px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition-colors ${
                    isDark
                      ? "bg-white text-black hover:bg-zinc-200"
                      : "bg-black text-white hover:bg-zinc-800"
                  }`}
                >
                  Return to Onboarding
                </Link>
              ) : (
                <Link
                  href={`/options/geo/coordinates?id=${matchedRecord.id}`}
                  className={`px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition-colors ${
                    isDark
                      ? "bg-white text-black hover:bg-zinc-200"
                      : "bg-black text-white hover:bg-zinc-800"
                  }`}
                >
                  View on Map
                </Link>
              )}
              <Link
                href="/options"
                className={`px-5 py-2.5 text-xs font-medium uppercase tracking-wider transition-colors ${
                  isDark
                    ? "bg-black text-zinc-300 hover:text-white"
                    : "bg-white text-zinc-700 hover:text-black"
                }`}
              >
                Back to Options
              </Link>
            </div>
          </div>
        )}
      </main>

      {/* Borderless Realtime QR Code Scanner */}
      <QrScannerModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
