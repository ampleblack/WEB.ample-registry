"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import {
  SAMPLE_ASR_RECORDS,
  getAllAsrRecords,
  normalizeAsrId,
} from "../lib/asrStore";
import { appendImmutableLog } from "../lib/logStore";

interface OnboardingModalProps {
  open: boolean;
  isDark: boolean;
  onClose: () => void;
}

type OnboardingStep = "face" | "qr" | "asr";

interface BarcodeDetectorResult {
  rawValue: string;
}

interface BarcodeDetectorInstance {
  detect: (source: HTMLVideoElement) => Promise<BarcodeDetectorResult[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats: string[] }): BarcodeDetectorInstance;
}

/** Distinct Beep #1: Face capture confirmation tone (D5 -> G5 soft chime) */
function playFaceCaptureBeep(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.38, now);
    master.connect(ctx.destination);

    const notes = [
      { freq: 587.33, start: 0, dur: 0.11 }, // D5
      { freq: 783.99, start: 0.08, dur: 0.24 }, // G5
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      env.gain.setValueAtTime(0.0001, now + n.start);
      env.gain.exponentialRampToValueAtTime(0.42, now + n.start + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.connect(env);
      env.connect(master);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
  } catch {
    // Ignore audio errors
  }
}

/** Distinct Beep #2: Employee QR verified tone (C6 -> E6 crisp sine chime) */
function playQrVerifiedBeep(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.42, now);
    master.connect(ctx.destination);

    const notes = [
      { freq: 1046.5, start: 0, dur: 0.12 }, // C6
      { freq: 1318.51, start: 0.1, dur: 0.34 }, // E6
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      env.gain.setValueAtTime(0.0001, now + n.start);
      env.gain.exponentialRampToValueAtTime(0.48, now + n.start + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.connect(env);
      env.connect(master);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
  } catch {
    // Ignore audio errors
  }
}

export function OnboardingModal({
  open,
  isDark,
  onClose,
}: OnboardingModalProps) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [step, setStep] = useState<OnboardingStep>("face");
  const [capturedFace, setCapturedFace] = useState<string | null>(null);
  const [camError, setCamError] = useState<string | null>(null);
  const [qrStatus, setQrStatus] = useState<
    "starting" | "scanning" | "detected" | "error"
  >("starting");
  const [employeeQr, setEmployeeQr] = useState<string | null>(null);
  const [asrInput, setAsrInput] = useState("");
  const [asrError, setAsrError] = useState<string | null>(null);

  // Reset state when modal opens
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStep("face");
    setCapturedFace(null);
    setCamError(null);
    setQrStatus("starting");
    setEmployeeQr(null);
    setAsrInput("");
    setAsrError(null);

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
          audioCtxRef.current = new AudioCtx();
        }
        if (audioCtxRef.current.state === "suspended") {
          void audioCtxRef.current.resume();
        }
      }
    } catch {
      // Ignore AudioContext init error
    }
  }, [open]);

  // Escape key handler
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Step 1: Front camera for Face Capture
  useEffect(() => {
    if (!open || step !== "face" || capturedFace) return;

    let stream: MediaStream | null = null;
    let cancelled = false;

    async function startFaceCam() {
      setCamError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamError("Camera access is not supported in this browser.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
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

    startFaceCam();

    return () => {
      cancelled = true;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [open, step, capturedFace]);

  // Step 2: Employee ID QR auto-detection
  useEffect(() => {
    if (!open || step !== "qr") return;

    let stream: MediaStream | null = null;
    let rafId = 0;
    let nextTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const handleDetected = (val: string) => {
      if (cancelled) return;
      cancelled = true;
      setEmployeeQr(val);
      setQrStatus("detected");
      playQrVerifiedBeep(audioCtxRef.current);
      nextTimer = setTimeout(() => {
        setStep("asr");
      }, 950);
    };

    async function startQrCam() {
      setQrStatus("starting");
      setCamError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setQrStatus("error");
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
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        setQrStatus("scanning");

        const Detector = (
          window as unknown as {
            BarcodeDetector?: BarcodeDetectorConstructor;
          }
        ).BarcodeDetector;
        const detector = Detector
          ? new Detector({ formats: ["qr_code"] })
          : null;

        const scan = async () => {
          if (cancelled || !videoRef.current) return;
          const vid = videoRef.current;
          if (vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
            if (detector) {
              try {
                const res = await detector.detect(vid);
                if (res.length > 0 && res[0].rawValue) {
                  handleDetected(res[0].rawValue);
                  return;
                }
              } catch {
                // Fall back to jsQR
              }
            }
            const canvas = canvasRef.current;
            if (canvas) {
              if (
                canvas.width !== vid.videoWidth ||
                canvas.height !== vid.videoHeight
              ) {
                canvas.width = vid.videoWidth;
                canvas.height = vid.videoHeight;
              }
              const ctx = canvas.getContext("2d", { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
                const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const code = jsQR(img.data, img.width, img.height, {
                  inversionAttempts: "dontInvert",
                });
                if (code?.data) {
                  handleDetected(code.data);
                  return;
                }
              }
            }
          }
          rafId = requestAnimationFrame(scan);
        };

        rafId = requestAnimationFrame(scan);
      } catch {
        if (!cancelled) {
          setQrStatus("error");
          setCamError("Camera permission denied or unavailable.");
        }
      }
    }

    startQrCam();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (nextTimer) clearTimeout(nextTimer);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [open, step]);

  const handleCaptureFace = () => {
    const vid = videoRef.current;
    const canvas = canvasRef.current;
    if (!vid || !canvas || vid.videoWidth === 0) return;

    canvas.width = vid.videoWidth;
    canvas.height = vid.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    setCapturedFace(dataUrl);
    playFaceCaptureBeep(audioCtxRef.current);
  };

  const handleStartOnboarding = (e: React.FormEvent) => {
    e.preventDefault();
    const target = normalizeAsrId(asrInput);
    if (!target) {
      setAsrError("Please enter an ASR ID.");
      return;
    }
    const match = getAllAsrRecords().find(
      (r) => normalizeAsrId(r.id) === target
    );
    if (!match) {
      setAsrError("No ASR record found for this ID.");
      return;
    }

    appendImmutableLog({
      action: "ONBOARDING_STARTED",
      target: `${match.id.slice(0, 4)} ${match.id.slice(4)} · ${match.shopName}`,
      summary: "Face captured & employee ID QR verified for seller onboarding",
      metadata: {
        "Employee QR": employeeQr || "Verified",
        "Face Capture": "Verified",
        "Shop Name": match.shopName,
      },
    });

    onClose();
    router.push(`/options/onboarding/${match.id}`);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Seller Onboarding Verification"
    >
      <div
        className={`w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-2xl ${
          isDark ? "bg-zinc-900 text-white" : "bg-white text-black"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 pt-5 pb-4 flex items-center justify-between">
          <div>
            <span className="block text-[10px] uppercase tracking-[0.16em] text-zinc-500">
              {step === "face" && "Step 1 of 3 · Face Capture"}
              {step === "qr" && "Step 2 of 3 · Employee ID QR"}
              {step === "asr" && "Step 3 of 3 · Enter ASR ID"}
            </span>
            <h2 className="text-base font-medium tracking-tight mt-0.5">
              {step === "face" && "Capture Your Face Clearly"}
              {step === "qr" && "Scan Employee ID QR Code"}
              {step === "asr" && "Start Seller Onboarding"}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`text-xs px-2.5 py-1 cursor-pointer ${
              isDark
                ? "text-zinc-400 hover:text-white bg-black"
                : "text-zinc-500 hover:text-black bg-zinc-100"
            }`}
          >
            ESC
          </button>
        </div>

        {/* Hidden Canvas for Capture & QR Decoding */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Step 1: Face Capture */}
        {step === "face" && (
          <div className="px-4 sm:px-6 pb-6 space-y-4">
            <div className="relative w-full aspect-[4/3] bg-black overflow-hidden">
              {capturedFace ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={capturedFace}
                  alt="Captured face preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              )}

              {/* Oval Face Alignment Guide */}
              {!capturedFace && !camError && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="w-36 h-44 sm:w-40 sm:h-52 rounded-full border-2 border-white/75 shadow-[0_0_0_999px_rgba(0,0,0,0.45)]" />
                </div>
              )}

              {camError && (
                <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
                  <p className="text-xs text-zinc-300">{camError}</p>
                </div>
              )}
            </div>

            {capturedFace ? (
              <div className="flex flex-col-reverse sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => setCapturedFace(null)}
                  className={`w-full sm:flex-1 py-2.5 text-xs font-medium uppercase tracking-wider cursor-pointer ${
                    isDark
                      ? "bg-black text-zinc-300 hover:text-white"
                      : "bg-zinc-100 text-zinc-700 hover:text-black"
                  }`}
                >
                  Retake
                </button>
                <button
                  type="button"
                  onClick={() => setStep("qr")}
                  className={`w-full sm:flex-1 py-2.5 text-xs font-semibold uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                    isDark
                      ? "bg-white text-black hover:bg-zinc-200"
                      : "bg-black text-white hover:bg-zinc-800"
                  }`}
                >
                  Next: Employee QR →
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleCaptureFace}
                disabled={Boolean(camError)}
                className={`w-full py-3 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-40 ${
                  isDark
                    ? "bg-white text-black hover:bg-zinc-200"
                    : "bg-black text-white hover:bg-zinc-800"
                }`}
              >
                Capture Face
              </button>
            )}
          </div>
        )}

        {/* Step 2: Employee ID QR Auto-Detection */}
        {step === "qr" && (
          <div className="px-4 sm:px-6 pb-6 space-y-4">
            <div className="relative w-full aspect-square bg-black overflow-hidden">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="relative w-40 h-40 sm:w-48 sm:h-48">
                  <span className="absolute top-0 left-0 w-7 h-7 border-t-2 border-l-2 border-white rounded-tl-xl" />
                  <span className="absolute top-0 right-0 w-7 h-7 border-t-2 border-r-2 border-white rounded-tr-xl" />
                  <span className="absolute bottom-0 left-0 w-7 h-7 border-b-2 border-l-2 border-white rounded-bl-xl" />
                  <span className="absolute bottom-0 right-0 w-7 h-7 border-b-2 border-r-2 border-white rounded-br-xl" />
                </div>
              </div>

              <div className="pointer-events-none absolute inset-x-0 bottom-4 px-4 text-center">
                {qrStatus === "starting" && (
                  <p className="text-xs text-white/75">Starting scanner…</p>
                )}
                {qrStatus === "scanning" && (
                  <p className="text-xs text-white/85">
                    Auto-detecting Employee ID QR…
                  </p>
                )}
                {qrStatus === "detected" && (
                  <p className="text-xs font-medium text-white truncate">
                    Verified: {employeeQr}
                  </p>
                )}
                {qrStatus === "error" && (
                  <p className="text-xs text-zinc-300">{camError}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Enter ASR ID & Start Onboarding */}
        {step === "asr" && (
          <form onSubmit={handleStartOnboarding} className="px-4 sm:px-6 pb-6 space-y-4">
            <div
              className={`p-3 text-xs flex items-center justify-between ${
                isDark ? "bg-black text-zinc-300" : "bg-zinc-100 text-zinc-700"
              }`}
            >
              <span>Face &amp; Employee QR Verified</span>
              <span className="font-medium truncate max-w-[160px]">
                {employeeQr}
              </span>
            </div>

            <div>
              <input
                type="text"
                autoFocus
                value={asrInput}
                onChange={(e) => {
                  setAsrInput(e.target.value);
                  if (asrError) setAsrError(null);
                }}
                placeholder="Enter ASR ID (e.g. 48K2 9M73)"
                className={`w-full rounded-none px-3.5 py-3 text-sm tabular-nums tracking-wider uppercase focus:outline-none ${
                  isDark
                    ? "bg-black text-white placeholder:text-zinc-600"
                    : "bg-zinc-100 text-black placeholder:text-zinc-400"
                }`}
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_ASR_RECORDS.map((rec) => (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => {
                    setAsrInput(`${rec.id.slice(0, 4)} ${rec.id.slice(4)}`);
                    setAsrError(null);
                  }}
                  className={`px-2.5 py-1 text-[11px] tabular-nums tracking-wider cursor-pointer ${
                    isDark
                      ? "bg-black text-zinc-400 hover:text-white"
                      : "bg-zinc-100 text-zinc-600 hover:text-black"
                  }`}
                >
                  {rec.id.slice(0, 4)} {rec.id.slice(4)}
                </button>
              ))}
            </div>

            {asrError && <p className="text-xs text-red-400">{asrError}</p>}

            <button
              type="submit"
              className={`w-full py-3 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer ${
                isDark
                  ? "bg-white text-black hover:bg-zinc-200"
                  : "bg-black text-white hover:bg-zinc-800"
              }`}
            >
              Start Onboarding
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
