"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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

interface MappingData {
  asrId: string;
  storeName: string;
  mapped: boolean;
  version: number;
  latitude: number | null;
  longitude: number | null;
  outsidePhotoUrl: string | null;
  insidePhotoUrl: string | null;
  mappedAt: string | null;
  mappedBy: string | null;
  locality: string;
  address: string;
}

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
      { freq: 783.99, start: 0, duration: 0.14, gain: 0.42 },
      { freq: 1046.5, start: 0.09, duration: 0.42, gain: 0.48 },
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
      try {
        if (ctx.state === "running") {
          void ctx.close().catch(() => {});
        }
      } catch {
        // Ignore AudioContext close errors
      }
    }, 800);
  } catch {
    // Ignore audio errors
  }
}

export function MapAsrClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const idParam = searchParams.get("id") || "";
  const returnTo = searchParams.get("returnTo") || "";

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isDark, setIsDark] = useState(true);
  const [session, setSession] = useState<SystemAuthSession | null>(null);
  const [tokenSecondsLeft, setTokenSecondsLeft] = useState<number | null>(null);

  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [asrInput, setAsrInput] = useState("");
  const [mapping, setMapping] = useState<MappingData | null>(null);
  const [asrError, setAsrError] = useState<string | null>(null);
  const [loadingAsr, setLoadingAsr] = useState(false);

  const [activeShot, setActiveShot] = useState<"outside" | "inside">("outside");
  const [outsidePreview, setOutsidePreview] = useState<string | null>(null);
  const [insidePreview, setInsidePreview] = useState<string | null>(null);
  const [outsideFile, setOutsideFile] = useState<File | null>(null);
  const [insideFile, setInsideFile] = useState<File | null>(null);
  const [camError, setCamError] = useState<string | null>(null);

  const [latInput, setLatInput] = useState("");
  const [lngInput, setLngInput] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedResult, setSavedResult] = useState<MappingData | null>(null);

  const loadRecentIds = useCallback(async () => {
    try {
      const res = await systemFetch<{ items: string[] }>("/asrs/recent?limit=5");
      setRecentIds(res.items);
    } catch {
      // Non-blocking
    }
  }, []);

  const loadMapping = useCallback(async (asrId: string) => {
    setLoadingAsr(true);
    setAsrError(null);
    setSaveError(null);
    setSavedResult(null);

    try {
      const data = await systemFetch<MappingData>(`/asrs/${asrId}/mapping`);
      setMapping(data);
      setOutsidePreview(data.outsidePhotoUrl);
      setInsidePreview(data.insidePhotoUrl);
      setOutsideFile(null);
      setInsideFile(null);
      setLatInput(data.latitude !== null ? String(data.latitude) : "");
      setLngInput(data.longitude !== null ? String(data.longitude) : "");
      setActiveShot("outside");
    } catch (err) {
      setMapping(null);
      setAsrError(
        err instanceof SystemApiError
          ? err.message
          : "No issued record found for this ASR ID."
      );
    } finally {
      setLoadingAsr(false);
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
    void loadRecentIds();

    if (idParam && /^\d{5}$/.test(idParam.trim())) {
      const clean = idParam.trim();
      setAsrInput(clean);
      void loadMapping(clean);
    }
  }, [idParam, router, loadRecentIds, loadMapping]);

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

  // Open camera once ASR is loaded and not yet saved
  useEffect(() => {
    if (!mapping || savedResult) return;

    let stream: MediaStream | null = null;
    let cancelled = false;

    async function startCamera() {
      setCamError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamError("Camera access is unavailable; you can upload files below.");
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
          setCamError("Camera permission denied or unavailable; upload files below.");
        }
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [mapping, savedResult]);

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      window.localStorage.setItem("ample-theme", next ? "dark" : "light");
      return next;
    });
  };

  const handleFindAsr = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = asrInput.replace(/\s+/g, "");
    if (!/^\d{5}$/.test(clean)) {
      setAsrError("Enter five numeric digits from 10000 to 99999.");
      return;
    }
    void loadMapping(clean);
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
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `${slot}-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        const previewUrl = URL.createObjectURL(blob);
        if (slot === "outside") {
          setOutsideFile(file);
          setOutsidePreview(previewUrl);
          if (!insideFile) setActiveShot("inside");
        } else {
          setInsideFile(file);
          setInsidePreview(previewUrl);
        }
        setSaveError(null);
      },
      "image/jpeg",
      0.88
    );
  };

  const handleFileSelect = (
    slot: "outside" | "inside",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const previewUrl = URL.createObjectURL(file);
    if (slot === "outside") {
      setOutsideFile(file);
      setOutsidePreview(previewUrl);
    } else {
      setInsideFile(file);
      setInsidePreview(previewUrl);
    }
    setSaveError(null);
  };

  const handleSaveMapping = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mapping || saving) return;

    if (!outsideFile || !insideFile) {
      setSaveError(
        "Capture or select both outside and inside photographs to save mapping."
      );
      return;
    }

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
      setSaveError(
        "Enter valid decimal latitude (-90 to 90) and longitude (-180 to 180)."
      );
      return;
    }

    setSaveError(null);
    setSaving(true);

    try {
      const formData = new FormData();
      formData.append("latitude", String(lat));
      formData.append("longitude", String(lng));
      formData.append("version", String(mapping.version));
      formData.append("outsidePhoto", outsideFile);
      formData.append("insidePhoto", insideFile);

      const res = await systemFetch<MappingData>(
        `/asrs/${mapping.asrId}/mapping`,
        {
          method: "PUT",
          body: formData,
        }
      );

      playMapSuccessChime();
      setSavedResult(res);
      setMapping(res);
    } catch (err) {
      setSaveError(
        err instanceof SystemApiError
          ? err.message
          : "Failed to save store mapping."
      );
    } finally {
      setSaving(false);
    }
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
        {!mapping && (
          <div className="space-y-4">
            <form
              onSubmit={handleFindAsr}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                autoFocus
                value={asrInput}
                onChange={(e) => {
                  setAsrInput(e.target.value);
                  if (asrError) setAsrError(null);
                }}
                placeholder="Enter 5-digit ASR ID (e.g. 61842)"
                className={`min-w-0 flex-1 rounded-none px-4 py-3 text-sm tabular-nums tracking-wider focus:outline-none ${
                  isDark
                    ? "bg-zinc-900 text-white placeholder:text-zinc-600 focus:bg-zinc-800"
                    : "bg-zinc-100 text-black placeholder:text-zinc-400 focus:bg-zinc-200/80"
                }`}
              />
              <button
                type="submit"
                disabled={loadingAsr}
                className={`w-full sm:w-auto rounded-none px-6 py-3 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-50 ${
                  isDark
                    ? "bg-white text-black hover:bg-zinc-200"
                    : "bg-black text-white hover:bg-zinc-800"
                }`}
              >
                {loadingAsr ? "Loading..." : "Continue"}
              </button>
            </form>

            {recentIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-[11px] uppercase tracking-wider ${
                    isDark ? "text-zinc-500" : "text-zinc-400"
                  }`}
                >
                  Recent IDs:
                </span>
                {recentIds.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setAsrInput(id);
                      void loadMapping(id);
                    }}
                    className={`px-2.5 py-1 text-[11px] tabular-nums tracking-wider cursor-pointer ${
                      isDark
                        ? "bg-zinc-900 text-zinc-400 hover:text-white"
                        : "bg-zinc-100 text-zinc-600 hover:text-black"
                    }`}
                  >
                    {id}
                  </button>
                ))}
              </div>
            )}

            {asrError && <p className="text-xs text-red-400">{asrError}</p>}
          </div>
        )}

        {/* Step 2: Camera on Top (Outside & Inside) + Manual Coordinates */}
        {mapping && !savedResult && (
          <div className="space-y-8">
            {/* Selected Store Strip */}
            <div
              className={`p-4 flex flex-wrap items-center justify-between gap-3 ${
                isDark ? "bg-zinc-900" : "bg-zinc-100"
              }`}
            >
              <div className="min-w-0">
                <span className="text-[10px] uppercase tracking-widest text-zinc-500">
                  {mapping.asrId} · Version {mapping.version}
                  {mapping.mapped ? " · Mapped" : " · Unmapped"}
                </span>
                <p className="truncate text-base font-medium">
                  {mapping.storeName}
                </p>
                <p className="truncate text-xs text-zinc-500">
                  {mapping.locality} — {mapping.address}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMapping(null);
                  setOutsideFile(null);
                  setInsideFile(null);
                }}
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

              {/* Outside & Inside Previews + File Fallback */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(
                  [
                    {
                      key: "outside",
                      label: "Outside Picture",
                      src: outsidePreview,
                      file: outsideFile,
                    },
                    {
                      key: "inside",
                      label: "Inside Picture",
                      src: insidePreview,
                      file: insideFile,
                    },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className={`p-3 space-y-2 ${
                      isDark ? "bg-zinc-900" : "bg-zinc-100"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">
                        {item.label}
                        {item.file ? " (New)" : ""}
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] uppercase tracking-wider text-zinc-400 hover:text-white cursor-pointer">
                          Upload
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) => handleFileSelect(item.key, e)}
                          />
                        </label>
                        {item.src && (
                          <button
                            type="button"
                            onClick={() => {
                              if (item.key === "outside") {
                                setOutsidePreview(null);
                                setOutsideFile(null);
                              } else {
                                setInsidePreview(null);
                                setInsideFile(null);
                              }
                              setActiveShot(item.key);
                            }}
                            className="text-[11px] uppercase tracking-wider text-zinc-400 hover:text-white cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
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
                    placeholder="e.g. 19.0607"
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
                    placeholder="e.g. 72.8362"
                    className={inputClass}
                  />
                </div>
              </div>

              {saveError && <p className="text-xs text-red-400">{saveError}</p>}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className={`w-full sm:w-auto rounded-none px-7 py-3 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-50 ${
                    isDark
                      ? "bg-white text-black hover:bg-zinc-200"
                      : "bg-black text-white hover:bg-zinc-800"
                  }`}
                >
                  {saving ? "Uploading..." : "Done"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Done State with Uploaded R2 URLs */}
        {savedResult && (
          <div
            className={`py-10 px-6 flex flex-col items-center justify-center text-center ${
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
              ASR Mapped · Version {savedResult.version}
            </span>
            <p className="text-2xl font-medium tracking-tight">
              {savedResult.storeName}
            </p>
            <p className="mt-1 text-xs tabular-nums text-zinc-400">
              {savedResult.latitude?.toFixed(4)}° N,{" "}
              {savedResult.longitude?.toFixed(4)}° E
            </p>

            {/* Uploaded R2 Signed URLs & Previews */}
            <div className="mt-6 w-full max-w-xl grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
              {[
                {
                  label: "Outside Photo URL",
                  url: savedResult.outsidePhotoUrl,
                },
                {
                  label: "Inside Photo URL",
                  url: savedResult.insidePhotoUrl,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className={`p-3 space-y-2 ${
                    isDark ? "bg-black" : "bg-white"
                  }`}
                >
                  <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
                    {item.label}
                  </span>
                  {item.url && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.url}
                        alt={item.label}
                        className="w-full aspect-[16/10] object-cover"
                      />
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-[11px] text-blue-400 hover:underline break-all line-clamp-2"
                      >
                        {item.url}
                      </a>
                    </>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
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
                  href={`/options/geo/coordinates?id=${savedResult.asrId}`}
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
    </div>
  );
}
