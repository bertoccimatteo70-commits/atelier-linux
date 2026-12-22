import { KernelError } from './errors';
import type { ProcessInfo } from './types';

const procs = new Map<number, ProcessInfo>();
const exitListeners = new Set<(pid: number) => void>();
let nextPid = 2;

export function initProc(): void {
  procs.clear();
  const t = Date.now();
  procs.set(0, { pid: 0, appId: 'kernel', name: 'kernel', startedAt: t });
  procs.set(1, { pid: 1, appId: 'sistema', name: 'sistema', startedAt: t });
  nextPid = 2;
}

export function spawnProc(appId: string, name: string): ProcessInfo {
  const proc: ProcessInfo = { pid: nextPid++, appId, name, startedAt: Date.now() };
  procs.set(proc.pid, proc);
  return { ...proc };
}

export function listProcs(): ProcessInfo[] {
  return [...procs.values()].sort((a, b) => a.pid - b.pid).map((p) => ({ ...p }));
}

export function onProcExit(cb: (pid: number) => void): () => void {
  exitListeners.add(cb);
  return () => {
    exitListeners.delete(cb);
  };
}

export async function killProc(pid: number): Promise<void> {
  if (!Number.isInteger(pid) || pid < 0) {
    throw new KernelError('EINVAL', `Numero di processo non valido: ${pid}`);
  }
  if (pid === 0) throw new KernelError('EACCES', 'Il kernel non si può terminare.');
  if (pid === 1) throw new KernelError('EACCES', 'Il sistema non si può terminare.');
  if (!procs.has(pid)) throw new KernelError('ENOENT', `Nessun processo con numero ${pid}.`);
  procs.delete(pid);
  for (const cb of [...exitListeners]) {
    try {
      cb(pid);
    } catch (error) {
      console.error(error);
    }
  }
}
