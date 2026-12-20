"use client";

import React, { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onDetected?: (value: string) => void;
}

interface BarcodeDetectorResult {
  rawValue: string;
}

interface BarcodeDetectorInstance {
  detect: (source: HTMLVideoElement) => Promise<BarcodeDetectorResult[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats: string[] }): BarcodeDetectorInstance;
}

/**
 * Plays a short, pleasant two-note confirmation chime (~0.5s).
 */
function playUniqueScanBeep(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    const now = ctx.currentTime;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.4, now);
    masterGain.connect(ctx.destination);

    // Warm, pleasant G5 -> C6 bell-like sine chime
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
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}

export function QrScannerModal({
  open,
  onClose,
  onDetected,
}: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const [status, setStatus] = useState<
    "starting" | "scanning" | "detected" | "error"
  >("starting");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scannedValue, setScannedValue] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    // Initialize / resume AudioContext on modal open (user gesture)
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
      // AudioContext unavailable
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    let stream: MediaStream | null = null;
    let rafId = 0;
    let closeTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const handleQrFound = (value: string) => {
      if (cancelled) return;
      cancelled = true;
      setScannedValue(value);
      setStatus("detected");
      playUniqueScanBeep(audioCtxRef.current);
      onDetected?.(value);

      // Hold verified state briefly so the pleasant chime completes
      closeTimer = setTimeout(() => {
        onClose();
      }, 850);
    };

    async function startScanner() {
      setStatus("starting");
      setErrorMsg(null);
      setScannedValue(null);

      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus("error");
        setErrorMsg("Camera access is not supported in this browser.");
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
        setStatus("scanning");

        const Detector = (
          window as unknown as {
            BarcodeDetector?: BarcodeDetectorConstructor;
          }
        ).BarcodeDetector;

        const detector = Detector
          ? new Detector({ formats: ["qr_code"] })
          : null;

        const scanFrame = async () => {
          if (cancelled || !videoRef.current) return;
          const vid = videoRef.current;

          if (vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
            // 1. Try native BarcodeDetector first if supported
            if (detector) {
              try {
                const results = await detector.detect(vid);
                if (results.length > 0 && results[0].rawValue) {
                  handleQrFound(results[0].rawValue);
                  return;
                }
              } catch {
                // Fall through to jsQR
              }
            }

            // 2. Universal jsQR fallback via offscreen canvas
            const canvas = canvasRef.current;
            if (canvas) {
              if (
                canvas.width !== vid.videoWidth ||
                canvas.height !== vid.videoHeight
              ) {
                canvas.width = vid.videoWidth;
                canvas.height = vid.videoHeight;
              }
              const ctx = canvas.getContext("2d", {
                willReadFrequently: true,
              });
              if (ctx) {
                ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
                const imageData = ctx.getImageData(
                  0,
                  0,
                  canvas.width,
                  canvas.height
                );
                const code = jsQR(
                  imageData.data,
                  imageData.width,
                  imageData.height,
                  { inversionAttempts: "dontInvert" }
                );
                if (code?.data) {
                  handleQrFound(code.data);
                  return;
                }
              }
            }
          }

          rafId = requestAnimationFrame(scanFrame);
        };

        rafId = requestAnimationFrame(scanFrame);
      } catch {
        if (!cancelled) {
          setStatus("error");
          setErrorMsg("Camera permission denied or unavailable.");
        }
      }
    }

    startScanner();

    return () => {
      cancelled = true;
      window.removeEventListener("keydown", onKeyDown);
      if (rafId) cancelAnimationFrame(rafId);
      if (closeTimer) clearTimeout(closeTimer);
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [open, onClose, onDetected]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="QR Code Scanner"
    >
      <div
        className="relative w-full max-w-[min(24rem,92vw)] aspect-square rounded-3xl overflow-hidden bg-black shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Live Camera Stream */}
        <video
          ref={videoRef}
          playsInline
          muted
          className="w-full h-full object-cover"
        />
        <canvas ref={canvasRef} className="hidden" />

        {/* Subtle Dark Vignette */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/60" />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close scanner"
          className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-black/50 text-white/80 hover:text-white hover:bg-black/75 flex items-center justify-center transition-colors cursor-pointer"
        >
          <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
            <path
              d="M4 4L12 12M12 4L4 12"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </button>

        {/* Center Corner Reticle */}
        {status !== "error" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative w-44 h-44 sm:w-52 sm:h-52">
              <span className="absolute top-0 left-0 w-7 h-7 border-t-2 border-l-2 border-white rounded-tl-xl" />
              <span className="absolute top-0 right-0 w-7 h-7 border-t-2 border-r-2 border-white rounded-tr-xl" />
              <span className="absolute bottom-0 left-0 w-7 h-7 border-b-2 border-l-2 border-white rounded-bl-xl" />
              <span className="absolute bottom-0 right-0 w-7 h-7 border-b-2 border-r-2 border-white rounded-br-xl" />
            </div>
          </div>
        )}

        {/* Status / Error / Detected Overlay */}
        <div className="pointer-events-none absolute inset-x-0 bottom-5 px-6 text-center">
          {status === "starting" && (
            <p className="text-xs text-white/75">Starting camera…</p>
          )}
          {status === "scanning" && (
            <p className="text-xs text-white/80">Point camera at QR code</p>
          )}
          {status === "detected" && (
            <p className="text-xs font-medium text-white truncate">
              Verified: {scannedValue}
            </p>
          )}
          {status === "error" && (
            <p className="text-xs text-zinc-300">{errorMsg}</p>
          )}
        </div>
      </div>
    </div>
  );
}
