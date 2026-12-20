"use client";

import React, { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type * as LeafletNS from "leaflet";

interface Coords {
  lat: number;
  lng: number;
}

interface RealtimeOsmMapProps {
  storeCoords: Coords;
  storeName: string;
  userCoords: Coords | null;
  isDark: boolean;
  fitTrigger: number;
}

export function RealtimeOsmMap({
  storeCoords,
  storeName,
  userCoords,
  isDark,
  fitTrigger,
}: RealtimeOsmMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const tileLayerRef = useRef<LeafletNS.TileLayer | null>(null);
  const storeMarkerRef = useRef<LeafletNS.Marker | null>(null);
  const userMarkerRef = useRef<LeafletNS.Marker | null>(null);
  const lineRef = useRef<LeafletNS.Polyline | null>(null);
  const leafletRef = useRef<typeof LeafletNS | null>(null);
  const hasFittedUserRef = useRef(false);

  // Initialize Leaflet map once
  useEffect(() => {
    let cancelled = false;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const L = await import("leaflet");
      if (cancelled || !containerRef.current) return;

      leafletRef.current = L;

      const map = L.map(containerRef.current, {
        center: [storeCoords.lat, storeCoords.lng],
        zoom: 14,
        zoomControl: false,
        attributionControl: true,
      });

      L.control.zoom({ position: "topright" }).addTo(map);
      mapRef.current = map;

      const tileUrl = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

      tileLayerRef.current = L.tileLayer(tileUrl, {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      const storeIcon = L.divIcon({
        className: "",
        iconSize: [16, 16],
        iconAnchor: [8, 8],
        html: `<div style="position:relative;width:16px;height:16px;display:flex;align-items:center;justify-content:center;">
          <span style="position:absolute;width:28px;height:28px;border-radius:9999px;background:${isDark ? "rgba(255,255,255,0.22)" : "rgba(0,0,0,0.18)"};animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>
          <span style="width:12px;height:12px;border-radius:9999px;background:${isDark ? "#ffffff" : "#000000"};border:2px solid ${isDark ? "#000000" : "#ffffff"};box-shadow:0 2px 8px rgba(0,0,0,0.4);"></span>
        </div>`,
      });

      storeMarkerRef.current = L.marker([storeCoords.lat, storeCoords.lng], {
        icon: storeIcon,
      })
        .addTo(map)
        .bindTooltip(storeName, {
          permanent: true,
          direction: "top",
          offset: [0, -10],
        });
    }

    initMap();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        tileLayerRef.current = null;
        storeMarkerRef.current = null;
        userMarkerRef.current = null;
        lineRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeCoords.lat, storeCoords.lng, storeName]);

  // Update tile layer & store marker styling when theme changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const container = map.getContainer();
    if (isDark) {
      container.classList.add("osm-dark-tiles");
    } else {
      container.classList.remove("osm-dark-tiles");
    }
  }, [isDark]);

  // Update user marker & connecting line in real time
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map || !userCoords) return;

    const userIcon = L.divIcon({
      className: "",
      iconSize: [14, 14],
      iconAnchor: [7, 7],
      html: `<div style="position:relative;width:14px;height:14px;display:flex;align-items:center;justify-content:center;">
        <span style="position:absolute;width:24px;height:24px;border-radius:9999px;background:rgba(59,130,246,0.3);animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>
        <span style="width:11px;height:11px;border-radius:9999px;background:#3b82f6;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></span>
      </div>`,
    });

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([userCoords.lat, userCoords.lng]);
    } else {
      userMarkerRef.current = L.marker([userCoords.lat, userCoords.lng], {
        icon: userIcon,
      })
        .addTo(map)
        .bindTooltip("You", {
          permanent: true,
          direction: "top",
          offset: [0, -8],
        });
    }

    const latLngs: [number, number][] = [
      [userCoords.lat, userCoords.lng],
      [storeCoords.lat, storeCoords.lng],
    ];

    if (lineRef.current) {
      lineRef.current.setLatLngs(latLngs);
    } else {
      lineRef.current = L.polyline(latLngs, {
        color: "#3b82f6",
        weight: 2,
        dashArray: "6 6",
        opacity: 0.85,
      }).addTo(map);
    }

    if (!hasFittedUserRef.current) {
      hasFittedUserRef.current = true;
      map.fitBounds(L.latLngBounds(latLngs), { padding: [60, 60], maxZoom: 15 });
    }
  }, [userCoords, storeCoords.lat, storeCoords.lng]);

  // Re-fit bounds when user clicks "Center Both"
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map || fitTrigger === 0) return;

    if (userCoords) {
      map.fitBounds(
        L.latLngBounds([
          [userCoords.lat, userCoords.lng],
          [storeCoords.lat, storeCoords.lng],
        ]),
        { padding: [60, 60], maxZoom: 15 }
      );
    } else {
      map.setView([storeCoords.lat, storeCoords.lng], 14);
    }
  }, [fitTrigger, userCoords, storeCoords.lat, storeCoords.lng]);

  return (
    <div
      ref={containerRef}
      className={`w-full h-full min-h-[440px] lg:min-h-[560px] z-0 ${
        isDark ? "osm-dark-tiles" : ""
      }`}
    />
  );
}
