"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

type ProfileTab = "overview" | "contact" | "activity";
type SortOrder = "featured" | "price-asc" | "price-desc";

interface AsrProfile {
  asrId: string;
  storeName: string;
  sellerId: string;
  avatarUrl: string | null;
  initials: string;
  verified: boolean;
  registryStatus: string;
  registeredAt: string;
  categoryCount: number;
  shop: {
    name: string;
    locality: string;
    address: string;
    mainProducts: string[];
  };
  interviewedPerson: {
    name: string;
    role: string;
  };
  callUri: string;
  messageUri: string;
  mapped: boolean;
}

interface AsrCategory {
  id: string;
  name: string;
  productCount: number;
  coverUrl?: string | null;
  ampleCategory?: string | null;
}

interface AsrProduct {
  id: string;
  name: string;
  sku: string | null;
  categoryIds: string[];
  sellingPricePaise: number | null;
  quantity: number;
  status: string;
  thumbnailUrl: string | null;
  stockStatus?: string;
}

interface AsrContact {
  asrId: string;
  primaryMobile: string;
  secondaryMobile: string | null;
  primaryEmail: string;
  interviewedPerson: {
    name: string;
    role: string;
  };
}

interface AsrDetails {
  asrId: string;
  registeredAt: string;
  createdBy: string;
  steps: Array<{
    label: string;
    value: string;
    status: string;
    completedAt: string;
  }>;
}

function formatIstDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatIstDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function FindAsrClient() {
  const router = useRouter();
  const [isDark, setIsDark] = useState(true);
  const [session, setSession] = useState<SystemAuthSession | null>(null);
  const [tokenSecondsLeft, setTokenSecondsLeft] = useState<number | null>(null);

  const [query, setQuery] = useState("");
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [domainMatches, setDomainMatches] = useState<
    Array<{ asrId: string; storeName: string }>
  >([]);

  const [profile, setProfile] = useState<AsrProfile | null>(null);
  const [categories, setCategories] = useState<AsrCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<AsrCategory | null>(
    null
  );
  const [categoryProducts, setCategoryProducts] = useState<AsrProduct[]>([]);
  const [contactData, setContactData] = useState<AsrContact | null>(null);
  const [detailsData, setDetailsData] = useState<AsrDetails | null>(null);

  const [loading, setLoading] = useState(false);
  const [tabLoading, setTabLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>("overview");
  const [sortOrder, setSortOrder] = useState<SortOrder>("featured");

  const loadRecentIds = useCallback(async () => {
    try {
      const res = await systemFetch<{ items: string[] }>("/asrs/recent?limit=5");
      setRecentIds(res.items);
    } catch {
      // Non-blocking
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
  }, [router, loadRecentIds]);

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

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      window.localStorage.setItem("ample-theme", next ? "dark" : "light");
      return next;
    });
  };

  const loadAsrProfile = async (asrId: string) => {
    setLoading(true);
    setErrorMsg(null);
    setDomainMatches([]);
    setSelectedCategory(null);
    setCategoryProducts([]);
    setContactData(null);
    setDetailsData(null);
    setActiveTab("overview");
    setSortOrder("featured");

    try {
      const [prof, cats] = await Promise.all([
        systemFetch<AsrProfile>(`/asrs/${asrId}`),
        systemFetch<{ items: AsrCategory[] }>(
          `/asrs/${asrId}/categories?page=1&limit=20`
        ),
      ]);
      setProfile(prof);
      setCategories(cats.items);
      void loadRecentIds();
    } catch (err) {
      setProfile(null);
      setCategories([]);
      setErrorMsg(
        err instanceof SystemApiError
          ? err.message
          : "Unable to load ASR profile."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (overrideInput?: string) => {
    const raw = (overrideInput ?? query).trim();
    if (!raw) {
      setProfile(null);
      setDomainMatches([]);
      setErrorMsg(null);
      return;
    }

    const digitsOnly = raw.replace(/\s+/g, "");
    if (/^\d{5}$/.test(digitsOnly)) {
      await loadAsrProfile(digitsOnly);
      return;
    }

    if (raw.includes(".")) {
      setLoading(true);
      setErrorMsg(null);
      setProfile(null);
      try {
        const domain = raw
          .replace(/^https?:\/\//i, "")
          .split("/")[0]
          .toLowerCase();
        const res = await systemFetch<{
          items: Array<{ asrId: string; storeName: string }>;
        }>(`/asrs?domain=${encodeURIComponent(domain)}&page=1&limit=20`);

        if (res.items.length === 0) {
          setDomainMatches([]);
          setErrorMsg(`No active stores found for domain "${domain}".`);
        } else if (res.items.length === 1) {
          setQuery(res.items[0].asrId);
          await loadAsrProfile(res.items[0].asrId);
        } else {
          setDomainMatches(res.items);
        }
      } catch (err) {
        setErrorMsg(
          err instanceof SystemApiError
            ? err.message
            : "Domain search failed."
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    setProfile(null);
    setDomainMatches([]);
    setErrorMsg(
      "Enter a 5-digit ASR ID (10000–99999) or a business domain (e.g. urbansole.in)."
    );
  };

  const handleTabChange = async (tab: ProfileTab) => {
    setActiveTab(tab);
    if (!profile) return;

    if (tab === "contact" && !contactData) {
      setTabLoading(true);
      try {
        const res = await systemFetch<AsrContact>(
          `/asrs/${profile.asrId}/contact`
        );
        setContactData(res);
      } catch (err) {
        setErrorMsg(
          err instanceof SystemApiError ? err.message : "Failed to load contact."
        );
      } finally {
        setTabLoading(false);
      }
    }

    if (tab === "activity" && !detailsData) {
      setTabLoading(true);
      try {
        const res = await systemFetch<AsrDetails>(
          `/asrs/${profile.asrId}/details`
        );
        setDetailsData(res);
      } catch (err) {
        setErrorMsg(
          err instanceof SystemApiError ? err.message : "Failed to load details."
        );
      } finally {
        setTabLoading(false);
      }
    }
  };

  const handleSelectCategory = async (cat: AsrCategory) => {
    if (!profile) return;
    setSelectedCategory(cat);
    setSortOrder("featured");
    setTabLoading(true);
    try {
      const res = await systemFetch<{ items: AsrProduct[] }>(
        `/asrs/${profile.asrId}/categories/${cat.id}/products?page=1&limit=20`
      );
      setCategoryProducts(res.items);
    } catch (err) {
      setCategoryProducts([]);
      setErrorMsg(
        err instanceof SystemApiError ? err.message : "Failed to load products."
      );
    } finally {
      setTabLoading(false);
    }
  };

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
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSearch();
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="Enter 5-digit ASR ID (e.g. 61842) or domain (urbansole.in)"
            className={`min-w-0 flex-1 rounded-none px-4 py-3 text-sm tabular-nums tracking-wider focus:outline-none transition-colors ${
              isDark
                ? "bg-zinc-900 text-white placeholder:text-zinc-600 focus:bg-zinc-800"
                : "bg-zinc-100 text-black placeholder:text-zinc-400 focus:bg-zinc-200/80"
            }`}
          />
          <button
            type="submit"
            disabled={loading}
            className={`w-full sm:w-auto rounded-none px-6 py-3 text-xs font-semibold uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-50 ${
              isDark
                ? "bg-white text-black hover:bg-zinc-200"
                : "bg-black text-white hover:bg-zinc-800"
            }`}
          >
            {loading ? "Searching..." : "Search"}
          </button>
        </form>

        {/* Recent ASR IDs */}
        {recentIds.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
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
                  setQuery(id);
                  void handleSearch(id);
                }}
                className={`rounded-none px-2.5 py-1 text-[11px] tabular-nums tracking-wider transition-colors cursor-pointer ${
                  profile?.asrId === id
                    ? isDark
                      ? "bg-white text-black font-medium"
                      : "bg-black text-white font-medium"
                    : isDark
                      ? "bg-zinc-900 text-zinc-400 hover:text-white"
                      : "bg-zinc-100 text-zinc-600 hover:text-black"
                }`}
              >
                {id}
              </button>
            ))}
          </div>
        )}

        {/* Domain Matches Picker */}
        {domainMatches.length > 1 && (
          <div className="mt-6 space-y-2">
            <p className="text-xs uppercase tracking-wider text-zinc-500">
              Matching stores
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {domainMatches.map((m) => (
                <button
                  key={m.asrId}
                  type="button"
                  onClick={() => {
                    setQuery(m.asrId);
                    void loadAsrProfile(m.asrId);
                  }}
                  className={`p-4 text-left flex items-center justify-between transition-colors cursor-pointer ${
                    isDark
                      ? "bg-zinc-900 hover:bg-zinc-800"
                      : "bg-zinc-100 hover:bg-zinc-200"
                  }`}
                >
                  <span className="text-sm font-medium">{m.storeName}</span>
                  <span className="text-xs font-mono text-zinc-400">
                    {m.asrId}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Error / Not Found State */}
        {errorMsg && (
          <div
            className={`mt-10 p-8 text-center ${
              isDark ? "bg-zinc-900" : "bg-zinc-100"
            }`}
          >
            <p className="text-sm font-medium">{errorMsg}</p>
          </div>
        )}

        {/* Complete Seller Profile */}
        {profile && (
          <section className="mt-12">
            {/* Profile Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-7 sm:gap-12">
              {/* Circular Avatar */}
              <div className="shrink-0">
                <div
                  className={`w-24 h-24 sm:w-32 sm:h-32 rounded-full flex items-center justify-center text-2xl sm:text-3xl font-semibold tracking-tight overflow-hidden ${
                    isDark
                      ? "bg-zinc-900 text-white"
                      : "bg-zinc-100 text-black"
                  }`}
                >
                  {profile.initials}
                </div>
              </div>

              {/* Profile Info Column */}
              <div className="flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-xl sm:text-2xl font-medium tracking-tight">
                    {profile.storeName}
                  </h2>

                  {profile.verified && (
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
                  )}

                  <span
                    className={`text-[11px] tabular-nums tracking-widest px-2.5 py-1 ${
                      isDark
                        ? "bg-zinc-900 text-zinc-300"
                        : "bg-zinc-100 text-zinc-700"
                    }`}
                  >
                    {profile.asrId}
                  </span>
                </div>

                {/* Action Pills Row */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <a
                    href={profile.callUri}
                    className={`px-4 py-1.5 text-xs font-medium transition-colors ${
                      isDark
                        ? "bg-white text-black hover:bg-zinc-200"
                        : "bg-black text-white hover:bg-zinc-800"
                    }`}
                  >
                    Call Merchant
                  </a>
                  <a
                    href={profile.messageUri}
                    className={`px-4 py-1.5 text-xs font-medium transition-colors ${
                      isDark
                        ? "bg-zinc-900 text-white hover:bg-zinc-800"
                        : "bg-zinc-100 text-black hover:bg-zinc-200"
                    }`}
                  >
                    Message
                  </a>
                  <span
                    className={`px-3 py-1.5 text-xs capitalize ${
                      isDark
                        ? "bg-zinc-900 text-zinc-400"
                        : "bg-zinc-100 text-zinc-600"
                    }`}
                  >
                    {profile.registryStatus}
                  </span>
                </div>

                {/* Stats */}
                <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 sm:gap-7 text-sm">
                  <div>
                    <span className="font-semibold">
                      {profile.categoryCount}
                    </span>{" "}
                    <span className={isDark ? "text-zinc-400" : "text-zinc-500"}>
                      categories
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold capitalize">
                      {profile.registryStatus}
                    </span>{" "}
                    <span className={isDark ? "text-zinc-400" : "text-zinc-500"}>
                      registry
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold">
                      {formatIstDate(profile.registeredAt)}
                    </span>
                  </div>
                </div>

                {/* Bio Block */}
                <div className="mt-4 space-y-1 text-sm">
                  <p className="font-medium">
                    {profile.interviewedPerson.name} ·{" "}
                    <span className={isDark ? "text-zinc-400" : "text-zinc-500"}>
                      {profile.interviewedPerson.role}
                    </span>
                  </p>
                  <p className={isDark ? "text-zinc-300" : "text-zinc-700"}>
                    {profile.shop.mainProducts.join(", ")}
                  </p>
                  <p
                    className={`text-xs ${
                      isDark ? "text-zinc-400" : "text-zinc-500"
                    }`}
                  >
                    {profile.shop.locality} — {profile.shop.address}
                  </p>
                </div>
              </div>
            </div>

            {/* Pill Badges */}
            <div className="mt-8 flex flex-wrap items-center gap-2.5">
              {[
                { label: "Locality", value: profile.shop.locality.split(",")[0] },
                { label: "Mapped", value: profile.mapped ? "Yes" : "No" },
                { label: "Seller ID", value: profile.sellerId },
                { label: "ASR", value: profile.asrId },
              ].map((item) => (
                <div
                  key={item.label}
                  className={`rounded-full px-4 py-1.5 inline-flex items-center gap-2 text-xs ${
                    isDark
                      ? "bg-zinc-900 text-zinc-200"
                      : "bg-zinc-100 text-zinc-800"
                  }`}
                >
                  <span className="text-zinc-500">{item.label}</span>
                  <span className="font-medium">{item.value}</span>
                </div>
              ))}
            </div>

            {/* Tabs */}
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
                    onClick={() => void handleTabChange(tab.id)}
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

            {/* Catalog Tab: Categories */}
            {activeTab === "overview" && !selectedCategory && (
              categories.length === 0 ? (
                <div
                  className={`mt-6 p-8 text-center text-xs ${
                    isDark
                      ? "bg-zinc-900 text-zinc-400"
                      : "bg-zinc-100 text-zinc-500"
                  }`}
                >
                  No seller categories created yet for {profile.storeName}.
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {categories.map((cat, idx) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => void handleSelectCategory(cat)}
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
                          0{idx + 1} · {cat.productCount} Items
                        </span>
                        <span
                          className={`text-xs transition-transform group-hover:translate-x-0.5 ${
                            isDark ? "text-zinc-500" : "text-zinc-400"
                          }`}
                        >
                          →
                        </span>
                      </div>
                      <p className="text-base sm:text-lg font-medium tracking-tight leading-snug">
                        {cat.name}
                      </p>
                    </button>
                  ))}
                </div>
              )
            )}

            {/* Catalog Tab: Products inside category */}
            {activeTab === "overview" && selectedCategory && (
              <div className="mt-6">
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
                    <h3 className="text-base font-medium">
                      {selectedCategory.name}
                    </h3>
                  </div>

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

                {tabLoading ? (
                  <p className="text-xs text-zinc-500 py-8 text-center">
                    Loading products...
                  </p>
                ) : categoryProducts.length === 0 ? (
                  <div
                    className={`p-8 text-center text-xs ${
                      isDark
                        ? "bg-zinc-900 text-zinc-400"
                        : "bg-zinc-100 text-zinc-500"
                    }`}
                  >
                    No products in this category yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {[...categoryProducts]
                      .sort((a, b) => {
                        const pa = a.sellingPricePaise ?? 0;
                        const pb = b.sellingPricePaise ?? 0;
                        if (sortOrder === "price-asc") return pa - pb;
                        if (sortOrder === "price-desc") return pb - pa;
                        return 0;
                      })
                      .map((item) => {
                        const inStock = item.quantity > 0;
                        return (
                          <div
                            key={item.id}
                            className={`flex flex-col justify-between transition-colors ${
                              isDark ? "bg-zinc-900" : "bg-zinc-100"
                            }`}
                          >
                            <div
                              className={`aspect-[4/3] p-4 flex flex-col justify-between ${
                                isDark ? "bg-zinc-950/60" : "bg-zinc-200/60"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] uppercase tracking-widest text-zinc-500">
                                  {item.sku ?? item.id}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                                    inStock
                                      ? isDark
                                        ? "bg-white/10 text-zinc-200"
                                        : "bg-black/10 text-zinc-800"
                                      : isDark
                                        ? "bg-zinc-800 text-zinc-500"
                                        : "bg-zinc-200 text-zinc-500"
                                  }`}
                                >
                                  {inStock ? "In Stock" : "Out of Stock"}
                                </span>
                              </div>
                              <div className="my-auto text-center text-xs uppercase tracking-widest text-zinc-500">
                                {item.status}
                              </div>
                            </div>

                            <div className="p-4 flex flex-col gap-2">
                              <h4 className="text-sm font-medium leading-snug">
                                {item.name}
                              </h4>
                              <div className="pt-2 flex items-center justify-between">
                                <span className="text-base font-semibold tabular-nums">
                                  {item.sellingPricePaise !== null
                                    ? `₹${(item.sellingPricePaise / 100).toLocaleString("en-IN")}`
                                    : "—"}
                                </span>
                                <span className="text-[11px] text-zinc-500">
                                  Qty: {item.quantity}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}

            {/* Contact Tab */}
            {activeTab === "contact" && (
              <div className="mt-6">
                {tabLoading && !contactData ? (
                  <p className="text-xs text-zinc-500 py-8 text-center">
                    Loading contact details...
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      {
                        label: "Primary Business Mobile",
                        value: contactData?.primaryMobile ?? "—",
                      },
                      ...(contactData?.secondaryMobile
                        ? [
                            {
                              label: "Secondary Business Mobile",
                              value: contactData.secondaryMobile,
                            },
                          ]
                        : []),
                      {
                        label: "Primary Business Email",
                        value: contactData?.primaryEmail ?? "—",
                      },
                      {
                        label: "Person Interviewed",
                        value: contactData
                          ? `${contactData.interviewedPerson.name} (${contactData.interviewedPerson.role})`
                          : "—",
                      },
                    ].map((field) => (
                      <div
                        key={field.label}
                        className={`p-4 ${
                          isDark ? "bg-zinc-900" : "bg-zinc-100"
                        }`}
                      >
                        <span className="block text-[10px] uppercase tracking-wider mb-1 text-zinc-500">
                          {field.label}
                        </span>
                        <p className="text-sm font-medium break-all">
                          {field.value}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Details Tab */}
            {activeTab === "activity" && (
              <div className="mt-6 space-y-2">
                {tabLoading && !detailsData ? (
                  <p className="text-xs text-zinc-500 py-8 text-center">
                    Loading registration details...
                  </p>
                ) : (
                  (detailsData?.steps ?? []).map((step) => (
                    <div
                      key={step.label}
                      className={`p-4 flex items-center justify-between gap-4 ${
                        isDark ? "bg-zinc-900" : "bg-zinc-100"
                      }`}
                    >
                      <div>
                        <p className="text-sm font-medium">{step.label}</p>
                        <p
                          className={`text-xs mt-0.5 ${
                            isDark ? "text-zinc-400" : "text-zinc-500"
                          }`}
                        >
                          {step.value} · {formatIstDateTime(step.completedAt)}
                        </p>
                      </div>
                      <span className="text-[10px] uppercase tracking-widest text-zinc-500">
                        {step.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
