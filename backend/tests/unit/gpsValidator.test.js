import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateGpsPayload } from '../../src/validators/gpsValidator.js';

const valid = { vehicle_id: 'VH-001', lat: 4.711, lng: -74.0721, timestamp: '2025-06-01T10:00:00Z' };

const fieldsWithError = (body) => validateGpsPayload(body).errors?.map((e) => e.field) ?? [];

test('acepta un payload válido y normaliza los datos', () => {
  const { value, errors } = validateGpsPayload({ ...valid, vehicle_id: '  VH-001 ' });
  assert.equal(errors, undefined);
  assert.equal(value.vehicle_id, 'VH-001');
  assert.equal(value.timestamp, Date.parse('2025-06-01T10:00:00Z'));
});

test('reporta cada campo faltante', () => {
  assert.deepEqual(fieldsWithError({}), ['vehicle_id', 'lat', 'lng', 'timestamp']);
});

test('rechaza vehicle_id vacío o que no sea texto', () => {
  assert.deepEqual(fieldsWithError({ ...valid, vehicle_id: '   ' }), ['vehicle_id']);
  assert.deepEqual(fieldsWithError({ ...valid, vehicle_id: 123 }), ['vehicle_id']);
});

test('rechaza lat y lng fuera de rango', () => {
  assert.deepEqual(fieldsWithError({ ...valid, lat: 90.0001 }), ['lat']);
  assert.deepEqual(fieldsWithError({ ...valid, lat: -91 }), ['lat']);
  assert.deepEqual(fieldsWithError({ ...valid, lng: 180.5 }), ['lng']);
  assert.deepEqual(fieldsWithError({ ...valid, lat: 90, lng: -180 }), []);
});

test('rechaza coordenadas que no son número', () => {
  assert.deepEqual(fieldsWithError({ ...valid, lat: '4.7' }), ['lat']);
  assert.deepEqual(fieldsWithError({ ...valid, lng: Number.NaN }), ['lng']);
});

test('valida el formato ISO 8601 del timestamp', () => {
  for (const ok of ['2025-06-01T10:00:00Z', '2025-06-01T10:00:00.123Z', '2025-06-01T05:00:00-05:00', '2025-06-01T10:00Z']) {
    assert.deepEqual(fieldsWithError({ ...valid, timestamp: ok }), [], ok);
  }
  for (const bad of ['2025-06-01', '2025-06-01 10:00:00Z', '2025-06-01T10:00:00', '2025-02-30T10:00:00Z', '2025-13-01T10:00:00Z', 'mañana', 1717236000000]) {
    assert.deepEqual(fieldsWithError({ ...valid, timestamp: bad }), ['timestamp'], String(bad));
  }
});

test('rechaza un cuerpo que no es objeto', () => {
  assert.deepEqual(fieldsWithError(null), ['body']);
  assert.deepEqual(fieldsWithError([valid]), ['body']);
});
