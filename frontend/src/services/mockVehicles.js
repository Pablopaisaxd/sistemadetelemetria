const vehicles = [
  { vehicle_id: 'VH-001', status: 'En movimiento', last_lat: 4.711, last_lng: -74.0721 },
  { vehicle_id: 'VH-002', status: 'En movimiento', last_lat: 4.6533, last_lng: -74.0836 },
  { vehicle_id: 'VH-003', status: 'Detenido', last_lat: 4.6486, last_lng: -74.1007 },
  { vehicle_id: 'VH-004', status: 'Sin señal', last_lat: 4.7302, last_lng: -74.0262 },
  { vehicle_id: 'VH-005', status: 'En movimiento', last_lat: 4.6975, last_lng: -74.1405 },
].map((v) => ({ ...v, last_seen: new Date().toISOString() }));

// Simula movimiento: los vehículos activos se desplazan y transmiten en cada consulta.
export function getMockVehicles() {
  const now = new Date().toISOString();
  for (const v of vehicles) {
    if (v.status === 'En movimiento') {
      v.last_lat += (Math.random() - 0.5) * 0.002;
      v.last_lng += (Math.random() - 0.5) * 0.002;
      v.last_seen = now;
    } else if (v.status === 'Detenido') {
      v.last_seen = now;
    }
  }
  return vehicles.map((v) => ({ ...v }));
}
