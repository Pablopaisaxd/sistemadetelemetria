import StatusBadge from './StatusBadge.jsx';
import { formatDateTime, timeAgo } from '../../utils/time.js';

export default function VehicleTable({ vehicles, now }) {
  if (vehicles.length === 0) {
    return <p className="empty">No hay vehículos para mostrar.</p>;
  }

  return (
    <table className="table">
      <thead>
        <tr>
          <th>ID</th>
          <th>Estado</th>
          <th>Última transmisión</th>
        </tr>
      </thead>
      <tbody>
        {vehicles.map((v) => (
          <tr key={v.id}>
            <td className="table__id">{v.id}</td>
            <td>
              <StatusBadge status={v.status} />
            </td>
            <td>
              <div>{formatDateTime(v.lastTransmission)}</div>
              <small className="muted">{timeAgo(v.lastTransmission, now)}</small>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
