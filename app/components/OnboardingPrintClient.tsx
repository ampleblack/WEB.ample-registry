"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { AsrRecord, getAllAsrRecords, normalizeAsrId } from "../lib/asrStore";
import { CURRENT_EMPLOYEE } from "../lib/logStore";

interface QrPack {
  geoQr: string | null;
  profileQr: string | null;
  dossierQr: string | null;
  k1Qr: string | null;
}

export function OnboardingPrintClient({ asrId }: { asrId: string }) {
  const [record, setRecord] = useState<AsrRecord | null>(null);
  const [qrs, setQrs] = useState<QrPack>({
    geoQr: null,
    profileQr: null,
    dossierQr: null,
    k1Qr: null,
  });

  useEffect(() => {
    const target = normalizeAsrId(asrId);
    const found = getAllAsrRecords().find(
      (r) => normalizeAsrId(r.id) === target
    );
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecord(found ?? null);
  }, [asrId]);

  useEffect(() => {
    if (!record) return;
    let cancelled = false;

    async function buildQrs(rec: AsrRecord) {
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      const geoUrl = rec.coordinates
        ? `https://www.google.com/maps/search/?api=1&query=${rec.coordinates.lat.toFixed(6)},${rec.coordinates.lng.toFixed(6)}`
        : `${origin}/options/geo/coordinates?id=${rec.id}`;
      const profileUrl = `${origin}/options/find_asr`;
      const dossierUrl = `${origin}/options/onboarding/${rec.id}`;
      const k1Url = `${origin}/options/onboarding/${rec.id}#form-k1`;

      const opts = {
        width: 140,
        margin: 1,
        color: { dark: "#000000", light: "#ffffff" },
      };

      try {
        const [geoQr, profileQr, dossierQr, k1Qr] = await Promise.all([
          QRCode.toDataURL(geoUrl, opts),
          QRCode.toDataURL(profileUrl, opts),
          QRCode.toDataURL(dossierUrl, opts),
          QRCode.toDataURL(k1Url, opts),
        ]);
        if (!cancelled) {
          setQrs({ geoQr, profileQr, dossierQr, k1Qr });
        }
      } catch {
        // Ignore QR generation errors
      }
    }

    buildQrs(record);

    return () => {
      cancelled = true;
    };
  }, [record]);

  const handlePrint = () => {
    window.print();
  };

  if (!record) {
    return (
      <div className="min-h-screen bg-zinc-100 text-black flex flex-col items-center justify-center p-6">
        <p className="text-sm font-medium">
          No ASR record found for &ldquo;{asrId}&rdquo;
        </p>
        <Link
          href="/options"
          className="mt-4 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider bg-black text-white"
        >
          Back to Options
        </Link>
      </div>
    );
  }

  const today = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const k1LinkText = `/options/onboarding/${record.id}#form-k1`;

  return (
    <div className="min-h-screen bg-zinc-200 text-black py-8 px-4 print:bg-white print:p-0">
      {/* Screen-only Action Bar */}
      <div className="max-w-[210mm] mx-auto mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/options/onboarding/${record.id}`}
          className="px-4 py-2 text-xs font-medium uppercase tracking-wider bg-white text-black hover:bg-zinc-100 transition-colors"
        >
          ← Back to Onboarding
        </Link>

        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-600 hidden sm:inline">
            A4 Printable Dossier (auto-paginates if content overflows)
          </span>
          <button
            type="button"
            onClick={handlePrint}
            className="px-5 py-2 text-xs font-semibold uppercase tracking-wider bg-black text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            Print A4 Form
          </button>
        </div>
      </div>

      {/* Continuous A4 Sheet (auto-paginates cleanly across A4 pages) */}
      <article className="w-full max-w-[210mm] min-h-[297mm] mx-auto bg-white text-black p-4 sm:p-[12mm] shadow-xl print:shadow-none print:p-0 space-y-6">
        {/* Clean 2-Word Header */}
        <header className="border-b border-dotted border-zinc-400 pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 break-inside-avoid">
          <div>
            <h1 className="text-2xl font-bold tracking-tight uppercase">
              Seller Dossier
            </h1>
            <p className="text-sm font-medium text-zinc-800 mt-1">
              {record.shopName} · {record.locality}
            </p>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Generated {today} · Created {record.createdAt} · Prepared by{" "}
              {CURRENT_EMPLOYEE.name} ({CURRENT_EMPLOYEE.id})
            </p>
          </div>

          <div className="sm:text-right shrink-0">
            <span className="block text-[10px] uppercase tracking-widest text-zinc-500">
              ASR ID
            </span>
            <span className="text-xl font-bold tabular-nums tracking-[0.14em]">
              {record.id.slice(0, 4)} {record.id.slice(4)}
            </span>
            <span className="block text-[10px] uppercase tracking-wider text-zinc-600 mt-0.5">
              Status: {record.status}
            </span>
          </div>
        </header>

        {/* Linked QR Codes Strip */}
        <section className="pb-4 border-b border-dotted border-zinc-400 grid grid-cols-2 sm:grid-cols-4 gap-3 break-inside-avoid">
          {[
            {
              title: "Geo Location",
              subtitle: record.coordinates
                ? `${record.coordinates.lat.toFixed(4)}, ${record.coordinates.lng.toFixed(4)}`
                : "Map Pin",
              qr: qrs.geoQr,
            },
            {
              title: "Store Profile",
              subtitle: `${record.id.slice(0, 4)} ${record.id.slice(4)}`,
              qr: qrs.profileQr,
            },
            {
              title: "Form K-1",
              subtitle: record.k1Form?.filedAt || "K-1 Filing",
              qr: qrs.k1Qr,
            },
            {
              title: "Dossier Link",
              subtitle: "Onboarding",
              qr: qrs.dossierQr,
            },
          ].map((item) => (
            <div
              key={item.title}
              className="p-2 border border-dotted border-zinc-400 flex items-center gap-2.5"
            >
              <div className="w-12 h-12 shrink-0 flex items-center justify-center">
                {item.qr ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={item.qr}
                    alt={item.title}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-[9px] text-zinc-400">QR</span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider leading-tight">
                  {item.title}
                </p>
                <p className="text-[9px] text-zinc-500 mt-0.5 break-all tabular-nums">
                  {item.subtitle}
                </p>
              </div>
            </div>
          ))}
        </section>

        {/* Section 1: Shop, Contact & Location Details */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between border-b border-dotted border-zinc-400 pb-1.5 break-after-avoid">
            <h2 className="text-xs font-bold uppercase tracking-wider">
              1. Shop, Contact &amp; Location Details
            </h2>
            <span className="text-[10px] uppercase tracking-wider text-zinc-500">
              [ ] Entrance Pin &amp; Contacts Verified
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 text-xs">
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Shop / Establishment Name
              </span>
              <span className="font-semibold">{record.shopName}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Locality / Market
              </span>
              <span className="font-medium">{record.locality}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Registry Zone
              </span>
              <span>{record.coordinates?.zone || record.locality}</span>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <span className="text-[9px] uppercase text-zinc-500 block">
                Full Business Address
              </span>
              <span>{record.address}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Primary Business Mobile
              </span>
              <span className="tabular-nums font-medium">
                {record.primaryMobile}
              </span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Secondary Business Mobile
              </span>
              <span className="tabular-nums">
                {record.secondaryMobile || "Not provided"}
              </span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Primary Business Email
              </span>
              <span className="break-all">{record.email}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Person Interviewed
              </span>
              <span>{record.interviewedName}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Role in Business
              </span>
              <span>{record.role}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Geo Coordinates (Lat, Lng)
              </span>
              <span className="tabular-nums font-medium">
                {record.coordinates
                  ? `${record.coordinates.lat.toFixed(6)}, ${record.coordinates.lng.toFixed(6)}`
                  : "Not mapped"}
              </span>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <span className="text-[9px] uppercase text-zinc-500 block">
                Main Products Sold
              </span>
              <span>{record.mainProducts}</span>
            </div>
          </div>

          {/* Store Photos: Outside & Inside */}
          <div className="grid grid-cols-2 gap-4 pt-1 break-inside-avoid">
            {[
              { label: "Outside Store Photo", src: record.photos?.outside },
              { label: "Inside Store Photo", src: record.photos?.inside },
            ].map((photo) => (
              <div
                key={photo.label}
                className="border border-dotted border-zinc-400 p-2"
              >
                <span className="block text-[9px] uppercase tracking-wider text-zinc-500 mb-1.5">
                  {photo.label}
                </span>
                <div className="aspect-[16/9] bg-zinc-50 flex items-center justify-center overflow-hidden">
                  {photo.src ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={photo.src}
                      alt={photo.label}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] uppercase text-zinc-400">
                      Not captured
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 2: Form K-1 Filing & Assets */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between border-b border-dotted border-zinc-400 pb-1.5 break-after-avoid">
            <h2 className="text-xs font-bold uppercase tracking-wider">
              2. Form K-1 Filing &amp; Assets
            </h2>
            <span className="text-[10px] uppercase tracking-wider text-zinc-500">
              [ ] Handwritten ASR &amp; Signatures Checked
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
            <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-xs">
              <div>
                <span className="text-[9px] uppercase text-zinc-500 block">
                  Filing Mode
                </span>
                <span className="font-semibold uppercase">
                  {record.k1Form?.mode || "Pending"}
                </span>
              </div>
              <div>
                <span className="text-[9px] uppercase text-zinc-500 block">
                  Filed Date
                </span>
                <span>{record.k1Form?.filedAt || "—"}</span>
              </div>
              <div>
                <span className="text-[9px] uppercase text-zinc-500 block">
                  Document / Pages
                </span>
                <span className="break-all">
                  {record.k1Form?.mode === "pdf"
                    ? record.k1Form.pdfName || "PDF Attached"
                    : record.k1Form?.pages
                      ? "3 Scanned Pages"
                      : "—"}
                </span>
              </div>
              <div className="col-span-2 sm:col-span-3">
                <span className="text-[9px] uppercase text-zinc-500 block">
                  Form K-1 Direct Link
                </span>
                <span className="text-[11px] break-all text-zinc-700">
                  {k1LinkText}
                </span>
              </div>
            </div>

            <div className="p-2 border border-dotted border-zinc-400 flex items-center gap-2.5 shrink-0">
              <div className="w-12 h-12 flex items-center justify-center">
                {qrs.k1Qr ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={qrs.k1Qr}
                    alt="Form K-1 QR"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-[9px] text-zinc-400">QR</span>
                )}
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase">
                  Form K-1 QR
                </p>
                <p className="text-[9px] text-zinc-500">Scan to open</p>
              </div>
            </div>
          </div>

          {record.k1Form?.mode === "photos" && record.k1Form.pages && (
            <div className="grid grid-cols-3 gap-3 break-inside-avoid">
              {record.k1Form.pages.map((pageSrc, idx) => (
                <div
                  key={idx}
                  className="border border-dotted border-zinc-400 p-1.5"
                >
                  <span className="block text-[9px] uppercase text-zinc-500 mb-1">
                    Form K-1 · Page {idx + 1}
                  </span>
                  <div className="aspect-[3/4] bg-zinc-50 flex items-center justify-center overflow-hidden">
                    {pageSrc ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={pageSrc}
                        alt={`Form K-1 Page ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[10px] text-zinc-400">Missing</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 3: Legal Business Details, Interviewed Person & Licences */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between border-b border-dotted border-zinc-400 pb-1.5 break-after-avoid">
            <h2 className="text-xs font-bold uppercase tracking-wider">
              3. Business Details, Verification &amp; Licences
            </h2>
            <span className="text-[10px] uppercase tracking-wider text-zinc-500">
              [ ] Documents Verified
            </span>
          </div>

          <div className="grid grid-cols-12 gap-4 break-inside-avoid">
            <div className="col-span-9 grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
              <div>
                <span className="text-[9px] uppercase text-zinc-500 block">
                  Legal Business Name
                </span>
                <span className="font-semibold">
                  {record.businessDetails?.legalName || record.shopName}
                </span>
              </div>
              <div>
                <span className="text-[9px] uppercase text-zinc-500 block">
                  Business Type
                </span>
                <span>{record.businessDetails?.businessType || "—"}</span>
              </div>
              <div>
                <span className="text-[9px] uppercase text-zinc-500 block">
                  Owner / Authorised Representative
                </span>
                <span>
                  {record.businessDetails?.authorisedRep ||
                    record.interviewedName}
                </span>
              </div>
              <div>
                <span className="text-[9px] uppercase text-zinc-500 block">
                  Product Categories
                </span>
                <span>
                  {record.businessDetails?.productCategories ||
                    record.mainProducts}
                </span>
              </div>
              <div>
                <span className="text-[9px] uppercase text-zinc-500 block">
                  Official Business Email
                </span>
                <span className="break-all">
                  {record.businessDetails?.businessEmail || record.email}
                </span>
              </div>
              <div>
                <span className="text-[9px] uppercase text-zinc-500 block">
                  Registered Address
                </span>
                <span>
                  {record.businessDetails?.registeredAddress || record.address}
                </span>
              </div>
              <div>
                <span className="text-[9px] uppercase text-zinc-500 block">
                  Interviewed Person &amp; Role
                </span>
                <span>
                  {record.businessDetails?.interviewedName ||
                    record.interviewedName}{" "}
                  ({record.businessDetails?.interviewedRole || record.role})
                </span>
              </div>
              <div>
                <span className="text-[9px] uppercase text-zinc-500 block">
                  Interviewed Email
                </span>
                <span className="break-all">
                  {record.businessDetails?.interviewedEmail || record.email}
                </span>
              </div>
              <div>
                <span className="text-[9px] uppercase text-zinc-500 block">
                  Correspondence Address
                </span>
                <span>
                  {record.businessDetails?.interviewedAddress || record.address}
                </span>
              </div>
              <div>
                <span className="text-[9px] uppercase text-zinc-500 block">
                  8-Second Live Video
                </span>
                <span>
                  {record.businessDetails?.interviewedVideoRecorded
                    ? "Recorded"
                    : "Pending"}
                </span>
              </div>
            </div>

            {/* Live Photo */}
            <div className="col-span-3 border border-dotted border-zinc-400 p-2 flex flex-col">
              <span className="text-[9px] uppercase text-zinc-500 mb-1">
                Live Photo
              </span>
              <div className="flex-1 min-h-[90px] bg-zinc-50 flex items-center justify-center overflow-hidden">
                {record.businessDetails?.interviewedPhoto ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={record.businessDetails.interviewedPhoto}
                    alt="Interviewed person"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[10px] text-zinc-400">No photo</span>
                )}
              </div>
            </div>
          </div>

          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="text-left text-[9px] uppercase tracking-wider text-zinc-500 border-b border-dotted border-zinc-400">
                <th className="py-1.5 pr-3">Licence Type</th>
                <th className="py-1.5 pr-3">Number</th>
                <th className="py-1.5 pr-3">Expiry</th>
                <th className="py-1.5 pr-3">Attached Document</th>
                <th className="py-1.5">Manual Correction</th>
              </tr>
            </thead>
            <tbody>
              {(record.businessDetails?.licences?.length
                ? record.businessDetails.licences
                : [{ id: "empty", type: "—", number: "—", expiryDate: "—" }]
              ).map((lic) => (
                <tr
                  key={lic.id}
                  className="border-b border-dotted border-zinc-300 break-inside-avoid"
                >
                  <td className="py-1.5 pr-3 font-medium">{lic.type}</td>
                  <td className="py-1.5 pr-3 tabular-nums">
                    {lic.number || "—"}
                  </td>
                  <td className="py-1.5 pr-3 tabular-nums">
                    {lic.expiryDate || "N/A"}
                  </td>
                  <td className="py-1.5 pr-3">{lic.docName || "—"}</td>
                  <td className="py-1.5" />
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Section 4: Selling, Payout, Pickup & Return Setup */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between border-b border-dotted border-zinc-400 pb-1.5 break-after-avoid">
            <h2 className="text-xs font-bold uppercase tracking-wider">
              4. Selling, Payout &amp; Pickup Setup
            </h2>
            <span className="text-[10px] uppercase tracking-wider text-zinc-500">
              {record.sellingSetup?.termsAccepted
                ? "[x] Seller Terms Accepted"
                : "[ ] Seller Terms Accepted"}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 text-xs">
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Payout Account Holder
              </span>
              <span className="font-semibold">
                {record.sellingSetup?.accountHolder || record.interviewedName}
              </span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Bank Account Number
              </span>
              <span className="tabular-nums">
                {record.sellingSetup?.accountNumber ||
                  "Optional (to add in app)"}
              </span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                IFSC Code
              </span>
              <span className="tabular-nums">
                {record.sellingSetup?.ifsc || "Optional (to add in app)"}
              </span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Settlement Cycle
              </span>
              <span>{record.sellingSetup?.settlementCycle || "T+1 Daily"}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Pickup from Shop?
              </span>
              <span>
                {record.sellingSetup?.pickupFromShop === false
                  ? "No (Alternate)"
                  : "Yes (Shop Address)"}
              </span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Pickup Contact &amp; Phone
              </span>
              <span>
                {record.sellingSetup?.pickupContact ||
                  `${record.interviewedName} (${record.primaryMobile})`}
              </span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Pickup Timings
              </span>
              <span>
                {record.sellingSetup?.pickupTimings || "10:00 AM – 07:00 PM"}
              </span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Operational Days
              </span>
              <span>{record.sellingSetup?.pickupDays || "Mon–Sat"}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Same-Day Order Cutoff
              </span>
              <span>{record.sellingSetup?.orderCutoff || "05:00 PM"}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Packaging Readiness
              </span>
              <span>
                {record.sellingSetup?.packagingMode || "Self-Packaged"}
              </span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Submitted By
              </span>
              <span>
                {record.sellingSetup?.submittedBy ||
                  `${CURRENT_EMPLOYEE.name} (${CURRENT_EMPLOYEE.id})`}
              </span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500 block">
                Submitted Timestamp
              </span>
              <span>{record.sellingSetup?.submittedAt || today}</span>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <span className="text-[9px] uppercase text-zinc-500 block">
                Pickup Address
              </span>
              <span>
                {record.sellingSetup?.pickupAddress ||
                  `${record.locality} — ${record.address}`}
              </span>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <span className="text-[9px] uppercase text-zinc-500 block">
                Return Address
              </span>
              <span>
                {record.sellingSetup?.returnAddress ||
                  `${record.locality} — ${record.address}`}
              </span>
            </div>
          </div>
        </section>

        {/* Manual Corrections & Approval Director Sign-Off */}
        <section className="break-inside-avoid pt-4 border-t border-dotted border-zinc-400 space-y-6">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600 block mb-2">
              Manual Corrections / Go-Live Notes
            </span>
            <div className="space-y-4">
              <div className="h-4 border-b border-dotted border-zinc-400" />
              <div className="h-4 border-b border-dotted border-zinc-400" />
              <div className="h-4 border-b border-dotted border-zinc-400" />
            </div>
          </div>

          <div className="pt-4 flex justify-end">
            <div className="w-72 text-xs">
              <div className="h-12 border-b border-dotted border-black mb-1.5" />
              <span className="block font-semibold uppercase tracking-wider">
                Approval Director Signature &amp; Date
              </span>
              <span className="text-[10px] text-zinc-500">
                Final sign-off required before live store profile creation
              </span>
            </div>
          </div>
        </section>
      </article>
    </div>
  );
}
