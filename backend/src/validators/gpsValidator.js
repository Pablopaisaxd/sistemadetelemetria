// YYYY-MM-DDTHH:mm[:ss[.fraction]] con zona horaria obligatoria (Z o ±HH:mm).
const ISO_8601 =
  /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.\d+)?)?(Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)$/;

function isValidIsoDate(value) {
  const match = ISO_8601.exec(value);
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  if (month < 1 || month > 12) return false;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day < 1 || day > daysInMonth) return false;
  return !Number.isNaN(Date.parse(value));
}

function validateNumberInRange(body, field, min, max, errors) {
  const value = body[field];
  if (value === undefined || value === null) {
    errors.push({ field, message: `El campo '${field}' es obligatorio` });
  } else if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.push({ field, message: `El campo '${field}' debe ser un número` });
  } else if (value < min || value > max) {
    errors.push({ field, message: `El campo '${field}' debe estar entre ${min} y ${max}` });
  }
}

export function validateGpsPayload(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return {
      errors: [{ field: 'body', message: 'El cuerpo de la petición debe ser un objeto JSON' }],
    };
  }

  const errors = [];

  const { vehicle_id: vehicleId, timestamp } = body;
  if (vehicleId === undefined || vehicleId === null) {
    errors.push({ field: 'vehicle_id', message: "El campo 'vehicle_id' es obligatorio" });
  } else if (typeof vehicleId !== 'string') {
    errors.push({ field: 'vehicle_id', message: "El campo 'vehicle_id' debe ser un texto" });
  } else if (vehicleId.trim() === '') {
    errors.push({ field: 'vehicle_id', message: "El campo 'vehicle_id' no puede estar vacío" });
  }

  validateNumberInRange(body, 'lat', -90, 90, errors);
  validateNumberInRange(body, 'lng', -180, 180, errors);

  if (timestamp === undefined || timestamp === null) {
    errors.push({ field: 'timestamp', message: "El campo 'timestamp' es obligatorio" });
  } else if (typeof timestamp !== 'string' || !isValidIsoDate(timestamp)) {
    errors.push({
      field: 'timestamp',
      message: "El campo 'timestamp' debe ser una fecha válida en formato ISO 8601 con zona horaria (ej: 2025-06-01T10:00:00Z)",
    });
  }

  if (errors.length > 0) return { errors };

  return {
    value: {
      vehicle_id: vehicleId.trim(),
      lat: body.lat,
      lng: body.lng,
      timestamp: Date.parse(timestamp),
    },
  };
}
