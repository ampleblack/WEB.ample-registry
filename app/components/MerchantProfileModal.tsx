"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AsrRecord,
  getMerchantCategories,
  getProductsForCategory,
} from "../lib/asrStore";

type ModalTab = "profile" | "onboarding" | "catalog";

interface MerchantProfileModalProps {
  record: AsrRecord | null;
  isDark: boolean;
  onClose: () => void;
  onStatusChange?: (id: string, status: AsrRecord["status"]) => void;
}

export function StatusBadge({
  status,
  isDark,
}: {
  status: AsrRecord["status"];
  isDark: boolean;
}) {
  if (status === "Active") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-medium tracking-wide rounded-full ${
          isDark
            ? "bg-emerald-500/15 text-emerald-300"
            : "bg-emerald-100 text-emerald-800"
        }`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
        Active
      </span>
    );
  }
  if (status === "Under review") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-medium tracking-wide rounded-full ${
          isDark
            ? "bg-sky-500/15 text-sky-300"
            : "bg-sky-100 text-sky-800"
        }`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
        Under review
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-medium tracking-wide rounded-full ${
        isDark
          ? "bg-amber-500/15 text-amber-300"
          : "bg-amber-100 text-amber-800"
      }`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
      Pending
    </span>
  );
}

export function MerchantProfileModal({
  record,
  isDark,
  onClose,
  onStatusChange,
}: MerchantProfileModalProps) {
  const [tab, setTab] = useState<ModalTab>("profile");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  if (!record) return null;

  const categories = getMerchantCategories(record);
  const activeCat =
    selectedCategory && categories.includes(selectedCategory)
      ? selectedCategory
      : null;

  const productsToShow = (activeCat ? [activeCat] : categories).flatMap(
    (cat) =>
      getProductsForCategory(cat).map((prod) => ({
        ...prod,
        category: cat,
      }))
  );

  const cardBg = isDark ? "bg-zinc-900 text-white" : "bg-white text-black";
  const subSurface = isDark ? "bg-black/60" : "bg-zinc-100";
  const muted = isDark ? "text-zinc-400" : "text-zinc-500";
  const borderCol = isDark ? "border-zinc-800" : "border-zinc-200";

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-2xl shadow-2xl overflow-hidden ${cardBg}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          className={`shrink-0 px-5 sm:px-6 py-4 border-b ${borderCol} flex flex-wrap items-start justify-between gap-3`}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`text-[11px] font-mono tracking-widest uppercase px-2 py-0.5 rounded ${subSurface} ${muted}`}
              >
                {record.id.slice(0, 4)} {record.id.slice(4)}
              </span>
              <StatusBadge status={record.status} isDark={isDark} />
              <span className={`text-[11px] ${muted}`}>
                Created {record.createdAt}
              </span>
            </div>
            <h2 className="mt-2 text-xl font-semibold tracking-tight truncate">
              {record.shopName}
            </h2>
            <p className={`text-xs ${muted}`}>{record.locality}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`text-xs px-2.5 py-1.5 rounded-lg cursor-pointer ${
              isDark
                ? "bg-white/5 text-zinc-400 hover:text-white"
                : "bg-black/5 text-zinc-500 hover:text-black"
            }`}
          >
            ESC
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          className={`shrink-0 px-5 sm:px-6 border-b ${borderCol} flex items-center gap-2 overflow-x-auto`}
        >
          {(
            [
              { id: "profile", label: "Seller Profile" },
              { id: "onboarding", label: "Onboarding Data" },
              {
                id: "catalog",
                label: `Categories & Products (${productsToShow.length})`,
              },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`py-3 px-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? isDark
                      ? "border-white text-white"
                      : "border-black text-black"
                    : `border-transparent ${muted} hover:opacity-80`
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {tab === "profile" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <InfoBox
                  label="Primary Contact"
                  value={`${record.interviewedName} (${record.role})`}
                  subSurface={subSurface}
                  muted={muted}
                />
                <InfoBox
                  label="Mobile Numbers"
                  value={
                    record.secondaryMobile
                      ? `${record.primaryMobile} · ${record.secondaryMobile}`
                      : record.primaryMobile
                  }
                  subSurface={subSurface}
                  muted={muted}
                />
                <InfoBox
                  label="Email"
                  value={record.email}
                  subSurface={subSurface}
                  muted={muted}
                />
                <InfoBox
                  label="Coordinates"
                  value={
                    record.coordinates
                      ? `${record.coordinates.lat.toFixed(4)}° N, ${record.coordinates.lng.toFixed(4)}° E`
                      : "Not mapped yet"
                  }
                  subSurface={subSurface}
                  muted={muted}
                />
              </div>

              <div className={`p-4 rounded-xl ${subSurface}`}>
                <p
                  className={`text-[10px] uppercase tracking-widest mb-1 ${muted}`}
                >
                  Store Address
                </p>
                <p className="text-sm leading-relaxed">{record.address}</p>
                {record.coordinates && (
                  <div className="mt-3">
                    <Link
                      href={`/options/geo/coordinates?id=${record.id}`}
                      className={`inline-flex items-center gap-1.5 text-xs font-medium underline underline-offset-4 ${
                        isDark
                          ? "text-zinc-200 hover:text-white"
                          : "text-zinc-800 hover:text-black"
                      }`}
                    >
                      Open Live Map Coordinates →
                    </Link>
                  </div>
                )}
              </div>

              {(record.photos?.outside || record.photos?.inside) && (
                <div>
                  <p
                    className={`text-[11px] uppercase tracking-widest mb-2.5 ${muted}`}
                  >
                    Store Photographs
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {record.photos.outside && (
                      <div className={`p-2 rounded-xl ${subSurface}`}>
                        <img
                          src={record.photos.outside}
                          alt="Outside storefront"
                          className="w-full h-40 object-cover rounded-lg"
                        />
                        <p className={`mt-1.5 text-[11px] ${muted}`}>
                          Exterior Storefront
                        </p>
                      </div>
                    )}
                    {record.photos.inside && (
                      <div className={`p-2 rounded-xl ${subSurface}`}>
                        <img
                          src={record.photos.inside}
                          alt="Inside store"
                          className="w-full h-40 object-cover rounded-lg"
                        />
                        <p className={`mt-1.5 text-[11px] ${muted}`}>
                          Interior Store
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "onboarding" && (
            <div className="space-y-5">
              {/* Checklist */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <CheckPill
                  label="K1 Form"
                  done={Boolean(record.k1Form)}
                  isDark={isDark}
                />
                <CheckPill
                  label="Business KYC"
                  done={Boolean(record.businessDetails)}
                  isDark={isDark}
                />
                <CheckPill
                  label="Selling Setup"
                  done={Boolean(record.sellingSetup)}
                  isDark={isDark}
                />
                <CheckPill
                  label="Geo Mapped"
                  done={Boolean(record.coordinates)}
                  isDark={isDark}
                />
              </div>

              {/* K1 Form */}
              <div className={`p-4 rounded-xl ${subSurface} space-y-2`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium">K1 Onboarding Form</h3>
                  <span className={`text-[11px] ${muted}`}>
                    {record.k1Form ? `Filed ${record.k1Form.filedAt}` : "Pending"}
                  </span>
                </div>
                {record.k1Form ? (
                  <p className={`text-xs ${muted}`}>
                    Mode: <span className="uppercase">{record.k1Form.mode}</span>
                    {record.k1Form.pdfName
                      ? ` · File: ${record.k1Form.pdfName}`
                      : ""}
                  </p>
                ) : (
                  <p className={`text-xs ${muted}`}>
                    No K1 form uploaded yet.
                  </p>
                )}
              </div>

              {/* Business Details */}
              <div className={`p-4 rounded-xl ${subSurface} space-y-3`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium">
                    Business Details & Licences
                  </h3>
                  <span className={`text-[11px] ${muted}`}>
                    {record.businessDetails
                      ? `Verified ${record.businessDetails.verifiedAt}`
                      : "Not submitted"}
                  </span>
                </div>

                {record.businessDetails ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div>
                        <span className={muted}>Legal Name: </span>
                        <span>{record.businessDetails.legalName}</span>
                      </div>
                      <div>
                        <span className={muted}>Business Type: </span>
                        <span>{record.businessDetails.businessType}</span>
                      </div>
                      <div>
                        <span className={muted}>Authorised Rep: </span>
                        <span>{record.businessDetails.authorisedRep}</span>
                      </div>
                      <div>
                        <span className={muted}>Business Email: </span>
                        <span>{record.businessDetails.businessEmail}</span>
                      </div>
                      <div className="sm:col-span-2">
                        <span className={muted}>Registered Address: </span>
                        <span>{record.businessDetails.registeredAddress}</span>
                      </div>
                    </div>

                    {record.businessDetails.licences.length > 0 && (
                      <div className="pt-2 border-t border-white/10 space-y-2">
                        <p className={`text-[11px] uppercase tracking-wider ${muted}`}>
                          Submitted Licences ({record.businessDetails.licences.length})
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {record.businessDetails.licences.map((lic) => (
                            <div
                              key={lic.id}
                              className={`p-2.5 rounded-lg text-xs ${
                                isDark ? "bg-zinc-900" : "bg-white"
                              }`}
                            >
                              <div className="font-medium">
                                {lic.type} · {lic.number}
                              </div>
                              <div className={`text-[11px] mt-0.5 ${muted}`}>
                                {lic.expiryDate ? `Exp: ${lic.expiryDate}` : "No expiry"}
                                {lic.docName ? ` · ${lic.docName}` : ""}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className={`text-xs ${muted}`}>
                    Business KYC details have not been submitted yet.
                  </p>
                )}
              </div>

              {/* Selling & Pickup Setup */}
              <div className={`p-4 rounded-xl ${subSurface} space-y-3`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium">
                    Settlement & Pickup Setup
                  </h3>
                  <span className={`text-[11px] ${muted}`}>
                    {record.sellingSetup
                      ? `Submitted ${record.sellingSetup.submittedAt}`
                      : "Not submitted"}
                  </span>
                </div>

                {record.sellingSetup ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div>
                      <span className={muted}>Account Holder: </span>
                      <span>{record.sellingSetup.accountHolder}</span>
                    </div>
                    <div>
                      <span className={muted}>Account / IFSC: </span>
                      <span className="font-mono">
                        {record.sellingSetup.accountNumber} ·{" "}
                        {record.sellingSetup.ifsc}
                      </span>
                    </div>
                    <div>
                      <span className={muted}>Settlement Cycle: </span>
                      <span>{record.sellingSetup.settlementCycle}</span>
                    </div>
                    <div>
                      <span className={muted}>Pickup Timings: </span>
                      <span>
                        {record.sellingSetup.pickupTimings} (
                        {record.sellingSetup.pickupDays})
                      </span>
                    </div>
                    <div>
                      <span className={muted}>Order Cutoff: </span>
                      <span>{record.sellingSetup.orderCutoff}</span>
                    </div>
                    <div>
                      <span className={muted}>Packaging Mode: </span>
                      <span>{record.sellingSetup.packagingMode}</span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className={muted}>Pickup Address: </span>
                      <span>{record.sellingSetup.pickupAddress}</span>
                    </div>
                  </div>
                ) : (
                  <p className={`text-xs ${muted}`}>
                    Bank settlement and pickup configuration not submitted yet.
                  </p>
                )}
              </div>
            </div>
          )}

          {tab === "catalog" && (
            <div className="space-y-4">
              {/* Category Filter Chips */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                    activeCat === null
                      ? isDark
                        ? "bg-white text-black"
                        : "bg-black text-white"
                      : `${subSurface} ${muted}`
                  }`}
                >
                  All Categories ({categories.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize cursor-pointer transition-colors ${
                      activeCat === cat
                        ? isDark
                          ? "bg-white text-black"
                          : "bg-black text-white"
                        : `${subSurface} ${muted}`
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Products Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {productsToShow.map((prod) => (
                  <div
                    key={`${prod.category}-${prod.id}`}
                    className={`p-3.5 rounded-xl ${subSurface} flex flex-col justify-between gap-2`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] uppercase tracking-wider ${muted}`}
                        >
                          {prod.category}
                        </span>
                        <span
                          className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                            prod.inStock
                              ? isDark
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-emerald-100 text-emerald-800"
                              : isDark
                              ? "bg-red-500/15 text-red-300"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {prod.inStock ? "In Stock" : "Out of Stock"}
                        </span>
                      </div>
                      <h4 className="mt-1 text-sm font-medium">{prod.name}</h4>
                      <p className={`text-xs ${muted}`}>{prod.variant}</p>
                    </div>
                    <div className="text-sm font-semibold tabular-nums">
                      ₹{prod.price.toLocaleString("en-IN")}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {onStatusChange && (
          <div
            className={`shrink-0 px-5 sm:px-6 py-3.5 border-t ${borderCol} flex flex-wrap items-center justify-between gap-2.5`}
          >
            <span className={`text-xs ${muted}`}>
              Initiation & Verification Controls
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {record.status !== "Pending" && (
                <button
                  type="button"
                  onClick={() => onStatusChange(record.id, "Pending")}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                    isDark
                      ? "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                      : "bg-zinc-200 text-zinc-800 hover:bg-zinc-300"
                  }`}
                >
                  Move to Pending
                </button>
              )}
              {record.status === "Pending" && (
                <button
                  type="button"
                  onClick={() => onStatusChange(record.id, "Under review")}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                    isDark
                      ? "bg-sky-500/20 text-sky-200 hover:bg-sky-500/30"
                      : "bg-sky-100 text-sky-900 hover:bg-sky-200"
                  }`}
                >
                  Mark Under Review
                </button>
              )}
              {record.status !== "Active" && (
                <button
                  type="button"
                  onClick={() => onStatusChange(record.id, "Active")}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
                >
                  Approve & Activate Merchant
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function InfoBox({
  label,
  value,
  subSurface,
  muted,
}: {
  label: string;
  value: string;
  subSurface: string;
  muted: string;
}) {
  return (
    <div className={`p-3.5 rounded-xl ${subSurface}`}>
      <p className={`text-[10px] uppercase tracking-widest mb-1 ${muted}`}>
        {label}
      </p>
      <p className="text-sm font-medium break-words">{value}</p>
    </div>
  );
}

function CheckPill({
  label,
  done,
  isDark,
}: {
  label: string;
  done: boolean;
  isDark: boolean;
}) {
  return (
    <div
      className={`px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between ${
        done
          ? isDark
            ? "bg-emerald-500/15 text-emerald-300"
            : "bg-emerald-100 text-emerald-800"
          : isDark
          ? "bg-black/50 text-zinc-500"
          : "bg-zinc-100 text-zinc-500"
      }`}
    >
      <span>{label}</span>
      <span>{done ? "✓" : "—"}</span>
    </div>
  );
}
