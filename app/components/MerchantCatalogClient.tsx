"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TopNav } from "./TopNav";
import { getSystemSession, SystemApiError } from "../lib/systemAuth";
import {
  type CategoryMappingDetail,
  type CentralCategoryItem,
  getMerchantCategoryMapping,
  getMerchantProductDetail,
  getMerchantsOverview,
  listAllMerchantCategories,
  listAllMerchantProducts,
  listCentralCategories,
  listProductsInCategory,
  mapSellerCategory,
  type MerchantCategoryItem,
  type MerchantProductItem,
  type MerchantsOverview,
} from "../lib/merchantsApi";

export function MerchantCatalogClient() {
  const router = useRouter();
  const [isDark, setIsDark] = useState(true);
  const [overview, setOverview] = useState<MerchantsOverview | null>(null);
  const [categories, setCategories] = useState<MerchantCategoryItem[]>([]);
  const [products, setProducts] = useState<MerchantProductItem[]>([]);
  const [centralCats, setCentralCats] = useState<CentralCategoryItem[]>([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [page, setPage] = useState(1);

  // Filters
  const [search, setSearch] = useState("");
  const [asrFilter, setAsrFilter] = useState("");
  const [selectedCat, setSelectedCat] = useState<MerchantCategoryItem | null>(null);
  const [stockStatus, setStockStatus] = useState<"" | "in_stock" | "out_of_stock">("");
  const [minPriceRs, setMinPriceRs] = useState("");
  const [maxPriceRs, setMaxPriceRs] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Category Mapping Modal
  const [mappingCat, setMappingCat] = useState<CategoryMappingDetail | null>(null);
  const [chosenCentralId, setChosenCentralId] = useState("");
  const [busy, setBusy] = useState(false);

  // Product Detail Modal
  const [productDetail, setProductDetail] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem("ample-theme");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved === "light") setIsDark(false);
    if (!getSystemSession()) {
      router.replace("/");
    }
  }, [router]);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const asrClean = /^\d{5}$/.test(asrFilter.trim()) ? asrFilter.trim() : undefined;
      const minP =
        minPriceRs.trim() && Number.isFinite(Number(minPriceRs))
          ? Math.round(Number(minPriceRs) * 100)
          : undefined;
      const maxP =
        maxPriceRs.trim() && Number.isFinite(Number(maxPriceRs))
          ? Math.round(Number(maxPriceRs) * 100)
          : undefined;

      const [ov, catsRes, centralRes, prodsRes] = await Promise.all([
        getMerchantsOverview(),
        listAllMerchantCategories({
          asrId: asrClean,
          page: 1,
          limit: 50,
        }),
        listCentralCategories(undefined, 1, 50),
        selectedCat
          ? listProductsInCategory(selectedCat.asrId, selectedCat.id, page, 20)
          : listAllMerchantProducts({
              q: search.trim() || undefined,
              asrId: asrClean,
              stockStatus: stockStatus || undefined,
              minPricePaise: minP,
              maxPricePaise: maxP,
              page,
              limit: 20,
            }),
      ]);

      setOverview(ov);
      setCategories(catsRes.items);
      setCentralCats(centralRes.items);
      setProducts(prodsRes.items);
      setTotalProducts(prodsRes.total);
    } catch (err) {
      setError(
        err instanceof SystemApiError ? err.message : "Failed to load catalog."
      );
    } finally {
      setLoading(false);
    }
  }, [asrFilter, selectedCat, search, stockStatus, minPriceRs, maxPriceRs, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCatalog();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadCatalog]);

  const openCategoryMapping = async (cat: MerchantCategoryItem) => {
    setError(null);
    setActionMsg(null);
    try {
      const detail = await getMerchantCategoryMapping(cat.asrId, cat.id);
      setMappingCat(detail);
      setChosenCentralId(detail.centralCategoryId ?? centralCats[0]?.id ?? "");
    } catch (err) {
      setError(
        err instanceof SystemApiError
          ? err.message
          : "Failed to load category mapping."
      );
    }
  };

  const handleSaveMapping = async () => {
    if (!mappingCat || !chosenCentralId || busy) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await mapSellerCategory(
        mappingCat.asrId,
        mappingCat.id,
        mappingCat.version,
        chosenCentralId
      );
      setActionMsg(
        `Mapped "${updated.name}" (ASR ${updated.asrId}) to ${updated.ampleCategory ?? chosenCentralId}.`
      );
      setMappingCat(null);
      await loadCatalog();
    } catch (err) {
      setError(
        err instanceof SystemApiError ? err.message : "Failed to map category."
      );
    } finally {
      setBusy(false);
    }
  };

  const openProductDetail = async (p: MerchantProductItem) => {
    setError(null);
    try {
      const detail = await getMerchantProductDetail(p.asrId, p.id);
      setProductDetail(detail);
    } catch (err) {
      setError(
        err instanceof SystemApiError
          ? err.message
          : "Failed to load SKU details."
      );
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
  const pillSurface = isDark
    ? "bg-zinc-900 text-zinc-300"
    : "bg-zinc-100 text-zinc-700";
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
              Categories &amp; Products
            </h1>
            <p className={`text-xs mt-1 ${muted}`}>
              Unified catalog of seller categories, central category mappings, SKUs, pricing, and stock status.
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
              Approval Pending ({(overview?.pendingOnboarding ?? 0) + (overview?.pendingInitiations ?? 0)})
            </Link>
            <span
              className={`px-3.5 py-2 rounded-xl text-xs font-medium ${
                isDark ? "bg-white text-black" : "bg-black text-white"
              }`}
            >
              Categories &amp; Products ({overview?.productCount ?? totalProducts})
            </span>
            <Link
              href="/options/merchants/categories"
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${pillSurface}`}
            >
              Category Mapping ({overview?.categoryCount ?? categories.length})
            </Link>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSelectedCat(null);
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search SKU, barcode, or product..."
            className={`lg:col-span-2 px-4 py-2.5 rounded-xl text-sm outline-none ${inputBg}`}
          />
          <input
            type="text"
            value={asrFilter}
            onChange={(e) => {
              setSelectedCat(null);
              setPage(1);
              setAsrFilter(e.target.value);
            }}
            placeholder="Filter ASR (5 digits)"
            className={`px-4 py-2.5 rounded-xl text-sm outline-none ${inputBg}`}
          />
          <select
            value={stockStatus}
            onChange={(e) => {
              setSelectedCat(null);
              setPage(1);
              setStockStatus(
                e.target.value as "" | "in_stock" | "out_of_stock"
              );
            }}
            className={`px-4 py-2.5 rounded-xl text-xs outline-none ${inputBg}`}
          >
            <option value="">All Stock</option>
            <option value="in_stock">In Stock</option>
            <option value="out_of_stock">Out of Stock</option>
          </select>
          <div className="flex gap-2">
            <input
              type="number"
              min="0"
              value={minPriceRs}
              onChange={(e) => {
                setSelectedCat(null);
                setPage(1);
                setMinPriceRs(e.target.value);
              }}
              placeholder="Min ₹"
              className={`w-1/2 px-3 py-2.5 rounded-xl text-xs outline-none ${inputBg}`}
            />
            <input
              type="number"
              min="0"
              value={maxPriceRs}
              onChange={(e) => {
                setSelectedCat(null);
                setPage(1);
                setMaxPriceRs(e.target.value);
              }}
              placeholder="Max ₹"
              className={`w-1/2 px-3 py-2.5 rounded-xl text-xs outline-none ${inputBg}`}
            />
          </div>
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

        {/* Merchant Categories Strip */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className={`text-xs uppercase tracking-wider ${muted}`}>
              Merchant Categories ({categories.length})
            </h2>
            {selectedCat && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCat(null);
                  setPage(1);
                }}
                className="text-xs underline cursor-pointer"
              >
                Clear category filter ({selectedCat.name})
              </button>
            )}
          </div>
          {categories.length === 0 ? (
            <p className={`text-xs ${muted}`}>No merchant categories found.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const active = selectedCat?.id === cat.id;
                return (
                  <div
                    key={`${cat.asrId}-${cat.id}`}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs ${
                      active
                        ? isDark
                          ? "bg-white text-black"
                          : "bg-black text-white"
                        : surface
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCat(active ? null : cat);
                        setPage(1);
                      }}
                      className="cursor-pointer font-medium"
                    >
                      {cat.name} · ASR {cat.asrId} ({cat.productCount})
                      {cat.ampleCategory ? ` → ${cat.ampleCategory}` : ""}
                    </button>
                    <button
                      type="button"
                      onClick={() => void openCategoryMapping(cat)}
                      className="text-[10px] uppercase tracking-wider underline opacity-75 hover:opacity-100 cursor-pointer"
                    >
                      Map
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Products Table / List */}
        {loading ? (
          <div className={`p-10 rounded-2xl text-center text-sm ${surface} ${muted}`}>
            Loading catalog...
          </div>
        ) : products.length === 0 ? (
          <div className={`p-10 rounded-2xl text-center text-sm ${surface} ${muted}`}>
            No products match your filter.
          </div>
        ) : (
          <div className="space-y-2.5">
            {products.map((p) => (
              <button
                key={`${p.asrId}-${p.id}`}
                type="button"
                onClick={() => void openProductDetail(p)}
                className={`w-full text-left p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition-colors cursor-pointer ${surface} ${
                  isDark ? "hover:bg-zinc-900" : "hover:bg-zinc-200/70"
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono">ASR {p.asrId}</span>
                    <span className={muted}>{p.storeName}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase ${pillSurface}`}>
                      {p.status}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold mt-1">{p.name}</h3>
                  <p className={`text-xs ${muted}`}>
                    SKU: {p.sku ?? "—"} · Barcode: {p.barcode ?? "—"} · Qty:{" "}
                    {p.quantity} ({p.stockStatus})
                  </p>
                </div>
                <div className="text-right font-mono text-sm">
                  {p.sellingPricePaise !== null
                    ? `₹${(p.sellingPricePaise / 100).toFixed(2)}`
                    : "—"}
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalProducts > 20 && (
          <div className="flex items-center justify-between pt-2 text-xs">
            <span className={muted}>
              Page {page} · {totalProducts} total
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
                disabled={page * 20 >= totalProducts}
                onClick={() => setPage((p) => p + 1)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer disabled:opacity-40 ${pillSurface}`}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Category Mapping Modal */}
      {mappingCat && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setMappingCat(null)}
        >
          <div
            className={`w-full max-w-md rounded-2xl p-6 space-y-4 text-xs ${
              isDark
                ? "bg-zinc-950 text-white border border-zinc-800"
                : "bg-white text-black border border-zinc-200"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-semibold">
              Map Seller Category: {mappingCat.name}
            </h2>
            <p className={muted}>
              ASR {mappingCat.asrId} · Current:{" "}
              {mappingCat.ampleCategory ?? "Unmapped"} (v{mappingCat.version})
            </p>
            <select
              value={chosenCentralId}
              onChange={(e) => setChosenCentralId(e.target.value)}
              className={`w-full px-3.5 py-2.5 rounded-xl outline-none ${inputBg}`}
            >
              <option value="">Select Central Ample Category</option>
              {centralCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMappingCat(null)}
                className={`px-4 py-2 rounded-xl cursor-pointer ${pillSurface}`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || !chosenCentralId}
                onClick={() => void handleSaveMapping()}
                className={`px-4 py-2 rounded-xl font-medium cursor-pointer disabled:opacity-40 ${
                  isDark ? "bg-white text-black" : "bg-black text-white"
                }`}
              >
                Save Mapping
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Detail Modal */}
      {productDetail && (() => {
        const d = productDetail as {
          id?: string;
          name?: string;
          sku?: string | null;
          barcode?: string | null;
          status?: string;
          asrId?: string;
          storeName?: string;
          reviewId?: string | null;
          version?: string;
          attempt?: number;
          submittedAt?: string | null;
          sellingPricePaise?: number | null;
          mrpPaise?: number | null;
          quantity?: number;
          stockStatus?: string;
          brand?: string | null;
          variant?: string | null;
          modelNumber?: string | null;
          packedWeightGrams?: number | null;
          packedWeightUnknown?: boolean;
          netWeightOrVolume?: string | null;
          dimensionsCm?: string | null;
          expiryMonth?: string | null;
          warranty?: string | null;
          additionalInformation?: string | null;
          categoryIds?: string[];
          thumbnailUrl?: string | null;
          photos?: Array<{ id: string; slot: string; url: string | null }>;
        };
        const photos = Array.isArray(d.photos) ? d.photos : [];
        const fmtRupees = (paise?: number | null) =>
          paise != null ? `₹${(paise / 100).toFixed(2)}` : "—";
        const specs: Array<[string, string]> = [
          ["Brand", d.brand ?? "—"],
          ["Variant", d.variant ?? "—"],
          ["Model Number", d.modelNumber ?? "—"],
          ["SKU", d.sku ?? "—"],
          ["Barcode", d.barcode ?? "—"],
          [
            "Packed Weight",
            d.packedWeightUnknown
              ? "Unknown"
              : d.packedWeightGrams != null
                ? `${d.packedWeightGrams} g`
                : "—",
          ],
          ["Net Weight / Volume", d.netWeightOrVolume ?? "—"],
          ["Dimensions (cm)", d.dimensionsCm ?? "—"],
          ["Expiry Month", d.expiryMonth ?? "—"],
          ["Warranty", d.warranty ?? "—"],
          ["Product ID", d.id ?? "—"],
          ["Review ID", d.reviewId ?? "—"],
          [
            "Submitted",
            d.submittedAt
              ? `${new Date(d.submittedAt).toLocaleString()} (Attempt ${d.attempt ?? 1})`
              : "—",
          ],
          [
            "Categories",
            d.categoryIds && d.categoryIds.length > 0
              ? d.categoryIds.join(", ")
              : "—",
          ],
        ];

        return (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setProductDetail(null)}
          >
            <div
              className={`w-full max-w-3xl max-h-[88dvh] overflow-y-auto rounded-2xl p-6 space-y-5 text-xs ${
                isDark
                  ? "bg-zinc-950 text-white border border-zinc-800"
                  : "bg-white text-black border border-zinc-200"
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`px-2 py-0.5 rounded-md font-mono text-[10px] ${pillSurface}`}>
                      ASR {d.asrId ?? "—"}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md uppercase text-[10px] ${pillSurface}`}>
                      {d.status ?? "—"}
                    </span>
                    {d.storeName && <span className={muted}>{d.storeName}</span>}
                  </div>
                  <h2 className="text-lg font-semibold mt-1">
                    {d.name ?? "Product Detail"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setProductDetail(null)}
                  className={`px-3 py-1 rounded-lg cursor-pointer ${pillSurface}`}
                >
                  Close
                </button>
              </div>

              {/* Pricing & Inventory Summary */}
              <div className="grid grid-cols-3 gap-3">
                <div className={`p-3 rounded-xl ${surface}`}>
                  <p className={`text-[10px] uppercase tracking-wider ${muted}`}>
                    Selling Price
                  </p>
                  <p className="text-base font-semibold mt-0.5">
                    {fmtRupees(d.sellingPricePaise)}
                  </p>
                </div>
                <div className={`p-3 rounded-xl ${surface}`}>
                  <p className={`text-[10px] uppercase tracking-wider ${muted}`}>
                    MRP
                  </p>
                  <p className="text-base font-semibold mt-0.5">
                    {fmtRupees(d.mrpPaise)}
                  </p>
                </div>
                <div className={`p-3 rounded-xl ${surface}`}>
                  <p className={`text-[10px] uppercase tracking-wider ${muted}`}>
                    Inventory
                  </p>
                  <p className="text-base font-semibold mt-0.5">
                    {d.quantity ?? 0}{" "}
                    <span className={`text-[11px] font-normal ${muted}`}>
                      ({d.stockStatus ?? "—"})
                    </span>
                  </p>
                </div>
              </div>

              {/* Product Photos */}
              <div className={`p-4 rounded-xl space-y-3 ${surface}`}>
                <p className={`text-[10px] uppercase tracking-wider ${muted}`}>
                  Seller Product Photos ({photos.length})
                </p>
                {photos.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {photos.map((p) => (
                      <div
                        key={p.id}
                        className={`rounded-xl overflow-hidden border ${
                          isDark ? "border-zinc-800 bg-black" : "border-zinc-200 bg-zinc-50"
                        }`}
                      >
                        {p.url ? (
                          <a href={p.url} target="_blank" rel="noreferrer">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={p.url}
                              alt={p.slot}
                              className="w-full h-28 object-cover"
                            />
                          </a>
                        ) : (
                          <div className="w-full h-28 flex items-center justify-center opacity-40">
                            No URL
                          </div>
                        )}
                        <div className="px-2 py-1.5 flex items-center justify-between gap-1">
                          <span className="text-[10px] uppercase tracking-wider truncate">
                            {p.slot}
                          </span>
                          {p.url && (
                            <a
                              href={p.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[10px] underline shrink-0"
                            >
                              Open
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : d.thumbnailUrl ? (
                  <a href={d.thumbnailUrl} target="_blank" rel="noreferrer" className="inline-block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={d.thumbnailUrl}
                      alt={d.name ?? "Thumbnail"}
                      className="w-32 h-32 object-cover rounded-xl"
                    />
                  </a>
                ) : (
                  <p className={muted}>No photos uploaded.</p>
                )}
              </div>

              {/* Specifications */}
              <div className={`p-4 rounded-xl space-y-3 ${surface}`}>
                <p className={`text-[10px] uppercase tracking-wider ${muted}`}>
                  Product Specifications
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                  {specs.map(([label, val]) => (
                    <div key={label} className="flex items-center justify-between gap-3 py-1 border-b border-current/10">
                      <span className={muted}>{label}</span>
                      <span className="font-medium text-right break-all">{val}</span>
                    </div>
                  ))}
                </div>
              </div>

              {d.additionalInformation && (
                <div className={`p-4 rounded-xl space-y-1 ${surface}`}>
                  <p className={`text-[10px] uppercase tracking-wider ${muted}`}>
                    Additional Information
                  </p>
                  <p className="whitespace-pre-wrap">{d.additionalInformation}</p>
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
