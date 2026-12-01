import { Router } from 'express';

export function createRoutes({ gpsController, vehicleController, streamController }) {
  const router = Router();

  router.post('/gps', gpsController.create);

  router.get('/vehicles', vehicleController.list);
  // Debe ir antes de /vehicles/:id para que "stream" no se interprete como un ID.
  router.get('/vehicles/stream', streamController.subscribe);
  router.get('/vehicles/:id', vehicleController.getById);
  router.delete('/vehicles/:id', vehicleController.remove);

  return router;
}
