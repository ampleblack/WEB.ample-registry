import { systemFetch } from "./systemAuth";

export interface MerchantsOverview {
  activeMerchants: number;
  pendingInitiations: number;
  pendingOnboarding: number;
  productReviewWork: number;
  awaitingSeller: number;
  readyToPublish: number;
  categoryCount: number;
  productCount: number;
  productStatus: Record<string, number>;
}

export interface ActiveMerchantItem {
  asrId: string;
  sellerId: string;
  storeName: string;
  locality: string;
  merchantStatus: string;
  verified: boolean;
  activatedAt: string | null;
  categoryCount: number;
  productCount: number;
}

export interface ActiveMerchantProfile {
  asrId: string;
  sellerId: string;
  storeName: string;
  locality: string;
  merchantStatus: string;
  verified: boolean;
  activatedAt: string | null;
  categoryCount: number;
  productCount: number;
  shop: {
    name: string;
    locality: string;
    address: string;
    mainProducts: string[];
  };
  contact: {
    primaryMobile: string;
    secondaryMobile: string | null;
    primaryEmail: string;
    interviewedPerson: {
      name: string;
      role: string;
    };
  };
  avatarUrl: string | null;
  coordinates: { latitude: number; longitude: number } | null;
  applicationId: string | null;
  productStatus: Record<string, number>;
}

export interface ApprovedOnboardingSnapshot {
  applicationId: string;
  status: string;
  approvedAt: string | null;
  legalName: string | null;
  businessType: string | null;
  representative: string | null;
  interviewedPerson: { name: string | null; role: string | null };
  k1: { mode: string | null; pages: number; confirmed: boolean };
  licences: Array<{ type: string; status: string }>;
  payout: { accountLast4: string | null; settlementCycle: string | null };
  pickup: {
    address: string | null;
    opensAt: string | null;
    closesAt: string | null;
    days: string[];
  };
  returns: { sameAsPickup: boolean | null };
  merchantAccepted: boolean;
}

export interface PendingInitiationItem {
  asrId: string;
  storeName: string;
  stage: "not_started" | "draft";
  next: string;
  assignedTo: string;
}

export interface MerchantApprovalItem {
  applicationId: string;
  submissionId: string;
  asrId: string;
  storeName: string;
  status: string;
  submittedAt: string;
  submittedBy: string;
  version: string;
}

export interface MerchantApprovalDetail {
  applicationId: string;
  submissionId: string;
  asrId: string;
  storeName: string;
  status: string;
  submittedAt: string | null;
  submittedBy: string | null;
  version: string;
  legalName: string | null;
  representative: string | null;
  address: string | null;
  coordinates: { latitude: number; longitude: number } | null;
  k1: { mode: string | null; pageCount: number; confirmed: boolean };
  interviewVideoSeconds: number | null;
  licences: Array<{ type: string; documentId: string }>;
  bankOnFile: boolean;
  settlementCycle: string | null;
  pickupFromShop: boolean | null;
  returnsSameAsPickup: boolean | null;
  acceptanceId: string | null;
  evidence: Array<{ id: string; type: string }>;
}

export interface ProductReviewItem {
  id: string;
  name: string;
  sku: string | null;
  categoryIds: string[];
  sellingPricePaise: number | null;
  quantity: number;
  status: string;
  thumbnailUrl: string | null;
  asrId: string;
  storeName: string;
  barcode: string | null;
  stockStatus: "in_stock" | "out_of_stock";
  reviewId: string;
  version: string;
  submittedAt: string;
  attempt: number;
  listingRevision?: string;
  sellerApprovedRevision?: string;
}

export interface ProductReviewDetail {
  id: string;
  reviewId: string;
  asrId: string;
  storeName: string;
  status: string;
  version: string;
  attempt: number;
  submittedAt: string;
  assignedTo: string | null;
  listingRevision: string | null;
  sellerApprovedRevision: string | null;
  name: string;
  sku: string | null;
  barcode: string | null;
  mrpPaise: number | null;
  sellingPricePaise: number | null;
  quantity: number;
  brand: string | null;
  modelNumber: string | null;
  variant: string | null;
  additionalInformation: string | null;
  photos: Array<{ id: string; slot: string; url: string | null }>;
  actionNote: string | null;
}

export interface ProductReviewHistoryItem {
  action: string;
  actorType: string;
  at: string;
}

export interface MerchantCategoryItem {
  asrId: string;
  storeName: string;
  id: string;
  name: string;
  productCount: number;
  ampleCategory: string | null;
  version: string;
}

export interface MerchantProductItem {
  id: string;
  name: string;
  sku: string | null;
  categoryIds: string[];
  sellingPricePaise: number | null;
  quantity: number;
  status: string;
  thumbnailUrl: string | null;
  asrId: string;
  storeName: string;
  barcode: string | null;
  stockStatus: "in_stock" | "out_of_stock";
}

export interface CentralCategoryItem {
  id: string;
  name: string;
}

export interface CategoryMappingDetail {
  id: string;
  name: string;
  asrId: string;
  storeName: string;
  productCount: number;
  centralCategoryId: string | null;
  ampleCategory: string | null;
  version: string;
}

function makeIdemKey(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

// ─── 08A · Overview & Active ──────────────────────────────────────────────────

export async function getMerchantsOverview(): Promise<MerchantsOverview> {
  return systemFetch("/merchants/overview");
}

export async function listActiveMerchants(params?: {
  q?: string;
  locality?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: ActiveMerchantItem[];
  page: number;
  limit: number;
  total: number;
}> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  if (params?.locality) sp.set("locality", params.locality);
  sp.set("page", String(params?.page ?? 1));
  sp.set("limit", String(params?.limit ?? 20));
  return systemFetch(`/merchants/active?${sp.toString()}`);
}

export async function getMerchantProfile(
  asrId: string
): Promise<ActiveMerchantProfile> {
  return systemFetch(`/merchants/${encodeURIComponent(asrId)}`);
}

export async function getApprovedOnboardingSnapshot(
  asrId: string
): Promise<ApprovedOnboardingSnapshot> {
  return systemFetch(`/merchants/${encodeURIComponent(asrId)}/onboarding`);
}

// ─── 08B · Merchant Approvals ─────────────────────────────────────────────────

export async function listPendingInitiations(params?: {
  stage?: "not_started" | "draft";
  q?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: PendingInitiationItem[];
  page: number;
  limit: number;
  total: number;
}> {
  const sp = new URLSearchParams();
  if (params?.stage) sp.set("stage", params.stage);
  if (params?.q) sp.set("q", params.q);
  sp.set("page", String(params?.page ?? 1));
  sp.set("limit", String(params?.limit ?? 20));
  return systemFetch(`/merchant-approvals/initiations?${sp.toString()}`);
}

export async function listMerchantApprovals(params?: {
  status?: string;
  asrId?: string;
  submittedBy?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: MerchantApprovalItem[];
  page: number;
  limit: number;
  total: number;
}> {
  const sp = new URLSearchParams();
  if (params?.status) sp.set("status", params.status);
  if (params?.asrId) sp.set("asrId", params.asrId);
  if (params?.submittedBy) sp.set("submittedBy", params.submittedBy);
  sp.set("page", String(params?.page ?? 1));
  sp.set("limit", String(params?.limit ?? 20));
  return systemFetch(`/merchant-approvals?${sp.toString()}`);
}

export async function getMerchantApprovalDetail(
  applicationId: string
): Promise<MerchantApprovalDetail> {
  return systemFetch(`/merchant-approvals/${encodeURIComponent(applicationId)}`);
}

export async function getMerchantApprovalEvidence(
  applicationId: string,
  evidenceId: string
): Promise<{
  evidenceId: string;
  contentType: string;
  url: string;
  expiresIn: number;
}> {
  return systemFetch(
    `/merchant-approvals/${encodeURIComponent(applicationId)}/evidence/${encodeURIComponent(evidenceId)}`
  );
}

export async function approveMerchantApplication(
  applicationId: string,
  version: string,
  payload: {
    submissionId: string;
    checks: {
      location: boolean;
      k1: boolean;
      businessAndLicences: boolean;
      interview: boolean;
      sellingAndAcceptance: boolean;
    };
  }
): Promise<{
  applicationId: string;
  asrId: string;
  merchantStatus: string;
  activatedAt: string;
}> {
  return systemFetch(
    `/merchant-approvals/${encodeURIComponent(applicationId)}/approve`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Record-Version": version,
        "Idempotency-Key": makeIdemKey("approve"),
      },
      body: JSON.stringify(payload),
    }
  );
}

export async function requestMerchantChanges(
  applicationId: string,
  version: string,
  payload: { submissionId: string; fields: string[]; note: string }
): Promise<{
  applicationId: string;
  submissionId: string;
  asrId: string;
  status: string;
}> {
  return systemFetch(
    `/merchant-approvals/${encodeURIComponent(applicationId)}/request-changes`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Record-Version": version,
        "Idempotency-Key": makeIdemKey("reqchg"),
      },
      body: JSON.stringify(payload),
    }
  );
}

export async function declineMerchantApplication(
  applicationId: string,
  version: string,
  payload: { submissionId: string; reasonCode: string; note: string }
): Promise<{
  applicationId: string;
  asrId: string;
  status: string;
}> {
  return systemFetch(
    `/merchant-approvals/${encodeURIComponent(applicationId)}/decline`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Record-Version": version,
        "Idempotency-Key": makeIdemKey("decline"),
      },
      body: JSON.stringify(payload),
    }
  );
}

// ─── 08C · Product Reviews ────────────────────────────────────────────────────

export async function listProductReviews(params?: {
  status?: string;
  asrId?: string;
  q?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: ProductReviewItem[];
  page: number;
  limit: number;
  total: number;
  counts: Record<string, number>;
}> {
  const sp = new URLSearchParams();
  if (params?.status) sp.set("status", params.status);
  if (params?.asrId) sp.set("asrId", params.asrId);
  if (params?.q) sp.set("q", params.q);
  sp.set("page", String(params?.page ?? 1));
  sp.set("limit", String(params?.limit ?? 20));
  return systemFetch(`/product-reviews?${sp.toString()}`);
}

export async function getProductReviewDetail(
  reviewId: string
): Promise<ProductReviewDetail> {
  return systemFetch(`/product-reviews/${encodeURIComponent(reviewId)}`);
}

export async function claimProductReview(
  reviewId: string,
  version: string
): Promise<{ reviewId: string; status: string; version: string }> {
  return systemFetch(`/product-reviews/${encodeURIComponent(reviewId)}/claim`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Record-Version": version,
      "Idempotency-Key": makeIdemKey("pr_claim"),
    },
    body: JSON.stringify({}),
  });
}

export async function requestProductReviewChanges(
  reviewId: string,
  version: string,
  payload: { actionNote: string; fields?: string[] }
): Promise<{ reviewId: string; status: string; version: string }> {
  return systemFetch(
    `/product-reviews/${encodeURIComponent(reviewId)}/request-changes`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Record-Version": version,
        "Idempotency-Key": makeIdemKey("pr_chg"),
      },
      body: JSON.stringify(payload),
    }
  );
}

export async function acceptProductReview(
  reviewId: string,
  version: string
): Promise<{ reviewId: string; status: string; version: string }> {
  return systemFetch(`/product-reviews/${encodeURIComponent(reviewId)}/accept`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Record-Version": version,
      "Idempotency-Key": makeIdemKey("pr_accept"),
    },
    body: JSON.stringify({ evidenceReviewed: true }),
  });
}

export async function prepareProductReview(
  reviewId: string,
  version: string,
  payload: {
    title: string;
    description: string;
    specifications: Record<string, string>;
    imageIds: string[];
    centralCategoryId: string;
  }
): Promise<{
  reviewId: string;
  status: string;
  version: string;
  listingRevision: string;
}> {
  return systemFetch(
    `/product-reviews/${encodeURIComponent(reviewId)}/prepare`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Record-Version": version,
        "Idempotency-Key": makeIdemKey("pr_prep"),
      },
      body: JSON.stringify(payload),
    }
  );
}

export async function sendProductReviewToSeller(
  reviewId: string,
  version: string,
  revision: string
): Promise<{ reviewId: string; status: string; version: string }> {
  return systemFetch(
    `/product-reviews/${encodeURIComponent(reviewId)}/send-to-seller`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Record-Version": version,
        "Idempotency-Key": makeIdemKey("pr_send"),
      },
      body: JSON.stringify({ revision }),
    }
  );
}

export async function publishProductReview(
  reviewId: string,
  version: string,
  revision: string
): Promise<{ reviewId: string; status: string; version: string }> {
  return systemFetch(
    `/product-reviews/${encodeURIComponent(reviewId)}/publish`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Record-Version": version,
        "Idempotency-Key": makeIdemKey("pr_pub"),
      },
      body: JSON.stringify({ revision }),
    }
  );
}

export async function getProductReviewHistory(
  reviewId: string,
  page = 1,
  limit = 20
): Promise<{
  items: ProductReviewHistoryItem[];
  page: number;
  limit: number;
  total: number;
}> {
  return systemFetch(
    `/product-reviews/${encodeURIComponent(reviewId)}/history?page=${page}&limit=${limit}`
  );
}

// ─── 08D · Categories & Products ──────────────────────────────────────────────

export async function listAllMerchantCategories(params?: {
  q?: string;
  asrId?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: MerchantCategoryItem[];
  page: number;
  limit: number;
  total: number;
}> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  if (params?.asrId) sp.set("asrId", params.asrId);
  sp.set("page", String(params?.page ?? 1));
  sp.set("limit", String(params?.limit ?? 20));
  return systemFetch(`/merchant-categories?${sp.toString()}`);
}

export async function listMerchantCategoriesByAsr(
  asrId: string,
  page = 1,
  limit = 20
): Promise<{
  items: MerchantCategoryItem[];
  page: number;
  limit: number;
  total: number;
}> {
  return systemFetch(
    `/asrs/${encodeURIComponent(asrId)}/categories?page=${page}&limit=${limit}`
  );
}

export async function listProductsInCategory(
  asrId: string,
  categoryId: string,
  page = 1,
  limit = 20
): Promise<{
  items: MerchantProductItem[];
  page: number;
  limit: number;
  total: number;
}> {
  return systemFetch(
    `/asrs/${encodeURIComponent(asrId)}/categories/${encodeURIComponent(categoryId)}/products?page=${page}&limit=${limit}`
  );
}

export async function listAllMerchantProducts(params?: {
  q?: string;
  asrId?: string;
  categoryId?: string;
  stockStatus?: "in_stock" | "out_of_stock";
  minPricePaise?: number;
  maxPricePaise?: number;
  page?: number;
  limit?: number;
}): Promise<{
  items: MerchantProductItem[];
  page: number;
  limit: number;
  total: number;
}> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  if (params?.asrId) sp.set("asrId", params.asrId);
  if (params?.categoryId) sp.set("categoryId", params.categoryId);
  if (params?.stockStatus) sp.set("stockStatus", params.stockStatus);
  if (params?.minPricePaise !== undefined)
    sp.set("minPricePaise", String(params.minPricePaise));
  if (params?.maxPricePaise !== undefined)
    sp.set("maxPricePaise", String(params.maxPricePaise));
  sp.set("page", String(params?.page ?? 1));
  sp.set("limit", String(params?.limit ?? 20));
  return systemFetch(`/merchant-products?${sp.toString()}`);
}

export async function listMerchantProductsByAsr(
  asrId: string,
  page = 1,
  limit = 20
): Promise<{
  items: MerchantProductItem[];
  page: number;
  limit: number;
  total: number;
}> {
  return systemFetch(
    `/merchants/${encodeURIComponent(asrId)}/products?page=${page}&limit=${limit}`
  );
}

export async function getMerchantProductDetail(
  asrId: string,
  productId: string
): Promise<Record<string, unknown>> {
  return systemFetch(
    `/asrs/${encodeURIComponent(asrId)}/products/${encodeURIComponent(productId)}`
  );
}

export async function listCentralCategories(
  q?: string,
  page = 1,
  limit = 50
): Promise<{
  items: CentralCategoryItem[];
  page: number;
  limit: number;
  total: number;
}> {
  const sp = new URLSearchParams();
  if (q) sp.set("q", q);
  sp.set("page", String(page));
  sp.set("limit", String(limit));
  return systemFetch(`/catalogue/categories?${sp.toString()}`);
}

export async function getMerchantCategoryMapping(
  asrId: string,
  categoryId: string
): Promise<CategoryMappingDetail> {
  return systemFetch(
    `/merchants/${encodeURIComponent(asrId)}/categories/${encodeURIComponent(categoryId)}`
  );
}

export async function mapSellerCategory(
  asrId: string,
  categoryId: string,
  version: string,
  centralCategoryId: string
): Promise<CategoryMappingDetail> {
  return systemFetch(
    `/merchants/${encodeURIComponent(asrId)}/categories/${encodeURIComponent(categoryId)}/mapping`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Record-Version": version,
        "Idempotency-Key": makeIdemKey("catmap"),
      },
      body: JSON.stringify({ centralCategoryId }),
    }
  );
}
