export const STATUS = {
  active: { label: 'En movimiento', color: '#16a34a', icon: '●' },
  idle: { label: 'Detenido', color: '#eab308', icon: '■' },
  offline: { label: 'Sin señal', color: '#dc2626', icon: '✕' },
};

const UNKNOWN = { label: 'Desconocido', color: '#000000', icon: '?' };

export function getStatus(status) {
  return STATUS[status] ?? UNKNOWN;
}
