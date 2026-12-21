"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TopNav } from "./TopNav";
import { RealtimeOsmMap } from "./RealtimeOsmMap";
import {
  getAccessTokenRemainingSeconds,
  getSystemSession,
  logoutSystemSession,
  refreshSystemSession,
  SystemApiError,
  type SystemAuthSession,
} from "../lib/systemAuth";
import {
  addOnboardingLicence,
  clearOnboardingVisitState,
  closeOnboardingVisit,
  confirmBusinessSection,
  confirmK1Filing,
  confirmOnboardingLocation,
  deleteOnboardingLicence,
  generateDossierPreview,
  getK1Review,
  getOnboardingSummary,
  getOnboardingVisitState,
  listOnboardingLicences,
  type OnboardingApplicationData,
  recordMerchantAcceptance,
  reloadOnboardingApplication,
  saveBusinessAndInterview,
  saveSellingSetup,
  submitOnboardingApplication,
  updateOnboardingLicence,
  uploadInterviewPhoto,
  uploadInterviewVideo,
  uploadK1Page,
  uploadK1Pdf,
} from "../lib/onboardingApi";

interface LocalAsrView {
  id: string;
  shopName: string;
  locality: string;
  address: string;
  primaryMobile: string;
  secondaryMobile?: string;
  email: string;
  interviewedName: string;
  role: string;
  coordinates?: { lat: number; lng: number; zone: string };
  photos?: { outside?: string; inside?: string };
  sellingSetup?: { submittedBy: string; submittedAt: string };
}

interface LocalLicenceRow {
  id: string;
  licenceId?: string;
  type: string;
  number: string;
  expiryDate: string;
  docName?: string;
  docDataUrl?: string;
  docFile?: File;
  dirty?: boolean;
}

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
      try {
        if (ctx.state === "running") {
          void ctx.close().catch(() => { });
        }
      } catch {
        // Ignore AudioContext close errors
      }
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

function R2UrlActions({
  url,
  isDark,
}: {
  url: string | null | undefined;
  isDark: boolean;
}) {
  const [copied, setCopied] = useState(false);
  if (!url || !url.startsWith("http")) return null;

  const handleCopy = () => {
    void navigator.clipboard?.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <span className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={handleCopy}
        className={`px-2 py-0.5 text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${isDark
            ? "bg-zinc-900 text-zinc-300 hover:text-white"
            : "bg-zinc-200 text-zinc-800 hover:text-black"
          }`}
      >
        {copied ? "Copied" : "Copy URL"}
      </button>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={`px-2 py-0.5 text-[10px] uppercase tracking-wider transition-colors ${isDark
            ? "bg-zinc-900 text-blue-400 hover:text-blue-300"
            : "bg-zinc-200 text-blue-700 hover:text-blue-900"
          }`}
      >
        Open URL
      </a>
    </span>
  );
}

function toApiBusinessType(label: string): string {
  return label.toLowerCase().replace(/\s+/g, "_");
}

function fromApiBusinessType(val: string | null): string {
  if (!val) return "Proprietorship";
  const match = BUSINESS_TYPES.find(
    (t) => t.toLowerCase().replace(/\s+/g, "_") === val.toLowerCase()
  );
  return match ?? "Proprietorship";
}

function toApiSettlement(label: string): string {
  if (label === "T+2") return "T_PLUS_2";
  if (label === "Weekly") return "WEEKLY";
  return "T_PLUS_1_DAILY";
}

function toApiDays(label: string): string[] {
  if (label === "All 7 Days") return ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  if (label === "Mon–Fri") return ["mon", "tue", "wed", "thu", "fri"];
  return ["mon", "tue", "wed", "thu", "fri", "sat"];
}

function toApiPackaging(label: string): string {
  return label === "Ample Packaging Kit Required"
    ? "ample_kit_required"
    : "self_packaged";
}

function to24HourTime(raw: string, fallback: string): string {
  const trimmed = raw.trim();
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed)) return trimmed;
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(trimmed);
  if (!m) return fallback;
  let hh = Number(m[1]);
  const mm = m[2];
  const meridiem = m[3].toUpperCase();
  if (meridiem === "PM" && hh < 12) hh += 12;
  if (meridiem === "AM" && hh === 12) hh = 0;
  return `${String(hh).padStart(2, "0")}:${mm}`;
}

function parsePickupTimings(raw: string): { opensAt: string; closesAt: string } {
  const parts = raw.split(/[–-]/).map((s) => s.trim());
  return {
    opensAt: to24HourTime(parts[0] ?? "", "10:00"),
    closesAt: to24HourTime(parts[1] ?? "", "19:00"),
  };
}

export function OnboardingAsrClient({ asrId }: { asrId: string }) {
  const router = useRouter();
  const k1VideoRef = useRef<HTMLVideoElement | null>(null);
  const k1CanvasRef = useRef<HTMLCanvasElement | null>(null);
  const personVideoRef = useRef<HTMLVideoElement | null>(null);
  const personCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordTimersRef = useRef<{
    interval?: number;
    stopTimeout?: number;
  }>({});

  const [isDark, setIsDark] = useState(true);
  const [session, setSession] = useState<SystemAuthSession | null>(null);
  const [tokenSecondsLeft, setTokenSecondsLeft] = useState<number | null>(null);

  const [visitId, setVisitId] = useState<string | null>(null);
  const [applicationId, setApplicationId] = useState<string | null>(null);
  const [draftVersion, setDraftVersion] = useState<number>(1);
  const [sourceVersion, setSourceVersion] = useState<string>("asr_v1");
  const [mapVersion, setMapVersion] = useState<number>(0);
  const [summaryId, setSummaryId] = useState<string | null>(null);
  const [acceptanceId, setAcceptanceId] = useState<string | null>(null);
  const [dossierId, setDossierId] = useState<string | null>(null);
  const [dossierPreviewUrl, setDossierPreviewUrl] = useState<string | null>(null);
  const [apiBusy, setApiBusy] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [loadingApp, setLoadingApp] = useState(true);

  const [record, setRecord] = useState<LocalAsrView | null>(null);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [section1Expanded, setSection1Expanded] = useState(true);

  // Section 2: File Form K-1 state
  const [k1Mode, setK1Mode] = useState<"pdf" | "photos">("photos");
  const [k1PdfName, setK1PdfName] = useState<string>("");
  const [k1PdfUrl, setK1PdfUrl] = useState<string | null>(null);
  const [k1PdfBlobUrl, setK1PdfBlobUrl] = useState<string | null>(null);
  const [k1Pages, setK1Pages] = useState<string[]>([]);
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
    "photo" | "video" | "licence" | null
  >(null);
  const [captureLicenceId, setCaptureLicenceId] = useState<string | null>(null);
  const [personCamError, setPersonCamError] = useState<string | null>(null);
  const [personCaptureError, setPersonCaptureError] = useState<string | null>(
    null
  );
  const [personPhoto, setPersonPhoto] = useState<string | null>(null);
  const [personVideoUrl, setPersonVideoUrl] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSecondsLeft, setRecordSecondsLeft] = useState(8);

  const [licences, setLicences] = useState<LocalLicenceRow[]>([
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
  const [submissionId, setSubmissionId] = useState<string | null>(null);

  const hydrateFromApi = (data: OnboardingApplicationData) => {
    setApplicationId(data.applicationId);
    setDraftVersion(data.version);
    setSourceVersion(data.sourceVersion);
    setMapVersion(data.mapping.version);

    const mappedCoords =
      data.mapping.latitude !== null && data.mapping.longitude !== null
        ? {
          lat: data.mapping.latitude,
          lng: data.mapping.longitude,
          zone: data.shop.locality,
        }
        : undefined;

    setRecord({
      id: data.asrId,
      shopName: data.shop.name,
      locality: data.shop.locality,
      address: data.shop.address,
      primaryMobile: data.contact.primaryMobile,
      secondaryMobile: data.contact.secondaryMobile ?? undefined,
      email: data.contact.primaryEmail,
      interviewedName: data.contact.interviewedPerson.name,
      role: data.contact.interviewedPerson.role,
      coordinates: mappedCoords,
      photos: {
        outside: data.mapping.outsidePhotoUrl ?? undefined,
        inside: data.mapping.insidePhotoUrl ?? undefined,
      },
    });

    setLocationConfirmed(data.confirmed.location);
    if (data.confirmed.location) setSection1Expanded(false);

    if (data.k1) {
      setK1Mode(data.k1.mode);
      setK1Confirmed(data.k1.confirmed);
      if (data.k1.confirmed) setSection2Expanded(false);
    }

    setLegalName(data.business.legalName ?? data.shop.name);
    setBusinessType(fromApiBusinessType(data.business.businessType));
    setAuthorisedRep(
      data.business.ownerOrAuthorisedRepresentative ??
      data.contact.interviewedPerson.name
    );
    setProductCategories(
      (data.business.productCategories.length > 0
        ? data.business.productCategories
        : data.shop.mainProducts
      ).join(", ")
    );
    setBusinessEmail(data.business.officialEmail ?? data.contact.primaryEmail);
    setRegisteredAddress(data.business.registeredAddress ?? data.shop.address);

    setInterviewedName(
      data.interview.name ?? data.contact.interviewedPerson.name
    );
    setInterviewedRole(
      data.interview.role ?? data.contact.interviewedPerson.role
    );
    setInterviewedEmail(data.interview.email ?? data.contact.primaryEmail);
    setInterviewedAddress(
      data.interview.correspondenceAddress ?? data.shop.address
    );

    setPersonPhoto(data.interviewMedia.photoUrl ?? null);
    setPersonVideoUrl(data.interviewMedia.videoUrl ?? null);

    if (data.licences.length > 0) {
      setLicences(
        data.licences.map((l) => ({
          id: l.licenceId,
          licenceId: l.licenceId,
          type: l.type,
          number: l.number,
          expiryDate: l.issueDate,
          docName: l.documentId,
          docDataUrl: l.previewUrl ?? undefined,
        }))
      );
    }

    setBusinessConfirmed(data.confirmed.business);
    if (data.confirmed.business) setSection3Expanded(false);

    setAccountHolder(
      data.selling.accountHolderName ?? data.contact.interviewedPerson.name
    );
    setPickupFromShop(data.selling.pickup?.fromShop ?? true);
    setPickupAddress(
      data.selling.pickup?.address ??
      `${data.shop.locality} — ${data.shop.address}`
    );
    setPickupContact(
      data.selling.pickup?.contactName
        ? `${data.selling.pickup.contactName} (${data.selling.pickup.phone ?? data.contact.primaryMobile})`
        : `${data.contact.interviewedPerson.name} (${data.contact.primaryMobile})`
    );
    if (data.selling.pickup?.opensAt && data.selling.pickup?.closesAt) {
      setPickupTimings(
        `${data.selling.pickup.opensAt} – ${data.selling.pickup.closesAt}`
      );
    }
    if (data.selling.pickup?.sameDayCutoff) {
      setOrderCutoff(data.selling.pickup.sameDayCutoff);
    }
    setSameReturnAddress(data.selling.returns?.sameAsPickup ?? true);
    setReturnAddress(
      data.selling.returns?.address ??
      `${data.shop.locality} — ${data.shop.address}`
    );

    if (data.status === "pending_review" || data.status === "approved") {
      setSubmittedUnderReview(true);
      setTermsAccepted(true);
      setSection4Expanded(false);
    }
  };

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

    const cleanAsr = asrId.replace(/\s+/g, "");
    const visitState = getOnboardingVisitState(cleanAsr);
    if (!visitState) {
      setLoadingApp(false);
      setApiError(
        "Active onboarding visit required. Start onboarding from Options with a fresh photo and badge scan."
      );
      return;
    }

    setVisitId(visitState.visitId);
    setApplicationId(visitState.applicationId);
    if (visitState.initialApplication) {
      hydrateFromApi(visitState.initialApplication);
    }

    reloadOnboardingApplication(visitState.applicationId, visitState.visitId)
      .then((fresh) => {
        hydrateFromApi(fresh);
        if (fresh.k1 && visitState.visitId) {
          void getK1Review(fresh.applicationId, visitState.visitId)
            .then((k1Rev) => {
              if (k1Rev.mode === "pdf" && k1Rev.previewUrl) {
                setK1PdfUrl(k1Rev.previewUrl);
                setK1PdfBlobUrl(k1Rev.previewUrl);
              } else if (k1Rev.mode === "photos" && k1Rev.pages) {
                setK1Pages(
                  k1Rev.pages
                    .sort((a, b) => a.page - b.page)
                    .map((p) => p.previewUrl)
                    .filter((u): u is string => Boolean(u))
                );
              }
            })
            .catch(() => { });
        }
        if (fresh.licences.length > 0 && visitState.visitId) {
          void listOnboardingLicences(fresh.applicationId, visitState.visitId)
            .then((licRes) => {
              if (licRes.items.length > 0) {
                setLicences(
                  licRes.items.map((l) => ({
                    id: l.licenceId,
                    licenceId: l.licenceId,
                    type: l.type,
                    number: l.number,
                    expiryDate: l.issueDate,
                    docName: l.documentId,
                    docDataUrl: l.previewUrl ?? undefined,
                  }))
                );
              }
            })
            .catch(() => { });
        }
      })
      .catch((err) => {
        setApiError(
          err instanceof SystemApiError
            ? err.message
            : "Failed to load onboarding application."
        );
      })
      .finally(() => setLoadingApp(false));
  }, [asrId, router]);

  useEffect(() => {
    if (!record?.coordinates || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => { },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [record?.coordinates]);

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

  // Camera stream for Interviewed Person live photo & 8s video overlay modal
  useEffect(() => {
    if (!captureModalMode) return;
    let stream: MediaStream | null = null;
    let cancelled = false;

    async function startPersonCam() {
      setPersonCamError(null);
      setPersonCaptureError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setPersonCamError("Camera access is not supported in this browser.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: captureModalMode === "licence" ? "environment" : "user",
          },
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
            video: {
              facingMode:
                captureModalMode === "licence" ? "environment" : "user",
            },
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
      if (recordTimersRef.current.interval) {
        window.clearInterval(recordTimersRef.current.interval);
      }
      if (recordTimersRef.current.stopTimeout) {
        window.clearTimeout(recordTimersRef.current.stopTimeout);
      }
      recordTimersRef.current = {};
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

  const handleConfirmLocation = async () => {
    if (!record?.coordinates || !applicationId || !visitId || apiBusy) return;
    setApiBusy(true);
    setApiError(null);
    try {
      const res = await confirmOnboardingLocation(
        applicationId,
        visitId,
        draftVersion,
        {
          sourceVersion,
          mapVersion,
          entranceConfirmed: true,
        }
      );
      setDraftVersion(res.version);
      setMapVersion(res.mapVersion);
      playConfirmChime();
      setLocationConfirmed(true);
      setSection1Expanded(false);
    } catch (err) {
      setApiError(
        err instanceof SystemApiError
          ? err.message
          : "Failed to confirm shop location."
      );
    } finally {
      setApiBusy(false);
    }
  };

  const handleK1PdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !applicationId || !visitId) return;
    setK1PdfName(file.name);
    const blobUrl = URL.createObjectURL(file);
    setK1PdfBlobUrl(blobUrl);
    setApiBusy(true);
    setApiError(null);
    try {
      const res = await uploadK1Pdf(applicationId, visitId, draftVersion, file);
      setDraftVersion(res.version);
      let remoteUrl = res.previewUrl ?? null;
      if (!remoteUrl) {
        const rev = await getK1Review(applicationId, visitId).catch(() => null);
        remoteUrl = rev?.previewUrl ?? null;
      }
      const finalUrl = remoteUrl ?? blobUrl;
      setK1PdfUrl(finalUrl);
      setK1PdfBlobUrl(finalUrl);
      setK1Confirmed(false);
    } catch (err) {
      setK1PdfUrl(null);
      setApiError(
        err instanceof SystemApiError ? err.message : "Failed to upload K-1 PDF."
      );
    } finally {
      setApiBusy(false);
    }
  };

  const uploadMultipleK1Pages = async (files: File[]) => {
    if (!applicationId || !visitId || files.length === 0) return;
    setApiBusy(true);
    setApiError(null);
    let currentVer = draftVersion;
    const startPage = k1Pages.length + 1;
    const uploadedUrls: string[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const pageNum = startPage + i;
        const res = await uploadK1Page(
          applicationId,
          visitId,
          currentVer,
          pageNum,
          file
        );
        currentVer = res.version;
        setDraftVersion(currentVer);
        let remoteUrl = res.previewUrl ?? null;
        if (!remoteUrl) {
          const rev = await getK1Review(applicationId, visitId).catch(() => null);
          remoteUrl = rev?.pages?.find((p) => p.page === pageNum)?.previewUrl ?? null;
        }
        uploadedUrls.push(remoteUrl ?? URL.createObjectURL(file));
      }
      setK1Confirmed(false);
      setK1Pages((prev) => [...prev, ...uploadedUrls]);
    } catch (err) {
      if (uploadedUrls.length > 0) {
        setK1Pages((prev) => [...prev, ...uploadedUrls]);
      }
      setApiError(
        err instanceof SystemApiError
          ? err.message
          : "Failed to upload K-1 page photo."
      );
    } finally {
      setApiBusy(false);
    }
  };

  const handleK1MultiUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    void uploadMultipleK1Pages(Array.from(fileList));
    e.target.value = "";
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
    const nextNum = k1Pages.length + 1;
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `k1-page-${nextNum}.jpg`, {
          type: "image/jpeg",
        });
        void uploadMultipleK1Pages([file]);
      },
      "image/jpeg",
      0.88
    );
  };

  const k1Ready = k1Mode === "pdf" ? Boolean(k1PdfUrl) : k1Pages.length >= 1;

  const handleConfirmK1 = async () => {
    if (!record || !k1Ready || !applicationId || !visitId || apiBusy) return;
    setApiBusy(true);
    setApiError(null);
    try {
      const res = await confirmK1Filing(
        applicationId,
        visitId,
        draftVersion,
        record.id
      );
      setDraftVersion(res.version);
      playConfirmChime();
      setK1Confirmed(true);
      setK1CamOpen(false);
      setSection2Expanded(false);
    } catch (err) {
      setApiError(
        err instanceof SystemApiError ? err.message : "Failed to confirm K-1."
      );
    } finally {
      setApiBusy(false);
    }
  };

  const handleCaptureLicencePhoto = () => {
    const vid = personVideoRef.current;
    const canvas = personCanvasRef.current;
    if (!vid || !canvas || vid.videoWidth === 0 || !captureLicenceId) return;

    canvas.width = vid.videoWidth;
    canvas.height = vid.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const filename = `licence-${Date.now()}.jpg`;
        const file = new File([blob], filename, { type: "image/jpeg" });
        updateLicenceRow(captureLicenceId, {
          docName: filename,
          docDataUrl: URL.createObjectURL(blob),
          docFile: file,
        });
        setBusinessConfirmed(false);
        playConfirmChime();
        setCaptureModalMode(null);
        setCaptureLicenceId(null);
      },
      "image/jpeg",
      0.88
    );
  };

  const handleCapturePersonPhoto = () => {
    const vid = personVideoRef.current;
    const canvas = personCanvasRef.current;
    if (!vid || !canvas || vid.videoWidth === 0 || !applicationId || !visitId)
      return;

    canvas.width = vid.videoWidth;
    canvas.height = vid.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      async (blob) => {
        if (!blob) return;
        const file = new File([blob], `interview-photo-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        setApiBusy(true);
        setApiError(null);
        setPersonCaptureError(null);
        try {
          const res = await uploadInterviewPhoto(
            applicationId,
            visitId,
            draftVersion,
            file
          );
          setDraftVersion(res.version);
          setPersonPhoto(res.previewUrl ?? URL.createObjectURL(blob));
          setBusinessConfirmed(false);
          playConfirmChime();
          setCaptureModalMode(null);
        } catch (err) {
          setPersonCaptureError(
            err instanceof SystemApiError
              ? err.message
              : "Failed to upload interviewee photo."
          );
        } finally {
          setApiBusy(false);
        }
      },
      "image/jpeg",
      0.88
    );
  };

  const handleRecord8SecVideo = () => {
    const vid = personVideoRef.current;
    const stream = vid?.srcObject as MediaStream | null;
    if (isRecording) return;
    if (typeof MediaRecorder === "undefined") {
      setPersonCaptureError(
        "Video recording is not supported in this browser."
      );
      return;
    }
    if (!stream || stream.getVideoTracks().every((t) => t.readyState !== "live")) {
      setPersonCaptureError("Camera stream is not ready. Reopen and try again.");
      return;
    }
    if (!applicationId || !visitId) {
      setPersonCaptureError("Onboarding visit session is not ready.");
      return;
    }

    const clearRecordTimers = () => {
      if (recordTimersRef.current.interval) {
        window.clearInterval(recordTimersRef.current.interval);
      }
      if (recordTimersRef.current.stopTimeout) {
        window.clearTimeout(recordTimersRef.current.stopTimeout);
      }
      recordTimersRef.current = {};
    };

    const preferredTypes = [
      "video/webm;codecs=vp8,opus",
      "video/webm;codecs=vp9,opus",
      "video/webm",
      "video/mp4",
    ];
    const chosenMimeType =
      typeof MediaRecorder.isTypeSupported === "function"
        ? preferredTypes.find((t) => MediaRecorder.isTypeSupported(t))
        : undefined;

    let recorder: MediaRecorder;
    try {
      recorder = chosenMimeType
        ? new MediaRecorder(stream, { mimeType: chosenMimeType })
        : new MediaRecorder(stream);
    } catch {
      setPersonCaptureError("Unable to initialize video recorder.");
      return;
    }
    mediaRecorderRef.current = recorder;

    const chunks: BlobPart[] = [];
    let timersStarted = false;

    const startCountdownTimers = () => {
      if (timersStarted) return;
      timersStarted = true;
      let remaining = 8;
      recordTimersRef.current.interval = window.setInterval(() => {
        remaining -= 1;
        setRecordSecondsLeft(Math.max(0, remaining));
        if (remaining <= 0 && recordTimersRef.current.interval) {
          window.clearInterval(recordTimersRef.current.interval);
          recordTimersRef.current.interval = undefined;
        }
      }, 1000);

      // Record slightly past 8s so MediaRecorder startup latency does not trim below 6.5s
      recordTimersRef.current.stopTimeout = window.setTimeout(() => {
        if (recorder.state !== "inactive") {
          recorder.stop();
        }
      }, 8200);
    };

    recorder.onstart = () => {
      startCountdownTimers();
    };

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onerror = () => {
      clearRecordTimers();
      setIsRecording(false);
      setRecordSecondsLeft(8);
      setPersonCaptureError("Video recording failed. Please try again.");
    };

    recorder.onstop = async () => {
      clearRecordTimers();
      setIsRecording(false);
      setRecordSecondsLeft(8);

      const mimeType = recorder.mimeType || chosenMimeType || "video/webm";
      const blob = new Blob(chunks, { type: mimeType });
      if (blob.size === 0) {
        setPersonCaptureError(
          "No video data was recorded. Check camera access and try again."
        );
        return;
      }

      const ext = mimeType.includes("mp4") ? "mp4" : "webm";
      const file = new File([blob], `interview-video-${Date.now()}.${ext}`, {
        type: mimeType,
      });
      setApiBusy(true);
      setApiError(null);
      setPersonCaptureError(null);
      try {
        const res = await uploadInterviewVideo(
          applicationId,
          visitId,
          draftVersion,
          file
        );
        setDraftVersion(res.version);
        setPersonVideoUrl(res.previewUrl ?? URL.createObjectURL(blob));
        setBusinessConfirmed(false);
        playConfirmChime();
        setCaptureModalMode(null);
      } catch (err) {
        setPersonCaptureError(
          err instanceof SystemApiError
            ? err.message
            : "Failed to upload 8-second video."
        );
      } finally {
        setApiBusy(false);
      }
    };

    clearRecordTimers();
    setPersonCaptureError(null);
    setPersonVideoUrl(null);
    setIsRecording(true);
    setRecordSecondsLeft(8);

    try {
      recorder.start(250);
    } catch {
      clearRecordTimers();
      setIsRecording(false);
      setRecordSecondsLeft(8);
      setPersonCaptureError("Could not start video recording.");
    }
  };

  const addLicenceRow = () => {
    setBusinessConfirmed(false);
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
    patch: Partial<LocalLicenceRow>,
    markDirty = true
  ) => {
    if (markDirty) setBusinessConfirmed(false);
    setLicences((prev) =>
      prev.map((row) =>
        row.id === id
          ? { ...row, ...patch, ...(markDirty && row.licenceId ? { dirty: true } : {}) }
          : row
      )
    );
  };

  const handleLicenceDocUpload = (
    id: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    updateLicenceRow(id, {
      docName: file.name,
      docDataUrl: URL.createObjectURL(file),
      docFile: file,
    });
  };

  const removeLicenceRow = async (id: string) => {
    const target = licences.find((r) => r.id === id);
    if (target?.licenceId && applicationId && visitId) {
      setApiBusy(true);
      setApiError(null);
      try {
        const res = await deleteOnboardingLicence(
          applicationId,
          visitId,
          draftVersion,
          target.licenceId
        );
        setDraftVersion(res.version);
      } catch (err) {
        setApiError(
          err instanceof SystemApiError
            ? err.message
            : "Failed to remove licence."
        );
        setApiBusy(false);
        return;
      } finally {
        setApiBusy(false);
      }
    }
    setBusinessConfirmed(false);
    setLicences((prev) =>
      prev.length > 1 ? prev.filter((r) => r.id !== id) : prev
    );
  };

  const handleConfirmBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record || !applicationId || !visitId || apiBusy) return;

    setApiBusy(true);
    setApiError(null);
    let currentVer = draftVersion;

    try {
      const bizRes = await saveBusinessAndInterview(
        applicationId,
        visitId,
        currentVer,
        {
          business: {
            legalName: legalName.trim(),
            businessType: toApiBusinessType(businessType),
            ownerOrAuthorisedRepresentative: authorisedRep.trim(),
            productCategories: productCategories
              .split(",")
              .map((c) => c.trim())
              .filter(Boolean),
            officialEmail: businessEmail.trim(),
            registeredAddress: registeredAddress.trim(),
          },
          interview: {
            name: interviewedName.trim(),
            role: interviewedRole.trim(),
            email: interviewedEmail.trim(),
            correspondenceAddress: interviewedAddress.trim(),
          },
        }
      );
      currentVer = bizRes.version;
      setDraftVersion(currentVer);

      for (const row of licences) {
        if ((row.docFile || (row.licenceId && row.dirty)) && row.number.trim()) {
          const issueDate =
            row.expiryDate || new Date().toISOString().slice(0, 10);
          if (!row.licenceId && row.docFile) {
            const licRes = await addOnboardingLicence(
              applicationId,
              visitId,
              currentVer,
              {
                type: row.type,
                number: row.number.trim(),
                issueDate,
                documentCopy: row.docFile,
              }
            );
            currentVer = licRes.version;
            setDraftVersion(currentVer);
            updateLicenceRow(
              row.id,
              {
                licenceId: licRes.licence.licenceId,
                docName: licRes.licence.documentId,
                docDataUrl: licRes.licence.previewUrl ?? row.docDataUrl,
                docFile: undefined,
                dirty: false,
              },
              false
            );
          } else if (row.licenceId) {
            const licRes = await updateOnboardingLicence(
              applicationId,
              visitId,
              currentVer,
              row.licenceId,
              {
                type: row.type,
                number: row.number.trim(),
                issueDate,
                ...(row.docFile ? { documentCopy: row.docFile } : {}),
              }
            );
            currentVer = licRes.version;
            setDraftVersion(currentVer);
            updateLicenceRow(
              row.id,
              {
                docName: licRes.licence.documentId,
                docDataUrl: licRes.licence.previewUrl ?? row.docDataUrl,
                docFile: undefined,
                dirty: false,
              },
              false
            );
          }
        }
      }

      const confRes = await confirmBusinessSection(
        applicationId,
        visitId,
        currentVer
      );
      setDraftVersion(confRes.version);
      playConfirmChime();
      setBusinessConfirmed(true);
      setCaptureModalMode(null);
      setSection3Expanded(false);
    } catch (err) {
      setApiError(
        err instanceof SystemApiError
          ? err.message
          : "Failed to confirm business details."
      );
    } finally {
      setApiBusy(false);
    }
  };

  const syncSellingAndDossier = async (): Promise<{
    ver: number;
    sumId: string;
    accId: string;
    dosId: string;
    dosUrl: string;
  }> => {
    if (!record || !applicationId || !visitId) {
      throw new Error("Active onboarding session missing.");
    }
    let currentVer = draftVersion;
    const { opensAt, closesAt } = parsePickupTimings(pickupTimings);
    const cutoff = to24HourTime(orderCutoff, "17:00");
    const contactName =
      pickupContact.split("(")[0].trim() || record.interviewedName;
    const phoneMatch = /\+?\d[\d\s-]{6,}/.exec(pickupContact);
    const phone = phoneMatch
      ? phoneMatch[0].replace(/\s+/g, "")
      : record.primaryMobile;

    const sellRes = await saveSellingSetup(applicationId, visitId, currentVer, {
      payout: {
        accountHolderName: accountHolder.trim(),
        settlementCycle: toApiSettlement(settlementCycle),
        ...(accountNumber.trim() && ifsc.trim()
          ? {
            bankAccountNumber: accountNumber.trim(),
            ifsc: ifsc.trim().toUpperCase(),
          }
          : {}),
      },
      pickup: {
        contactName,
        phone,
        opensAt,
        closesAt,
        operationalDays: toApiDays(pickupDays),
        sameDayCutoff: cutoff,
        packagingReadiness: toApiPackaging(packagingMode),
        fromShop: pickupFromShop,
        ...(pickupFromShop ? {} : { address: pickupAddress.trim() }),
      },
      returns: {
        sameAsPickup: sameReturnAddress,
        ...(sameReturnAddress ? {} : { address: returnAddress.trim() }),
      },
    });
    currentVer = sellRes.version;
    setDraftVersion(currentVer);

    const sum = await getOnboardingSummary(applicationId, visitId);
    if (!sum.summaryId) {
      throw new Error(
        `Application incomplete: ${sum.missing.join(", ") || "resolve missing sections."}`
      );
    }
    setSummaryId(sum.summaryId);

    const acc = await recordMerchantAcceptance(
      applicationId,
      visitId,
      currentVer,
      sum.summaryId
    );
    currentVer = acc.version;
    setDraftVersion(currentVer);
    setAcceptanceId(acc.acceptanceId);

    const dos = await generateDossierPreview(
      applicationId,
      visitId,
      sum.summaryId,
      acc.acceptanceId
    );
    setDossierId(dos.dossierId);
    setDossierPreviewUrl(dos.previewUrl);

    return {
      ver: currentVer,
      sumId: sum.summaryId,
      accId: acc.acceptanceId,
      dosId: dos.dossierId,
      dosUrl: dos.previewUrl,
    };
  };

  const handleOpenPrintableA4 = async () => {
    if (!termsAccepted || apiBusy) {
      setApiError("Accept the merchant terms checkbox before generating the A4 dossier.");
      return;
    }
    setApiBusy(true);
    setApiError(null);
    try {
      const res = await syncSellingAndDossier();
      window.open(res.dosUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setApiError(
        err instanceof SystemApiError || err instanceof Error
          ? err.message
          : "Failed to generate A4 dossier."
      );
    } finally {
      setApiBusy(false);
    }
  };

  const handleSubmitForReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record || !termsAccepted || !applicationId || !visitId || apiBusy) return;

    setApiBusy(true);
    setApiError(null);
    try {
      let currentVer = draftVersion;
      let sumId = summaryId;
      let accId = acceptanceId;
      let dosId = dossierId;

      if (!sumId || !accId || !dosId) {
        const synced = await syncSellingAndDossier();
        currentVer = synced.ver;
        sumId = synced.sumId;
        accId = synced.accId;
        dosId = synced.dosId;
      }

      const sub = await submitOnboardingApplication(
        applicationId,
        visitId,
        currentVer,
        {
          summaryId: sumId,
          acceptanceId: accId,
          dossierId: dosId,
        }
      );

      setSubmissionId(sub.submissionId);
      setRecord((prev) =>
        prev
          ? {
            ...prev,
            sellingSetup: {
              submittedBy: sub.submittedBy,
              submittedAt: new Date(sub.submittedAt).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
              }),
            },
          }
          : prev
      );
      clearOnboardingVisitState(record.id);
      playConfirmChime();
      setSubmittedUnderReview(true);
      setSection4Expanded(false);
    } catch (err) {
      setApiError(
        err instanceof SystemApiError || err instanceof Error
          ? err.message
          : "Failed to submit application for review."
      );
    } finally {
      setApiBusy(false);
    }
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
        onOpenAuth={() => router.push("/")}
        signedInEmployee={session?.employee ?? null}
        tokenSecondsLeft={tokenSecondsLeft}
        onSignOut={async () => {
          await logoutSystemSession();
          router.push("/");
        }}
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 md:px-10 pt-6 sm:pt-8 pb-16 sm:pb-20">
        {/* Top Bar */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link
              href="/options"
              onClick={() => {
                if (visitId) void closeOnboardingVisit(visitId);
              }}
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
            ASR {asrId.replace(/\s+/g, "")}
            {applicationId ? ` · ${applicationId}` : ""}
          </span>
        </div>

        {apiError && (
          <div className="mb-6 px-4 py-3 bg-red-500/10 text-red-400 text-xs">
            {apiError}
          </div>
        )}

        {dossierPreviewUrl && (
          <div className="mb-6 px-4 py-3 bg-emerald-500/10 text-emerald-300 text-xs flex flex-wrap items-center justify-between gap-2">
            <span>A4 Dossier PDF generated ({dossierId}).</span>
            <R2UrlActions url={dossierPreviewUrl} isDark={isDark} />
          </div>
        )}

        {submissionId && (
          <div className="mb-6 px-4 py-3 bg-emerald-500/15 text-emerald-300 text-xs">
            Application submitted for review! Submission ID:{" "}
            <span className="font-mono font-semibold">{submissionId}</span> (Queue:
            approval_pending)
          </div>
        )}

        {loadingApp ? (
          <div
            className={`p-10 text-center text-sm ${isDark ? "bg-zinc-900 text-zinc-400" : "bg-zinc-100 text-zinc-500"
              }`}
          >
            Loading onboarding application...
          </div>
        ) : !record ? (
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
                      <div className="h-[340px] overflow-hidden relative">
                        <RealtimeOsmMap
                          storeCoords={record.coordinates}
                          storeName={record.shopName}
                          userCoords={userCoords}
                          isDark={isDark}
                          fitTrigger={fitTrigger}
                        />
                        {userCoords && (
                          <button
                            type="button"
                            onClick={() => setFitTrigger((n) => n + 1)}
                            className={`absolute bottom-3 left-3 z-[400] px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider cursor-pointer ${isDark
                                ? "bg-black/85 text-zinc-200 hover:text-white"
                                : "bg-white/90 text-zinc-800 hover:text-black"
                              }`}
                          >
                            Fit Route (You &rarr; Store)
                          </button>
                        )}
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
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                            {photo.label}
                          </span>
                          {photo.src ? (
                            <R2UrlActions url={photo.src} isDark={isDark} />
                          ) : (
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
                      {k1Mode === "pdf"
                        ? k1PdfName || "PDF"
                        : `${k1Pages.length} Page${k1Pages.length === 1 ? "" : "s"}`})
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
                  {k1Confirmed && (k1Mode === "pdf" ? Boolean(k1PdfUrl) : k1Pages.length > 0) && (
                    <div
                      className={`p-3.5 text-xs flex items-center justify-between ${isDark ? "bg-black text-zinc-300" : "bg-white text-zinc-700"
                        }`}
                    >
                      <span>
                        Form K-1 confirmed (
                        {k1Mode === "pdf"
                          ? k1PdfName || "PDF"
                          : `${k1Pages.length} page photo${k1Pages.length === 1 ? "" : "s"}`}
                        )
                      </span>
                      <span className="uppercase tracking-wider text-[10px] text-zinc-500">
                        Confirmed
                      </span>
                    </div>
                  )}

                  {/* Mode Switcher: Page Photos vs Single PDF */}
                  <div className="flex items-center gap-2">
                    {(
                      [
                        { id: "photos", label: "Page Photos" },
                        { id: "pdf", label: "Upload One PDF" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          if (k1Mode !== m.id) setK1Confirmed(false);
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
                          Single PDF containing signed Form K-1 page(s)
                        </span>
                      </label>

                      {k1PdfBlobUrl && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-zinc-400">
                              PDF Preview ({k1PdfName})
                            </span>
                            <R2UrlActions url={k1PdfBlobUrl} isDark={isDark} />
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

                  {/* Single Camera + Multi-Photo Upload & Previews */}
                  {k1Mode === "photos" && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`text-xs ${isDark ? "text-zinc-400" : "text-zinc-500"
                            }`}
                        >
                          Capture with camera or upload 1 or more Form K-1 page photos.
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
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

                          <label
                            className={`px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider cursor-pointer ${isDark
                              ? "bg-white text-black hover:bg-zinc-200"
                              : "bg-black text-white hover:bg-zinc-800"
                              }`}
                          >
                            Upload Photos
                            <input
                              type="file"
                              multiple
                              accept="image/jpeg,image/png,image/webp"
                              onChange={handleK1MultiUpload}
                              className="hidden"
                            />
                          </label>
                        </div>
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
                              Next: Page {k1Pages.length + 1}
                            </span>
                            <button
                              type="button"
                              disabled={Boolean(k1CamError) || apiBusy}
                              onClick={handleCaptureK1Page}
                              className="px-5 py-2 text-xs font-semibold uppercase tracking-wider bg-white text-black hover:bg-zinc-200 cursor-pointer disabled:opacity-40"
                            >
                              {apiBusy
                                ? "Uploading..."
                                : `Capture Page ${k1Pages.length + 1}`}
                            </button>
                          </div>
                        </div>
                      )}

                      {k1Pages.length === 0 ? (
                        <div
                          className={`p-6 text-center text-xs ${isDark
                            ? "bg-black text-zinc-500"
                            : "bg-white text-zinc-500"
                            }`}
                        >
                          No Form K-1 photos added yet. Use Open Camera or Upload Photos above.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {k1Pages.map((src, idx) => (
                            <div
                              key={`${idx}-${src}`}
                              className={`p-3 space-y-2 ${isDark ? "bg-black" : "bg-white"
                                }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-medium">
                                  Page {idx + 1}
                                </span>
                                <R2UrlActions url={src} isDark={isDark} />
                              </div>

                              <div
                                className={`aspect-[3/4] flex items-center justify-center overflow-hidden ${isDark ? "bg-zinc-900" : "bg-zinc-100"
                                  }`}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={src}
                                  alt={`Form K-1 Page ${idx + 1}`}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                    <p
                      className={`text-xs ${isDark ? "text-zinc-400" : "text-zinc-500"
                        }`}
                    >
                      Check handwritten ASR, page order, and signatures.
                    </p>

                    <button
                      type="button"
                      disabled={
                        !k1Ready ||
                        (k1Confirmed &&
                          (k1Mode === "pdf"
                            ? Boolean(k1PdfUrl)
                            : k1Pages.length > 0))
                      }
                      onClick={handleConfirmK1}
                      className={`px-7 py-3 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-40 ${isDark
                        ? "bg-white text-black hover:bg-zinc-200"
                        : "bg-black text-white hover:bg-zinc-800"
                        }`}
                    >
                      {k1Confirmed &&
                        (k1Mode === "pdf" ? Boolean(k1PdfUrl) : k1Pages.length > 0)
                        ? "K-1 Filing Confirmed"
                        : "Confirm K-1 filing"}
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
                          onChange={(e) => {
                            setLegalName(e.target.value);
                            setBusinessConfirmed(false);
                          }}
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
                          onChange={(val) => {
                            setBusinessType(val);
                            setBusinessConfirmed(false);
                          }}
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
                          onChange={(e) => {
                            setAuthorisedRep(e.target.value);
                            setBusinessConfirmed(false);
                          }}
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
                          onChange={(e) => {
                            setProductCategories(e.target.value);
                            setBusinessConfirmed(false);
                          }}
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
                          onChange={(e) => {
                            setBusinessEmail(e.target.value);
                            setBusinessConfirmed(false);
                          }}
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
                          onChange={(e) => {
                            setRegisteredAddress(e.target.value);
                            setBusinessConfirmed(false);
                          }}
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
                          onChange={(e) => {
                            setInterviewedName(e.target.value);
                            setBusinessConfirmed(false);
                          }}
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
                          onChange={(e) => {
                            setInterviewedRole(e.target.value);
                            setBusinessConfirmed(false);
                          }}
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
                          onChange={(e) => {
                            setInterviewedEmail(e.target.value);
                            setBusinessConfirmed(false);
                          }}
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
                          onChange={(e) => {
                            setInterviewedAddress(e.target.value);
                            setBusinessConfirmed(false);
                          }}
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
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                            Live Photo
                          </span>
                          {personPhoto && (
                            <div className="flex items-center gap-2">
                              <R2UrlActions url={personPhoto} isDark={isDark} />
                              <button
                                type="button"
                                onClick={() => {
                                  setPersonPhoto(null);
                                  setBusinessConfirmed(false);
                                }}
                                className="text-[10px] uppercase tracking-wider text-zinc-400 hover:text-white cursor-pointer"
                              >
                                Clear
                              </button>
                            </div>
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
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                            8s Live Video
                          </span>
                          {personVideoUrl && (
                            <div className="flex items-center gap-2">
                              <R2UrlActions url={personVideoUrl} isDark={isDark} />
                              <button
                                type="button"
                                onClick={() => {
                                  setPersonVideoUrl(null);
                                  setBusinessConfirmed(false);
                                }}
                                className="text-[10px] uppercase tracking-wider text-zinc-400 hover:text-white cursor-pointer"
                              >
                                Clear
                              </button>
                            </div>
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
                            <div className="flex flex-wrap items-center gap-2">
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
                              <button
                                type="button"
                                onClick={() => {
                                  setCaptureLicenceId(lic.id);
                                  setCaptureModalMode("licence");
                                }}
                                className={`px-3.5 py-2 text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${isDark
                                  ? "bg-zinc-900 text-zinc-300 hover:text-white"
                                  : "bg-zinc-100 text-zinc-700 hover:text-black"
                                  }`}
                              >
                                Capture Photo
                              </button>
                            </div>
                            {lic.docDataUrl && (
                              <div className="flex flex-wrap items-center gap-3">
                                <span className="text-[11px] text-zinc-400">
                                  Copy attached
                                </span>
                                <R2UrlActions url={lic.docDataUrl} isDark={isDark} />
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
                  : captureModalMode === "licence"
                    ? "Licence Document Capture"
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
                className={`w-full h-full object-cover ${captureModalMode === "licence" ? "" : "scale-x-[-1]"
                  }`}
              />
              <canvas ref={personCanvasRef} className="hidden" />

              {!personCamError && captureModalMode !== "licence" && (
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

            {personCaptureError && (
              <div className="px-4 py-2 bg-red-950/90 border-t border-red-800/70 text-xs text-red-200">
                {personCaptureError}
              </div>
            )}

            {/* Bottom Action Bar */}
            <div className="p-4 bg-zinc-950 flex items-center justify-between gap-3">
              <span className="text-xs text-zinc-400 tabular-nums">
                {isRecording
                  ? `Recording… ${recordSecondsLeft}s remaining`
                  : captureModalMode === "photo"
                    ? "Center your face and tap Capture Photo"
                    : captureModalMode === "licence"
                      ? "Frame the licence document clearly and tap Capture Photo"
                      : "Tap Start 8s Video when ready"}
              </span>

              {captureModalMode === "photo" ? (
                <button
                  type="button"
                  disabled={Boolean(personCamError) || apiBusy}
                  onClick={handleCapturePersonPhoto}
                  className="px-6 py-2.5 text-xs font-semibold uppercase tracking-wider bg-white text-black hover:bg-zinc-200 cursor-pointer disabled:opacity-40"
                >
                  {apiBusy ? "Uploading..." : "Capture Photo"}
                </button>
              ) : captureModalMode === "licence" ? (
                <button
                  type="button"
                  disabled={Boolean(personCamError)}
                  onClick={handleCaptureLicencePhoto}
                  className="px-6 py-2.5 text-xs font-semibold uppercase tracking-wider bg-white text-black hover:bg-zinc-200 cursor-pointer disabled:opacity-40"
                >
                  Capture Photo
                </button>
              ) : (
                <button
                  type="button"
                  disabled={Boolean(personCamError) || isRecording || apiBusy}
                  onClick={handleRecord8SecVideo}
                  className="px-6 py-2.5 text-xs font-semibold uppercase tracking-wider bg-white text-black hover:bg-zinc-200 cursor-pointer disabled:opacity-40"
                >
                  {isRecording
                    ? `Recording (${recordSecondsLeft}s)`
                    : apiBusy
                      ? "Uploading..."
                      : "Start 8s Video"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
