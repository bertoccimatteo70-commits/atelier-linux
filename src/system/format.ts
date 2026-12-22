const timeFmt = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit' });
const dateShortFmt = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
const dateTimeFmt = new Intl.DateTimeFormat('it-IT', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatTime(d: Date = new Date()): string {
  return timeFmt.format(d);
}

export function formatDateShort(d: Date = new Date()): string {
  return dateShortFmt.format(d).replace(/\./g, '');
}

export function formatDateTime(ts: number | Date): string {
  return dateTimeFmt.format(ts instanceof Date ? ts : new Date(ts)).replace(/\./g, '');
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const kb = n / 1024;
  if (kb < 1024) return `${kb.toLocaleString('it-IT', { maximumFractionDigits: 1 })} kB`;
  return `${(kb / 1024).toLocaleString('it-IT', { maximumFractionDigits: 1 })} MB`;
}

export function formatUptime(sec: number): string {
  if (sec < 60) return `${sec} s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m} min ${sec % 60} s`;
  const h = Math.floor(m / 60);
  return `${h} h ${m % 60} min`;
}
