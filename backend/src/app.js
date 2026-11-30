import express from 'express';
import cors from 'cors';
import { createVehicleModel } from './models/vehicleModel.js';
import { createVehicleService } from './services/vehicleService.js';
import { createGpsController } from './controllers/gpsController.js';
import { createVehicleController } from './controllers/vehicleController.js';
import { createRoutes } from './routes/index.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';

export function createApp(db) {
  const vehicleService = createVehicleService(createVehicleModel(db));

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '10kb' }));

  app.use(
    createRoutes({
      gpsController: createGpsController(vehicleService),
      vehicleController: createVehicleController(vehicleService),
    })
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
