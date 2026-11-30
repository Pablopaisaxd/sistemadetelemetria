export const STATUS = {
  'En movimiento': { color: '#16a34a', icon: '●' },
  Detenido: { color: '#eab308', icon: '■' },
  'Sin señal': { color: '#dc2626', icon: '✕' },
};

const UNKNOWN = { color: '#000000', icon: '?' };

export function getStatus(status) {
  return { label: status ?? 'Desconocido', ...(STATUS[status] ?? UNKNOWN) };
}
