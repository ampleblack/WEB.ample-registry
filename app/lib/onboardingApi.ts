import { systemFetch } from "./systemAuth";

export interface OnboardingApplicationData {
  applicationId: string;
  asrId: string;
  status: string;
  version: number;
  sourceVersion: string;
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
  mapping: {
    latitude: number | null;
    longitude: number | null;
    version: number;
    outsidePhotoUrl: string | null;
    insidePhotoUrl: string | null;
  };
  business: {
    legalName: string | null;
    businessType: string | null;
    ownerOrAuthorisedRepresentative: string | null;
    productCategories: string[];
    officialEmail: string | null;
    registeredAddress: string | null;
  };
  interview: {
    name: string | null;
    role: string | null;
    email: string | null;
    correspondenceAddress: string | null;
  };
  licences: Array<{
    licenceId: string;
    type: string;
    number: string;
    issueDate: string;
    documentId: string;
    previewUrl?: string | null;
  }>;
  interviewMedia: {
    photo: string | null;
    video: string | null;
    photoUrl?: string | null;
    videoUrl?: string | null;
  };
  k1: {
    mode: "photos" | "pdf";
    receivedPages?: number[];
    confirmed: boolean;
  } | null;
  selling: {
    accountHolderName: string | null;
    settlementCycle: string | null;
    bankOnFile: boolean;
    accountLast4?: string | null;
    pickup?: {
      contactName: string | null;
      phone: string | null;
      opensAt?: string | null;
      closesAt?: string | null;
      operationalDays?: string[];
      sameDayCutoff?: string | null;
      packagingReadiness?: string | null;
      fromShop?: boolean | null;
      address?: string | null;
    };
    returns?: {
      sameAsPickup: boolean;
      address: string | null;
    };
  };
  confirmed: {
    location: boolean;
    k1: boolean;
    business: boolean;
  };
  next: string;
}

export interface StoredOnboardingVisit {
  visitId: string;
  applicationId: string;
  asrId: string;
  initialApplication?: OnboardingApplicationData;
}

const VISIT_KEY_PREFIX = "ample-onboarding-visit:";

export function saveOnboardingVisitState(state: StoredOnboardingVisit): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(
    `${VISIT_KEY_PREFIX}${state.asrId}`,
    JSON.stringify(state)
  );
}

export function getOnboardingVisitState(
  asrId: string
): StoredOnboardingVisit | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${VISIT_KEY_PREFIX}${asrId}`);
    if (!raw) return null;
    return JSON.parse(raw) as StoredOnboardingVisit;
  } catch {
    return null;
  }
}

export function clearOnboardingVisitState(asrId: string): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(`${VISIT_KEY_PREFIX}${asrId}`);
}

export async function beginOnboardingVisit(): Promise<{
  visitId: string;
  employeeId: string;
  next: string;
  idleTimeoutSeconds: number;
}> {
  return systemFetch("/onboarding/visits", { method: "POST" });
}

export async function uploadVisitEmployeePhoto(
  visitId: string,
  photoFile: File
): Promise<{ photoReceived: boolean; next: string }> {
  const fd = new FormData();
  fd.append("employeePhoto", photoFile);
  return systemFetch(`/onboarding/visits/${visitId}/employee-photo`, {
    method: "PUT",
    body: fd,
  });
}

export async function verifyVisitBadge(
  visitId: string,
  qrPayload: string
): Promise<{
  employeeId: string;
  photoReceived: boolean;
  badgeMatched: boolean;
  next: string;
}> {
  return systemFetch(`/onboarding/visits/${visitId}/badge`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ qrPayload }),
  });
}

export async function startOrResumeOnboarding(
  visitId: string,
  asrId: string
): Promise<OnboardingApplicationData> {
  return systemFetch(`/onboarding/visits/${visitId}/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ asrId }),
  });
}

export async function closeOnboardingVisit(visitId: string): Promise<void> {
  await systemFetch(`/onboarding/visits/${visitId}/close`, {
    method: "POST",
  }).catch(() => {});
}

export async function reloadOnboardingApplication(
  applicationId: string,
  visitId: string
): Promise<OnboardingApplicationData> {
  return systemFetch(`/onboarding/applications/${applicationId}`, {
    headers: { "X-Onboarding-Visit": visitId },
  });
}

export async function confirmOnboardingLocation(
  applicationId: string,
  visitId: string,
  version: number,
  payload: { sourceVersion: string; mapVersion: number; entranceConfirmed: boolean }
): Promise<{
  version: number;
  locationConfirmed: boolean;
  mapVersion: number;
  next: string;
}> {
  return systemFetch(`/onboarding/applications/${applicationId}/location/confirm`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Onboarding-Visit": visitId,
      "X-Draft-Version": String(version),
    },
    body: JSON.stringify(payload),
  });
}

export async function uploadK1Page(
  applicationId: string,
  visitId: string,
  version: number,
  page: number,
  file: File
): Promise<{
  version: number;
  mode: string;
  receivedPages: number[];
  complete: boolean;
  previewUrl?: string | null;
}> {
  const fd = new FormData();
  fd.append("pagePhoto", file);
  return systemFetch(`/onboarding/applications/${applicationId}/k1/pages/${page}`, {
    method: "PUT",
    headers: {
      "X-Onboarding-Visit": visitId,
      "X-Draft-Version": String(version),
    },
    body: fd,
  });
}

export async function uploadK1Pdf(
  applicationId: string,
  visitId: string,
  version: number,
  file: File
): Promise<{
  version: number;
  mode: string;
  pageCount: number;
  complete: boolean;
  previewUrl?: string | null;
}> {
  const fd = new FormData();
  fd.append("k1Pdf", file);
  return systemFetch(`/onboarding/applications/${applicationId}/k1/pdf`, {
    method: "PUT",
    headers: {
      "X-Onboarding-Visit": visitId,
      "X-Draft-Version": String(version),
    },
    body: fd,
  });
}

export async function getK1Review(
  applicationId: string,
  visitId: string
): Promise<{
  mode: "photos" | "pdf";
  complete: boolean;
  pages?: Array<{ page: number; previewUrl: string | null }>;
  pageCount?: number;
  previewUrl?: string | null;
  confirmed: boolean;
}> {
  return systemFetch(`/onboarding/applications/${applicationId}/k1`, {
    headers: { "X-Onboarding-Visit": visitId },
  });
}

export async function confirmK1Filing(
  applicationId: string,
  visitId: string,
  version: number,
  handwrittenAsrId: string
): Promise<{ version: number; k1Confirmed: boolean; next: string }> {
  return systemFetch(`/onboarding/applications/${applicationId}/k1/confirm`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Onboarding-Visit": visitId,
      "X-Draft-Version": String(version),
    },
    body: JSON.stringify({
      handwrittenAsrId,
      pageOrderChecked: true,
      signaturesChecked: true,
    }),
  });
}

export async function saveBusinessAndInterview(
  applicationId: string,
  visitId: string,
  version: number,
  payload: {
    business: {
      legalName: string;
      businessType: string;
      ownerOrAuthorisedRepresentative: string;
      productCategories: string[];
      officialEmail: string;
      registeredAddress: string;
    };
    interview: {
      name: string;
      role: string;
      email: string;
      correspondenceAddress: string;
    };
  }
): Promise<{ version: number; confirmed: boolean }> {
  return systemFetch(`/onboarding/applications/${applicationId}/business`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "X-Onboarding-Visit": visitId,
      "X-Draft-Version": String(version),
    },
    body: JSON.stringify(payload),
  });
}

export async function uploadInterviewPhoto(
  applicationId: string,
  visitId: string,
  version: number,
  file: File
): Promise<{
  version: number;
  photoId: string;
  received: boolean;
  previewUrl?: string | null;
}> {
  const fd = new FormData();
  fd.append("livePhoto", file);
  return systemFetch(`/onboarding/applications/${applicationId}/interview/photo`, {
    method: "PUT",
    headers: {
      "X-Onboarding-Visit": visitId,
      "X-Draft-Version": String(version),
    },
    body: fd,
  });
}

export async function uploadInterviewVideo(
  applicationId: string,
  visitId: string,
  version: number,
  file: File
): Promise<{
  version: number;
  videoId: string;
  durationMs: number;
  received: boolean;
  previewUrl?: string | null;
}> {
  const fd = new FormData();
  fd.append("liveVideo", file);
  return systemFetch(`/onboarding/applications/${applicationId}/interview/video`, {
    method: "PUT",
    headers: {
      "X-Onboarding-Visit": visitId,
      "X-Draft-Version": String(version),
    },
    body: fd,
  });
}

export async function addOnboardingLicence(
  applicationId: string,
  visitId: string,
  version: number,
  payload: { type: string; number: string; issueDate: string; documentCopy: File }
): Promise<{
  version: number;
  licence: {
    type: string;
    number: string;
    issueDate: string;
    licenceId: string;
    documentId: string;
    previewUrl?: string | null;
  };
}> {
  const fd = new FormData();
  fd.append("type", payload.type);
  fd.append("number", payload.number);
  fd.append("issueDate", payload.issueDate);
  fd.append("documentCopy", payload.documentCopy);
  return systemFetch(`/onboarding/applications/${applicationId}/licences`, {
    method: "POST",
    headers: {
      "X-Onboarding-Visit": visitId,
      "X-Draft-Version": String(version),
    },
    body: fd,
  });
}

export async function updateOnboardingLicence(
  applicationId: string,
  visitId: string,
  version: number,
  licenceId: string,
  payload: { type: string; number: string; issueDate: string; documentCopy?: File }
): Promise<{
  version: number;
  licence: {
    type: string;
    number: string;
    issueDate: string;
    licenceId: string;
    documentId: string;
    previewUrl?: string | null;
  };
  businessConfirmed: boolean;
}> {
  const fd = new FormData();
  fd.append("type", payload.type);
  fd.append("number", payload.number);
  fd.append("issueDate", payload.issueDate);
  if (payload.documentCopy) {
    fd.append("documentCopy", payload.documentCopy);
  }
  return systemFetch(
    `/onboarding/applications/${applicationId}/licences/${licenceId}`,
    {
      method: "PUT",
      headers: {
        "X-Onboarding-Visit": visitId,
        "X-Draft-Version": String(version),
      },
      body: fd,
    }
  );
}

export async function listOnboardingLicences(
  applicationId: string,
  visitId: string
): Promise<{
  items: Array<{
    type: string;
    number: string;
    issueDate: string;
    licenceId: string;
    documentId: string;
    previewUrl: string | null;
  }>;
}> {
  return systemFetch(`/onboarding/applications/${applicationId}/licences`, {
    headers: { "X-Onboarding-Visit": visitId },
  });
}

export async function deleteOnboardingLicence(
  applicationId: string,
  visitId: string,
  version: number,
  licenceId: string
): Promise<{ version: number; removed: boolean; businessConfirmed: boolean }> {
  return systemFetch(
    `/onboarding/applications/${applicationId}/licences/${licenceId}`,
    {
      method: "DELETE",
      headers: {
        "X-Onboarding-Visit": visitId,
        "X-Draft-Version": String(version),
      },
    }
  );
}

export async function confirmBusinessSection(
  applicationId: string,
  visitId: string,
  version: number
): Promise<{ version: number; businessConfirmed: boolean; next: string }> {
  return systemFetch(
    `/onboarding/applications/${applicationId}/business/confirm`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Onboarding-Visit": visitId,
        "X-Draft-Version": String(version),
      },
      body: JSON.stringify({ checkedAgainstDocuments: true }),
    }
  );
}

export async function saveSellingSetup(
  applicationId: string,
  visitId: string,
  version: number,
  payload: {
    payout: {
      accountHolderName: string;
      settlementCycle: string;
      bankAccountNumber?: string;
      ifsc?: string;
    };
    pickup: {
      contactName: string;
      phone: string;
      opensAt: string;
      closesAt: string;
      operationalDays: string[];
      sameDayCutoff: string;
      packagingReadiness: string;
      fromShop: boolean;
      address?: string;
    };
    returns: {
      sameAsPickup: boolean;
      address?: string;
    };
  }
): Promise<{ version: number }> {
  return systemFetch(`/onboarding/applications/${applicationId}/selling`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "X-Onboarding-Visit": visitId,
      "X-Draft-Version": String(version),
    },
    body: JSON.stringify(payload),
  });
}

export async function getOnboardingSummary(
  applicationId: string,
  visitId: string
): Promise<{
  summaryId: string | null;
  version: number;
  accepted: boolean;
  missing: string[];
  canSubmit: boolean;
  policies: {
    sellerTerms: string;
    payoutSchedule: string;
    returnPolicy: string;
  };
}> {
  return systemFetch(`/onboarding/applications/${applicationId}/summary`, {
    headers: { "X-Onboarding-Visit": visitId },
  });
}

export async function recordMerchantAcceptance(
  applicationId: string,
  visitId: string,
  version: number,
  summaryId: string
): Promise<{
  version: number;
  summaryId: string;
  acceptanceId: string;
  accepted: boolean;
}> {
  return systemFetch(`/onboarding/applications/${applicationId}/acceptance`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Onboarding-Visit": visitId,
      "X-Draft-Version": String(version),
    },
    body: JSON.stringify({ summaryId, accepted: true }),
  });
}

export async function generateDossierPreview(
  applicationId: string,
  visitId: string,
  summaryId: string,
  acceptanceId: string
): Promise<{
  dossierId: string;
  summaryId: string;
  paperSize: string;
  contentType: string;
  previewUrl: string;
  expiresIn: number;
  canSubmit: boolean;
}> {
  return systemFetch(`/onboarding/applications/${applicationId}/dossier`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Onboarding-Visit": visitId,
    },
    body: JSON.stringify({ summaryId, acceptanceId }),
  });
}

export async function submitOnboardingApplication(
  applicationId: string,
  visitId: string,
  version: number,
  payload: { summaryId: string; acceptanceId: string; dossierId: string }
): Promise<{
  applicationId: string;
  asrId: string;
  submissionId: string;
  status: string;
  submittedAt: string;
  submittedBy: string;
  queue: string;
  editable: boolean;
}> {
  return systemFetch(`/onboarding/applications/${applicationId}/submit`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Onboarding-Visit": visitId,
      "X-Draft-Version": String(version),
      "Idempotency-Key": `${applicationId}-${payload.dossierId}`,
    },
    body: JSON.stringify(payload),
  });
}
