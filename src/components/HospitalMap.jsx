import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function HospitalMap({ origin, hospitals = [] }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || !origin) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(containerRef.current).setView(
      [origin.latitude, origin.longitude],
      13
    );
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const bounds = L.latLngBounds([[origin.latitude, origin.longitude]]);

    // Patient marker
    L.circleMarker([origin.latitude, origin.longitude], {
      radius: 9,
      fillColor: '#2563eb',
      color: '#ffffff',
      weight: 3,
      opacity: 1,
      fillOpacity: 1,
    })
      .addTo(map)
      .bindPopup(`<strong>Your Location</strong><br/>${escapeHtml(origin.label)}`);

    // Real hospital markers
    for (const h of hospitals) {
      bounds.extend([h.latitude, h.longitude]);
      L.circleMarker([h.latitude, h.longitude], {
        radius: 8,
        fillColor: '#dc2626',
        color: '#ffffff',
        weight: 2.5,
        opacity: 1,
        fillOpacity: 0.95,
      })
        .addTo(map)
        .bindPopup(
          `<div style="min-width:180px">
            <strong>${escapeHtml(h.name)}</strong><br/>
            <span>${escapeHtml(h.address)}</span><br/>
            <span><strong>${h.distanceKm} km</strong> away</span><br/>
            <a href="${escapeHtml(h.directionsUri)}" target="_blank" rel="noopener noreferrer" style="color:#1d4ed8;font-weight:600">Google Maps Directions &rarr;</a>
          </div>`
        );
    }

    if (hospitals.length > 0) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [origin, hospitals]);

  return (
    <div
      ref={containerRef}
      aria-label="Map of your location and nearby hospitals"
      className="z-10 h-96 w-full overflow-hidden rounded-2xl border bg-muted shadow-soft"
    />
  );
}
