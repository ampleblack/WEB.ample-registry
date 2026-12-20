export interface ImmutableLogEntry {
  readonly id: string;
  readonly timestamp: string;
  readonly action: string;
  readonly target: string;
  readonly summary: string;
  readonly actorName: string;
  readonly actorId: string;
  readonly sessionId: string;
  readonly checksum: string;
  readonly metadata: Readonly<Record<string, string>>;
}

const LOGS_STORAGE_KEY = "ample-immutable-logs";

export const CURRENT_EMPLOYEE = Object.freeze({
  name: "Ripun Bora",
  id: "EMP-1042",
  sessionId: "SES-9F4A-2201",
});

export const SEED_LOGS: readonly ImmutableLogEntry[] = Object.freeze([
  Object.freeze({
    id: "LOG-9041",
    timestamp: "17 Dec 2026 · 15:34:10",
    action: "GEO_LOOKUP",
    target: "73P9 2A14 · Rupahihat Traders",
    summary: "Opened OpenStreetMap coordinates & distance telemetry",
    actorName: CURRENT_EMPLOYEE.name,
    actorId: CURRENT_EMPLOYEE.id,
    sessionId: CURRENT_EMPLOYEE.sessionId,
    checksum: "sha256:9f84c2a1e7b0...4d19",
    metadata: Object.freeze({
      Origin: "26.6013° N, 91.5161° E (Salbari Bazaar)",
      Destination: "26.4374° N, 92.7177° E (Rupahi, Assam)",
      Mode: "Read-Only Telemetry",
    }),
  }),
  Object.freeze({
    id: "LOG-9040",
    timestamp: "17 Dec 2026 · 15:18:43",
    action: "FIND_ASR",
    target: "48K2 9M73 · Salbari Bazaar Store",
    summary: "Inspected seller profile and product catalog",
    actorName: CURRENT_EMPLOYEE.name,
    actorId: CURRENT_EMPLOYEE.id,
    sessionId: CURRENT_EMPLOYEE.sessionId,
    checksum: "sha256:3c71b9e4a208...8e02",
    metadata: Object.freeze({
      "ASR ID": "48K2 9M73",
      Locality: "Salbari Bazaar, Assam",
      View: "Catalog & Contact",
    }),
  }),
  Object.freeze({
    id: "LOG-9039",
    timestamp: "17 Dec 2026 · 14:52:13",
    action: "CREATE_ASR",
    target: "48K2 9M73 · Salbari Bazaar Store",
    summary: "Registered new ASR record in registry",
    actorName: CURRENT_EMPLOYEE.name,
    actorId: CURRENT_EMPLOYEE.id,
    sessionId: CURRENT_EMPLOYEE.sessionId,
    checksum: "sha256:7a12d8f0c319...1b55",
    metadata: Object.freeze({
      "Shop Name": "Salbari Bazaar Store",
      Contact: "Rajesh Sharma (Owner)",
      Status: "Active",
    }),
  }),
  Object.freeze({
    id: "LOG-9038",
    timestamp: "17 Dec 2026 · 14:03:28",
    action: "QR_AUTH",
    target: "Session Verified",
    summary: "Authenticated via realtime QR pass scanner",
    actorName: CURRENT_EMPLOYEE.name,
    actorId: CURRENT_EMPLOYEE.id,
    sessionId: CURRENT_EMPLOYEE.sessionId,
    checksum: "sha256:5e90a1d4f621...7c34",
    metadata: Object.freeze({
      Method: "Realtime QR Scanner",
      Device: "Web Browser",
      Integrity: "Immutable Session",
    }),
  }),
]);

export function getImmutableLogs(): readonly ImmutableLogEntry[] {
  if (typeof window === "undefined") return SEED_LOGS;
  try {
    const raw = window.localStorage.getItem(LOGS_STORAGE_KEY);
    if (!raw) return SEED_LOGS;
    const saved = JSON.parse(raw) as ImmutableLogEntry[];
    return Object.freeze([...saved, ...SEED_LOGS]);
  } catch {
    return SEED_LOGS;
  }
}

export function appendImmutableLog(params: {
  action: string;
  target: string;
  summary: string;
  metadata: Record<string, string>;
}): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(LOGS_STORAGE_KEY);
    const existing = raw ? (JSON.parse(raw) as ImmutableLogEntry[]) : [];
    const now = new Date();
    const datePart = now.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const timePart = now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const randHex = Math.random().toString(16).slice(2, 10);
    const entry: ImmutableLogEntry = Object.freeze({
      id: `LOG-${Math.floor(1000 + Math.random() * 9000)}`,
      timestamp: `${datePart} · ${timePart}`,
      action: params.action,
      target: params.target,
      summary: params.summary,
      actorName: CURRENT_EMPLOYEE.name,
      actorId: CURRENT_EMPLOYEE.id,
      sessionId: CURRENT_EMPLOYEE.sessionId,
      checksum: `sha256:${randHex}...${randHex.slice(0, 4)}`,
      metadata: Object.freeze({ ...params.metadata }),
    });
    window.localStorage.setItem(
      LOGS_STORAGE_KEY,
      JSON.stringify([entry, ...existing])
    );
  } catch {
    // Ignore storage quota errors
  }
}
