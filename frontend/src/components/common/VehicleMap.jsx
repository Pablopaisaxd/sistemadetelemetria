import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { getStatus } from '../../utils/status.js';

const DEFAULT_CENTER = [4.6766, -74.0721];

// Se construye con nodos DOM (no HTML en texto) porque vehicle_id viene de una fuente externa.
function popupContent(vehicle) {
  const { label, color } = getStatus(vehicle.status);
  const root = document.createElement('div');
  const id = document.createElement('strong');
  id.textContent = vehicle.vehicle_id;
  const status = document.createElement('span');
  status.textContent = label;
  status.style.color = color;
  status.style.fontWeight = '600';
  root.append(id, document.createElement('br'), status);
  return root;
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
      if (typeof v.last_lat !== 'number' || typeof v.last_lng !== 'number') continue;
      ids.add(v.vehicle_id);
      const position = [v.last_lat, v.last_lng];
      const { color } = getStatus(v.status);
      const style = { radius: 10, color: '#000', weight: 2, fillColor: color, fillOpacity: 0.9 };

      const existing = markers.get(v.vehicle_id);
      if (existing) {
        existing.setLatLng(position);
        existing.setStyle(style);
        existing.setPopupContent(popupContent(v));
      } else {
        const marker = L.circleMarker(position, style).bindPopup(popupContent(v)).addTo(map);
        markers.set(v.vehicle_id, marker);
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
