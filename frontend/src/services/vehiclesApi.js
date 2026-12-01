import { getMockVehicles } from './mockVehicles.js';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

// Devuelve { vehicles, source } donde source es 'api' o 'mock'.
// Si la API no responde se usan datos de prueba para que la app siga funcionando.
export async function fetchVehicles(signal) {
  try {
    const res = await fetch(`${API_URL}/vehicles`, { signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { vehicles: await res.json(), source: 'api' };
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    return { vehicles: getMockVehicles(), source: 'mock' };
  }
}

export function openVehicleStream({ onVehicles, onError }) {
  const stream = new EventSource(`${API_URL}/vehicles/stream`);
  stream.onmessage = (event) => onVehicles(JSON.parse(event.data));
  stream.onerror = onError;
  return stream;
}
