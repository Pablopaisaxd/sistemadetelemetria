export function timeAgo(date, now = Date.now()) {
  if (!date) return '—';
  const seconds = Math.max(0, Math.floor((now - new Date(date).getTime()) / 1000));

  if (seconds < 60) return `hace ${seconds} ${seconds === 1 ? 'segundo' : 'segundos'}`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `hace ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} ${hours === 1 ? 'hora' : 'horas'}`;
  const days = Math.floor(hours / 24);
  return `hace ${days} ${days === 1 ? 'día' : 'días'}`;
}

export function formatDateTime(date) {
  if (!date) return '—';
  return new Date(date).toLocaleString('es-CO', {
    dateStyle: 'short',
    timeStyle: 'medium',
  });
}
