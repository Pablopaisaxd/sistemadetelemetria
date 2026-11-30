import { getStatus } from '../../utils/status.js';

export default function StatusBadge({ status }) {
  const { label, color, icon } = getStatus(status);
  return (
    <span className="badge" style={{ '--badge-color': color }}>
      <span className="badge__icon">{icon}</span>
      {label}
    </span>
  );
}
