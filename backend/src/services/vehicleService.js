import { EventEmitter } from 'node:events';
import { config } from '../config/index.js';

export const VEHICLE_STATUS = {
  MOVING: 'En movimiento',
  STOPPED: 'Detenido',
  OFFLINE: 'Sin señal',
};

// Redondeo a 6 decimales (~11 cm) para que el ruido de punto flotante no cuente como movimiento.
function samePosition(a, b) {
  return a.toFixed(6) === b.toFixed(6);
}

export function computeStatus(vehicle, now = Date.now()) {
  const { movingWindowMs, offlineAfterMs } = config.status;
  if (now - vehicle.last_seen > offlineAfterMs) return VEHICLE_STATUS.OFFLINE;
  if (now - vehicle.last_moved_at <= movingWindowMs) return VEHICLE_STATUS.MOVING;
  return VEHICLE_STATUS.STOPPED;
}

function toDto(vehicle, now) {
  return {
    vehicle_id: vehicle.vehicle_id,
    last_lat: vehicle.last_lat,
    last_lng: vehicle.last_lng,
    last_seen: new Date(vehicle.last_seen).toISOString(),
    status: computeStatus(vehicle, now),
  };
}

export function createVehicleService(model) {
  const recordPoint = model.transaction((point) => {
    const vehicle = model.findById(point.vehicle_id);

    if (!vehicle) {
      model.insertVehicle(point);
    } else if (point.timestamp >= vehicle.last_seen) {
      const moved =
        !samePosition(point.lat, vehicle.last_lat) || !samePosition(point.lng, vehicle.last_lng);
      if (moved) model.updatePosition(point);
      else model.updateLastSeen(point);
    }
    // Un punto con timestamp anterior al último conocido solo se guarda en el historial.

    return model.insertPoint({ ...point, received_at: Date.now() });
  });

  const events = new EventEmitter();

  return {
    recordPoint(point) {
      const id = recordPoint(point);
      events.emit('change');
      return {
        id: Number(id),
        vehicle_id: point.vehicle_id,
        lat: point.lat,
        lng: point.lng,
        timestamp: new Date(point.timestamp).toISOString(),
      };
    },

    listVehicles(now = Date.now()) {
      return model.findAll().map((v) => toDto(v, now));
    },

    getVehicle(id, now = Date.now()) {
      const vehicle = model.findById(id);
      return vehicle ? toDto(vehicle, now) : null;
    },

    deleteVehicle(id) {
      const deleted = model.deleteById(id);
      if (deleted) events.emit('change');
      return deleted;
    },

    onChange(listener) {
      events.on('change', listener);
      return () => events.off('change', listener);
    },
  };
}
