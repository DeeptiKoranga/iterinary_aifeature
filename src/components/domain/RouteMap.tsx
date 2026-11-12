import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { ItineraryDay } from "../../types/itinerary";

interface RouteMapProps {
  day: ItineraryDay;
  /** Where the day starts and ends. */
  home?: { lat: number; lon: number } | null;
}

/**
 * The day's route on a real map.
 *
 * Tiles come from OpenStreetMap, which needs no key. Attribution is not
 * optional: OSM requires it, and Geoapify's free tier requires a follow-link
 * for the place and routing data behind these stops.
 */
export function RouteMap({ day, home }: RouteMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!container.current || map.current) return;

    const instance = L.map(container.current, {
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Places and routing by <a href="https://www.geoapify.com/">Geoapify</a>',
    }).addTo(instance);

    map.current = instance;

    return () => {
      instance.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!instance) return;

    instance.eachLayer((layer) => {
      if (!(layer instanceof L.TileLayer)) instance.removeLayer(layer);
    });

    const stops = day.items
      .filter((i) => i.place)
      .map((i) => ({ lat: i.place!.lat, lon: i.place!.lon, name: i.title, time: i.start }));

    const points: [number, number][] = [
      ...(home ? [[home.lat, home.lon] as [number, number]] : []),
      ...stops.map((s) => [s.lat, s.lon] as [number, number]),
    ];

    if (points.length === 0) {
      instance.setView([20.59, 78.96], 4);
      return;
    }

    if (home) {
      L.circleMarker([home.lat, home.lon], {
        radius: 7,
        color: "#214b39",
        fillColor: "#fffdfa",
        fillOpacity: 1,
        weight: 3,
      })
        .bindTooltip("Where you're staying")
        .addTo(instance);
    }

    stops.forEach((stop, i) => {
      L.marker([stop.lat, stop.lon], {
        icon: L.divIcon({
          className: "",
          html: `<span style="display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:999px;background:#214b39;color:#fffdfa;font:600 12px/1 'DM Sans',sans-serif;box-shadow:0 2px 6px rgba(24,48,39,.3)">${i + 1}</span>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
      })
        .bindTooltip(`${stop.time} · ${stop.name}`)
        .addTo(instance);
    });

    if (points.length > 1) {
      L.polyline(points, { color: "#376b52", weight: 3, opacity: 0.85 }).addTo(instance);
    }

    instance.fitBounds(L.latLngBounds(points).pad(0.25), { maxZoom: 15 });
  }, [day, home]);

  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-line">
      <div ref={container} className="h-[260px] w-full sm:h-[320px]" />
    </div>
  );
}
