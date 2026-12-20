"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { TopNav } from "./TopNav";
import { QrScannerModal } from "./QrScannerModal";
import { RealtimeOsmMap } from "./RealtimeOsmMap";
import {
  AsrRecord,
  SAMPLE_ASR_RECORDS,
  getAllAsrRecords,
  normalizeAsrId,
} from "../lib/asrStore";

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
  const searchParams = useSearchParams();
  const idParam = searchParams.get("id") || "";

  const [isDark, setIsDark] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [record, setRecord] = useState<AsrRecord | null>(null);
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
  const [demoRouteActive, setDemoRouteActive] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("ample-theme");
    if (saved === "light") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsDark(false);
    }
    const all = getAllAsrRecords();
    const target = normalizeAsrId(idParam);
    const found = target
      ? all.find((r) => normalizeAsrId(r.id) === target)
      : all.find((r) => Boolean(r.coordinates)) ?? SAMPLE_ASR_RECORDS[0];
    setRecord(found ?? null);

    if (found?.coordinates) {
      setFeed([
        {
          id: "init-map",
          time: formatTimeNow(),
          message: `OpenStreetMap locked on ${found.shopName}`,
        },
      ]);
    }
  }, [idParam]);

  // Real-time GPS tracking via Geolocation watchPosition
  useEffect(() => {
    if (!record?.coordinates) return;
    if (!navigator.geolocation) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGeoStatus("unavailable");
      return;
    }

    const storeLat = record.coordinates.lat;
    const storeLng = record.coordinates.lng;
    let lastLoggedAt = 0;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (demoRouteActive) return;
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
        setFeed((prev) => [
          {
            id: `err-${Date.now()}`,
            time: formatTimeNow(),
            message: "Browser location permission denied or unavailable",
          },
          ...prev.slice(0, 5),
        ]);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 10000,
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [record, demoRouteActive]);

  const handleTrySalbariToRupahi = () => {
    const salbari = { lat: 26.6013, lng: 91.5161, accuracy: 12 };
    const rupahiRecord =
      getAllAsrRecords().find((r) => r.id === "73P92A14") ??
      SAMPLE_ASR_RECORDS[1];
    setDemoRouteActive(true);
    setRecord(rupahiRecord);
    setUserCoords(salbari);
    setGeoStatus("live");
    setFitTrigger((n) => n + 1);
    const dist = haversineKm(
      salbari.lat,
      salbari.lng,
      rupahiRecord.coordinates!.lat,
      rupahiRecord.coordinates!.lng
    );
    const brng = getBearing(
      salbari.lat,
      salbari.lng,
      rupahiRecord.coordinates!.lat,
      rupahiRecord.coordinates!.lng
    );
    setFeed((prev) => [
      {
        id: `salbari-${Date.now()}`,
        time: formatTimeNow(),
        message: `Salbari Bazaar → Rupahi: ${dist.toFixed(2)} km ${brng}`,
      },
      ...prev.slice(0, 5),
    ]);
  };

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      window.localStorage.setItem("ample-theme", next ? "dark" : "light");
      return next;
    });
  };

  const coords = record?.coordinates;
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
        onOpenAuth={() => setAuthOpen(true)}
      />

      <main className="flex-1 w-full px-4 sm:px-6 md:px-10 pt-6 pb-16">
        {/* Top Bar */}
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

          {record && coords && (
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
                <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5">
                  <path
                    d="M14 2L7.5 14L6 8.5L0.5 7L14 2Z"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>Google Maps Directions</span>
              </a>
            </div>
          )}
        </div>

        {!record || !coords ? (
          <div
            className={`p-10 text-center ${
              isDark ? "bg-zinc-900" : "bg-zinc-100"
            }`}
          >
            <p className="text-base font-medium">
              No mapped location found for this ASR ID
            </p>
            <p
              className={`mt-1.5 text-xs ${
                isDark ? "text-zinc-400" : "text-zinc-500"
              }`}
            >
              Return to Options and enter an ASR ID with mapped coordinates.
            </p>
            <Link
              href="/options"
              className={`inline-block mt-5 px-5 py-2.5 text-xs font-medium uppercase tracking-wider ${
                isDark ? "bg-white text-black" : "bg-black text-white"
              }`}
            >
              Back to Options
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left: Open-Source Real-Time OpenStreetMap (Leaflet) */}
            <div
              className={`lg:col-span-8 relative min-h-[340px] sm:min-h-[440px] lg:min-h-[560px] overflow-hidden ${
                isDark ? "bg-zinc-950" : "bg-zinc-100"
              }`}
            >
              <RealtimeOsmMap
                storeCoords={coords}
                storeName={record.shopName}
                userCoords={userCoords}
                isDark={isDark}
                fitTrigger={fitTrigger}
              />

              {/* Top-left Live Status Badge */}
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

              {/* Bottom Controls Overlay */}
              <div className="pointer-events-none absolute bottom-3 inset-x-3 z-[400] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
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

                  <button
                    type="button"
                    onClick={handleTrySalbariToRupahi}
                    className={`pointer-events-auto px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-wider transition-colors cursor-pointer ${
                      demoRouteActive
                        ? "bg-blue-600 text-white"
                        : isDark
                          ? "bg-black/85 text-zinc-200 hover:text-white"
                          : "bg-white/90 text-zinc-800 hover:text-black"
                    }`}
                  >
                    Salbari → Rupahi
                  </button>
                </div>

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
                  <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5">
                    <path
                      d="M14 2L7.5 14L6 8.5L0.5 7L14 2Z"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>Google Maps Directions</span>
                </a>
              </div>
            </div>

            {/* Right: Store Profile + Real-Time Feed */}
            <aside
              className={`lg:col-span-4 p-4 sm:p-6 flex flex-col justify-between gap-5 ${
                isDark ? "bg-zinc-900" : "bg-zinc-100"
              }`}
            >
              <div className="space-y-4">
                {/* Profile Header */}
                <div className="flex items-center gap-4">
                  <div
                    className={`w-13 h-13 rounded-full flex items-center justify-center text-base font-semibold shrink-0 ${
                      isDark ? "bg-black text-white" : "bg-white text-black"
                    }`}
                  >
                    {record.shopName
                      .split(" ")
                      .slice(0, 2)
                      .map((w) => w[0]?.toUpperCase() || "")
                      .join("")}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-medium tracking-tight truncate">
                        {record.shopName}
                      </h2>
                      <span
                        title="Verified Seller"
                        className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-500 text-white shrink-0"
                      >
                        <svg viewBox="0 0 12 12" fill="none" className="w-2.5 h-2.5">
                          <path
                            d="M2.5 6.2L4.8 8.5L9.5 3.8"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                    </div>
                    <p
                      className={`text-xs tabular-nums tracking-wider mt-0.5 ${
                        isDark ? "text-zinc-400" : "text-zinc-500"
                      }`}
                    >
                      {record.id.slice(0, 4)} {record.id.slice(4)}
                    </p>
                  </div>
                </div>

                {/* Live Distance Summary */}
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
                  {distanceKm !== null && (
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] tabular-nums ${
                        isDark
                          ? "bg-zinc-900 text-zinc-300"
                          : "bg-zinc-100 text-zinc-700"
                      }`}
                    >
                      ~{Math.max(1, Math.round((distanceKm / 25) * 60))} min
                    </span>
                  )}
                </div>

                {/* Store Details */}
                <div className="space-y-2.5 text-xs">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-0.5">
                      Address
                    </span>
                    <p className={isDark ? "text-zinc-200" : "text-zinc-800"}>
                      {record.address}
                    </p>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-0.5">
                      Contact
                    </span>
                    <p className={isDark ? "text-zinc-200" : "text-zinc-800"}>
                      {record.interviewedName} · {record.primaryMobile}
                    </p>
                  </div>
                </div>

                {/* Real-Time Feed */}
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
                          isDark ? "bg-black text-zinc-300" : "bg-white text-zinc-700"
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

              {/* Actions */}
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
                  <span className="inline-flex items-center gap-2">
                    <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5">
                      <path
                        d="M14 2L7.5 14L6 8.5L0.5 7L14 2Z"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinejoin="round"
                      />
                    </svg>
                    Google Maps Directions
                  </span>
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
                  <a
                    href={`tel:${record.primaryMobile}`}
                    className={`flex-1 py-2.5 text-center text-xs font-medium uppercase tracking-wider transition-colors ${
                      isDark
                        ? "bg-black text-zinc-200 hover:text-white"
                        : "bg-white text-zinc-800 hover:text-black"
                    }`}
                  >
                    Call
                  </a>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* Borderless Realtime QR Code Scanner */}
      <QrScannerModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
