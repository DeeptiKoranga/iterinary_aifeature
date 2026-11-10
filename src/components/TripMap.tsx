"use client";

import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import { useEffect } from "react";

export type MapStop = {
  name: string;
  lat: number;
  lon: number;
  order: number;
  day: number;
};

const DAY_COLORS = ["#176B63", "#A86919", "#247A56", "#7A3E8F", "#B33F3F", "#2C5CA8"];

function numberedIcon(n: number, color: string) {
  return L.divIcon({
    className: "",
    html: `<div style="background:${color};color:#fff;width:26px;height:26px;border-radius:50%;
      display:flex;align-items:center;justify-content:center;font:600 12px Inter,sans-serif;
      border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.3)">${n}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

function FitBounds({ stops }: { stops: MapStop[] }) {
  const map = useMap();
  useEffect(() => {
    if (stops.length === 0) return;
    const bounds = L.latLngBounds(stops.map((s) => [s.lat, s.lon] as [number, number]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
  }, [stops, map]);
  return null;
}

export default function TripMap({ stops }: { stops: MapStop[] }) {
  if (stops.length === 0) {
    return (
      <div className="flex h-full items-center justify-center rounded-[12px] border border-[var(--color-line)] bg-[#fbfbf9] p-6 text-center">
        <p className="meta max-w-[220px]">
          No stop in this plan has confirmed coordinates, so there is nothing to place on
          the map yet.
        </p>
      </div>
    );
  }

  const byDay = new Map<number, MapStop[]>();
  for (const s of stops) {
    if (!byDay.has(s.day)) byDay.set(s.day, []);
    byDay.get(s.day)!.push(s);
  }

  return (
    <MapContainer center={[stops[0].lat, stops[0].lon]} zoom={11} scrollWheelZoom={false}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitBounds stops={stops} />
      {[...byDay.entries()].map(([day, ds]) => {
        const color = DAY_COLORS[(day - 1) % DAY_COLORS.length];
        return (
          <div key={day}>
            <Polyline
              positions={ds.map((s) => [s.lat, s.lon] as [number, number])}
              pathOptions={{ color, weight: 3, opacity: 0.6, dashArray: "6 6" }}
            />
            {ds.map((s) => (
              <Marker
                key={`${day}-${s.order}-${s.name}`}
                position={[s.lat, s.lon]}
                icon={numberedIcon(s.order, color)}
              >
                <Popup>
                  <strong>{s.name}</strong>
                  <br />
                  <span style={{ color: "#68716E", fontSize: 12 }}>
                    Day {day}, stop {s.order}
                  </span>
                </Popup>
              </Marker>
            ))}
          </div>
        );
      })}
    </MapContainer>
  );
}
