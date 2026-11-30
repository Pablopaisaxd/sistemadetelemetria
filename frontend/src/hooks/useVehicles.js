import { useEffect, useState } from 'react';
import { fetchVehicles } from '../services/vehiclesApi.js';

export default function useVehicles(intervalMs = 5000) {
  const [vehicles, setVehicles] = useState([]);
  const [source, setSource] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let controller = new AbortController();

    async function load() {
      try {
        const result = await fetchVehicles(controller.signal);
        setVehicles(result.vehicles);
        setSource(result.source);
        setLastUpdate(Date.now());
      } catch (err) {
        if (err.name !== 'AbortError') console.error(err);
      } finally {
        setLoading(false);
      }
    }

    load();
    const id = setInterval(() => {
      controller.abort();
      controller = new AbortController();
      load();
    }, intervalMs);

    return () => {
      clearInterval(id);
      controller.abort();
    };
  }, [intervalMs]);

  return { vehicles, source, lastUpdate, loading };
}
