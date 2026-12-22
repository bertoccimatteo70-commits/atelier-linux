import { getSettings } from '../kernel/settings';
import type { Locale, Settings } from '../kernel/types';

interface FormatCache {
  key: string;
  time: Intl.DateTimeFormat;
  date: Intl.DateTimeFormat;
  dateTime: Intl.DateTimeFormat;
}

let cache: FormatCache | null = null;

function buildCache(s: Settings): FormatCache {
  const key = JSON.stringify([s.locale, s.clock24h, s.showSeconds, s.dateFormat]);
  if (cache && cache.key === key) return cache;
  const locale = s.locale;
  const time: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
    hour12: !s.clock24h,
  };
  if (s.showSeconds) time.second = '2-digit';
  const dateOptions: Intl.DateTimeFormatOptions =
    s.dateFormat === 'lungo'
      ? { day: 'numeric', month: 'long', year: 'numeric' }
      : { weekday: 'short', day: 'numeric', month: 'short' };
  const dateTime: Intl.DateTimeFormatOptions = {
    ...dateOptions,
    ...time,
  };
  try {
    cache = {
      key,
      time: new Intl.DateTimeFormat(locale, time),
      date: new Intl.DateTimeFormat(locale, dateOptions),
      dateTime: new Intl.DateTimeFormat(locale, dateTime),
    };
  } catch {
    cache = {
      key,
      time: new Intl.DateTimeFormat('it-IT', time),
      date: new Intl.DateTimeFormat('it-IT', dateOptions),
      dateTime: new Intl.DateTimeFormat('it-IT', dateTime),
    };
  }
  return cache;
}

function isoDate(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function time24(d: Date, seconds: boolean): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}${seconds ? `:${p(d.getSeconds())}` : ''}`;
}

export function formatTime(d: Date = new Date()): string {
  return buildCache(getSettings()).time.format(d);
}

export function formatDateShort(d: Date = new Date()): string {
  const s = getSettings();
  if (s.dateFormat === 'iso') return isoDate(d);
  return buildCache(s).date.format(d).replace(/\./g, '');
}

export function formatDateTime(ts: number | Date): string {
  const s = getSettings();
  const d = ts instanceof Date ? ts : new Date(ts);
  if (s.dateFormat === 'iso') {
    return `${isoDate(d)} ${time24(d, s.showSeconds)}`;
  }
  return buildCache(s).dateTime.format(d).replace(/\./g, '');
}

export function formatBytes(n: number): string {
  const locale: Locale = getSettings().locale;
  if (n < 1024) return `${n} B`;
  const kb = n / 1024;
  if (kb < 1024) return `${kb.toLocaleString(locale, { maximumFractionDigits: 1 })} kB`;
  return `${(kb / 1024).toLocaleString(locale, { maximumFractionDigits: 1 })} MB`;
}

export function formatUptime(sec: number): string {
  if (sec < 60) return `${sec} s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m} min ${sec % 60} s`;
  const h = Math.floor(m / 60);
  return `${h} h ${m % 60} min`;
}
