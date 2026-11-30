import { config } from './config.js';

const randomBetween = (min, max) => min + Math.random() * (max - min);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const round6 = (value) => Number(value.toFixed(6));

export function moveVehicle(vehicle) {
  const { bounds, maxStep } = config;
  vehicle.lat = clamp(vehicle.lat + randomBetween(-maxStep, maxStep), bounds.minLat, bounds.maxLat);
  vehicle.lng = clamp(vehicle.lng + randomBetween(-maxStep, maxStep), bounds.minLng, bounds.maxLng);
}

export function validPayload(vehicle) {
  return {
    vehicle_id: vehicle.vehicle_id,
    lat: round6(vehicle.lat),
    lng: round6(vehicle.lng),
    timestamp: new Date().toISOString(),
  };
}

const withoutField = (payload, field) => {
  const copy = { ...payload };
  delete copy[field];
  return copy;
};

// Cada corrupción produce un payload que la API debe rechazar con 400.
const corruptions = [
  { name: 'sin vehicle_id', apply: (p) => withoutField(p, 'vehicle_id') },
  { name: 'vehicle_id vacío', apply: (p) => ({ ...p, vehicle_id: '' }) },
  { name: 'sin lat', apply: (p) => withoutField(p, 'lat') },
  { name: 'sin timestamp', apply: (p) => withoutField(p, 'timestamp') },
  { name: 'lat fuera de rango', apply: (p) => ({ ...p, lat: 95.5 }) },
  { name: 'lng fuera de rango', apply: (p) => ({ ...p, lng: -200 }) },
  { name: 'lat como texto', apply: (p) => ({ ...p, lat: String(p.lat) }) },
  { name: 'timestamp inválido', apply: (p) => ({ ...p, timestamp: '2025-13-45 25:00' }) },
];

export function invalidPayload(vehicle) {
  const corruption = corruptions[Math.floor(Math.random() * corruptions.length)];
  return { name: corruption.name, payload: corruption.apply(validPayload(vehicle)) };
}

export function nextDelayMs() {
  return Math.round(randomBetween(config.minIntervalMs, config.maxIntervalMs));
}
