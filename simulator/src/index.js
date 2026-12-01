import { config, fleet } from './config.js';
import { invalidPayload, moveVehicle, nextDelayMs, validPayload } from './payloads.js';

const stats = { valid: 0, invalid: 0, rejected: 0, unexpected: 0, networkErrors: 0 };
const timers = new Set();

const time = () => new Date().toLocaleTimeString('es-CO');

async function postGps(payload) {
  const res = await fetch(`${config.apiUrl}/gps`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, body };
}

function buildRequest(vehicle) {
  if (Math.random() < config.errorRate) {
    const { name, payload } = invalidPayload(vehicle);
    return { payload, expectedStatus: 400, label: `inválido (${name})` };
  }
  return { payload: validPayload(vehicle), expectedStatus: 201, label: 'válido' };
}

async function sendOnce(vehicle) {
  if (vehicle.moving) moveVehicle(vehicle);
  const { payload, expectedStatus, label } = buildRequest(vehicle);
  stats[expectedStatus === 201 ? 'valid' : 'invalid'] += 1;

  try {
    const { status, body } = await postGps(payload);
    if (status !== expectedStatus) {
      stats.unexpected += 1;
      console.warn(`[${time()}] ${vehicle.vehicle_id} ${label}: se esperaba ${expectedStatus} y llegó ${status}`);
    } else if (status === 400) {
      stats.rejected += 1;
      console.log(`[${time()}] ${vehicle.vehicle_id} ${label} -> 400 ${body?.error ?? ''}`);
    } else {
      console.log(`[${time()}] ${vehicle.vehicle_id} ${label} -> ${status} (${payload.lat}, ${payload.lng})`);
    }
    return true;
  } catch (err) {
    stats.networkErrors += 1;
    console.error(`[${time()}] ${vehicle.vehicle_id} no se pudo conectar con ${config.apiUrl}: ${err.cause?.code ?? err.message}`);
    return false;
  }
}

function startVehicle(vehicle) {
  let sent = 0;

  const loop = async () => {
    const reachedApi = await sendOnce(vehicle);
    if (reachedApi) sent += 1;
    if (vehicle.sendLimit && sent >= vehicle.sendLimit) {
      console.log(`[${time()}] ${vehicle.vehicle_id} deja de transmitir (simula pérdida de señal)`);
      return;
    }
    const timer = setTimeout(() => {
      timers.delete(timer);
      loop();
    }, nextDelayMs());
    timers.add(timer);
  };

  loop();
}

function printSummary() {
  const total = stats.valid + stats.invalid;
  const rate = total ? ((stats.invalid / total) * 100).toFixed(1) : '0.0';
  console.log('\nResumen del simulador');
  console.log(`  Requests enviados: ${total}`);
  console.log(`  Válidos: ${stats.valid} · Inválidos: ${stats.invalid} (${rate}%)`);
  console.log(`  Inválidos rechazados con 400: ${stats.rejected}`);
  console.log(`  Respuestas inesperadas: ${stats.unexpected} · Errores de red: ${stats.networkErrors}`);
}

function stop() {
  for (const timer of timers) clearTimeout(timer);
  printSummary();
  process.exit(0);
}

process.on('SIGINT', stop);
process.on('SIGTERM', stop);

console.log(`Simulando ${fleet.length} vehículos contra ${config.apiUrl} (Ctrl+C para detener)`);
fleet.forEach(startVehicle);
