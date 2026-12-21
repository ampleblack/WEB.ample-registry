"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TopNav } from "./TopNav";
import { getSystemSession, SystemApiError } from "../lib/systemAuth";
import {
  type CentralCategoryItem,
  getMerchantCategoryMapping,
  getMerchantsOverview,
  listAllMerchantCategories,
  listCentralCategories,
  mapSellerCategory,
  type MerchantCategoryItem,
  type MerchantsOverview,
} from "../lib/merchantsApi";

const PAGE_SIZE = 50;

export function CategoryMappingClient() {
  const router = useRouter();
  const [isDark, setIsDark] = useState(true);
  const [overview, setOverview] = useState<MerchantsOverview | null>(null);
  const [categories, setCategories] = useState<MerchantCategoryItem[]>([]);
  const [centralCats, setCentralCats] = useState<CentralCategoryItem[]>([]);
  const [totalCategories, setTotalCategories] = useState(0);
  const [page, setPage] = useState(1);

  // Filters
  const [search, setSearch] = useState("");
  const [asrFilter, setAsrFilter] = useState("");
  const [mappingFilter, setMappingFilter] = useState<"all" | "unmapped" | "mapped">("all");

  // Inline mapping selections keyed by `${asrId}:${categoryId}`
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem("ample-theme");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved === "light") setIsDark(false);
    if (!getSystemSession()) {
      router.replace("/");
    }
  }, [router]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const asrClean = /^\d{5}$/.test(asrFilter.trim()) ? asrFilter.trim() : undefined;
      const [ov, catsRes, centralRes] = await Promise.all([
        getMerchantsOverview(),
        listAllMerchantCategories({
          q: search.trim() || undefined,
          asrId: asrClean,
          page,
          limit: PAGE_SIZE,
        }),
        listCentralCategories(undefined, 1, 100),
      ]);

      setOverview(ov);
      setCategories(catsRes.items);
      setTotalCategories(catsRes.total);
      setCentralCats(centralRes.items);

      // Seed dropdown defaults for categories currently mapped by name
      const byName = new Map(
        centralRes.items.map((c) => [c.name.toLowerCase(), c.id])
      );
      setSelections((prev) => {
        const next = { ...prev };
        for (const cat of catsRes.items) {
          const key = `${cat.asrId}:${cat.id}`;
          if (!(key in next)) {
            const matchedId = cat.ampleCategory
              ? byName.get(cat.ampleCategory.toLowerCase())
              : undefined;
            next[key] = matchedId ?? "";
          }
        }
        return next;
      });
    } catch (err) {
      setError(
        err instanceof SystemApiError
          ? err.message
          : "Failed to load category mappings."
      );
    } finally {
      setLoading(false);
    }
  }, [asrFilter, search, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleSaveMapping = async (cat: MerchantCategoryItem) => {
    const key = `${cat.asrId}:${cat.id}`;
    const centralCategoryId = selections[key];
    if (!centralCategoryId || savingKey) return;

    setSavingKey(key);
    setError(null);
    setActionMsg(null);
    try {
      const detail = await getMerchantCategoryMapping(cat.asrId, cat.id);
      const updated = await mapSellerCategory(
        cat.asrId,
        cat.id,
        detail.version,
        centralCategoryId
      );
      setActionMsg(
        `Mapped "${updated.name}" (ASR ${updated.asrId}) → ${updated.ampleCategory ?? centralCategoryId}.`
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof SystemApiError ? err.message : "Failed to save mapping."
      );
    } finally {
      setSavingKey(null);
    }
  };

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      window.localStorage.setItem("ample-theme", next ? "dark" : "light");
      return next;
    });
  };

  const stats = useMemo(() => {
    const mapped = categories.filter((c) => Boolean(c.ampleCategory)).length;
    const unmapped = categories.length - mapped;
    return { mapped, unmapped };
  }, [categories]);

  const visibleCategories = useMemo(() => {
    if (mappingFilter === "mapped") {
      return categories.filter((c) => Boolean(c.ampleCategory));
    }
    if (mappingFilter === "unmapped") {
      return categories.filter((c) => !c.ampleCategory);
    }
    return categories;
  }, [categories, mappingFilter]);

  const muted = isDark ? "text-zinc-400" : "text-zinc-500";
  const surface = isDark ? "bg-zinc-900/80" : "bg-zinc-100";
  const pillSurface = isDark
    ? "bg-zinc-900 text-zinc-300"
    : "bg-zinc-100 text-zinc-700";
  const inputBg = isDark
    ? "bg-zinc-900 text-white placeholder-zinc-500"
    : "bg-zinc-100 text-black placeholder-zinc-500";
  const selectBg = isDark
    ? "bg-zinc-950 text-white border border-zinc-800"
    : "bg-white text-black border border-zinc-300";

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
        {/* Header */}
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
              Category Mapping
            </h1>
            <p className={`text-xs mt-1 ${muted}`}>
              Map seller-created product categories to central Ample marketplace categories.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/options/merchants"
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${pillSurface}`}
            >
              Active ({overview?.activeMerchants ?? 0})
            </Link>
            <Link
              href="/options/merchants/pending"
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${pillSurface}`}
            >
              Approval Pending (
              {(overview?.pendingOnboarding ?? 0) +
                (overview?.pendingInitiations ?? 0)}
              )
            </Link>
            <Link
              href="/options/merchants/catalog"
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${pillSurface}`}
            >
              Categories &amp; Products ({overview?.productCount ?? 0})
            </Link>
            <span
              className={`px-3.5 py-2 rounded-xl text-xs font-medium ${
                isDark ? "bg-white text-black" : "bg-black text-white"
              }`}
            >
              Category Mapping ({overview?.categoryCount ?? totalCategories})
            </span>
          </div>
        </div>

        {/* Overview KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className={`p-4 rounded-2xl ${surface}`}>
            <p className={`text-[11px] uppercase tracking-wider ${muted}`}>
              Seller Categories
            </p>
            <p className="text-2xl font-semibold mt-1 tabular-nums">
              {totalCategories}
            </p>
          </div>
          <div className={`p-4 rounded-2xl ${surface}`}>
            <p className={`text-[11px] uppercase tracking-wider ${muted}`}>
              Mapped (This Page)
            </p>
            <p className="text-2xl font-semibold mt-1 tabular-nums text-emerald-400">
              {stats.mapped}
            </p>
          </div>
          <div className={`p-4 rounded-2xl ${surface}`}>
            <p className={`text-[11px] uppercase tracking-wider ${muted}`}>
              Unmapped (This Page)
            </p>
            <p className="text-2xl font-semibold mt-1 tabular-nums text-amber-400">
              {stats.unmapped}
            </p>
          </div>
          <div className={`p-4 rounded-2xl ${surface}`}>
            <p className={`text-[11px] uppercase tracking-wider ${muted}`}>
              Central Ample Categories
            </p>
            <p className="text-2xl font-semibold mt-1 tabular-nums">
              {centralCats.length}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search category or store..."
            className={`lg:col-span-2 px-4 py-2.5 rounded-xl text-sm outline-none ${inputBg}`}
          />
          <input
            type="text"
            value={asrFilter}
            onChange={(e) => {
              setPage(1);
              setAsrFilter(e.target.value);
            }}
            placeholder="Filter ASR (5 digits)"
            className={`px-4 py-2.5 rounded-xl text-sm outline-none ${inputBg}`}
          />
          <select
            value={mappingFilter}
            onChange={(e) =>
              setMappingFilter(e.target.value as "all" | "unmapped" | "mapped")
            }
            className={`px-4 py-2.5 rounded-xl text-xs outline-none ${inputBg}`}
          >
            <option value="all">All Statuses</option>
            <option value="unmapped">Unmapped Only</option>
            <option value="mapped">Mapped Only</option>
          </select>
        </div>

        {actionMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-500/10 text-emerald-400 text-xs">
            {actionMsg}
          </div>
        )}
        {error && (
          <div className="p-3.5 rounded-xl bg-red-500/10 text-red-400 text-xs">
            {error}
          </div>
        )}

        {/* Mapping Rows */}
        {loading ? (
          <div className={`p-10 rounded-2xl text-center text-sm ${surface} ${muted}`}>
            Loading seller categories...
          </div>
        ) : visibleCategories.length === 0 ? (
          <div className={`p-10 rounded-2xl text-center text-sm ${surface} ${muted}`}>
            No seller categories match your filter.
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleCategories.map((cat) => {
              const key = `${cat.asrId}:${cat.id}`;
              const selectedCentralId = selections[key] ?? "";
              const isMapped = Boolean(cat.ampleCategory);
              const isSaving = savingKey === key;

              return (
                <div
                  key={key}
                  className={`p-4 rounded-2xl flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 ${surface}`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono">ASR {cat.asrId}</span>
                      <span className={muted}>{cat.storeName}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase ${pillSurface}`}>
                        {cat.productCount} {cat.productCount === 1 ? "product" : "products"}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${pillSurface}`}>
                        v{cat.version}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] uppercase font-medium ${
                          isMapped
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-amber-500/15 text-amber-400"
                        }`}
                      >
                        {isMapped ? "Mapped" : "Unmapped"}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold truncate">
                      {cat.name}
                      {cat.ampleCategory && (
                        <span className={`font-normal ml-2 text-xs ${muted}`}>
                          → {cat.ampleCategory}
                        </span>
                      )}
                    </h3>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <select
                      value={selectedCentralId}
                      onChange={(e) =>
                        setSelections((prev) => ({
                          ...prev,
                          [key]: e.target.value,
                        }))
                      }
                      className={`px-3.5 py-2 rounded-xl text-xs outline-none sm:w-64 ${selectBg}`}
                    >
                      <option value="">Select Central Ample Category</option>
                      {centralCats.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={isSaving || !selectedCentralId}
                      onClick={() => void handleSaveMapping(cat)}
                      className={`px-4 py-2 rounded-xl text-xs font-medium cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                        isDark ? "bg-white text-black" : "bg-black text-white"
                      }`}
                    >
                      {isSaving ? "Saving..." : isMapped ? "Update Mapping" : "Save Mapping"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalCategories > PAGE_SIZE && (
          <div className="flex items-center justify-between pt-2 text-xs">
            <span className={muted}>
              Page {page} · {totalCategories} total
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
                disabled={page * PAGE_SIZE >= totalCategories}
                onClick={() => setPage((p) => p + 1)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer disabled:opacity-40 ${pillSurface}`}
              >
                Next
              </button>
            </div>
          </div>
        )}

        {/* Central Ample Categories Reference */}
        <div className="pt-2 space-y-2">
          <h2 className={`text-xs uppercase tracking-wider ${muted}`}>
            Available Central Ample Categories ({centralCats.length})
          </h2>
          {centralCats.length === 0 ? (
            <p className={`text-xs ${muted}`}>No central categories found.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {centralCats.map((c) => (
                <span
                  key={c.id}
                  className={`px-3 py-1.5 rounded-xl text-xs ${surface}`}
                >
                  {c.name}
                </span>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
