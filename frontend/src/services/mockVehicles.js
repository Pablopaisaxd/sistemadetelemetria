const vehicles = [
  { id: 'VH-001', status: 'active', lat: 6.2442, lng: -75.5812 },
  { id: 'VH-002', status: 'active', lat: 6.2518, lng: -75.5636 },
  { id: 'VH-003', status: 'idle', lat: 6.2308, lng: -75.5906 },
  { id: 'VH-004', status: 'offline', lat: 6.2675, lng: -75.5689 },
  { id: 'VH-005', status: 'active', lat: 6.2101, lng: -75.5711 },
  { id: 'VH-006', status: 'idle', lat: 6.2589, lng: -75.6012 },
].map((v) => ({ ...v, lastTransmission: new Date().toISOString() }));

// Simula movimiento: los vehículos activos se desplazan y transmiten en cada consulta.
export function getMockVehicles() {
  const now = new Date().toISOString();
  for (const v of vehicles) {
    if (v.status === 'active') {
      v.lat += (Math.random() - 0.5) * 0.002;
      v.lng += (Math.random() - 0.5) * 0.002;
      v.lastTransmission = now;
    } else if (v.status === 'idle') {
      v.lastTransmission = now;
    }
  }
  return vehicles.map((v) => ({ ...v }));
}
