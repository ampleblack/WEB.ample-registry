"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { TopNav } from "./TopNav";
import { QrScannerModal } from "./QrScannerModal";
import {
  AsrRecord,
  SAMPLE_ASR_RECORDS,
  getAllAsrRecords,
  getProductsForCategory,
  normalizeAsrId,
} from "../lib/asrStore";

type ProfileTab = "overview" | "contact" | "activity";
type SortOrder = "featured" | "price-asc" | "price-desc";

export function FindAsrClient() {
  const [isDark, setIsDark] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [records, setRecords] = useState<AsrRecord[]>(SAMPLE_ASR_RECORDS);
  const [selectedRecord, setSelectedRecord] = useState<AsrRecord | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>("overview");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>("featured");

  useEffect(() => {
    const saved = window.localStorage.getItem("ample-theme");
    if (saved === "light") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsDark(false);
    }
    setRecords(getAllAsrRecords());
  }, []);

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      window.localStorage.setItem("ample-theme", next ? "dark" : "light");
      return next;
    });
  };

  const handleSearch = (searchId?: string) => {
    const target = normalizeAsrId(searchId ?? query);
    if (!target) {
      setSelectedRecord(null);
      setNotFound(false);
      return;
    }
    const latest = getAllAsrRecords();
    setRecords(latest);
    const match = latest.find((r) => normalizeAsrId(r.id) === target);
    if (match) {
      setSelectedRecord(match);
      setNotFound(false);
      setActiveTab("overview");
      setSelectedCategory(null);
      setSortOrder("featured");
    } else {
      setSelectedRecord(null);
      setNotFound(true);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSearch();
  };

  const handlePickChip = (id: string) => {
    setQuery(`${id.slice(0, 4)} ${id.slice(4)}`);
    handleSearch(id);
  };

  const productsList = selectedRecord
    ? selectedRecord.mainProducts
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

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

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 md:px-10 pt-6 sm:pt-8 pb-16 sm:pb-20">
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
          <h1 className="text-2xl font-medium tracking-tight">Find ASR</h1>
        </div>

        {/* Search Bar */}
        <form onSubmit={handleFormSubmit} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (notFound) setNotFound(false);
            }}
            placeholder="Enter ASR ID (e.g. 48K2 9M73)"
            className={`min-w-0 flex-1 rounded-none px-4 py-3 text-sm tabular-nums tracking-wider uppercase focus:outline-none transition-colors ${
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
            Search
          </button>
        </form>

        {/* Quick IDs */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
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
              onClick={() => handlePickChip(rec.id)}
              className={`rounded-none px-2.5 py-1 text-[11px] tabular-nums tracking-wider transition-colors cursor-pointer ${
                selectedRecord?.id === rec.id
                  ? isDark
                    ? "bg-white text-black font-medium"
                    : "bg-black text-white font-medium"
                  : isDark
                    ? "bg-zinc-900 text-zinc-400 hover:text-white"
                    : "bg-zinc-100 text-zinc-600 hover:text-black"
              }`}
            >
              {rec.id.slice(0, 4)} {rec.id.slice(4)}
            </button>
          ))}
        </div>

        {/* Not Found State */}
        {notFound && (
          <div
            className={`mt-10 p-8 text-center ${
              isDark ? "bg-zinc-900" : "bg-zinc-100"
            }`}
          >
            <p className="text-sm font-medium">
              No ASR record found for &ldquo;{query.trim().toUpperCase()}&rdquo;
            </p>
            <p
              className={`mt-1 text-xs ${
                isDark ? "text-zinc-400" : "text-zinc-500"
              }`}
            >
              Check the 8-character ASR ID or pick one of the recent IDs above.
            </p>
          </div>
        )}

        {/* Instagram-Style Complete Seller Profile */}
        {selectedRecord && (
          <section className="mt-12">
            {/* Profile Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-7 sm:gap-12">
              {/* Circular Avatar */}
              <div className="shrink-0">
                <div
                  className={`w-24 h-24 sm:w-32 sm:h-32 rounded-full flex items-center justify-center text-2xl sm:text-3xl font-semibold tracking-tight ${
                    isDark
                      ? "bg-zinc-900 text-white"
                      : "bg-zinc-100 text-black"
                  }`}
                >
                  {selectedRecord.shopName
                    .split(" ")
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() || "")
                    .join("")}
                </div>
              </div>

              {/* Profile Info Column */}
              <div className="flex-1 min-w-0 w-full">
                {/* Username / Shop Name + Verified + Action Buttons */}
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-xl sm:text-2xl font-medium tracking-tight">
                    {selectedRecord.shopName}
                  </h2>

                  {/* Verified Check */}
                  <span
                    title="Verified Seller"
                    className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-500 text-white"
                  >
                    <svg viewBox="0 0 12 12" fill="none" className="w-3 h-3">
                      <path
                        d="M2.5 6.2L4.8 8.5L9.5 3.8"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>

                  <span
                    className={`text-[11px] tabular-nums tracking-widest px-2.5 py-1 ${
                      isDark
                        ? "bg-zinc-900 text-zinc-300"
                        : "bg-zinc-100 text-zinc-700"
                    }`}
                  >
                    {selectedRecord.id.slice(0, 4)} {selectedRecord.id.slice(4)}
                  </span>
                </div>

                {/* Action Pills Row */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <a
                    href={`tel:${selectedRecord.primaryMobile}`}
                    className={`px-4 py-1.5 text-xs font-medium transition-colors ${
                      isDark
                        ? "bg-white text-black hover:bg-zinc-200"
                        : "bg-black text-white hover:bg-zinc-800"
                    }`}
                  >
                    Call Merchant
                  </a>
                  <a
                    href={`mailto:${selectedRecord.email}`}
                    className={`px-4 py-1.5 text-xs font-medium transition-colors ${
                      isDark
                        ? "bg-zinc-900 text-white hover:bg-zinc-800"
                        : "bg-zinc-100 text-black hover:bg-zinc-200"
                    }`}
                  >
                    Message
                  </a>
                  <span
                    className={`px-3 py-1.5 text-xs ${
                      isDark
                        ? "bg-zinc-900 text-zinc-400"
                        : "bg-zinc-100 text-zinc-600"
                    }`}
                  >
                    {selectedRecord.status}
                  </span>
                </div>

                {/* Classic 3-Column Instagram Stats */}
                <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 sm:gap-7 text-sm">
                  <div>
                    <span className="font-semibold">{productsList.length}</span>{" "}
                    <span className={isDark ? "text-zinc-400" : "text-zinc-500"}>
                      categories
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold">
                      {selectedRecord.status}
                    </span>{" "}
                    <span className={isDark ? "text-zinc-400" : "text-zinc-500"}>
                      registry
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold">
                      {selectedRecord.createdAt}
                    </span>
                  </div>
                </div>

                {/* Bio Block */}
                <div className="mt-4 space-y-1 text-sm">
                  <p className="font-medium">
                    {selectedRecord.interviewedName} ·{" "}
                    <span className={isDark ? "text-zinc-400" : "text-zinc-500"}>
                      {selectedRecord.role}
                    </span>
                  </p>
                  <p className={isDark ? "text-zinc-300" : "text-zinc-700"}>
                    {selectedRecord.mainProducts}
                  </p>
                  <p
                    className={`text-xs ${
                      isDark ? "text-zinc-400" : "text-zinc-500"
                    }`}
                  >
                    {selectedRecord.locality} — {selectedRecord.address}
                  </p>
                </div>
              </div>
            </div>

            {/* Fully Rounded Pill Badges */}
            <div className="mt-8 flex flex-wrap items-center gap-2.5">
              {[
                { label: "Locality", value: selectedRecord.locality.split(" ")[0] },
                { label: "Role", value: selectedRecord.role.split(" ")[0] },
                { label: "Status", value: selectedRecord.status },
                { label: "ASR", value: selectedRecord.id.slice(0, 4) },
              ].map((item) => (
                <div
                  key={item.label}
                  className={`rounded-full px-4 py-1.5 inline-flex items-center gap-2 text-xs ${
                    isDark
                      ? "bg-zinc-900 text-zinc-200"
                      : "bg-zinc-100 text-zinc-800"
                  }`}
                >
                  <span
                    className={isDark ? "text-zinc-500" : "text-zinc-500"}
                  >
                    {item.label}
                  </span>
                  <span className="font-medium">{item.value}</span>
                </div>
              ))}
            </div>

            {/* Instagram-Style Tabs */}
            <div
              className={`mt-8 border-t flex items-center justify-center gap-6 sm:gap-10 text-xs uppercase tracking-widest ${
                isDark ? "border-zinc-800" : "border-zinc-200"
              }`}
            >
              {(
                [
                  { id: "overview", label: "Catalog" },
                  { id: "contact", label: "Contact" },
                  { id: "activity", label: "Details" },
                ] as { id: ProfileTab; label: string }[]
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`py-3.5 -mt-px border-t-2 transition-colors cursor-pointer ${
                      active
                        ? isDark
                          ? "border-white text-white font-semibold"
                          : "border-black text-black font-semibold"
                        : isDark
                          ? "border-transparent text-zinc-500 hover:text-zinc-300"
                          : "border-transparent text-zinc-400 hover:text-zinc-700"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            {activeTab === "overview" && !selectedCategory && (
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
                {productsList.map((product, idx) => {
                  const count = getProductsForCategory(product).length;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(product);
                        setSortOrder("featured");
                      }}
                      className={`group text-left aspect-square p-5 flex flex-col justify-between transition-colors cursor-pointer ${
                        isDark
                          ? "bg-zinc-900 hover:bg-zinc-800"
                          : "bg-zinc-100 hover:bg-zinc-200/80"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-[10px] uppercase tracking-widest ${
                            isDark ? "text-zinc-500" : "text-zinc-400"
                          }`}
                        >
                          0{idx + 1} · {count} Items
                        </span>
                        <span
                          className={`text-xs transition-transform group-hover:translate-x-0.5 ${
                            isDark ? "text-zinc-500" : "text-zinc-400"
                          }`}
                        >
                          →
                        </span>
                      </div>
                      <p className="text-base sm:text-lg font-medium tracking-tight leading-snug capitalize">
                        {product}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            {activeTab === "overview" && selectedCategory && (
              <div className="mt-6">
                {/* Category Drill-Down Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory(null)}
                      className={`px-3 py-1.5 text-xs uppercase tracking-wider transition-colors cursor-pointer ${
                        isDark
                          ? "bg-zinc-900 text-zinc-300 hover:text-white"
                          : "bg-zinc-100 text-zinc-700 hover:text-black"
                      }`}
                    >
                      ← Categories
                    </button>
                    <h3 className="text-base font-medium capitalize">
                      {selectedCategory}
                    </h3>
                  </div>

                  {/* Price Sort */}
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { id: "featured", label: "Featured" },
                        { id: "price-asc", label: "Low–High" },
                        { id: "price-desc", label: "High–Low" },
                      ] as { id: SortOrder; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSortOrder(opt.id)}
                        className={`px-2.5 py-1 text-[11px] transition-colors cursor-pointer ${
                          sortOrder === opt.id
                            ? isDark
                              ? "bg-white text-black font-medium"
                              : "bg-black text-white font-medium"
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

                {/* Shopping Website Product Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {[...getProductsForCategory(selectedCategory)]
                    .sort((a, b) => {
                      if (sortOrder === "price-asc") return a.price - b.price;
                      if (sortOrder === "price-desc") return b.price - a.price;
                      return 0;
                    })
                    .map((item, idx) => (
                      <div
                        key={item.id}
                        className={`flex flex-col justify-between transition-colors ${
                          isDark ? "bg-zinc-900" : "bg-zinc-100"
                        }`}
                      >
                        {/* Product Visual Tile */}
                        <div
                          className={`aspect-[4/3] p-4 flex flex-col justify-between ${
                            isDark ? "bg-zinc-950/60" : "bg-zinc-200/60"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={`text-[10px] uppercase tracking-widest ${
                                isDark ? "text-zinc-500" : "text-zinc-500"
                              }`}
                            >
                              SKU 0{idx + 1}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                                item.inStock
                                  ? isDark
                                    ? "bg-white/10 text-zinc-200"
                                    : "bg-black/10 text-zinc-800"
                                  : isDark
                                    ? "bg-zinc-800 text-zinc-500"
                                    : "bg-zinc-200 text-zinc-500"
                              }`}
                            >
                              {item.inStock ? "In Stock" : "Out of Stock"}
                            </span>
                          </div>

                          {/* Minimal Product Silhouette */}
                          <div className="my-auto flex items-center justify-center opacity-20">
                            <svg
                              viewBox="0 0 48 48"
                              fill="none"
                              className="w-12 h-12"
                            >
                              <rect
                                x="10"
                                y="14"
                                width="28"
                                height="24"
                                stroke="currentColor"
                                strokeWidth="2"
                              />
                              <path
                                d="M17 14V11C17 7.13 20.13 4 24 4C27.87 4 31 7.13 31 11V14"
                                stroke="currentColor"
                                strokeWidth="2"
                              />
                            </svg>
                          </div>
                        </div>

                        {/* Product Info & Price */}
                        <div className="p-4 flex flex-col gap-2">
                          <div>
                            <h4 className="text-sm font-medium leading-snug">
                              {item.name}
                            </h4>
                            <p
                              className={`text-xs mt-0.5 ${
                                isDark ? "text-zinc-400" : "text-zinc-500"
                              }`}
                            >
                              {item.variant}
                            </p>
                          </div>

                          <div className="pt-2 flex items-center justify-between">
                            <span className="text-base font-semibold tabular-nums">
                              ₹{item.price.toLocaleString("en-IN")}
                            </span>
                            <span
                              className={`text-[11px] uppercase tracking-wider ${
                                isDark ? "text-zinc-400" : "text-zinc-500"
                              }`}
                            >
                              {selectedRecord.shopName.split(" ")[0]}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {activeTab === "contact" && (
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    label: "Primary Business Mobile",
                    value: selectedRecord.primaryMobile,
                  },
                  {
                    label: "Secondary Business Mobile",
                    value: selectedRecord.secondaryMobile || "Not provided",
                  },
                  {
                    label: "Primary Business Email",
                    value: selectedRecord.email,
                  },
                  {
                    label: "Person Interviewed",
                    value: `${selectedRecord.interviewedName} (${selectedRecord.role})`,
                  },
                ].map((field) => (
                  <div
                    key={field.label}
                    className={`p-4 ${
                      isDark ? "bg-zinc-900" : "bg-zinc-100"
                    }`}
                  >
                    <span
                      className={`block text-[10px] uppercase tracking-wider mb-1 ${
                        isDark ? "text-zinc-500" : "text-zinc-500"
                      }`}
                    >
                      {field.label}
                    </span>
                    <p className="text-sm font-medium break-all">
                      {field.value}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "activity" && (
              <div className="mt-6 space-y-2">
                {[
                  {
                    title: "Establishment Registered",
                    meta: `${selectedRecord.shopName} · ${selectedRecord.createdAt}`,
                  },
                  {
                    title: "Business Address Logged",
                    meta: `${selectedRecord.locality} — ${selectedRecord.address}`,
                  },
                  {
                    title: "ASR Code Assigned",
                    meta: `${selectedRecord.id.slice(0, 4)} ${selectedRecord.id.slice(4)}`,
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className={`p-4 flex items-center justify-between gap-4 ${
                      isDark ? "bg-zinc-900" : "bg-zinc-100"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-medium">{item.title}</p>
                      <p
                        className={`text-xs mt-0.5 ${
                          isDark ? "text-zinc-400" : "text-zinc-500"
                        }`}
                      >
                        {item.meta}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] uppercase tracking-widest ${
                        isDark ? "text-zinc-500" : "text-zinc-400"
                      }`}
                    >
                      Done
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Borderless Realtime QR Code Scanner */}
      <QrScannerModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
