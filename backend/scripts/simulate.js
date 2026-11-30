// Envía coordenadas a POST /gps cada 5 segundos para ver la API y el frontend en acción.
// VH-001 y VH-002 se mueven, VH-003 está quieto y VH-004 deja de transmitir al primer envío.
const API_URL = process.env.API_URL || 'http://localhost:3000';
const INTERVAL_MS = 5000;

const fleet = [
  { vehicle_id: 'VH-001', lat: 6.2442, lng: -75.5812, moving: true },
  { vehicle_id: 'VH-002', lat: 6.2518, lng: -75.5636, moving: true },
  { vehicle_id: 'VH-003', lat: 6.2308, lng: -75.5906, moving: false },
  { vehicle_id: 'VH-004', lat: 6.2675, lng: -75.5689, moving: false, silentAfterFirst: true },
];

let tick = 0;

async function send(vehicle) {
  const res = await fetch(`${API_URL}/gps`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      vehicle_id: vehicle.vehicle_id,
      lat: Number(vehicle.lat.toFixed(6)),
      lng: Number(vehicle.lng.toFixed(6)),
      timestamp: new Date().toISOString(),
    }),
  });
  if (!res.ok) console.error(vehicle.vehicle_id, res.status, await res.text());
}

async function step() {
  for (const v of fleet) {
    if (v.silentAfterFirst && tick > 0) continue;
    if (v.moving) {
      v.lat += (Math.random() - 0.5) * 0.002;
      v.lng += (Math.random() - 0.5) * 0.002;
    }
    await send(v);
  }
  tick += 1;
  console.log(`[${new Date().toLocaleTimeString()}] envío #${tick} completado`);
}

console.log(`Simulando flota contra ${API_URL} (Ctrl+C para detener)`);
step().catch((err) => {
  console.error(`No se pudo conectar con la API: ${err.message}`);
  process.exit(1);
});
setInterval(() => step().catch((err) => console.error(err.message)), INTERVAL_MS);
