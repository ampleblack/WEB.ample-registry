"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TopNav } from "./TopNav";
import {
  getSystemSession,
  SystemApiError,
} from "../lib/systemAuth";
import {
  type ActiveMerchantItem,
  type ActiveMerchantProfile,
  type ApprovedOnboardingSnapshot,
  getApprovedOnboardingSnapshot,
  getMerchantProfile,
  getMerchantsOverview,
  listActiveMerchants,
  listMerchantCategoriesByAsr,
  listMerchantProductsByAsr,
  type MerchantCategoryItem,
  type MerchantProductItem,
  type MerchantsOverview,
} from "../lib/merchantsApi";

export function ActiveMerchantsClient() {
  const router = useRouter();
  const [isDark, setIsDark] = useState(true);
  const [overview, setOverview] = useState<MerchantsOverview | null>(null);
  const [items, setItems] = useState<ActiveMerchantItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [locality, setLocality] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Inspector state
  const [selectedAsr, setSelectedAsr] = useState<string | null>(null);
  const [inspectTab, setInspectTab] = useState<"profile" | "onboarding" | "catalog">("profile");
  const [inspectLoading, setInspectLoading] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [profile, setProfile] = useState<ActiveMerchantProfile | null>(null);
  const [snapshot, setSnapshot] = useState<ApprovedOnboardingSnapshot | null>(null);
  const [merchantCats, setMerchantCats] = useState<MerchantCategoryItem[]>([]);
  const [merchantProds, setMerchantProds] = useState<MerchantProductItem[]>([]);

  useEffect(() => {
    const saved = window.localStorage.getItem("ample-theme");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved === "light") setIsDark(false);
    if (!getSystemSession()) {
      router.replace("/");
    }
  }, [router]);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, res] = await Promise.all([
        getMerchantsOverview(),
        listActiveMerchants({
          q: search.trim() || undefined,
          locality: locality.trim() || undefined,
          page,
          limit: 20,
        }),
      ]);
      setOverview(ov);
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(
        err instanceof SystemApiError
          ? err.message
          : "Failed to load active merchants."
      );
    } finally {
      setLoading(false);
    }
  }, [search, locality, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadList();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadList]);

  const openInspector = async (asrId: string) => {
    setSelectedAsr(asrId);
    setInspectTab("profile");
    setInspectLoading(true);
    setInspectError(null);
    setProfile(null);
    setSnapshot(null);
    setMerchantCats([]);
    setMerchantProds([]);
    try {
      const [prof, snap, cats, prods] = await Promise.all([
        getMerchantProfile(asrId),
        getApprovedOnboardingSnapshot(asrId).catch(() => null),
        listMerchantCategoriesByAsr(asrId, 1, 50).catch(() => ({ items: [] })),
        listMerchantProductsByAsr(asrId, 1, 50).catch(() => ({ items: [] })),
      ]);
      setProfile(prof);
      setSnapshot(snap);
      setMerchantCats(cats.items);
      setMerchantProds(prods.items);
    } catch (err) {
      setInspectError(
        err instanceof SystemApiError
          ? err.message
          : "Failed to load merchant profile."
      );
    } finally {
      setInspectLoading(false);
    }
  };

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      window.localStorage.setItem("ample-theme", next ? "dark" : "light");
      return next;
    });
  };

  const muted = isDark ? "text-zinc-400" : "text-zinc-500";
  const surface = isDark ? "bg-zinc-900/80" : "bg-zinc-100";
  const pillSurface = isDark ? "bg-zinc-900 text-zinc-300" : "bg-zinc-100 text-zinc-700";
  const inputBg = isDark
    ? "bg-zinc-900 text-white placeholder-zinc-500"
    : "bg-zinc-100 text-black placeholder-zinc-500";

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-300 ${
        isDark ? "bg-black text-white" : "bg-white text-black"
      }`}
    >
      <TopNav
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onOpenAuth={() => router.push("/")}
      />

      <main className="flex-1 w-full px-4 sm:px-6 md:px-10 pt-6 sm:pt-8 pb-16 space-y-6">
        {/* Top Bar & Sub-navigation */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs mb-1.5">
              <Link href="/options" className={`${muted} hover:underline`}>
                ← Options
              </Link>
              <span className={muted}>/</span>
              <span className={muted}>02 · Merchant Management</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Active Merchants
            </h1>
            <p className={`text-xs mt-1 ${muted}`}>
              Live sellers, verified profiles, approved onboarding records, categories, and products.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-3.5 py-2 rounded-xl text-xs font-medium ${
                isDark ? "bg-white text-black" : "bg-black text-white"
              }`}
            >
              Active ({overview?.activeMerchants ?? total})
            </span>
            <Link
              href="/options/merchants/pending"
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${pillSurface}`}
            >
              Approval Pending ({(overview?.pendingOnboarding ?? 0) + (overview?.pendingInitiations ?? 0)})
            </Link>
            <Link
              href="/options/merchants/catalog"
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${pillSurface}`}
            >
              Categories &amp; Products ({overview?.productCount ?? 0})
            </Link>
            <Link
              href="/options/merchants/categories"
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${pillSurface}`}
            >
              Category Mapping ({overview?.categoryCount ?? 0})
            </Link>
          </div>
        </div>

        {/* Overview KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className={`p-4 rounded-2xl ${surface}`}>
            <p className={`text-[11px] uppercase tracking-wider ${muted}`}>
              Active Merchants
            </p>
            <p className="text-2xl font-semibold mt-1 tabular-nums">
              {overview?.activeMerchants ?? 0}
            </p>
          </div>
          <div className={`p-4 rounded-2xl ${surface}`}>
            <p className={`text-[11px] uppercase tracking-wider ${muted}`}>
              Pending Onboarding Reviews
            </p>
            <p className="text-2xl font-semibold mt-1 tabular-nums">
              {overview?.pendingOnboarding ?? 0}
            </p>
          </div>
          <div className={`p-4 rounded-2xl ${surface}`}>
            <p className={`text-[11px] uppercase tracking-wider ${muted}`}>
              Product Reviews Open
            </p>
            <p className="text-2xl font-semibold mt-1 tabular-nums">
              {(overview?.productReviewWork ?? 0) + (overview?.readyToPublish ?? 0)}
            </p>
          </div>
          <div className={`p-4 rounded-2xl ${surface}`}>
            <p className={`text-[11px] uppercase tracking-wider ${muted}`}>
              Categories / Products
            </p>
            <p className="text-2xl font-semibold mt-1 tabular-nums">
              {overview?.categoryCount ?? 0} / {overview?.productCount ?? 0}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by store name or ASR ID..."
            className={`sm:col-span-2 px-4 py-2.5 rounded-xl text-sm outline-none ${inputBg}`}
          />
          <input
            type="text"
            value={locality}
            onChange={(e) => {
              setPage(1);
              setLocality(e.target.value);
            }}
            placeholder="Filter by locality..."
            className={`px-4 py-2.5 rounded-xl text-sm outline-none ${inputBg}`}
          />
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-500/10 text-red-400 text-xs">
            {error}
          </div>
        )}

        {/* Active Merchants List */}
        {loading ? (
          <div className={`p-10 rounded-2xl text-center text-sm ${surface} ${muted}`}>
            Loading active merchants...
          </div>
        ) : items.length === 0 ? (
          <div className={`p-10 rounded-2xl text-center ${surface}`}>
            <p className="text-sm font-medium">No active merchants found.</p>
            <p className={`text-xs mt-1 ${muted}`}>
              Approve submitted onboarding applications in{" "}
              <Link href="/options/merchants/pending" className="underline">
                Approval Pending
              </Link>{" "}
              to activate merchants.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {items.map((m) => (
              <button
                key={m.asrId}
                type="button"
                onClick={() => void openInspector(m.asrId)}
                className={`text-left p-5 rounded-2xl transition-colors cursor-pointer ${surface} ${
                  isDark ? "hover:bg-zinc-900" : "hover:bg-zinc-200/70"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400">
                    ASR {m.asrId}
                  </span>
                  <span className={`text-[11px] uppercase tracking-wider ${muted}`}>
                    {m.verified ? "Verified" : m.merchantStatus}
                  </span>
                </div>
                <h2 className="text-base font-semibold mt-3 truncate">
                  {m.storeName}
                </h2>
                <p className={`text-xs mt-0.5 truncate ${muted}`}>
                  {m.locality} · {m.sellerId}
                </p>
                <div className={`mt-4 pt-3 border-t ${isDark ? "border-zinc-800" : "border-zinc-200"} flex items-center justify-between text-xs ${muted}`}>
                  <span>{m.categoryCount} categories</span>
                  <span>{m.productCount} products</span>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Pagination */}
        {total > 20 && (
          <div className="flex items-center justify-between pt-2 text-xs">
            <span className={muted}>
              Page {page} · {total} total
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className={`px-3 py-1.5 rounded-lg cursor-pointer disabled:opacity-40 ${pillSurface}`}
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page * 20 >= total}
                onClick={() => setPage((p) => p + 1)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer disabled:opacity-40 ${pillSurface}`}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Active Merchant Inspector Modal */}
      {selectedAsr && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedAsr(null)}
        >
          <div
            className={`w-full max-w-3xl max-h-[90dvh] overflow-y-auto rounded-2xl p-6 space-y-5 ${
              isDark ? "bg-zinc-950 text-white border border-zinc-800" : "bg-white text-black border border-zinc-200"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="font-mono text-xs text-emerald-400">
                  ASR {selectedAsr}
                </span>
                <h2 className="text-xl font-semibold mt-0.5">
                  {profile?.storeName ?? "Loading merchant..."}
                </h2>
                {profile && (
                  <p className={`text-xs mt-0.5 ${muted}`}>
                    {profile.sellerId} · {profile.locality}
                    {profile.activatedAt
                      ? ` · Activated ${new Date(profile.activatedAt).toLocaleDateString("en-IN")}`
                      : ""}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedAsr(null)}
                className={`px-3 py-1 rounded-lg text-xs cursor-pointer ${pillSurface}`}
              >
                Close
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "profile", label: "Profile & Contact" },
                  { id: "onboarding", label: "Approved Onboarding" },
                  {
                    id: "catalog",
                    label: `Categories (${merchantCats.length}) & Products (${merchantProds.length})`,
                  },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setInspectTab(t.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
                    inspectTab === t.id
                      ? isDark
                        ? "bg-white text-black"
                        : "bg-black text-white"
                      : pillSurface
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {inspectError && (
              <div className="p-3 rounded-xl bg-red-500/10 text-red-400 text-xs">
                {inspectError}
              </div>
            )}

            {inspectLoading ? (
              <p className={`text-xs py-8 text-center ${muted}`}>
                Fetching merchant details...
              </p>
            ) : inspectTab === "profile" && profile ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className={`p-3.5 rounded-xl ${surface}`}>
                  <p className={`uppercase text-[10px] ${muted}`}>Address</p>
                  <p className="mt-1 font-medium">{profile.shop.address}</p>
                </div>
                <div className={`p-3.5 rounded-xl ${surface}`}>
                  <p className={`uppercase text-[10px] ${muted}`}>Coordinates</p>
                  <p className="mt-1 font-mono">
                    {profile.coordinates
                      ? `${profile.coordinates.latitude}, ${profile.coordinates.longitude}`
                      : "Not mapped"}
                  </p>
                </div>
                <div className={`p-3.5 rounded-xl ${surface}`}>
                  <p className={`uppercase text-[10px] ${muted}`}>Contact</p>
                  <p className="mt-1">{profile.contact.primaryMobile}</p>
                  {profile.contact.secondaryMobile && (
                    <p className={muted}>{profile.contact.secondaryMobile}</p>
                  )}
                  <p className={muted}>{profile.contact.primaryEmail}</p>
                </div>
                <div className={`p-3.5 rounded-xl ${surface}`}>
                  <p className={`uppercase text-[10px] ${muted}`}>
                    Interviewed Person
                  </p>
                  <p className="mt-1 font-medium">
                    {profile.contact.interviewedPerson.name}
                  </p>
                  <p className={muted}>
                    {profile.contact.interviewedPerson.role}
                  </p>
                </div>
                <div className={`sm:col-span-2 p-3.5 rounded-xl ${surface}`}>
                  <p className={`uppercase text-[10px] ${muted}`}>
                    Main Products
                  </p>
                  <p className="mt-1">
                    {profile.shop.mainProducts.join(", ") || "—"}
                  </p>
                </div>
              </div>
            ) : inspectTab === "onboarding" ? (
              snapshot ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className={`p-3.5 rounded-xl ${surface}`}>
                    <p className={`uppercase text-[10px] ${muted}`}>
                      Legal Entity
                    </p>
                    <p className="mt-1 font-medium">
                      {snapshot.legalName} ({snapshot.businessType})
                    </p>
                    <p className={muted}>Rep: {snapshot.representative}</p>
                  </div>
                  <div className={`p-3.5 rounded-xl ${surface}`}>
                    <p className={`uppercase text-[10px] ${muted}`}>
                      Form K-1 &amp; Licences
                    </p>
                    <p className="mt-1">
                      Mode: {snapshot.k1.mode} · {snapshot.k1.pages} page(s)
                    </p>
                    <p className={muted}>
                      {snapshot.licences.map((l) => l.type).join(", ") || "None"}
                    </p>
                  </div>
                  <div className={`p-3.5 rounded-xl ${surface}`}>
                    <p className={`uppercase text-[10px] ${muted}`}>Payout</p>
                    <p className="mt-1">
                      Cycle: {snapshot.payout.settlementCycle}
                    </p>
                    <p className={muted}>
                      Bank:{" "}
                      {snapshot.payout.accountLast4
                        ? `****${snapshot.payout.accountLast4}`
                        : "Deferred"}
                    </p>
                  </div>
                  <div className={`p-3.5 rounded-xl ${surface}`}>
                    <p className={`uppercase text-[10px] ${muted}`}>
                      Pickup &amp; Returns
                    </p>
                    <p className="mt-1">
                      {snapshot.pickup.opensAt} – {snapshot.pickup.closesAt} (
                      {snapshot.pickup.days.join(", ")})
                    </p>
                    <p className={muted}>{snapshot.pickup.address}</p>
                  </div>
                </div>
              ) : (
                <p className={`text-xs py-6 text-center ${muted}`}>
                  No approved onboarding snapshot found for this merchant.
                </p>
              )
            ) : (
              <div className="space-y-4 text-xs">
                <div>
                  <p className={`uppercase text-[10px] mb-2 ${muted}`}>
                    Categories ({merchantCats.length})
                  </p>
                  {merchantCats.length === 0 ? (
                    <p className={muted}>No categories created yet.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {merchantCats.map((c) => (
                        <span
                          key={c.id}
                          className={`px-3 py-1.5 rounded-lg ${surface}`}
                        >
                          {c.name} ({c.productCount})
                          {c.ampleCategory ? ` → ${c.ampleCategory}` : ""}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <p className={`uppercase text-[10px] mb-2 ${muted}`}>
                    Products ({merchantProds.length})
                  </p>
                  {merchantProds.length === 0 ? (
                    <p className={muted}>No products added yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {merchantProds.map((p) => (
                        <div
                          key={p.id}
                          className={`p-3 rounded-xl flex items-center justify-between ${surface}`}
                        >
                          <div>
                            <p className="font-medium">{p.name}</p>
                            <p className={muted}>
                              SKU: {p.sku ?? "—"} · Qty: {p.quantity} · Status:{" "}
                              {p.status}
                            </p>
                          </div>
                          <span className="font-mono">
                            {p.sellingPricePaise !== null
                              ? `₹${(p.sellingPricePaise / 100).toFixed(2)}`
                              : "—"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
