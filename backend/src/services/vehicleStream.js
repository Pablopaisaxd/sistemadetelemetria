// Mantiene las conexiones SSE abiertas y les envía la lista de vehículos.
// Se envía cuando cambian los datos y también cada `refreshMs`, porque un vehículo
// puede pasar a "Sin señal" sin que llegue ningún dato nuevo.
export function createVehicleStream(vehicleService, { refreshMs }) {
  const clients = new Set();
  let timer = null;

  const send = (res, vehicles) => res.write(`data: ${JSON.stringify(vehicles)}\n\n`);

  function broadcast() {
    if (clients.size === 0) return;
    const vehicles = vehicleService.listVehicles();
    for (const res of clients) send(res, vehicles);
  }

  vehicleService.onChange(broadcast);

  return {
    addClient(res) {
      clients.add(res);
      send(res, vehicleService.listVehicles());
      if (!timer) {
        timer = setInterval(broadcast, refreshMs);
        timer.unref();
      }
    },

    removeClient(res) {
      clients.delete(res);
      if (clients.size === 0 && timer) {
        clearInterval(timer);
        timer = null;
      }
    },
  };
}
