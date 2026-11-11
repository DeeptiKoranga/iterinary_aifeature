"use client";

import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import { useEffect } from "react";

export type MapStop = {
  placeId: string;
  name: string;
  lat: number;
  lon: number;
  order: number;
  day: number;
};

const TEAL = "#176B63";
const MUTED = "#9AA4A0";

function pin(n: number, state: "normal" | "active") {
  const bg = state === "active" ? "#0E4B45" : TEAL;
  const size = state === "active" ? 32 : 26;
  return L.divIcon({
    className: "",
    html: `<div style="background:${bg};color:#fff;width:${size}px;height:${size}px;
      border-radius:50%;display:flex;align-items:center;justify-content:center;
      font:600 ${state === "active" ? 13 : 12}px Inter,sans-serif;border:2px solid #fff;
      box-shadow:0 1px 5px rgba(0,0,0,.28);transition:all 140ms ease">${n}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function FitBounds({ stops }: { stops: MapStop[] }) {
  const map = useMap();
  useEffect(() => {
    if (stops.length === 0) return;
    if (stops.length === 1) {
      map.setView([stops[0].lat, stops[0].lon], 13);
      return;
    }
    map.fitBounds(
      L.latLngBounds(stops.map((s) => [s.lat, s.lon] as [number, number])),
      { padding: [42, 42], maxZoom: 13 },
    );
  }, [stops, map]);
  return null;
}

/**
 * Screen 7. Only the selected day is drawn, as the spec requires -- showing
 * every day at once was explicitly called out as too dense. Hovering a stop in
 * the timeline enlarges its marker here, and clicking a marker selects that
 * stop in the timeline.
 *
 * The dashed route is deliberate: these are straight lines between points, not
 * road geometry, and the UI must not imply a verified navigable route.
 */
export default function TripMap({
  stops,
  activeStop,
  onSelectStop,
}: {
  stops: MapStop[];
  activeStop?: string | null;
  onSelectStop?: (placeId: string) => void;
}) {
  if (stops.length === 0) {
    return (
      <div className="flex h-full items-center justify-center rounded-[12px] border border-dashed border-[var(--color-line)] bg-[#fbfbf9] p-6">
        <p className="meta max-w-[26ch] text-center leading-relaxed">
          No stop on this day has confirmed coordinates, so there is nothing to place on a map.
        </p>
      </div>
    );
  }

  return (
    <MapContainer center={[stops[0].lat, stops[0].lon]} zoom={12} scrollWheelZoom={false}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitBounds stops={stops} />

      <Polyline
        positions={stops.map((s) => [s.lat, s.lon] as [number, number])}
        pathOptions={{ color: MUTED, weight: 2, opacity: 0.8, dashArray: "5 7" }}
      />

      {stops.map((s) => (
        <Marker
          key={s.placeId}
          position={[s.lat, s.lon]}
          icon={pin(s.order, activeStop === s.placeId ? "active" : "normal")}
          zIndexOffset={activeStop === s.placeId ? 1000 : 0}
          eventHandlers={{ click: () => onSelectStop?.(s.placeId) }}
        >
          <Popup>
            <strong style={{ fontSize: 13 }}>{s.name}</strong>
            <br />
            <span style={{ color: "#68716E", fontSize: 12 }}>Stop {s.order}</span>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
