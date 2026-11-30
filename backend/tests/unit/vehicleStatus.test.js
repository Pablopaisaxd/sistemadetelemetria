import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeStatus, VEHICLE_STATUS } from '../../src/services/vehicleService.js';

const now = Date.parse('2025-06-01T10:10:00Z');
const secondsAgo = (s) => now - s * 1000;

test('En movimiento: la posición cambió en los últimos 60 segundos', () => {
  const v = { last_seen: secondsAgo(5), last_moved_at: secondsAgo(60) };
  assert.equal(computeStatus(v, now), VEHICLE_STATUS.MOVING);
});

test('Detenido: misma posición por más de 1 minuto', () => {
  const v = { last_seen: secondsAgo(5), last_moved_at: secondsAgo(61) };
  assert.equal(computeStatus(v, now), VEHICLE_STATUS.STOPPED);
});

test('Detenido: sin datos entre 1 y 2 minutos', () => {
  const v = { last_seen: secondsAgo(90), last_moved_at: secondsAgo(90) };
  assert.equal(computeStatus(v, now), VEHICLE_STATUS.STOPPED);
});

test('Sin señal: no se reciben datos hace más de 2 minutos', () => {
  assert.equal(computeStatus({ last_seen: secondsAgo(120), last_moved_at: secondsAgo(120) }, now), VEHICLE_STATUS.STOPPED);
  assert.equal(computeStatus({ last_seen: secondsAgo(121), last_moved_at: secondsAgo(121) }, now), VEHICLE_STATUS.OFFLINE);
});
