import { validateGpsPayload } from '../validators/gpsValidator.js';

export function createGpsController(vehicleService) {
  return {
    create(req, res) {
      const { value, errors } = validateGpsPayload(req.body);
      if (errors) {
        return res.status(400).json({
          error: errors.map((e) => e.message).join('. '),
          details: errors,
        });
      }

      const point = vehicleService.recordPoint(value);
      return res.status(201).json({ message: 'Coordenada almacenada', data: point });
    },
  };
}
