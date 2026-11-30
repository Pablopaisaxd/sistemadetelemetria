export const config = {
  apiUrl: process.env.API_URL || 'http://localhost:3000',
  minIntervalMs: 3000,
  maxIntervalMs: 5000,
  errorRate: 0.1,
  // Zona de Bogotá sugerida en el enunciado.
  bounds: { minLat: 4.6, maxLat: 4.75, minLng: -74.2, maxLng: -73.95 },
  maxStep: 0.0015,
};

// moving: cambia de posición en cada envío.
// sendLimit: deja de transmitir después de N envíos (para ver "Sin señal").
export const fleet = [
  { vehicle_id: 'VH-001', lat: 4.711, lng: -74.0721, moving: true },
  { vehicle_id: 'VH-002', lat: 4.6533, lng: -74.0836, moving: true },
  { vehicle_id: 'VH-003', lat: 4.6975, lng: -74.1405, moving: true },
  { vehicle_id: 'VH-004', lat: 4.6486, lng: -74.1007, moving: false },
  { vehicle_id: 'VH-005', lat: 4.7302, lng: -74.0262, moving: true, sendLimit: 6 },
];
