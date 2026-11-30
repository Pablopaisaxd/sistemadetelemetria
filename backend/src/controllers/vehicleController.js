const notFound = (res, id) =>
  res.status(404).json({ error: `Vehículo no encontrado: ${id}` });

export function createVehicleController(vehicleService) {
  return {
    list(req, res) {
      res.status(200).json(vehicleService.listVehicles());
    },

    getById(req, res) {
      const vehicle = vehicleService.getVehicle(req.params.id);
      if (!vehicle) return notFound(res, req.params.id);
      return res.status(200).json(vehicle);
    },

    remove(req, res) {
      const deleted = vehicleService.deleteVehicle(req.params.id);
      if (!deleted) return notFound(res, req.params.id);
      return res.status(204).end();
    },
  };
}
