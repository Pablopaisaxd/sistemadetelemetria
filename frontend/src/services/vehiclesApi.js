import { getMockVehicles } from './mockVehicles.js';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

// Devuelve { vehicles, source } donde source es 'api' o 'mock'.
// Si la API no responde se usan datos de prueba para que la app siga funcionando.
export async function fetchVehicles(signal) {
  try {
    const res = await fetch(`${API_URL}/vehicles`, { signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return { vehicles: Array.isArray(data) ? data : data.vehicles ?? [], source: 'api' };
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    return { vehicles: getMockVehicles(), source: 'mock' };
  }
}
