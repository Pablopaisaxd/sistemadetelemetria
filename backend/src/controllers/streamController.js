export function createStreamController(vehicleStream) {
  return {
    subscribe(req, res) {
      res.status(200).set({
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      res.flushHeaders();
      res.write('retry: 3000\n\n');

      vehicleStream.addClient(res);
      req.on('close', () => vehicleStream.removeClient(res));
    },
  };
}
