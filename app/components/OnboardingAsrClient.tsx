"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TopNav } from "./TopNav";
import { QrScannerModal } from "./QrScannerModal";
import { RealtimeOsmMap } from "./RealtimeOsmMap";
import {
  AsrRecord,
  BusinessDetailsRecord,
  K1FormRecord,
  LicenceEntry,
  SellingSetupRecord,
  getAllAsrRecords,
  normalizeAsrId,
  saveBusinessDetails,
  saveK1Form,
  saveSellingDraft,
  submitSellingSetup,
} from "../lib/asrStore";
import { CURRENT_EMPLOYEE, appendImmutableLog } from "../lib/logStore";

function playConfirmChime() {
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
      void ctx.close();
    }, 800);
  } catch {
    // Ignore audio errors
  }
}

function CustomSelect({
  value,
  options,
  onChange,
  isDark,
}: {
  value: string;
  options: readonly string[];
  onChange: (val: string) => void;
  isDark: boolean;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className={`w-full rounded-none px-3.5 py-2.5 text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${isDark
            ? "bg-black text-white hover:bg-zinc-950"
            : "bg-white text-black hover:bg-zinc-50"
          }`}
      >
        <span className="truncate">{value}</span>
        <svg
          viewBox="0 0 12 12"
          fill="none"
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${isDark ? "text-zinc-400" : "text-zinc-500"
            } ${open ? "rotate-180" : ""}`}
        >
          <path
            d="M2.5 4.5L6 8L9.5 4.5"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div
          className={`absolute left-0 right-0 mt-1 z-30 max-h-52 overflow-y-auto shadow-xl ${isDark ? "bg-zinc-950 text-white" : "bg-white text-black"
            }`}
        >
          {options.map((opt) => {
            const active = opt === value;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  onChange(opt);
                  setOpen(false);
                }}
                className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between transition-colors cursor-pointer ${active
                    ? isDark
                      ? "bg-white text-black font-medium"
                      : "bg-black text-white font-medium"
                    : isDark
                      ? "text-zinc-300 hover:bg-zinc-900"
                      : "text-zinc-700 hover:bg-zinc-100"
                  }`}
              >
                <span>{opt}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const BUSINESS_TYPES = [
  "Proprietorship",
  "Partnership",
  "LLP",
  "Private Limited",
  "HUF",
  "Other",
] as const;

const LICENCE_TYPES = [
  "GSTIN",
  "Trade Licence",
  "FSSAI",
  "Shop & Establishment",
  "PAN",
  "Udyam / MSME",
  "Other",
] as const;

const SETTLEMENT_CYCLES = ["T+1 Daily", "T+2", "Weekly"] as const;
const PICKUP_DAYS = ["Mon–Sat", "All 7 Days", "Mon–Fri"] as const;
const PACKAGING_MODES = [
  "Self-Packaged",
  "Ample Packaging Kit Required",
] as const;

function dataUrlToBlobUrl(dataUrl: string): string | null {
  try {
    const [header, base64] = dataUrl.split(",");
    if (!base64) return null;
    const mimeMatch = header.match(/data:([^;]+);/);
    const mime = mimeMatch ? mimeMatch[1] : "application/pdf";
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return URL.createObjectURL(new Blob([bytes], { type: mime }));
  } catch {
    return null;
  }
}

export function OnboardingAsrClient({ asrId }: { asrId: string }) {
  const router = useRouter();
  const k1VideoRef = useRef<HTMLVideoElement | null>(null);
  const k1CanvasRef = useRef<HTMLCanvasElement | null>(null);
  const personVideoRef = useRef<HTMLVideoElement | null>(null);
  const personCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  const [isDark, setIsDark] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [record, setRecord] = useState<AsrRecord | null>(null);
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [section1Expanded, setSection1Expanded] = useState(true);

  // Section 2: File Form K-1 state
  const [k1Mode, setK1Mode] = useState<"pdf" | "photos">("photos");
  const [k1PdfName, setK1PdfName] = useState<string>("");
  const [k1PdfUrl, setK1PdfUrl] = useState<string | null>(null);
  const [k1PdfBlobUrl, setK1PdfBlobUrl] = useState<string | null>(null);
  const [k1Pages, setK1Pages] = useState<[string | null, string | null, string | null]>([
    null,
    null,
    null,
  ]);
  const [activeK1Page, setActiveK1Page] = useState<0 | 1 | 2>(0);
  const [k1CamOpen, setK1CamOpen] = useState(false);
  const [k1CamError, setK1CamError] = useState<string | null>(null);
  const [k1Confirmed, setK1Confirmed] = useState(false);
  const [section2Expanded, setSection2Expanded] = useState(true);

  // Section 3: Business details, interviewed person (photo + 8s video) & licences
  const [section3Expanded, setSection3Expanded] = useState(true);
  const [businessConfirmed, setBusinessConfirmed] = useState(false);
  const [legalName, setLegalName] = useState("");
  const [businessType, setBusinessType] = useState("Proprietorship");
  const [authorisedRep, setAuthorisedRep] = useState("");
  const [productCategories, setProductCategories] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [registeredAddress, setRegisteredAddress] = useState("");

  const [interviewedName, setInterviewedName] = useState("");
  const [interviewedRole, setInterviewedRole] = useState("");
  const [interviewedEmail, setInterviewedEmail] = useState("");
  const [interviewedAddress, setInterviewedAddress] = useState("");
  const [captureModalMode, setCaptureModalMode] = useState<
    "photo" | "video" | null
  >(null);
  const [personCamError, setPersonCamError] = useState<string | null>(null);
  const [personPhoto, setPersonPhoto] = useState<string | null>(null);
  const [personVideoUrl, setPersonVideoUrl] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSecondsLeft, setRecordSecondsLeft] = useState(8);

  const [licences, setLicences] = useState<LicenceEntry[]>([
    { id: "lic-1", type: "GSTIN", number: "", expiryDate: "" },
  ]);

  // Section 4: Set up selling & submit
  const [section4Expanded, setSection4Expanded] = useState(true);
  const [accountHolder, setAccountHolder] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [settlementCycle, setSettlementCycle] = useState("T+1 Daily");
  const [pickupFromShop, setPickupFromShop] = useState(true);
  const [pickupAddress, setPickupAddress] = useState("");
  const [pickupContact, setPickupContact] = useState("");
  const [pickupTimings, setPickupTimings] = useState("10:00 AM – 07:00 PM");
  const [pickupDays, setPickupDays] = useState("Mon–Sat");
  const [orderCutoff, setOrderCutoff] = useState("05:00 PM");
  const [packagingMode, setPackagingMode] = useState("Self-Packaged");
  const [sameReturnAddress, setSameReturnAddress] = useState(true);
  const [returnAddress, setReturnAddress] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [submittedUnderReview, setSubmittedUnderReview] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("ample-theme");
    if (saved === "light") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsDark(false);
    }
    const target = normalizeAsrId(asrId);
    const found = getAllAsrRecords().find(
      (r) => normalizeAsrId(r.id) === target
    );
    setRecord(found ?? null);
    if (found?.k1Form) {
      setK1Mode(found.k1Form.mode);
      setK1PdfName(found.k1Form.pdfName ?? "");
      setK1PdfUrl(found.k1Form.pdfDataUrl ?? null);
      if (found.k1Form.pdfDataUrl) {
        setK1PdfBlobUrl(dataUrlToBlobUrl(found.k1Form.pdfDataUrl));
      }
      if (found.k1Form.pages) {
        setK1Pages(found.k1Form.pages);
      }
    }
    if (found) {
      setLegalName(found.businessDetails?.legalName ?? found.shopName);
      setBusinessType(found.businessDetails?.businessType ?? "Proprietorship");
      setAuthorisedRep(
        found.businessDetails?.authorisedRep ?? found.interviewedName
      );
      setProductCategories(
        found.businessDetails?.productCategories ?? found.mainProducts
      );
      setBusinessEmail(found.businessDetails?.businessEmail ?? found.email);
      setRegisteredAddress(
        found.businessDetails?.registeredAddress ?? found.address
      );
      setInterviewedName(
        found.businessDetails?.interviewedName ?? found.interviewedName
      );
      setInterviewedRole(
        found.businessDetails?.interviewedRole ?? found.role
      );
      setInterviewedEmail(
        found.businessDetails?.interviewedEmail ?? found.email
      );
      setInterviewedAddress(
        found.businessDetails?.interviewedAddress ?? found.address
      );
      if (found.businessDetails?.interviewedPhoto) {
        setPersonPhoto(found.businessDetails.interviewedPhoto);
      }
      if (found.businessDetails?.licences?.length) {
        setLicences(found.businessDetails.licences);
      }
      setAccountHolder(
        found.sellingSetup?.accountHolder ?? found.interviewedName
      );
      setAccountNumber(found.sellingSetup?.accountNumber ?? "");
      setIfsc(found.sellingSetup?.ifsc ?? "");
      setSettlementCycle(found.sellingSetup?.settlementCycle ?? "T+1 Daily");
      setPickupFromShop(found.sellingSetup?.pickupFromShop ?? true);
      setPickupAddress(
        found.sellingSetup?.pickupAddress ??
        `${found.locality} — ${found.address}`
      );
      setPickupContact(
        found.sellingSetup?.pickupContact ??
        `${found.interviewedName} (${found.primaryMobile})`
      );
      setPickupTimings(
        found.sellingSetup?.pickupTimings ?? "10:00 AM – 07:00 PM"
      );
      setPickupDays(found.sellingSetup?.pickupDays ?? "Mon–Sat");
      setOrderCutoff(found.sellingSetup?.orderCutoff ?? "05:00 PM");
      setPackagingMode(
        found.sellingSetup?.packagingMode ?? "Self-Packaged"
      );
      setReturnAddress(
        found.sellingSetup?.returnAddress ??
        `${found.locality} — ${found.address}`
      );
      if (found.status === "Under review" || found.sellingSetup) {
        setSubmittedUnderReview(true);
        setTermsAccepted(true);
      }
    }
  }, [asrId]);

  // Camera stream for Interviewed Person live photo & 8s video overlay modal
  useEffect(() => {
    if (!captureModalMode) return;
    let stream: MediaStream | null = null;
    let cancelled = false;

    async function startPersonCam() {
      setPersonCamError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setPersonCamError("Camera access is not supported in this browser.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
          audio: captureModalMode === "video",
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (personVideoRef.current) {
          personVideoRef.current.srcObject = stream;
          await personVideoRef.current.play();
        }
      } catch {
        // Retry video-only if mic permission is unavailable
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user" },
            audio: false,
          });
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          if (personVideoRef.current) {
            personVideoRef.current.srcObject = stream;
            await personVideoRef.current.play();
          }
        } catch {
          if (!cancelled) {
            setPersonCamError("Camera permission denied or unavailable.");
          }
        }
      }
    }

    startPersonCam();

    return () => {
      cancelled = true;
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [captureModalMode]);

  // Camera stream for K-1 3-page photo capture
  useEffect(() => {
    if (!k1CamOpen || !section2Expanded || k1Mode !== "photos") return;
    let stream: MediaStream | null = null;
    let cancelled = false;

    async function startK1Cam() {
      setK1CamError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setK1CamError("Camera access is not supported in this browser.");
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
        if (k1VideoRef.current) {
          k1VideoRef.current.srcObject = stream;
          await k1VideoRef.current.play();
        }
      } catch {
        if (!cancelled) {
          setK1CamError("Camera permission denied or unavailable.");
        }
      }
    }

    startK1Cam();

    return () => {
      cancelled = true;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [k1CamOpen, section2Expanded, k1Mode]);

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      window.localStorage.setItem("ample-theme", next ? "dark" : "light");
      return next;
    });
  };

  const handleConfirmLocation = () => {
    if (!record?.coordinates) return;
    playConfirmChime();
    setLocationConfirmed(true);
    setSection1Expanded(false);
    appendImmutableLog({
      action: "CONFIRM_SHOP_LOCATION",
      target: `${record.id.slice(0, 4)} ${record.id.slice(4)} · ${record.shopName}`,
      summary: "Confirmed shop details and entrance map pin during onboarding",
      metadata: {
        Coordinates: `${record.coordinates.lat.toFixed(4)}° N, ${record.coordinates.lng.toFixed(4)}° E`,
        Merchant: `${record.interviewedName} (${record.primaryMobile})`,
      },
    });
  };

  const handleK1PdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setK1PdfName(file.name);
    const blobUrl = URL.createObjectURL(file);
    setK1PdfBlobUrl(blobUrl);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setK1PdfUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleK1PageUpload = (
    pageIndex: 0 | 1 | 2,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setK1Pages((prev) => {
          const next = [...prev] as [string | null, string | null, string | null];
          next[pageIndex] = reader.result as string;
          return next;
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCaptureK1Page = () => {
    const vid = k1VideoRef.current;
    const canvas = k1CanvasRef.current;
    if (!vid || !canvas || vid.videoWidth === 0) return;

    canvas.width = vid.videoWidth;
    canvas.height = vid.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    setK1Pages((prev) => {
      const next = [...prev] as [string | null, string | null, string | null];
      next[activeK1Page] = dataUrl;
      return next;
    });
    if (activeK1Page < 2) {
      setActiveK1Page((activeK1Page + 1) as 0 | 1 | 2);
    } else {
      setK1CamOpen(false);
    }
  };

  const k1Ready =
    k1Mode === "pdf"
      ? Boolean(k1PdfUrl)
      : Boolean(k1Pages[0] && k1Pages[1] && k1Pages[2]);

  const handleConfirmK1 = () => {
    if (!record || !k1Ready) return;
    const payload: K1FormRecord = {
      mode: k1Mode,
      pdfName: k1Mode === "pdf" ? k1PdfName : undefined,
      pdfDataUrl: k1Mode === "pdf" ? k1PdfUrl ?? undefined : undefined,
      pages: k1Mode === "photos" ? k1Pages : undefined,
      filedAt: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };
    const updated = saveK1Form(record.id, payload);
    if (updated) setRecord(updated);
    playConfirmChime();
    setK1Confirmed(true);
    setK1CamOpen(false);
    setSection2Expanded(false);
    appendImmutableLog({
      action: "CONFIRM_K1_FILING",
      target: `${record.id.slice(0, 4)} ${record.id.slice(4)} · ${record.shopName}`,
      summary: "Linked signed Form K-1 to ASR record during onboarding",
      metadata: {
        Format: k1Mode === "pdf" ? `PDF (${k1PdfName})` : "3 Page Photos",
        "Filed Date": payload.filedAt,
      },
    });
  };

  const handleCapturePersonPhoto = () => {
    const vid = personVideoRef.current;
    const canvas = personCanvasRef.current;
    if (!vid || !canvas || vid.videoWidth === 0) return;

    canvas.width = vid.videoWidth;
    canvas.height = vid.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    setPersonPhoto(canvas.toDataURL("image/jpeg", 0.85));
    playConfirmChime();
    setCaptureModalMode(null);
  };

  const handleRecord8SecVideo = () => {
    const vid = personVideoRef.current;
    const stream = vid?.srcObject as MediaStream | null;
    if (!stream || typeof MediaRecorder === "undefined" || isRecording) return;

    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(stream);
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      setPersonVideoUrl(url);
      setIsRecording(false);
      setRecordSecondsLeft(8);
      playConfirmChime();
      setCaptureModalMode(null);
    };

    setPersonVideoUrl(null);
    setIsRecording(true);
    setRecordSecondsLeft(8);
    recorder.start();

    let remaining = 8;
    const countdown = setInterval(() => {
      remaining -= 1;
      setRecordSecondsLeft(Math.max(0, remaining));
      if (remaining <= 0) {
        clearInterval(countdown);
        if (recorder.state !== "inactive") {
          recorder.stop();
        }
      }
    }, 1000);
  };

  const addLicenceRow = () => {
    setLicences((prev) => [
      ...prev,
      {
        id: `lic-${Date.now()}`,
        type: "Trade Licence",
        number: "",
        expiryDate: "",
      },
    ]);
  };

  const updateLicenceRow = (
    id: string,
    patch: Partial<LicenceEntry>
  ) => {
    setLicences((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const handleLicenceDocUpload = (
    id: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateLicenceRow(id, {
          docName: file.name,
          docDataUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const removeLicenceRow = (id: string) => {
    setLicences((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const handleConfirmBusiness = (e: React.FormEvent) => {
    e.preventDefault();
    if (!record) return;
    const payload: BusinessDetailsRecord = {
      legalName,
      businessType,
      authorisedRep,
      productCategories,
      businessEmail,
      registeredAddress,
      interviewedName,
      interviewedRole,
      interviewedEmail,
      interviewedAddress,
      interviewedPhoto: personPhoto ?? undefined,
      interviewedVideoRecorded: Boolean(personVideoUrl),
      licences,
      verifiedAt: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };
    const updated = saveBusinessDetails(record.id, payload);
    if (updated) setRecord(updated);
    playConfirmChime();
    setBusinessConfirmed(true);
    setCaptureModalMode(null);
    setSection3Expanded(false);
    appendImmutableLog({
      action: "CONFIRM_BUSINESS_LICENCES",
      target: `${record.id.slice(0, 4)} ${record.id.slice(4)} · ${legalName}`,
      summary: "Verified legal business details, interviewed person, and licences",
      metadata: {
        "Business Type": businessType,
        Interviewed: `${interviewedName} (${interviewedRole})`,
        Licences: `${licences.length} registered`,
      },
    });
  };

  const handleOpenPrintableA4 = () => {
    if (!record) return;
    const resolvedPickupAddress = pickupFromShop
      ? `${record.locality} — ${record.address}`
      : pickupAddress;
    const resolvedReturnAddress = sameReturnAddress
      ? resolvedPickupAddress
      : returnAddress;

    saveSellingDraft(record.id, {
      accountHolder,
      accountNumber,
      ifsc: ifsc.toUpperCase(),
      settlementCycle,
      pickupFromShop,
      pickupAddress: resolvedPickupAddress,
      pickupContact,
      pickupTimings,
      pickupDays,
      orderCutoff,
      packagingMode,
      returnAddress: resolvedReturnAddress,
      termsAccepted,
      submittedBy: `${CURRENT_EMPLOYEE.name} (${CURRENT_EMPLOYEE.id})`,
      submittedAt: record.sellingSetup?.submittedAt || "Draft",
    });

    router.push(`/options/onboarding/${record.id}/print`);
  };

  const handleSubmitForReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!record || !termsAccepted) return;

    const resolvedPickupAddress = pickupFromShop
      ? `${record.locality} — ${record.address}`
      : pickupAddress;
    const resolvedReturnAddress = sameReturnAddress
      ? resolvedPickupAddress
      : returnAddress;

    const now = new Date();
    const submittedAt = `${now.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })} · ${now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })}`;

    const payload: SellingSetupRecord = {
      accountHolder,
      accountNumber,
      ifsc: ifsc.toUpperCase(),
      settlementCycle,
      pickupFromShop,
      pickupAddress: resolvedPickupAddress,
      pickupContact,
      pickupTimings,
      pickupDays,
      orderCutoff,
      packagingMode,
      returnAddress: resolvedReturnAddress,
      termsAccepted,
      submittedBy: `${CURRENT_EMPLOYEE.name} (${CURRENT_EMPLOYEE.id})`,
      submittedAt,
    };

    const updated = submitSellingSetup(record.id, payload);
    if (updated) setRecord(updated);
    playConfirmChime();
    setSubmittedUnderReview(true);
    setSection4Expanded(false);
    appendImmutableLog({
      action: "SUBMIT_FOR_REVIEW",
      target: `${record.id.slice(0, 4)} ${record.id.slice(4)} · ${record.shopName}`,
      summary: "Submitted complete ASR onboarding for review",
      metadata: {
        Status: "Under review",
        "Payout Holder": accountHolder,
        IFSC: ifsc.toUpperCase(),
        "Submitted By": payload.submittedBy,
      },
    });
  };

  const fieldInputClass = `w-full rounded-none px-3.5 py-2.5 text-sm focus:outline-none transition-colors ${isDark
      ? "bg-black text-white placeholder:text-zinc-600 focus:bg-zinc-950"
      : "bg-white text-black placeholder:text-zinc-400 focus:bg-zinc-50"
    }`;

  const mapAsrHref = record
    ? `/options/map_asr?id=${record.id}&returnTo=/options/onboarding/${record.id}`
    : "/options/map_asr";

  return (
    <div
      id="top"
      className={`min-h-screen flex flex-col transition-colors duration-300 ${isDark ? "bg-black text-white" : "bg-white text-black"
        }`}
    >
      <TopNav
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 md:px-10 pt-6 sm:pt-8 pb-16 sm:pb-20">
        {/* Top Bar */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link
              href="/options"
              className={`inline-block text-xs tracking-wider uppercase mb-3 transition-colors ${isDark
                  ? "text-zinc-500 hover:text-white"
                  : "text-zinc-500 hover:text-black"
                }`}
            >
              ← Back to Options
            </Link>
            <h1 className="text-2xl font-medium tracking-tight">
              Seller Onboarding
            </h1>
          </div>

          <span
            className={`rounded-full px-3.5 py-1 text-xs tabular-nums tracking-wider ${isDark
                ? "bg-zinc-900 text-zinc-300"
                : "bg-zinc-100 text-zinc-700"
              }`}
          >
            ASR {normalizeAsrId(asrId).slice(0, 4)}{" "}
            {normalizeAsrId(asrId).slice(4)}
          </span>
        </div>

        {!record ? (
          <div
            className={`p-10 text-center ${isDark ? "bg-zinc-900" : "bg-zinc-100"
              }`}
          >
            <p className="text-base font-medium">
              No ASR record found for &ldquo;{asrId}&rdquo;
            </p>
            <Link
              href="/options"
              className={`inline-block mt-5 px-5 py-2.5 text-xs font-medium uppercase tracking-wider ${isDark ? "bg-white text-black" : "bg-black text-white"
                }`}
            >
              Back to Options
            </Link>
          </div>
        ) : (
          <>
            <section
              className={`p-5 sm:p-6 ${isDark ? "bg-zinc-900/70" : "bg-zinc-100/80"
                }`}
            >
              {/* Collapsible Section Header */}
              <button
                type="button"
                onClick={() => setSection1Expanded((prev) => !prev)}
                aria-expanded={section1Expanded}
                className="w-full text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div>
                  <h2 className="text-base font-medium tracking-tight">
                    1. Confirm shop &amp; location
                  </h2>
                  {!section1Expanded && locationConfirmed && record.coordinates && (
                    <p
                      className={`text-xs mt-1 tabular-nums ${isDark ? "text-zinc-400" : "text-zinc-500"
                        }`}
                    >
                      {record.shopName} · {record.coordinates.lat.toFixed(4)}° N,{" "}
                      {record.coordinates.lng.toFixed(4)}° E
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {locationConfirmed && (
                    <span
                      className={`rounded-full px-3 py-1 text-[11px] font-medium uppercase tracking-wider ${isDark
                          ? "bg-white text-black"
                          : "bg-black text-white"
                        }`}
                    >
                      Confirmed
                    </span>
                  )}
                  <svg
                    viewBox="0 0 12 12"
                    fill="none"
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${isDark ? "text-zinc-400" : "text-zinc-500"
                      } ${section1Expanded ? "rotate-180" : ""}`}
                  >
                    <path
                      d="M2.5 4.5L6 8L9.5 4.5"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </button>

              {section1Expanded && (
                <div className="mt-6 space-y-6">

                  {/* Shop & Merchant Details Review */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className={`p-4 ${isDark ? "bg-zinc-900" : "bg-zinc-100"}`}>
                      <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
                        Shop Name
                      </span>
                      <p className="text-sm font-medium">{record.shopName}</p>
                    </div>

                    <div className={`p-4 ${isDark ? "bg-zinc-900" : "bg-zinc-100"}`}>
                      <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
                        Merchant Contact
                      </span>
                      <p className="text-sm font-medium">
                        {record.interviewedName} · {record.role}
                      </p>
                    </div>

                    <div className={`p-4 ${isDark ? "bg-zinc-900" : "bg-zinc-100"}`}>
                      <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
                        Address
                      </span>
                      <p className="text-sm">
                        {record.locality} — {record.address}
                      </p>
                    </div>

                    <div className={`p-4 ${isDark ? "bg-zinc-900" : "bg-zinc-100"}`}>
                      <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
                        Mobile Number
                      </span>
                      <p className="text-sm font-medium tabular-nums">
                        {record.primaryMobile}
                        {record.secondaryMobile ? ` · ${record.secondaryMobile}` : ""}
                      </p>
                    </div>
                  </div>

                  {/* Saved Map Pin with Latitude & Longitude */}
                  <div className={`p-5 space-y-4 ${isDark ? "bg-zinc-900" : "bg-zinc-100"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
                          Saved Map Pin
                        </span>
                        {record.coordinates ? (
                          <p className="text-sm font-medium tabular-nums mt-0.5">
                            Latitude: {record.coordinates.lat.toFixed(6)} · Longitude:{" "}
                            {record.coordinates.lng.toFixed(6)}
                          </p>
                        ) : (
                          <p className="text-sm text-amber-400 mt-0.5">
                            No map pin saved yet for this shop
                          </p>
                        )}
                      </div>

                      <Link
                        href={mapAsrHref}
                        className={`px-4 py-2 text-xs font-medium uppercase tracking-wider transition-colors ${isDark
                            ? "bg-black text-zinc-200 hover:text-white"
                            : "bg-white text-zinc-800 hover:text-black"
                          }`}
                      >
                        {record.coordinates ? "Update Pin in Map ASR" : "Open Map ASR"}
                      </Link>
                    </div>

                    {record.coordinates && (
                      <div className="h-[320px] overflow-hidden relative">
                        <RealtimeOsmMap
                          storeCoords={record.coordinates}
                          storeName={record.shopName}
                          userCoords={null}
                          isDark={isDark}
                          fitTrigger={0}
                        />
                      </div>
                    )}
                  </div>

                  {/* Store Photos: Outside & Inside */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {(
                      [
                        {
                          key: "outside",
                          label: "Outside Store Photo",
                          src: record.photos?.outside,
                        },
                        {
                          key: "inside",
                          label: "Inside Store Photo",
                          src: record.photos?.inside,
                        },
                      ] as const
                    ).map((photo) => (
                      <div
                        key={photo.key}
                        className={`p-4 space-y-3 ${isDark ? "bg-zinc-900" : "bg-zinc-100"
                          }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                            {photo.label}
                          </span>
                          {!photo.src && (
                            <Link
                              href={mapAsrHref}
                              className="text-[11px] uppercase tracking-wider underline underline-offset-4 opacity-75 hover:opacity-100"
                            >
                              Capture in Map ASR
                            </Link>
                          )}
                        </div>

                        <div
                          className={`aspect-[16/10] flex items-center justify-center overflow-hidden ${isDark ? "bg-black" : "bg-white"
                            }`}
                        >
                          {photo.src ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={photo.src}
                              alt={photo.label}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[11px] uppercase tracking-wider text-zinc-500">
                              Not captured
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Completion Action */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                    <p
                      className={`text-xs ${isDark ? "text-zinc-400" : "text-zinc-500"
                        }`}
                    >
                      Verify the pin marks the correct shop entrance before confirming.
                    </p>

                    <button
                      type="button"
                      disabled={!record.coordinates || locationConfirmed}
                      onClick={handleConfirmLocation}
                      className={`px-7 py-3 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-40 ${isDark
                          ? "bg-white text-black hover:bg-zinc-200"
                          : "bg-black text-white hover:bg-zinc-800"
                        }`}
                    >
                      {locationConfirmed
                        ? "Shop Location Confirmed"
                        : "Confirm shop location"}
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Section 2: File Form K-1 */}
            <section
              className={`mt-5 p-5 sm:p-6 ${isDark ? "bg-zinc-900/70" : "bg-zinc-100/80"
                }`}
            >
              <button
                type="button"
                onClick={() => setSection2Expanded((prev) => !prev)}
                aria-expanded={section2Expanded}
                className="w-full text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div>
                  <h2 className="text-base font-medium tracking-tight">
                    2. File Form K-1
                  </h2>
                  {!section2Expanded && k1Confirmed && (
                    <p
                      className={`text-xs mt-1 ${isDark ? "text-zinc-400" : "text-zinc-500"
                        }`}
                    >
                      Signed Form K-1 linked (
                      {k1Mode === "pdf" ? k1PdfName || "PDF" : "3 Pages"})
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {k1Confirmed && (
                    <span
                      className={`rounded-full px-3 py-1 text-[11px] font-medium uppercase tracking-wider ${isDark ? "bg-white text-black" : "bg-black text-white"
                        }`}
                    >
                      Confirmed
                    </span>
                  )}
                  <svg
                    viewBox="0 0 12 12"
                    fill="none"
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${isDark ? "text-zinc-400" : "text-zinc-500"
                      } ${section2Expanded ? "rotate-180" : ""}`}
                  >
                    <path
                      d="M2.5 4.5L6 8L9.5 4.5"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </button>

              {section2Expanded && (
                <div className="mt-6 space-y-5">
                  {record.k1Form && (
                    <div
                      className={`p-3.5 text-xs flex items-center justify-between ${isDark ? "bg-black text-zinc-300" : "bg-white text-zinc-700"
                        }`}
                    >
                      <span>
                        Existing Form K-1 copy found (filed {record.k1Form.filedAt})
                      </span>
                      <span className="uppercase tracking-wider text-[10px] text-zinc-500">
                        Review &amp; Confirm
                      </span>
                    </div>
                  )}

                  {/* Mode Switcher: 3 Page Photos vs Single PDF */}
                  <div className="flex items-center gap-2">
                    {(
                      [
                        { id: "photos", label: "3 Page Photos" },
                        { id: "pdf", label: "Upload One PDF" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setK1Mode(m.id);
                          if (m.id === "pdf") setK1CamOpen(false);
                        }}
                        className={`px-4 py-2 text-xs font-medium uppercase tracking-wider transition-colors cursor-pointer ${k1Mode === m.id
                            ? isDark
                              ? "bg-white text-black"
                              : "bg-black text-white"
                            : isDark
                              ? "bg-black text-zinc-400 hover:text-white"
                              : "bg-white text-zinc-600 hover:text-black"
                          }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {/* PDF Upload & Preview */}
                  {k1Mode === "pdf" && (
                    <div className="space-y-4">
                      <label
                        className={`block p-6 text-center cursor-pointer transition-colors ${isDark
                            ? "bg-black hover:bg-zinc-950 text-zinc-300"
                            : "bg-white hover:bg-zinc-50 text-zinc-700"
                          }`}
                      >
                        <input
                          type="file"
                          accept="application/pdf"
                          onChange={handleK1PdfUpload}
                          className="hidden"
                        />
                        <span className="block text-xs font-medium uppercase tracking-wider">
                          {k1PdfName ? `Selected: ${k1PdfName}` : "Choose Form K-1 PDF"}
                        </span>
                        <span className="block text-[11px] text-zinc-500 mt-1">
                          Single PDF containing all three signed pages
                        </span>
                      </label>

                      {k1PdfBlobUrl && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-zinc-400">
                              PDF Preview ({k1PdfName})
                            </span>
                            <a
                              href={k1PdfBlobUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1 text-[11px] uppercase tracking-wider bg-white text-black hover:bg-zinc-200 transition-colors"
                            >
                              Open PDF in New Tab
                            </a>
                          </div>
                          <div className="h-[420px] bg-white overflow-hidden">
                            <embed
                              src={k1PdfBlobUrl}
                              type="application/pdf"
                              className="w-full h-full"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3-Page Photo Capture / Upload & Previews */}
                  {k1Mode === "photos" && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`text-xs ${isDark ? "text-zinc-400" : "text-zinc-500"
                            }`}
                        >
                          Capture or upload all 3 pages to verify handwritten ASR,
                          page order, and signatures.
                        </span>
                        <button
                          type="button"
                          onClick={() => setK1CamOpen((prev) => !prev)}
                          className={`px-3.5 py-1.5 text-xs font-medium uppercase tracking-wider cursor-pointer ${isDark
                              ? "bg-black text-zinc-200 hover:text-white"
                              : "bg-white text-zinc-800 hover:text-black"
                            }`}
                        >
                          {k1CamOpen ? "Close Camera" : "Open Camera"}
                        </button>
                      </div>

                      {k1CamOpen && (
                        <div className="relative w-full aspect-[4/3] sm:aspect-[16/9] bg-black overflow-hidden">
                          <video
                            ref={k1VideoRef}
                            playsInline
                            muted
                            className="w-full h-full object-cover"
                          />
                          <canvas ref={k1CanvasRef} className="hidden" />
                          {k1CamError && (
                            <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
                              <p className="text-xs text-zinc-300">{k1CamError}</p>
                            </div>
                          )}
                          <div className="absolute bottom-3 inset-x-3 flex items-center justify-between">
                            <span className="px-3 py-1 text-[11px] uppercase tracking-wider bg-black/75 text-white">
                              Page {activeK1Page + 1} of 3
                            </span>
                            <button
                              type="button"
                              disabled={Boolean(k1CamError)}
                              onClick={handleCaptureK1Page}
                              className="px-5 py-2 text-xs font-semibold uppercase tracking-wider bg-white text-black hover:bg-zinc-200 cursor-pointer disabled:opacity-40"
                            >
                              Capture Page {activeK1Page + 1}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* 3 Page Previews */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {([0, 1, 2] as const).map((idx) => {
                          const src = k1Pages[idx];
                          return (
                            <div
                              key={idx}
                              className={`p-3 space-y-2 ${isDark ? "bg-black" : "bg-white"
                                }`}
                            >
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium">
                                  Page {idx + 1}
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveK1Page(idx);
                                      setK1CamOpen(true);
                                    }}
                                    className="text-[10px] uppercase tracking-wider text-zinc-400 hover:text-white cursor-pointer"
                                  >
                                    Cam
                                  </button>
                                  <label className="text-[10px] uppercase tracking-wider text-zinc-400 hover:text-white cursor-pointer">
                                    Upload
                                    <input
                                      type="file"
                                      accept="image/*"
                                      onChange={(e) => handleK1PageUpload(idx, e)}
                                      className="hidden"
                                    />
                                  </label>
                                </div>
                              </div>

                              <div
                                className={`aspect-[3/4] flex items-center justify-center overflow-hidden ${isDark ? "bg-zinc-900" : "bg-zinc-100"
                                  }`}
                              >
                                {src ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={src}
                                    alt={`Form K-1 Page ${idx + 1}`}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <span className="text-[11px] uppercase tracking-wider text-zinc-500">
                                    Page {idx + 1}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                    <p
                      className={`text-xs ${isDark ? "text-zinc-400" : "text-zinc-500"
                        }`}
                    >
                      Check handwritten ASR, page order (1–3), and signatures.
                    </p>

                    <button
                      type="button"
                      disabled={!k1Ready || k1Confirmed}
                      onClick={handleConfirmK1}
                      className={`px-7 py-3 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-40 ${isDark
                          ? "bg-white text-black hover:bg-zinc-200"
                          : "bg-black text-white hover:bg-zinc-800"
                        }`}
                    >
                      {k1Confirmed ? "K-1 Filing Confirmed" : "Confirm K-1 filing"}
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Section 3: Enter business details & licences */}
            <section
              className={`mt-5 p-5 sm:p-6 ${isDark ? "bg-zinc-900/70" : "bg-zinc-100/80"
                }`}
            >
              <button
                type="button"
                onClick={() => setSection3Expanded((prev) => !prev)}
                aria-expanded={section3Expanded}
                className="w-full text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div>
                  <h2 className="text-base font-medium tracking-tight">
                    3. Enter business details &amp; licences
                  </h2>
                  {!section3Expanded && businessConfirmed && (
                    <p
                      className={`text-xs mt-1 ${isDark ? "text-zinc-400" : "text-zinc-500"
                        }`}
                    >
                      {legalName} · {businessType} · {licences.length} licence(s)
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {businessConfirmed && (
                    <span
                      className={`rounded-full px-3 py-1 text-[11px] font-medium uppercase tracking-wider ${isDark ? "bg-white text-black" : "bg-black text-white"
                        }`}
                    >
                      Confirmed
                    </span>
                  )}
                  <svg
                    viewBox="0 0 12 12"
                    fill="none"
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${isDark ? "text-zinc-400" : "text-zinc-500"
                      } ${section3Expanded ? "rotate-180" : ""}`}
                  >
                    <path
                      d="M2.5 4.5L6 8L9.5 4.5"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </button>

              {section3Expanded && (
                <form onSubmit={handleConfirmBusiness} className="mt-6 space-y-8">
                  {/* 3A: Legal Business Details */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                      Legal Business Details
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Legal business name
                        </label>
                        <input
                          type="text"
                          required
                          value={legalName}
                          onChange={(e) => setLegalName(e.target.value)}
                          className={fieldInputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Business type
                        </label>
                        <CustomSelect
                          value={businessType}
                          options={BUSINESS_TYPES}
                          onChange={setBusinessType}
                          isDark={isDark}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Owner or authorised representative
                        </label>
                        <input
                          type="text"
                          required
                          value={authorisedRep}
                          onChange={(e) => setAuthorisedRep(e.target.value)}
                          className={fieldInputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Product categories
                        </label>
                        <input
                          type="text"
                          required
                          value={productCategories}
                          onChange={(e) => setProductCategories(e.target.value)}
                          className={fieldInputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Official business email
                        </label>
                        <input
                          type="email"
                          required
                          value={businessEmail}
                          onChange={(e) => setBusinessEmail(e.target.value)}
                          className={fieldInputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Registered business address
                        </label>
                        <input
                          type="text"
                          required
                          value={registeredAddress}
                          onChange={(e) => setRegisteredAddress(e.target.value)}
                          className={fieldInputClass}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 3B: Interviewed Person Details + Live Photo & 8s Video Cards */}
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                        Interviewed Person &amp; Live Verification
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Person interviewed name
                        </label>
                        <input
                          type="text"
                          required
                          value={interviewedName}
                          onChange={(e) => setInterviewedName(e.target.value)}
                          className={fieldInputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Role in the business
                        </label>
                        <input
                          type="text"
                          required
                          value={interviewedRole}
                          onChange={(e) => setInterviewedRole(e.target.value)}
                          className={fieldInputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Personal / work email
                        </label>
                        <input
                          type="email"
                          required
                          value={interviewedEmail}
                          onChange={(e) => setInterviewedEmail(e.target.value)}
                          className={fieldInputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Correspondence address
                        </label>
                        <input
                          type="text"
                          required
                          value={interviewedAddress}
                          onChange={(e) => setInterviewedAddress(e.target.value)}
                          className={fieldInputClass}
                        />
                      </div>
                    </div>

                    {/* Live Photo & 8s Live Video Cards (Click opens Overlay Modal) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {/* Live Photo Card */}
                      <div
                        className={`p-3.5 flex flex-col justify-between gap-3 ${isDark ? "bg-black" : "bg-white"
                          }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                            Live Photo
                          </span>
                          {personPhoto && (
                            <button
                              type="button"
                              onClick={() => setPersonPhoto(null)}
                              className="text-[10px] uppercase tracking-wider text-zinc-400 hover:text-white cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                        <div
                          className={`aspect-[16/10] flex items-center justify-center overflow-hidden ${isDark ? "bg-zinc-950" : "bg-zinc-100"
                            }`}
                        >
                          {personPhoto ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={personPhoto}
                              alt="Interviewed person"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[11px] text-zinc-500 uppercase tracking-wider">
                              Ready
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setCaptureModalMode("photo")}
                          className={`w-full py-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${isDark
                              ? "bg-white text-black hover:bg-zinc-200"
                              : "bg-black text-white hover:bg-zinc-800"
                            }`}
                        >
                          {personPhoto ? "Retake Photo" : "Capture Photo"}
                        </button>
                      </div>

                      {/* 8s Live Video Card */}
                      <div
                        className={`p-3.5 flex flex-col justify-between gap-3 ${isDark ? "bg-black" : "bg-white"
                          }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                            8s Live Video
                          </span>
                          {personVideoUrl && (
                            <button
                              type="button"
                              onClick={() => setPersonVideoUrl(null)}
                              className="text-[10px] uppercase tracking-wider text-zinc-400 hover:text-white cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                        <div
                          className={`aspect-[16/10] flex items-center justify-center overflow-hidden ${isDark ? "bg-zinc-950" : "bg-zinc-100"
                            }`}
                        >
                          {personVideoUrl ? (
                            <video
                              src={personVideoUrl}
                              controls
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[11px] text-zinc-500 uppercase tracking-wider">
                              Ready
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setCaptureModalMode("video")}
                          className={`w-full py-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${isDark
                              ? "bg-white text-black hover:bg-zinc-200"
                              : "bg-black text-white hover:bg-zinc-800"
                            }`}
                        >
                          {personVideoUrl ? "Re-record 8s Video" : "8s Video"}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 3C: Registrations & Licences */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                        Registrations &amp; Licences
                      </h3>
                      <button
                        type="button"
                        onClick={addLicenceRow}
                        className={`px-3.5 py-1.5 text-xs font-medium uppercase tracking-wider cursor-pointer ${isDark
                            ? "bg-black text-zinc-200 hover:text-white"
                            : "bg-white text-zinc-800 hover:text-black"
                          }`}
                      >
                        + Add Licence
                      </button>
                    </div>

                    <div className="space-y-3">
                      {licences.map((lic, index) => (
                        <div
                          key={lic.id}
                          className={`p-4 space-y-3 ${isDark ? "bg-black/60" : "bg-white"
                            }`}
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-zinc-400">
                              Licence 0{index + 1}
                            </span>
                            {licences.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeLicenceRow(lic.id)}
                                className="text-[11px] uppercase tracking-wider text-zinc-500 hover:text-white cursor-pointer"
                              >
                                Remove
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <CustomSelect
                              value={lic.type}
                              options={LICENCE_TYPES}
                              onChange={(val) =>
                                updateLicenceRow(lic.id, { type: val })
                              }
                              isDark={isDark}
                            />

                            <input
                              type="text"
                              required
                              value={lic.number}
                              onChange={(e) =>
                                updateLicenceRow(lic.id, {
                                  number: e.target.value,
                                })
                              }
                              placeholder="Registration / Licence No."
                              className={fieldInputClass}
                            />

                            <input
                              type="date"
                              value={lic.expiryDate || ""}
                              onChange={(e) =>
                                updateLicenceRow(lic.id, {
                                  expiryDate: e.target.value,
                                })
                              }
                              title="Expiry date (if applicable)"
                              className={fieldInputClass}
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <label
                              className={`px-3.5 py-2 text-[11px] uppercase tracking-wider cursor-pointer ${isDark
                                  ? "bg-zinc-900 text-zinc-300 hover:text-white"
                                  : "bg-zinc-100 text-zinc-700 hover:text-black"
                                }`}
                            >
                              {lic.docName
                                ? `Document: ${lic.docName}`
                                : "Upload Document Copy"}
                              <input
                                type="file"
                                accept="image/*,application/pdf"
                                onChange={(e) => handleLicenceDocUpload(lic.id, e)}
                                className="hidden"
                              />
                            </label>
                            {lic.docDataUrl && (
                              <div className="flex items-center gap-3">
                                <span className="text-[11px] text-zinc-400">
                                  Copy attached
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateLicenceRow(lic.id, {
                                      docName: undefined,
                                      docDataUrl: undefined,
                                    })
                                  }
                                  className={`px-2.5 py-1 text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${isDark
                                      ? "bg-zinc-900 text-zinc-400 hover:text-white"
                                      : "bg-zinc-100 text-zinc-600 hover:text-black"
                                    }`}
                                >
                                  Remove File
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                    <p
                      className={`text-xs ${isDark ? "text-zinc-400" : "text-zinc-500"
                        }`}
                    >
                      Check all entries against the merchant&apos;s documents.
                    </p>

                    <button
                      type="submit"
                      disabled={businessConfirmed}
                      className={`px-7 py-3 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-40 ${isDark
                          ? "bg-white text-black hover:bg-zinc-200"
                          : "bg-black text-white hover:bg-zinc-800"
                        }`}
                    >
                      {businessConfirmed
                        ? "Business Details Confirmed"
                        : "Confirm business details & licences"}
                    </button>
                  </div>
                </form>
              )}
            </section>

            {/* Section 4: Set up selling & submit */}
            <section
              className={`mt-5 p-5 sm:p-6 ${isDark ? "bg-zinc-900/70" : "bg-zinc-100/80"
                }`}
            >
              <button
                type="button"
                onClick={() => setSection4Expanded((prev) => !prev)}
                aria-expanded={section4Expanded}
                className="w-full text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div>
                  <h2 className="text-base font-medium tracking-tight">
                    4. Set up selling &amp; submit
                  </h2>
                  {submittedUnderReview && record.sellingSetup && (
                    <p
                      className={`text-xs mt-1 ${isDark ? "text-zinc-400" : "text-zinc-500"
                        }`}
                    >
                      Submitted by {record.sellingSetup.submittedBy} ·{" "}
                      {record.sellingSetup.submittedAt}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {submittedUnderReview && (
                    <span
                      className={`rounded-full px-3 py-1 text-[11px] font-medium uppercase tracking-wider ${isDark ? "bg-white text-black" : "bg-black text-white"
                        }`}
                    >
                      Under review
                    </span>
                  )}
                  <svg
                    viewBox="0 0 12 12"
                    fill="none"
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${isDark ? "text-zinc-400" : "text-zinc-500"
                      } ${section4Expanded ? "rotate-180" : ""}`}
                  >
                    <path
                      d="M2.5 4.5L6 8L9.5 4.5"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </button>

              {section4Expanded && (
                <form
                  onSubmit={handleSubmitForReview}
                  className="mt-6 space-y-8"
                >
                  {/* 4A: Payout Bank Details */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                      Payout Account &amp; Settlement
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Payout account holder name
                        </label>
                        <input
                          type="text"
                          required
                          value={accountHolder}
                          onChange={(e) => setAccountHolder(e.target.value)}
                          placeholder="As per bank passbook"
                          className={fieldInputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Bank account number (optional)
                        </label>
                        <input
                          type="text"
                          value={accountNumber}
                          onChange={(e) => setAccountNumber(e.target.value)}
                          placeholder="Optional — can be added later in app"
                          className={fieldInputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          IFSC code (optional)
                        </label>
                        <input
                          type="text"
                          value={ifsc}
                          onChange={(e) => setIfsc(e.target.value.toUpperCase())}
                          placeholder="Optional — e.g. SBIN0001234"
                          className={`${fieldInputClass} uppercase tabular-nums`}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Settlement cycle
                        </label>
                        <CustomSelect
                          value={settlementCycle}
                          options={SETTLEMENT_CYCLES}
                          onChange={setSettlementCycle}
                          isDark={isDark}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 4B: Pickup & Return Logistics */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                      Order Pickup &amp; Returns
                    </h3>

                    {/* Will orders be picked up from this shop? */}
                    <div
                      className={`p-4 flex flex-wrap items-center justify-between gap-3 ${isDark ? "bg-black" : "bg-white"
                        }`}
                    >
                      <div>
                        <p className="text-sm font-medium">
                          Will orders be picked up from this shop?
                        </p>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          If yes, the confirmed shop address is reused automatically.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {[
                          { val: true, label: "Yes" },
                          { val: false, label: "No" },
                        ].map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => setPickupFromShop(opt.val)}
                            className={`px-4 py-1.5 text-xs font-medium uppercase tracking-wider transition-colors cursor-pointer ${pickupFromShop === opt.val
                                ? isDark
                                  ? "bg-white text-black"
                                  : "bg-black text-white"
                                : isDark
                                  ? "bg-zinc-900 text-zinc-400 hover:text-white"
                                  : "bg-zinc-100 text-zinc-600 hover:text-black"
                              }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {pickupFromShop ? (
                      <div
                        className={`p-3.5 text-xs ${isDark
                            ? "bg-black/60 text-zinc-300"
                            : "bg-white text-zinc-700"
                          }`}
                      >
                        <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-0.5">
                          Confirmed Pickup Address (Reused)
                        </span>
                        <span>
                          {record.locality} — {record.address}
                        </span>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Alternate pickup address
                        </label>
                        <input
                          type="text"
                          required
                          value={pickupAddress}
                          onChange={(e) => setPickupAddress(e.target.value)}
                          placeholder="Warehouse or dispatch address"
                          className={fieldInputClass}
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Pickup contact &amp; phone
                        </label>
                        <input
                          type="text"
                          required
                          value={pickupContact}
                          onChange={(e) => setPickupContact(e.target.value)}
                          className={fieldInputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Pickup timings
                        </label>
                        <input
                          type="text"
                          required
                          value={pickupTimings}
                          onChange={(e) => setPickupTimings(e.target.value)}
                          placeholder="e.g. 10:00 AM – 07:00 PM"
                          className={fieldInputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Operational days
                        </label>
                        <CustomSelect
                          value={pickupDays}
                          options={PICKUP_DAYS}
                          onChange={setPickupDays}
                          isDark={isDark}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Same-day order cutoff
                        </label>
                        <input
                          type="text"
                          value={orderCutoff}
                          onChange={(e) => setOrderCutoff(e.target.value)}
                          placeholder="e.g. 05:00 PM"
                          className={fieldInputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Packaging readiness
                        </label>
                        <CustomSelect
                          value={packagingMode}
                          options={PACKAGING_MODES}
                          onChange={setPackagingMode}
                          isDark={isDark}
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs text-zinc-400">
                            Return address
                          </label>
                          <button
                            type="button"
                            onClick={() => setSameReturnAddress((p) => !p)}
                            className="text-[10px] uppercase tracking-wider text-zinc-400 hover:text-white cursor-pointer"
                          >
                            {sameReturnAddress ? "Same as pickup ✓" : "Use pickup"}
                          </button>
                        </div>
                        {sameReturnAddress ? (
                          <div
                            className={`px-3.5 py-2.5 text-sm truncate ${isDark
                                ? "bg-black/60 text-zinc-400"
                                : "bg-white text-zinc-500"
                              }`}
                          >
                            {pickupFromShop
                              ? `${record.locality} — ${record.address}`
                              : pickupAddress || "Same as pickup"}
                          </div>
                        ) : (
                          <input
                            type="text"
                            required
                            value={returnAddress}
                            onChange={(e) => setReturnAddress(e.target.value)}
                            placeholder="Full return address"
                            className={fieldInputClass}
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 4C: Final Summary & Merchant Acceptance */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                      Final Summary &amp; Merchant Acceptance
                    </h3>

                    <div
                      className={`p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs ${isDark ? "bg-black" : "bg-white"
                        }`}
                    >
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
                          Shop &amp; Location
                        </span>
                        <span className="font-medium">
                          {record.shopName} ({record.locality})
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
                          Legal Entity
                        </span>
                        <span className="font-medium">
                          {legalName || record.shopName} · {businessType}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
                          Payout Account
                        </span>
                        <span className="font-medium tabular-nums">
                          {accountHolder || "—"} ·{" "}
                          {accountNumber
                            ? `••••${accountNumber.slice(-4)}`
                            : "—"}
                          {ifsc ? ` (${ifsc})` : ""}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
                          Pickup &amp; Settlement
                        </span>
                        <span className="font-medium">
                          {pickupTimings} ({pickupDays}) · {settlementCycle}
                        </span>
                      </div>
                    </div>

                    <label
                      className={`p-4 flex items-start gap-3 cursor-pointer ${isDark ? "bg-black" : "bg-white"
                        }`}
                    >
                      <input
                        type="checkbox"
                        checked={termsAccepted}
                        onChange={(e) => setTermsAccepted(e.target.checked)}
                        className="mt-0.5 accent-white cursor-pointer"
                      />
                      <span className="text-xs leading-relaxed">
                        The merchant ({record.interviewedName}) has reviewed the
                        final summary above and accepts the Ample Registry Seller
                        Terms, Payout Schedule, and Return Policy.
                      </span>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                    <p
                      className={`text-xs ${isDark ? "text-zinc-400" : "text-zinc-500"
                        }`}
                    >
                      Preview &amp; print the A4 final dossier before submitting.
                    </p>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleOpenPrintableA4}
                        className={`px-5 py-3 text-xs font-medium uppercase tracking-wider transition-colors cursor-pointer ${isDark
                            ? "bg-black text-zinc-200 hover:text-white"
                            : "bg-white text-zinc-800 hover:text-black"
                          }`}
                      >
                        Preview &amp; Print A4 Form
                      </button>

                      <button
                        type="submit"
                        disabled={!termsAccepted || submittedUnderReview}
                        className={`px-7 py-3 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-40 ${isDark
                            ? "bg-white text-black hover:bg-zinc-200"
                            : "bg-black text-white hover:bg-zinc-800"
                          }`}
                      >
                        {submittedUnderReview
                          ? "Under review"
                          : "Submit for review"}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </section>
          </>
        )}
      </main>

      {/* Capture Photo / 8s Video Overlay Modal */}
      {captureModalMode && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => {
            if (!isRecording) setCaptureModalMode(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Live Capture Overlay"
        >
          <div
            className="relative w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-black shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between px-4 py-3 bg-zinc-950">
              <span className="text-xs font-medium uppercase tracking-wider text-zinc-300">
                {captureModalMode === "photo"
                  ? "Live Photo Capture"
                  : "8-Second Live Video"}
              </span>
              {!isRecording && (
                <button
                  type="button"
                  onClick={() => setCaptureModalMode(null)}
                  className="text-xs px-2.5 py-1 bg-zinc-900 text-zinc-400 hover:text-white cursor-pointer"
                >
                  ESC
                </button>
              )}
            </div>

            {/* Live Camera with Portrait Framing Overlay */}
            <div className="relative w-full aspect-[4/3] bg-black overflow-hidden">
              <video
                ref={personVideoRef}
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
              <canvas ref={personCanvasRef} className="hidden" />

              {!personCamError && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-between p-4">
                  <div className="px-3.5 py-1.5 rounded-full bg-black/65 backdrop-blur-sm text-xs text-white/95 inline-flex items-center gap-2">
                    {isRecording ? (
                      <>
                        <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                        <span className="tabular-nums">
                          REC {recordSecondsLeft}s · Say your name &amp; shop
                        </span>
                      </>
                    ) : (
                      <span>Look into the camera · Smile naturally</span>
                    )}
                  </div>

                  <div
                    className={`w-40 h-52 rounded-full border-2 transition-colors duration-300 shadow-[0_0_0_999px_rgba(0,0,0,0.42)] ${isRecording ? "border-red-400/85" : "border-white/75"
                      }`}
                  />

                  <div className="h-4" />
                </div>
              )}

              {isRecording && (
                <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-white/20">
                  <div
                    className="h-full bg-red-500 transition-all duration-1000 ease-linear"
                    style={{
                      width: `${((8 - recordSecondsLeft) / 8) * 100}%`,
                    }}
                  />
                </div>
              )}

              {personCamError && (
                <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
                  <p className="text-xs text-zinc-300">{personCamError}</p>
                </div>
              )}
            </div>

            {/* Bottom Action Bar */}
            <div className="p-4 bg-zinc-950 flex items-center justify-between gap-3">
              <span className="text-xs text-zinc-400 tabular-nums">
                {isRecording
                  ? `Recording… ${recordSecondsLeft}s remaining`
                  : captureModalMode === "photo"
                    ? "Center your face and tap Capture Photo"
                    : "Tap Start 8s Video when ready"}
              </span>

              {captureModalMode === "photo" ? (
                <button
                  type="button"
                  disabled={Boolean(personCamError)}
                  onClick={handleCapturePersonPhoto}
                  className="px-6 py-2.5 text-xs font-semibold uppercase tracking-wider bg-white text-black hover:bg-zinc-200 cursor-pointer disabled:opacity-40"
                >
                  Capture Photo
                </button>
              ) : (
                <button
                  type="button"
                  disabled={Boolean(personCamError) || isRecording}
                  onClick={handleRecord8SecVideo}
                  className="px-6 py-2.5 text-xs font-semibold uppercase tracking-wider bg-white text-black hover:bg-zinc-200 cursor-pointer disabled:opacity-40"
                >
                  {isRecording ? `Recording (${recordSecondsLeft}s)` : "Start 8s Video"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <QrScannerModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
