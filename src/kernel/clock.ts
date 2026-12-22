const bootTime = Date.now();

export function now(): Date {
  return new Date();
}

export function uptime(): number {
  return Math.max(0, Math.floor((Date.now() - bootTime) / 1000));
}
