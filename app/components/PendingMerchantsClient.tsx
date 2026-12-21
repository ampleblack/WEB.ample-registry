"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TopNav } from "./TopNav";
import { getSystemSession, SystemApiError } from "../lib/systemAuth";
import {
  acceptProductReview,
  approveMerchantApplication,
  type CentralCategoryItem,
  claimProductReview,
  declineMerchantApplication,
  getMerchantApprovalDetail,
  getMerchantApprovalEvidence,
  getMerchantsOverview,
  getProductReviewDetail,
  getProductReviewHistory,
  listCentralCategories,
  listMerchantApprovals,
  listPendingInitiations,
  listProductReviews,
  type MerchantApprovalDetail,
  type MerchantApprovalItem,
  type MerchantsOverview,
  type PendingInitiationItem,
  prepareProductReview,
  type ProductReviewDetail,
  type ProductReviewHistoryItem,
  type ProductReviewItem,
  publishProductReview,
  requestMerchantChanges,
  requestProductReviewChanges,
  sendProductReviewToSeller,
} from "../lib/merchantsApi";

type PendingTab = "approvals" | "initiations" | "products";

export function PendingMerchantsClient() {
  const router = useRouter();
  const [isDark, setIsDark] = useState(true);
  const [tab, setTab] = useState<PendingTab>("approvals");
  const [overview, setOverview] = useState<MerchantsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [approvalStatus, setApprovalStatus] = useState("pending_review");
  const [initStage, setInitStage] = useState<"" | "not_started" | "draft">("");
  const [productStatusFilter, setProductStatusFilter] = useState("");

  // Lists
  const [approvals, setApprovals] = useState<MerchantApprovalItem[]>([]);
  const [initiations, setInitiations] = useState<PendingInitiationItem[]>([]);
  const [productReviews, setProductReviews] = useState<ProductReviewItem[]>([]);

  // Approval Inspector
  const [selectedApp, setSelectedApp] = useState<MerchantApprovalDetail | null>(null);
  const [appLoading, setAppLoading] = useState(false);
  const [checks, setChecks] = useState({
    location: true,
    k1: true,
    businessAndLicences: true,
    interview: true,
    sellingAndAcceptance: true,
  });
  const [decisionNote, setDecisionNote] = useState("");
  const [changeFields, setChangeFields] = useState("k1,licences");
  const [declineReason, setDeclineReason] = useState("DOCUMENT_MISMATCH");

  // Product Review Inspector
  const [selectedReview, setSelectedReview] = useState<ProductReviewDetail | null>(null);
  const [reviewHistory, setReviewHistory] = useState<ProductReviewHistoryItem[]>([]);
  const [centralCats, setCentralCats] = useState<CentralCategoryItem[]>([]);
  const [prNote, setPrNote] = useState("");
  const [prepTitle, setPrepTitle] = useState("");
  const [prepDesc, setPrepDesc] = useState("");
  const [prepCentralCat, setPrepCentralCat] = useState("");
  const [busy, setBusy] = useState(false);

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
      const ov = await getMerchantsOverview();
      setOverview(ov);

      if (tab === "approvals") {
        const res = await listMerchantApprovals({
          status: approvalStatus,
          asrId: /^\d{5}$/.test(search.trim()) ? search.trim() : undefined,
          page: 1,
          limit: 30,
        });
        const q = search.trim().toLowerCase();
        setApprovals(
          q && !/^\d{5}$/.test(q)
            ? res.items.filter(
                (i) =>
                  i.storeName.toLowerCase().includes(q) ||
                  i.applicationId.toLowerCase().includes(q)
              )
            : res.items
        );
      } else if (tab === "initiations") {
        const res = await listPendingInitiations({
          stage: initStage || undefined,
          q: search.trim() || undefined,
          page: 1,
          limit: 30,
        });
        setInitiations(res.items);
      } else {
        const [res, cats] = await Promise.all([
          listProductReviews({
            status: productStatusFilter || undefined,
            q: search.trim() || undefined,
            page: 1,
            limit: 30,
          }),
          listCentralCategories(undefined, 1, 50).catch(() => ({ items: [] })),
        ]);
        setProductReviews(res.items);
        setCentralCats(cats.items);
      }
    } catch (err) {
      setError(
        err instanceof SystemApiError ? err.message : "Failed to load queue."
      );
    } finally {
      setLoading(false);
    }
  }, [tab, approvalStatus, initStage, productStatusFilter, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openApproval = async (applicationId: string) => {
    setAppLoading(true);
    setError(null);
    setActionMsg(null);
    try {
      const detail = await getMerchantApprovalDetail(applicationId);
      setSelectedApp(detail);
      setDecisionNote("");
    } catch (err) {
      setError(
        err instanceof SystemApiError
          ? err.message
          : "Failed to load application detail."
      );
    } finally {
      setAppLoading(false);
    }
  };

  const handleOpenEvidence = async (applicationId: string, evidenceId: string) => {
    try {
      const res = await getMerchantApprovalEvidence(applicationId, evidenceId);
      window.open(res.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(
        err instanceof SystemApiError
          ? err.message
          : "Failed to open evidence URL."
      );
    }
  };

  const handleApproveMerchant = async () => {
    if (!selectedApp || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await approveMerchantApplication(
        selectedApp.applicationId,
        selectedApp.version,
        { submissionId: selectedApp.submissionId, checks }
      );
      setActionMsg(`Merchant ASR ${res.asrId} approved and activated.`);
      setSelectedApp(null);
      await loadData();
    } catch (err) {
      setError(
        err instanceof SystemApiError ? err.message : "Failed to approve merchant."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRequestMerchantChanges = async () => {
    if (!selectedApp || busy) return;
    if (!decisionNote.trim()) {
      setError("Enter a note describing required corrections.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await requestMerchantChanges(
        selectedApp.applicationId,
        selectedApp.version,
        {
          submissionId: selectedApp.submissionId,
          fields: changeFields
            .split(",")
            .map((f) => f.trim())
            .filter(Boolean),
          note: decisionNote.trim(),
        }
      );
      setActionMsg(`Returned ${selectedApp.applicationId} for corrections.`);
      setSelectedApp(null);
      await loadData();
    } catch (err) {
      setError(
        err instanceof SystemApiError
          ? err.message
          : "Failed to request changes."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeclineMerchant = async () => {
    if (!selectedApp || busy) return;
    if (!decisionNote.trim()) {
      setError("Enter a decline note.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await declineMerchantApplication(
        selectedApp.applicationId,
        selectedApp.version,
        {
          submissionId: selectedApp.submissionId,
          reasonCode: declineReason.trim() || "POLICY_VIOLATION",
          note: decisionNote.trim(),
        }
      );
      setActionMsg(`Declined ${selectedApp.applicationId}.`);
      setSelectedApp(null);
      await loadData();
    } catch (err) {
      setError(
        err instanceof SystemApiError ? err.message : "Failed to decline."
      );
    } finally {
      setBusy(false);
    }
  };

  const openProductReview = async (reviewId: string) => {
    setBusy(true);
    setError(null);
    setActionMsg(null);
    try {
      const [detail, hist] = await Promise.all([
        getProductReviewDetail(reviewId),
        getProductReviewHistory(reviewId, 1, 20).catch(() => ({ items: [] })),
      ]);
      setSelectedReview(detail);
      setReviewHistory(hist.items);
      setPrepTitle(detail.name);
      setPrepDesc(detail.additionalInformation ?? detail.name);
      setPrepCentralCat(centralCats[0]?.id ?? "");
      setPrNote("");
    } catch (err) {
      setError(
        err instanceof SystemApiError
          ? err.message
          : "Failed to load product review."
      );
    } finally {
      setBusy(false);
    }
  };

  const runProductAction = async (fn: () => Promise<unknown>, successText: string) => {
    if (!selectedReview || busy) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
      setActionMsg(successText);
      await openProductReview(selectedReview.reviewId);
      await loadData();
    } catch (err) {
      setError(
        err instanceof SystemApiError ? err.message : "Product review action failed."
      );
    } finally {
      setBusy(false);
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
        {/* Header & Sub-navigation */}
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
              Approval Pending &amp; Reviews
            </h1>
            <p className={`text-xs mt-1 ${muted}`}>
              Verify submitted onboarding applications, track pending initiations, and review seller product listings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/options/merchants"
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${pillSurface}`}
            >
              Active ({overview?.activeMerchants ?? 0})
            </Link>
            <span
              className={`px-3.5 py-2 rounded-xl text-xs font-medium ${
                isDark ? "bg-white text-black" : "bg-black text-white"
              }`}
            >
              Approval Pending ({(overview?.pendingOnboarding ?? 0) + (overview?.pendingInitiations ?? 0)})
            </span>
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

        {/* Queue Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              {
                id: "approvals",
                label: `Onboarding Approvals (${overview?.pendingOnboarding ?? 0})`,
              },
              {
                id: "initiations",
                label: `Pending Initiations (${overview?.pendingInitiations ?? 0})`,
              },
              {
                id: "products",
                label: `Product Reviews (${(overview?.productReviewWork ?? 0) + (overview?.readyToPublish ?? 0)})`,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-medium cursor-pointer ${
                tab === t.id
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

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search store name, ASR ID, or SKU..."
            className={`flex-1 px-4 py-2.5 rounded-xl text-sm outline-none ${inputBg}`}
          />
          {tab === "approvals" && (
            <select
              value={approvalStatus}
              onChange={(e) => setApprovalStatus(e.target.value)}
              className={`px-4 py-2.5 rounded-xl text-xs outline-none ${inputBg}`}
            >
              <option value="pending_review">Pending Review</option>
              <option value="changes_requested">Changes Requested</option>
              <option value="approved">Approved</option>
              <option value="declined">Declined</option>
            </select>
          )}
          {tab === "initiations" && (
            <select
              value={initStage}
              onChange={(e) =>
                setInitStage(e.target.value as "" | "not_started" | "draft")
              }
              className={`px-4 py-2.5 rounded-xl text-xs outline-none ${inputBg}`}
            >
              <option value="">All Stages</option>
              <option value="not_started">Not Started</option>
              <option value="draft">Draft</option>
            </select>
          )}
          {tab === "products" && (
            <select
              value={productStatusFilter}
              onChange={(e) => setProductStatusFilter(e.target.value)}
              className={`px-4 py-2.5 rounded-xl text-xs outline-none ${inputBg}`}
            >
              <option value="">All Review Statuses</option>
              <option value="submitted">Submitted</option>
              <option value="under_review">Under Review</option>
              <option value="action_required">Action Required</option>
              <option value="in_preparation">In Preparation</option>
              <option value="ready_for_approval">Ready For Seller Approval</option>
              <option value="launch_ready">Launch Ready (Publish)</option>
              <option value="live">Live</option>
            </select>
          )}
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

        {/* Tab Content */}
        {loading ? (
          <div className={`p-10 rounded-2xl text-center text-sm ${surface} ${muted}`}>
            Loading queue...
          </div>
        ) : tab === "approvals" ? (
          approvals.length === 0 ? (
            <div className={`p-10 rounded-2xl text-center text-sm ${surface} ${muted}`}>
              No applications in this status.
            </div>
          ) : (
            <div className="space-y-3">
              {approvals.map((a) => (
                <div
                  key={a.applicationId}
                  className={`p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${surface}`}
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono text-amber-400">ASR {a.asrId}</span>
                      <span className={muted}>{a.applicationId}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase ${pillSurface}`}>
                        {a.status}
                      </span>
                    </div>
                    <h2 className="text-sm font-semibold mt-1">{a.storeName}</h2>
                    <p className={`text-xs ${muted}`}>
                      Submitted by {a.submittedBy} ·{" "}
                      {new Date(a.submittedAt).toLocaleString("en-IN")} · v{a.version}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void openApproval(a.applicationId)}
                    className={`px-4 py-2 rounded-xl text-xs font-medium cursor-pointer ${
                      isDark ? "bg-white text-black" : "bg-black text-white"
                    }`}
                  >
                    Inspect &amp; Decide
                  </button>
                </div>
              ))}
            </div>
          )
        ) : tab === "initiations" ? (
          initiations.length === 0 ? (
            <div className={`p-10 rounded-2xl text-center text-sm ${surface} ${muted}`}>
              No pending initiations.
            </div>
          ) : (
            <div className="space-y-3">
              {initiations.map((i) => (
                <div
                  key={i.asrId}
                  className={`p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${surface}`}
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono">ASR {i.asrId}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase ${pillSurface}`}>
                        {i.stage}
                      </span>
                      <span className={muted}>Next: {i.next}</span>
                    </div>
                    <h2 className="text-sm font-semibold mt-1">{i.storeName}</h2>
                    <p className={`text-xs ${muted}`}>Created by {i.assignedTo}</p>
                  </div>
                  <Link
                    href={`/options/onboarding/${i.asrId}`}
                    className={`px-4 py-2 rounded-xl text-xs font-medium text-center ${
                      isDark ? "bg-white text-black" : "bg-black text-white"
                    }`}
                  >
                    Open Onboarding &rarr;
                  </Link>
                </div>
              ))}
            </div>
          )
        ) : productReviews.length === 0 ? (
          <div className={`p-10 rounded-2xl text-center text-sm ${surface} ${muted}`}>
            No product reviews match the filter.
          </div>
        ) : (
          <div className="space-y-3">
            {productReviews.map((pr) => (
              <div
                key={pr.reviewId}
                className={`p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${surface}`}
              >
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono">{pr.reviewId}</span>
                    <span className={muted}>ASR {pr.asrId}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase ${pillSurface}`}>
                      {pr.status}
                    </span>
                  </div>
                  <h2 className="text-sm font-semibold mt-1">
                    {pr.name} {pr.sku ? `(${pr.sku})` : ""}
                  </h2>
                  <p className={`text-xs ${muted}`}>
                    {pr.storeName} · Qty: {pr.quantity} ·{" "}
                    {pr.sellingPricePaise !== null
                      ? `₹${(pr.sellingPricePaise / 100).toFixed(2)}`
                      : "No price"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void openProductReview(pr.reviewId)}
                  className={`px-4 py-2 rounded-xl text-xs font-medium cursor-pointer ${
                    isDark ? "bg-white text-black" : "bg-black text-white"
                  }`}
                >
                  Review Product
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Merchant Approval Modal */}
      {(selectedApp || appLoading) && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedApp(null)}
        >
          <div
            className={`w-full max-w-3xl max-h-[90dvh] overflow-y-auto rounded-2xl p-6 space-y-5 ${
              isDark
                ? "bg-zinc-950 text-white border border-zinc-800"
                : "bg-white text-black border border-zinc-200"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {appLoading || !selectedApp ? (
              <p className={`text-xs py-8 text-center ${muted}`}>
                Loading application...
              </p>
            ) : (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="font-mono text-xs text-amber-400">
                      ASR {selectedApp.asrId} · {selectedApp.applicationId} (v
                      {selectedApp.version})
                    </span>
                    <h2 className="text-xl font-semibold mt-0.5">
                      {selectedApp.storeName}
                    </h2>
                    <p className={`text-xs ${muted}`}>
                      Legal: {selectedApp.legalName} · Rep:{" "}
                      {selectedApp.representative}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedApp(null)}
                    className={`px-3 py-1 rounded-lg text-xs cursor-pointer ${pillSurface}`}
                  >
                    Close
                  </button>
                </div>

                {/* Evidence */}
                <div className={`p-4 rounded-xl space-y-2 ${surface}`}>
                  <p className={`text-[11px] uppercase tracking-wider ${muted}`}>
                    Private Evidence ({selectedApp.evidence.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedApp.evidence.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() =>
                          void handleOpenEvidence(selectedApp.applicationId, ev.id)
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer ${
                          isDark
                            ? "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                            : "bg-white text-black hover:bg-zinc-200"
                        }`}
                      >
                        {ev.type} ↗
                      </button>
                    ))}
                  </div>
                </div>

                {selectedApp.status === "pending_review" && (
                  <div className="space-y-4 text-xs">
                    <div className={`p-4 rounded-xl space-y-2 ${surface}`}>
                      <p className={`text-[11px] uppercase tracking-wider ${muted}`}>
                        Verification Checks
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(
                          [
                            ["location", "Location & Store Photos"],
                            ["k1", "Form K-1 Filing"],
                            ["businessAndLicences", "Business & Licences"],
                            ["interview", "Interview & 8s Video"],
                            ["sellingAndAcceptance", "Selling & Acceptance"],
                          ] as const
                        ).map(([k, label]) => (
                          <label key={k} className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checks[k]}
                              onChange={(e) =>
                                setChecks((prev) => ({
                                  ...prev,
                                  [k]: e.target.checked,
                                }))
                              }
                            />
                            <span>{label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={changeFields}
                        onChange={(e) => setChangeFields(e.target.value)}
                        placeholder="Fields for correction (comma-separated)"
                        className={`px-3.5 py-2 rounded-xl outline-none ${inputBg}`}
                      />
                      <input
                        type="text"
                        value={declineReason}
                        onChange={(e) => setDeclineReason(e.target.value)}
                        placeholder="Decline reason code"
                        className={`px-3.5 py-2 rounded-xl outline-none ${inputBg}`}
                      />
                    </div>

                    <textarea
                      value={decisionNote}
                      onChange={(e) => setDecisionNote(e.target.value)}
                      rows={2}
                      placeholder="Review note (required for Request Changes or Decline)..."
                      className={`w-full px-3.5 py-2 rounded-xl outline-none ${inputBg}`}
                    />

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleApproveMerchant()}
                        className="px-4 py-2 rounded-xl font-medium bg-emerald-500 text-black hover:bg-emerald-400 cursor-pointer disabled:opacity-40"
                      >
                        Approve &amp; Activate
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRequestMerchantChanges()}
                        className="px-4 py-2 rounded-xl font-medium bg-amber-500 text-black hover:bg-amber-400 cursor-pointer disabled:opacity-40"
                      >
                        Request Changes
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDeclineMerchant()}
                        className="px-4 py-2 rounded-xl font-medium bg-red-500 text-white hover:bg-red-400 cursor-pointer disabled:opacity-40"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Product Review Modal */}
      {selectedReview && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedReview(null)}
        >
          <div
            className={`w-full max-w-3xl max-h-[90dvh] overflow-y-auto rounded-2xl p-6 space-y-4 text-xs ${
              isDark
                ? "bg-zinc-950 text-white border border-zinc-800"
                : "bg-white text-black border border-zinc-200"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="font-mono text-amber-400">
                  {selectedReview.reviewId} · {selectedReview.status} · v
                  {selectedReview.version}
                </span>
                <h2 className="text-xl font-semibold mt-0.5">
                  {selectedReview.name}
                </h2>
                <p className={muted}>
                  ASR {selectedReview.asrId} ({selectedReview.storeName}) · SKU:{" "}
                  {selectedReview.sku ?? "—"} · Barcode:{" "}
                  {selectedReview.barcode ?? "—"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReview(null)}
                className={`px-3 py-1 rounded-lg cursor-pointer ${pillSurface}`}
              >
                Close
              </button>
            </div>

            {/* Seller Submitted Details & Photos */}
            <div className={`p-4 rounded-xl space-y-3 ${surface}`}>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <p className={`text-[10px] uppercase tracking-wider ${muted}`}>Brand</p>
                  <p className="font-medium mt-0.5">{selectedReview.brand ?? "—"}</p>
                </div>
                <div>
                  <p className={`text-[10px] uppercase tracking-wider ${muted}`}>Variant / Model</p>
                  <p className="font-medium mt-0.5">
                    {[selectedReview.variant, selectedReview.modelNumber].filter(Boolean).join(" · ") || "—"}
                  </p>
                </div>
                <div>
                  <p className={`text-[10px] uppercase tracking-wider ${muted}`}>Selling / MRP</p>
                  <p className="font-medium mt-0.5">
                    {selectedReview.sellingPricePaise != null
                      ? `₹${(selectedReview.sellingPricePaise / 100).toFixed(2)}`
                      : "—"}{" "}
                    /{" "}
                    {selectedReview.mrpPaise != null
                      ? `₹${(selectedReview.mrpPaise / 100).toFixed(2)}`
                      : "—"}
                  </p>
                </div>
                <div>
                  <p className={`text-[10px] uppercase tracking-wider ${muted}`}>Qty · Attempt</p>
                  <p className="font-medium mt-0.5">
                    {selectedReview.quantity} · #{selectedReview.attempt}
                  </p>
                </div>
              </div>

              {selectedReview.additionalInformation && (
                <div>
                  <p className={`text-[10px] uppercase tracking-wider ${muted}`}>
                    Additional Information
                  </p>
                  <p className="mt-0.5 whitespace-pre-wrap">{selectedReview.additionalInformation}</p>
                </div>
              )}

              <div>
                <p className={`text-[10px] uppercase tracking-wider ${muted} mb-2`}>
                  Uploaded Photos ({selectedReview.photos.length})
                </p>
                {selectedReview.photos.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {selectedReview.photos.map((p) => (
                      <div
                        key={p.id}
                        className={`rounded-lg overflow-hidden border ${
                          isDark ? "border-zinc-800 bg-black" : "border-zinc-200 bg-white"
                        }`}
                      >
                        {p.url ? (
                          <a href={p.url} target="_blank" rel="noreferrer">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={p.url}
                              alt={p.slot}
                              className="w-full h-24 object-cover"
                            />
                          </a>
                        ) : (
                          <div className="w-full h-24 flex items-center justify-center opacity-40">
                            No URL
                          </div>
                        )}
                        <div className="px-2 py-1 flex items-center justify-between gap-1">
                          <span className="text-[10px] uppercase truncate">{p.slot}</span>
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
                ) : (
                  <p className={muted}>No photos attached.</p>
                )}
              </div>
            </div>

            {selectedReview.status === "submitted" && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runProductAction(
                    () =>
                      claimProductReview(
                        selectedReview.reviewId,
                        selectedReview.version
                      ),
                    "Claimed product review."
                  )
                }
                className={`px-4 py-2 rounded-xl font-medium cursor-pointer ${
                  isDark ? "bg-white text-black" : "bg-black text-white"
                }`}
              >
                Start Review (Claim)
              </button>
            )}

            {selectedReview.status === "under_review" && (
              <div className="space-y-3">
                <textarea
                  value={prNote}
                  onChange={(e) => setPrNote(e.target.value)}
                  rows={2}
                  placeholder="Correction note if requesting seller changes..."
                  className={`w-full px-3.5 py-2 rounded-xl outline-none ${inputBg}`}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runProductAction(
                        () =>
                          acceptProductReview(
                            selectedReview.reviewId,
                            selectedReview.version
                          ),
                        "Accepted for preparation."
                      )
                    }
                    className="px-4 py-2 rounded-xl font-medium bg-emerald-500 text-black cursor-pointer"
                  >
                    Accept for Preparation
                  </button>
                  <button
                    type="button"
                    disabled={busy || !prNote.trim()}
                    onClick={() =>
                      void runProductAction(
                        () =>
                          requestProductReviewChanges(
                            selectedReview.reviewId,
                            selectedReview.version,
                            { actionNote: prNote.trim() }
                          ),
                        "Requested seller correction."
                      )
                    }
                    className="px-4 py-2 rounded-xl font-medium bg-amber-500 text-black cursor-pointer disabled:opacity-40"
                  >
                    Request Seller Changes
                  </button>
                </div>
              </div>
            )}

            {selectedReview.status === "in_preparation" && (
              <div className="space-y-3">
                <input
                  type="text"
                  value={prepTitle}
                  onChange={(e) => setPrepTitle(e.target.value)}
                  placeholder="Prepared listing title"
                  className={`w-full px-3.5 py-2 rounded-xl outline-none ${inputBg}`}
                />
                <textarea
                  value={prepDesc}
                  onChange={(e) => setPrepDesc(e.target.value)}
                  rows={2}
                  placeholder="Prepared listing description"
                  className={`w-full px-3.5 py-2 rounded-xl outline-none ${inputBg}`}
                />
                <select
                  value={prepCentralCat}
                  onChange={(e) => setPrepCentralCat(e.target.value)}
                  className={`w-full px-3.5 py-2 rounded-xl outline-none ${inputBg}`}
                >
                  <option value="">Select Central Category</option>
                  {centralCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || !prepTitle.trim() || !prepCentralCat}
                    onClick={() =>
                      void runProductAction(
                        () =>
                          prepareProductReview(
                            selectedReview.reviewId,
                            selectedReview.version,
                            {
                              title: prepTitle.trim(),
                              description: prepDesc.trim() || prepTitle.trim(),
                              specifications: {},
                              imageIds: selectedReview.photos.map((p) => p.id),
                              centralCategoryId: prepCentralCat,
                            }
                          ),
                        "Saved prepared listing."
                      )
                    }
                    className={`px-4 py-2 rounded-xl font-medium cursor-pointer disabled:opacity-40 ${
                      isDark ? "bg-white text-black" : "bg-black text-white"
                    }`}
                  >
                    Save Prepared Listing
                  </button>
                  {selectedReview.listingRevision && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void runProductAction(
                          () =>
                            sendProductReviewToSeller(
                              selectedReview.reviewId,
                              selectedReview.version,
                              selectedReview.listingRevision!
                            ),
                          "Sent to seller for approval."
                        )
                      }
                      className="px-4 py-2 rounded-xl font-medium bg-emerald-500 text-black cursor-pointer"
                    >
                      Send to Seller (Rev {selectedReview.listingRevision})
                    </button>
                  )}
                </div>
              </div>
            )}

            {selectedReview.status === "launch_ready" &&
              selectedReview.sellerApprovedRevision && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runProductAction(
                      () =>
                        publishProductReview(
                          selectedReview.reviewId,
                          selectedReview.version,
                          selectedReview.sellerApprovedRevision!
                        ),
                      "Published product offer live!"
                    )
                  }
                  className="px-4 py-2 rounded-xl font-medium bg-emerald-500 text-black cursor-pointer"
                >
                  Publish Live
                </button>
              )}

            {/* Review History */}
            <div className={`p-4 rounded-xl space-y-2 ${surface}`}>
              <p className={`text-[11px] uppercase tracking-wider ${muted}`}>
                Review History ({reviewHistory.length})
              </p>
              {reviewHistory.map((h, idx) => (
                <div
                  key={`${h.action}-${h.at}-${idx}`}
                  className="flex items-center justify-between gap-2"
                >
                  <span>
                    {h.action} ({h.actorType})
                  </span>
                  <span className={muted}>
                    {new Date(h.at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
