import useVehicles from '../hooks/useVehicles.js';
import useNow from '../hooks/useNow.js';
import VehicleTable from '../components/common/VehicleTable.jsx';
import VehicleMap from '../components/common/VehicleMap.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { STATUS } from '../utils/status.js';
import { timeAgo } from '../utils/time.js';

const POLL_INTERVAL_MS = 5000;

export default function Dashboard() {
  const { vehicles, source, transport, lastUpdate, loading } = useVehicles(POLL_INTERVAL_MS);
  const now = useNow(1000);

  const counts = Object.keys(STATUS).map((key) => ({
    key,
    total: vehicles.filter((v) => v.status === key).length,
  }));

  return (
    <main className="dashboard">
      <section className="toolbar">
        <div className="toolbar__update">
          <span className="pulse" />
          {lastUpdate ? `Última actualización: ${timeAgo(lastUpdate, now)}` : 'Cargando...'}
          <span className="transport">
            {transport === 'sse' ? 'Tiempo real (SSE)' : `Polling cada ${POLL_INTERVAL_MS / 1000} s`}
          </span>
        </div>
        {source === 'mock' && (
          <div className="toolbar__mock">API no disponible · mostrando datos de prueba</div>
        )}
        <div className="toolbar__counts">
          {counts.map(({ key, total }) => (
            <span key={key} className="count">
              <StatusBadge status={key} /> <strong>{total}</strong>
            </span>
          ))}
        </div>
      </section>

      <section className="grid">
        <div className="card">
          <h2>Vehículos ({vehicles.length})</h2>
          {loading ? <p className="empty">Cargando vehículos...</p> : <VehicleTable vehicles={vehicles} now={now} />}
        </div>
        <div className="card card--map">
          <h2>Mapa de ubicaciones</h2>
          <VehicleMap vehicles={vehicles} />
        </div>
      </section>
    </main>
  );
}
