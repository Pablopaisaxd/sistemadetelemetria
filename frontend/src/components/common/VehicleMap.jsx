import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { getStatus } from '../../utils/status.js';

const DEFAULT_CENTER = [6.2442, -75.5812];

function popupHtml(vehicle) {
  const { label, color } = getStatus(vehicle.status);
  return `<strong>${vehicle.id}</strong><br/><span style="color:${color};font-weight:600">${label}</span>`;
}

export default function VehicleMap({ vehicles }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef(new Map());
  const fittedRef = useRef(false);

  useEffect(() => {
    const map = L.map(containerRef.current).setView(DEFAULT_CENTER, 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
      fittedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const markers = markersRef.current;
    const ids = new Set();

    for (const v of vehicles) {
      if (typeof v.lat !== 'number' || typeof v.lng !== 'number') continue;
      ids.add(v.id);
      const { color } = getStatus(v.status);
      const style = { radius: 10, color: '#000', weight: 2, fillColor: color, fillOpacity: 0.9 };

      const existing = markers.get(v.id);
      if (existing) {
        existing.setLatLng([v.lat, v.lng]);
        existing.setStyle(style);
        existing.setPopupContent(popupHtml(v));
      } else {
        const marker = L.circleMarker([v.lat, v.lng], style).bindPopup(popupHtml(v)).addTo(map);
        markers.set(v.id, marker);
      }
    }

    for (const [id, marker] of markers) {
      if (!ids.has(id)) {
        marker.remove();
        markers.delete(id);
      }
    }

    if (!fittedRef.current && markers.size > 0) {
      const bounds = L.latLngBounds([...markers.values()].map((m) => m.getLatLng()));
      map.fitBounds(bounds, { padding: [40, 40] });
      fittedRef.current = true;
    }
  }, [vehicles]);

  return <div ref={containerRef} className="map" />;
}
