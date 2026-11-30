import { Router } from 'express';

export function createRoutes({ gpsController, vehicleController }) {
  const router = Router();

  router.post('/gps', gpsController.create);

  router.get('/vehicles', vehicleController.list);
  router.get('/vehicles/:id', vehicleController.getById);
  router.delete('/vehicles/:id', vehicleController.remove);

  return router;
}
