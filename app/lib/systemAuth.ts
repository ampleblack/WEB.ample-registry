export const SYSTEM_API_BASE_URL =
  process.env.NEXT_PUBLIC_SYSTEM_API_BASE_URL ??
  "https://api.frs.ample.black/api/v1/system";

const SESSION_STORAGE_KEY = "ample-system-session";

export interface SystemEmployee {
  employeeId: string;
  name: string;
  role: "admin" | "employee";
  status: string;
  avatarUrl: string | null;
  permissions?: string[];
}

export interface SystemAuthSession {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  refreshExpiresIn: number;
  employee: SystemEmployee;
  sessionId: string;
  savedAt: string;
}

export interface QrScanResult {
  employeeId: string;
  scanId: string;
  expiresIn: number;
}

export class SystemApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly fields?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    fields?: Record<string, string>
  ) {
    super(message);
    this.name = "SystemApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function getSystemSession(): SystemAuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SystemAuthSession;
    if (!parsed?.accessToken || !parsed?.refreshToken || !parsed?.employee) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveSystemSession(
  data: Omit<SystemAuthSession, "savedAt">
): SystemAuthSession {
  const session: SystemAuthSession = {
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    tokenType: data.tokenType,
    expiresIn: data.expiresIn,
    refreshExpiresIn: data.refreshExpiresIn,
    employee: data.employee,
    sessionId: data.sessionId,
    savedAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  }
  return session;
}

export function clearSystemSession(): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  }
}

export function getAccessTokenRemainingSeconds(
  session: SystemAuthSession | null
): number | null {
  if (!session) return null;
  const savedMs = Date.parse(session.savedAt);
  if (Number.isNaN(savedMs)) return null;
  const expiresAtMs = savedMs + session.expiresIn * 1000;
  return Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 1000));
}

async function parseApiJson<T>(res: Response): Promise<T> {
  let json: {
    data?: T;
    error?: { code?: string; message?: string; fields?: Record<string, string> };
  } = {};
  try {
    json = (await res.json()) as typeof json;
  } catch {
    // Non-JSON response
  }

  if (!res.ok) {
    throw new SystemApiError(
      res.status,
      json.error?.code ?? "REQUEST_FAILED",
      json.error?.message ?? `Request failed with status ${res.status}.`,
      json.error?.fields
    );
  }

  if (json.data === undefined) {
    throw new SystemApiError(
      res.status,
      "INVALID_RESPONSE",
      "Unexpected response from server."
    );
  }
  return json.data;
}

export async function scanBadge(qrPayload: string): Promise<QrScanResult> {
  const res = await fetch(`${SYSTEM_API_BASE_URL}/auth/qr/scan`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ qrPayload }),
  });
  return parseApiJson<QrScanResult>(res);
}

export async function verifyScannedId(
  scanId: string,
  pin: string
): Promise<SystemAuthSession> {
  const res = await fetch(`${SYSTEM_API_BASE_URL}/auth/qr/verify`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ scanId, pin }),
  });
  const data = await parseApiJson<Omit<SystemAuthSession, "savedAt">>(res);
  return saveSystemSession(data);
}

export async function manualSignIn(
  employeeId: string,
  pin: string
): Promise<SystemAuthSession> {
  const res = await fetch(`${SYSTEM_API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ employeeId, pin }),
  });
  const data = await parseApiJson<Omit<SystemAuthSession, "savedAt">>(res);
  return saveSystemSession(data);
}

export async function refreshSystemSession(): Promise<SystemAuthSession | null> {
  const current = getSystemSession();
  if (!current?.refreshToken) return null;

  const res = await fetch(`${SYSTEM_API_BASE_URL}/auth/refresh`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ refreshToken: current.refreshToken }),
  });

  if (!res.ok) {
    clearSystemSession();
    return null;
  }

  const rotated = await parseApiJson<{
    accessToken: string;
    refreshToken: string;
    tokenType: string;
    expiresIn: number;
    refreshExpiresIn: number;
  }>(res);

  return saveSystemSession({
    ...current,
    accessToken: rotated.accessToken,
    refreshToken: rotated.refreshToken,
    tokenType: rotated.tokenType,
    expiresIn: rotated.expiresIn,
    refreshExpiresIn: rotated.refreshExpiresIn,
  });
}

export async function logoutSystemSession(): Promise<void> {
  const current = getSystemSession();
  if (current?.refreshToken) {
    await fetch(`${SYSTEM_API_BASE_URL}/auth/logout`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refreshToken: current.refreshToken }),
    }).catch(() => {});
  }
  clearSystemSession();
}

export async function systemFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const session = getSystemSession();
  const headers = new Headers(init.headers);
  if (!headers.has("Accept")) headers.set("Accept", "application/json");
  if (session?.accessToken) {
    headers.set("Authorization", `Bearer ${session.accessToken}`);
  }

  let res = await fetch(`${SYSTEM_API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  if (res.status === 401 && session?.refreshToken) {
    const refreshed = await refreshSystemSession();
    if (refreshed?.accessToken) {
      headers.set("Authorization", `Bearer ${refreshed.accessToken}`);
      res = await fetch(`${SYSTEM_API_BASE_URL}${path}`, {
        ...init,
        headers,
      });
    }
  }

  return parseApiJson<T>(res);
}
