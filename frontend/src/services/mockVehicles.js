const vehicles = [
  { vehicle_id: 'VH-001', status: 'En movimiento', last_lat: 6.2442, last_lng: -75.5812 },
  { vehicle_id: 'VH-002', status: 'En movimiento', last_lat: 6.2518, last_lng: -75.5636 },
  { vehicle_id: 'VH-003', status: 'Detenido', last_lat: 6.2308, last_lng: -75.5906 },
  { vehicle_id: 'VH-004', status: 'Sin señal', last_lat: 6.2675, last_lng: -75.5689 },
  { vehicle_id: 'VH-005', status: 'En movimiento', last_lat: 6.2101, last_lng: -75.5711 },
  { vehicle_id: 'VH-006', status: 'Detenido', last_lat: 6.2589, last_lng: -75.6012 },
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
