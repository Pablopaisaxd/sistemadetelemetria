import { useEffect, useState } from 'react';
import { fetchVehicles, openVehicleStream } from '../services/vehiclesApi.js';

// Usa SSE para recibir los cambios al instante. Si el stream falla, pasa a polling
// cada `pollIntervalMs`, y vuelve a SSE cuando la API se recupera.
export default function useVehicles(pollIntervalMs = 5000) {
  const [transport, setTransport] = useState('sse');
  const [vehicles, setVehicles] = useState([]);
  const [source, setSource] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [loading, setLoading] = useState(true);

  function applyUpdate(nextVehicles, nextSource) {
    setVehicles(nextVehicles);
    setSource(nextSource);
    setLastUpdate(Date.now());
    setLoading(false);
  }

  useEffect(() => {
    if (transport !== 'sse') return undefined;

    const stream = openVehicleStream({
      onVehicles: (data) => applyUpdate(data, 'api'),
      onError: () => {
        stream.close();
        setTransport('polling');
      },
    });

    return () => stream.close();
  }, [transport]);

  useEffect(() => {
    if (transport !== 'polling') return undefined;

    let controller = new AbortController();
    let apiWasDown = false;

    async function poll() {
      try {
        const result = await fetchVehicles(controller.signal);
        applyUpdate(result.vehicles, result.source);
        if (result.source === 'mock') apiWasDown = true;
        else if (apiWasDown) setTransport('sse');
      } catch (err) {
        if (err.name !== 'AbortError') console.error(err);
      }
    }

    poll();
    const id = setInterval(() => {
      controller.abort();
      controller = new AbortController();
      poll();
    }, pollIntervalMs);

    return () => {
      clearInterval(id);
      controller.abort();
    };
  }, [transport, pollIntervalMs]);

  return { vehicles, source, transport, lastUpdate, loading };
}
