"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { TopNav } from "./TopNav";
import { RealtimeOsmMap } from "./RealtimeOsmMap";
import {
  getAccessTokenRemainingSeconds,
  getSystemSession,
  logoutSystemSession,
  refreshSystemSession,
  SystemApiError,
  systemFetch,
  type SystemAuthSession,
} from "../lib/systemAuth";

interface LocationRecord {
  asrId: string;
  storeName: string;
  latitude: number;
  longitude: number;
  locality: string;
  address: string;
  mappedAt: string;
  mappedBy: string;
}

interface ContactInfo {
  primaryMobile: string;
  interviewedPerson: {
    name: string;
    role: string;
  };
}

interface FeedEvent {
  id: string;
  time: string;
  message: string;
}

function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getBearing(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): string {
  const y =
    Math.sin(((lng2 - lng1) * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180);
  const x =
    Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
    Math.sin((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.cos(((lng2 - lng1) * Math.PI) / 180);
  const brng = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(brng / 45) % 8];
}

function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function GeoCoordinatesClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const idParam = (searchParams.get("id") || "").replace(/\s+/g, "");

  const [isDark, setIsDark] = useState(true);
  const [session, setSession] = useState<SystemAuthSession | null>(null);
  const [tokenSecondsLeft, setTokenSecondsLeft] = useState<number | null>(null);

  const [locationData, setLocationData] = useState<LocationRecord | null>(null);
  const [contact, setContact] = useState<ContactInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [userCoords, setUserCoords] = useState<{
    lat: number;
    lng: number;
    accuracy?: number;
  } | null>(null);
  const [geoStatus, setGeoStatus] = useState<
    "locating" | "live" | "unavailable"
  >("locating");
  const [fitTrigger, setFitTrigger] = useState(0);
  const [feed, setFeed] = useState<FeedEvent[]>([]);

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

    if (!/^\d{5}$/.test(idParam)) {
      setLoading(false);
      setErrorMsg("Select a valid 5-digit ASR ID from Find Location.");
      return;
    }

    Promise.all([
      systemFetch<LocationRecord>(`/asrs/${idParam}/location`),
      systemFetch<ContactInfo>(`/asrs/${idParam}/contact`).catch(() => null),
    ])
      .then(([loc, cont]) => {
        setLocationData(loc);
        setContact(cont);
        setFeed([
          {
            id: "init-map",
            time: formatTimeNow(),
            message: `OpenStreetMap locked on ${loc.storeName}`,
          },
        ]);
      })
      .catch((err) => {
        if (err instanceof SystemApiError) {
          setErrorCode(err.code);
          setErrorMsg(err.message);
        } else {
          setErrorMsg("Failed to load ASR location.");
        }
      })
      .finally(() => setLoading(false));
  }, [idParam, router]);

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

  useEffect(() => {
    if (!locationData) return;
    if (!navigator.geolocation) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGeoStatus("unavailable");
      return;
    }

    const storeLat = locationData.latitude;
    const storeLng = locationData.longitude;
    let lastLoggedAt = 0;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const next = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        };
        setUserCoords(next);
        setGeoStatus("live");

        const nowMs = Date.now();
        if (nowMs - lastLoggedAt > 4000) {
          lastLoggedAt = nowMs;
          const dist = haversineKm(next.lat, next.lng, storeLat, storeLng);
          const distText =
            dist < 1
              ? `${Math.round(dist * 1000)} m`
              : `${dist.toFixed(2)} km`;
          const bearing = getBearing(next.lat, next.lng, storeLat, storeLng);
          setFeed((prev) => [
            {
              id: `${nowMs}`,
              time: formatTimeNow(),
              message: `Live GPS: ${distText} ${bearing} (±${next.accuracy}m)`,
            },
            ...prev.slice(0, 5),
          ]);
        }
      },
      () => {
        setGeoStatus("unavailable");
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 10000,
      }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [locationData]);

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      window.localStorage.setItem("ample-theme", next ? "dark" : "light");
      return next;
    });
  };

  const coords = locationData
    ? {
        lat: locationData.latitude,
        lng: locationData.longitude,
        zone: locationData.locality,
      }
    : null;

  const googleMapsDirectionsUrl = coords
    ? userCoords
      ? `https://www.google.com/maps/dir/?api=1&origin=${userCoords.lat.toFixed(6)},${userCoords.lng.toFixed(6)}&destination=${coords.lat.toFixed(6)},${coords.lng.toFixed(6)}&travelmode=driving`
      : `https://www.google.com/maps/dir/?api=1&destination=${coords.lat.toFixed(6)},${coords.lng.toFixed(6)}&travelmode=driving`
    : "#";

  const distanceKm =
    coords && userCoords
      ? haversineKm(userCoords.lat, userCoords.lng, coords.lat, coords.lng)
      : null;
  const bearing =
    coords && userCoords
      ? getBearing(userCoords.lat, userCoords.lng, coords.lat, coords.lng)
      : null;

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

      <main className="flex-1 w-full px-4 sm:px-6 md:px-10 pt-6 pb-16">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link
              href="/options"
              className={`inline-block text-xs tracking-wider uppercase mb-2 transition-colors ${
                isDark
                  ? "text-zinc-500 hover:text-white"
                  : "text-zinc-500 hover:text-black"
              }`}
            >
              ← Back to Options
            </Link>
            <h1 className="text-2xl font-medium tracking-tight">
              Geo Coordinates
            </h1>
          </div>

          {locationData && coords && (
            <div className="flex flex-wrap items-center gap-2">
              {distanceKm !== null && (
                <span className="rounded-full px-3.5 py-1 text-xs font-medium bg-blue-500/15 text-blue-400 tabular-nums">
                  {distanceKm < 1
                    ? `${Math.round(distanceKm * 1000)} m away`
                    : `${distanceKm.toFixed(2)} km away`}{" "}
                  {bearing ? `· ${bearing}` : ""}
                </span>
              )}
              <span
                className={`rounded-full px-3.5 py-1 text-xs tabular-nums ${
                  isDark
                    ? "bg-zinc-900 text-zinc-300"
                    : "bg-zinc-100 text-zinc-700"
                }`}
              >
                {coords.lat.toFixed(4)}° N, {coords.lng.toFixed(4)}° E
              </span>
              <a
                href={googleMapsDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors ${
                  isDark
                    ? "bg-white text-black hover:bg-zinc-200"
                    : "bg-black text-white hover:bg-zinc-800"
                }`}
              >
                <span>Google Maps Directions</span>
              </a>
            </div>
          )}
        </div>

        {loading ? (
          <div
            className={`p-10 text-center text-sm ${
              isDark ? "bg-zinc-900 text-zinc-400" : "bg-zinc-100 text-zinc-500"
            }`}
          >
            Loading store coordinates...
          </div>
        ) : !locationData || !coords ? (
          <div
            className={`p-10 text-center ${
              isDark ? "bg-zinc-900" : "bg-zinc-100"
            }`}
          >
            <p className="text-base font-medium">
              {errorMsg ?? "No mapped location found for this ASR ID"}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
              {errorCode === "LOCATION_NOT_MAPPED" && idParam && (
                <Link
                  href={`/options/map_asr?id=${idParam}`}
                  className={`px-5 py-2.5 text-xs font-semibold uppercase tracking-wider ${
                    isDark ? "bg-white text-black" : "bg-black text-white"
                  }`}
                >
                  Map ASR {idParam} &rarr;
                </Link>
              )}
              <Link
                href="/options"
                className={`px-5 py-2.5 text-xs font-medium uppercase tracking-wider ${
                  isDark
                    ? "bg-black text-zinc-300 hover:text-white"
                    : "bg-white text-zinc-700 hover:text-black"
                }`}
              >
                Back to Options
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left: OpenStreetMap */}
            <div
              className={`lg:col-span-8 relative min-h-[340px] sm:min-h-[440px] lg:min-h-[560px] overflow-hidden ${
                isDark ? "bg-zinc-950" : "bg-zinc-100"
              }`}
            >
              <RealtimeOsmMap
                storeCoords={coords}
                storeName={locationData.storeName}
                userCoords={userCoords}
                isDark={isDark}
                fitTrigger={fitTrigger}
              />

              <div className="pointer-events-none absolute top-3 left-3 z-[400] flex items-center gap-2">
                <span
                  className={`px-3 py-1.5 text-[11px] uppercase tracking-wider inline-flex items-center gap-2 ${
                    isDark
                      ? "bg-black/85 text-zinc-200"
                      : "bg-white/90 text-zinc-800"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      geoStatus === "live"
                        ? "bg-blue-500 animate-pulse"
                        : geoStatus === "locating"
                          ? "bg-amber-400 animate-pulse"
                          : "bg-zinc-500"
                    }`}
                  />
                  {geoStatus === "live"
                    ? "Live GPS Active"
                    : geoStatus === "locating"
                      ? "Locating You…"
                      : "GPS Off"}
                </span>
              </div>

              <div className="pointer-events-none absolute bottom-3 inset-x-3 z-[400] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setFitTrigger((n) => n + 1)}
                  className={`pointer-events-auto px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-wider transition-colors cursor-pointer ${
                    isDark
                      ? "bg-black/85 text-zinc-200 hover:text-white"
                      : "bg-white/90 text-zinc-800 hover:text-black"
                  }`}
                >
                  {userCoords ? "Fit Both Locations" : "Center Store"}
                </button>

                <a
                  href={googleMapsDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`pointer-events-auto inline-flex items-center gap-2 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider transition-colors shadow-lg ${
                    isDark
                      ? "bg-white text-black hover:bg-zinc-200"
                      : "bg-black text-white hover:bg-zinc-800"
                  }`}
                >
                  <span>Google Maps Directions</span>
                </a>
              </div>
            </div>

            {/* Right: Store Profile + Feed */}
            <aside
              className={`lg:col-span-4 p-4 sm:p-6 flex flex-col justify-between gap-5 ${
                isDark ? "bg-zinc-900" : "bg-zinc-100"
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div
                    className={`w-13 h-13 rounded-full flex items-center justify-center text-base font-semibold shrink-0 ${
                      isDark ? "bg-black text-white" : "bg-white text-black"
                    }`}
                  >
                    {locationData.storeName
                      .split(" ")
                      .slice(0, 2)
                      .map((w) => w[0]?.toUpperCase() || "")
                      .join("")}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-medium tracking-tight truncate">
                      {locationData.storeName}
                    </h2>
                    <p
                      className={`text-xs tabular-nums tracking-wider mt-0.5 ${
                        isDark ? "text-zinc-400" : "text-zinc-500"
                      }`}
                    >
                      {locationData.asrId} · Mapped by {locationData.mappedBy}
                    </p>
                  </div>
                </div>

                <div
                  className={`p-3.5 flex items-center justify-between ${
                    isDark ? "bg-black" : "bg-white"
                  }`}
                >
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
                      Distance from You
                    </span>
                    <span className="text-base font-semibold tabular-nums">
                      {distanceKm !== null
                        ? distanceKm < 1
                          ? `${Math.round(distanceKm * 1000)} m`
                          : `${distanceKm.toFixed(2)} km`
                        : geoStatus === "locating"
                          ? "Calculating…"
                          : "Enable GPS"}
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-0.5">
                      Address
                    </span>
                    <p className={isDark ? "text-zinc-200" : "text-zinc-800"}>
                      {locationData.locality} — {locationData.address}
                    </p>
                  </div>
                  {contact && (
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-0.5">
                        Contact
                      </span>
                      <p className={isDark ? "text-zinc-200" : "text-zinc-800"}>
                        {contact.interviewedPerson.name} ·{" "}
                        {contact.primaryMobile}
                      </p>
                    </div>
                  )}
                </div>

                <div className="pt-2">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] uppercase tracking-widest text-zinc-500">
                      Realtime Feed
                    </span>
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                  </div>
                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {feed.map((ev) => (
                      <div
                        key={ev.id}
                        className={`px-3 py-2 text-[11px] flex items-center justify-between gap-2 ${
                          isDark
                            ? "bg-black text-zinc-300"
                            : "bg-white text-zinc-700"
                        }`}
                      >
                        <span className="truncate">{ev.message}</span>
                        <span className="text-[10px] tabular-nums text-zinc-500 shrink-0">
                          {ev.time}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <a
                  href={googleMapsDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`w-full py-3 px-4 flex items-center justify-between text-xs font-semibold uppercase tracking-wider transition-colors ${
                    isDark
                      ? "bg-white text-black hover:bg-zinc-200"
                      : "bg-black text-white hover:bg-zinc-800"
                  }`}
                >
                  <span>Google Maps Directions</span>
                  <span className="text-[10px] font-normal tabular-nums opacity-70">
                    {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                  </span>
                </a>

                <div className="flex gap-2">
                  <Link
                    href="/options/find_asr"
                    className={`flex-1 py-2.5 text-center text-xs font-medium uppercase tracking-wider transition-colors ${
                      isDark
                        ? "bg-black text-zinc-200 hover:text-white"
                        : "bg-white text-zinc-800 hover:text-black"
                    }`}
                  >
                    Full Profile
                  </Link>
                  {contact && (
                    <a
                      href={`tel:${contact.primaryMobile}`}
                      className={`flex-1 py-2.5 text-center text-xs font-medium uppercase tracking-wider transition-colors ${
                        isDark
                          ? "bg-black text-zinc-200 hover:text-white"
                          : "bg-white text-zinc-800 hover:text-black"
                      }`}
                    >
                      Call
                    </a>
                  )}
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
