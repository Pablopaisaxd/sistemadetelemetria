import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../../src/config/database.js';
import { createApp } from '../../src/app.js';

let server;
let db;
let baseUrl;

before(async () => {
  db = openDatabase(':memory:');
  server = createApp(db).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
  db.close();
});

beforeEach(() => {
  db.exec('DELETE FROM gps_points; DELETE FROM vehicles;');
});

const isoSecondsAgo = (s) => new Date(Date.now() - s * 1000).toISOString();

async function request(method, path, body) {
  const res = await fetch(baseUrl + path, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const postGps = (body) => request('POST', '/gps', body);

test('POST /gps con payload válido responde 201', async () => {
  const res = await postGps({ vehicle_id: 'VH-001', lat: 4.711, lng: -74.0721, timestamp: '2025-06-01T10:00:00Z' });
  assert.equal(res.status, 201);
  assert.equal(res.body.message, 'Coordenada almacenada');
  assert.equal(res.body.data.vehicle_id, 'VH-001');
});

test('POST /gps con campo faltante responde 400 indicando el campo', async () => {
  const res = await postGps({ vehicle_id: 'VH-001', lat: 4.711, timestamp: '2025-06-01T10:00:00Z' });
  assert.equal(res.status, 400);
  assert.match(res.body.error, /'lng' es obligatorio/);
  assert.deepEqual(res.body.details.map((d) => d.field), ['lng']);
});

test('POST /gps con lat fuera de rango responde 400', async () => {
  const res = await postGps({ vehicle_id: 'VH-001', lat: 95, lng: -74, timestamp: '2025-06-01T10:00:00Z' });
  assert.equal(res.status, 400);
  assert.match(res.body.error, /'lat' debe estar entre -90 y 90/);
});

test('POST /gps con JSON mal formado responde 400', async () => {
  const res = await postGps('{"vehicle_id": ');
  assert.equal(res.status, 400);
});

test('POST /gps sin cuerpo responde 400', async () => {
  const res = await request('POST', '/gps');
  assert.equal(res.status, 400);
});

test('GET /vehicles sin datos responde 200 con []', async () => {
  const res = await request('GET', '/vehicles');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, []);
});

test('GET /vehicles devuelve la última posición y el estado de cada vehículo', async () => {
  // VH-001: cambia de posición hace 10 s -> En movimiento
  await postGps({ vehicle_id: 'VH-001', lat: 4.711, lng: -74.07, timestamp: isoSecondsAgo(20) });
  await postGps({ vehicle_id: 'VH-001', lat: 4.712, lng: -74.07, timestamp: isoSecondsAgo(10) });
  // VH-002: misma posición desde hace 90 s, sigue transmitiendo -> Detenido
  await postGps({ vehicle_id: 'VH-002', lat: 4.6, lng: -74.1, timestamp: isoSecondsAgo(90) });
  await postGps({ vehicle_id: 'VH-002', lat: 4.6, lng: -74.1, timestamp: isoSecondsAgo(5) });
  // VH-003: último dato hace 3 minutos -> Sin señal
  await postGps({ vehicle_id: 'VH-003', lat: 4.5, lng: -74.2, timestamp: isoSecondsAgo(180) });

  const res = await request('GET', '/vehicles');
  assert.equal(res.status, 200);
  const byId = Object.fromEntries(res.body.map((v) => [v.vehicle_id, v]));

  assert.equal(byId['VH-001'].status, 'En movimiento');
  assert.equal(byId['VH-001'].last_lat, 4.712);
  assert.equal(byId['VH-002'].status, 'Detenido');
  assert.equal(byId['VH-003'].status, 'Sin señal');
  assert.deepEqual(Object.keys(byId['VH-001']).sort(), ['last_lat', 'last_lng', 'last_seen', 'status', 'vehicle_id']);
});

test('un punto con timestamp anterior no reemplaza la última posición', async () => {
  await postGps({ vehicle_id: 'VH-001', lat: 4.712, lng: -74.07, timestamp: isoSecondsAgo(5) });
  await postGps({ vehicle_id: 'VH-001', lat: 1, lng: 1, timestamp: isoSecondsAgo(30) });

  const res = await request('GET', '/vehicles/VH-001');
  assert.equal(res.body.last_lat, 4.712);
});

test('GET /vehicles/:id existente responde 200 e inexistente responde 404', async () => {
  await postGps({ vehicle_id: 'VH-001', lat: 4.711, lng: -74.07, timestamp: isoSecondsAgo(1) });

  const found = await request('GET', '/vehicles/VH-001');
  assert.equal(found.status, 200);
  assert.equal(found.body.vehicle_id, 'VH-001');

  const missing = await request('GET', '/vehicles/NO-EXISTE');
  assert.equal(missing.status, 404);
  assert.match(missing.body.error, /Vehículo no encontrado/);
});

test('DELETE /vehicles/:id elimina el vehículo y su historial', async () => {
  await postGps({ vehicle_id: 'VH-001', lat: 4.711, lng: -74.07, timestamp: isoSecondsAgo(1) });

  const del = await request('DELETE', '/vehicles/VH-001');
  assert.equal(del.status, 204);
  assert.equal((await request('GET', '/vehicles/VH-001')).status, 404);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM gps_points').get().n, 0);

  const again = await request('DELETE', '/vehicles/VH-001');
  assert.equal(again.status, 404);
});
