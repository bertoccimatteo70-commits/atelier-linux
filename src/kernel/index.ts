import * as backup from './backup';
import * as clock from './clock';
import * as db from './db';
import * as fs from './fs';
import * as kv from './kv';
import * as paths from './paths';
import * as proc from './proc';
import { seedFs } from './seed';
import * as settings from './settings';
import {
  KERNEL_NAME,
  KERNEL_VERSION,
  RELEASE,
  SYSTEM_NAME,
  SYSTEM_VERSION,
  HOSTNAME,
} from './version';

let booted = false;

async function boot(): Promise<void> {
  await db.openDb();
  await fs.loadFs();
  if (!fs.hasFs()) {
    const nodes = seedFs();
    await db.dbWrite(['fs'], (s) => {
      const os = s['fs']!;
      for (const n of nodes) os.put(n);
    });
    await fs.loadFs();
  }
  proc.initProc();
  await settings.loadSettings();
  booted = true;
}

export const kernel = {
  boot,
  isBooted: () => booted,
  fs: {
    list: fs.list,
    stat: fs.stat,
    read: fs.read,
    write: fs.write,
    append: fs.append,
    mkdir: fs.mkdir,
    remove: fs.remove,
    move: fs.move,
    copy: fs.copy,
    exists: fs.exists,
    isProtectedPath: fs.isProtectedPath,
    isReadonlyPath: fs.isReadonlyPath,
  },
  paths: {
    resolve: paths.resolve,
    normalize: paths.normalize,
    dirname: paths.dirname,
    basename: paths.basename,
    join: paths.join,
    short: paths.shortPath,
  },
  proc: {
    spawn: proc.spawnProc,
    list: proc.listProcs,
    kill: proc.killProc,
    onExit: proc.onProcExit,
  },
  system: {
    now: clock.now,
    uptime: clock.uptime,
    user: () => settings.getSettings().username,
    about: () => ({
      name: SYSTEM_NAME,
      version: SYSTEM_VERSION,
      kernel: `${KERNEL_NAME} ${KERNEL_VERSION}`,
      release: RELEASE,
      hostname: HOSTNAME,
    }),
  },
  settings: {
    get: settings.getSettings,
    update: settings.updateSettings,
    subscribe: settings.subscribeSettings,
  },
  kv: {
    get: kv.kvGet,
    set: kv.kvSet,
  },
  fsEvents: {
    subscribe: fs.onFsEvent,
  },
  exportAll: backup.exportAll,
  importAll: backup.importAll,
  resetAll: backup.resetAll,
  createLocalSnapshot: backup.createLocalSnapshot,
  getLocalSnapshot: backup.getLocalSnapshot,
  restoreLocalSnapshot: backup.restoreLocalSnapshot,
  deleteLocalSnapshot: backup.deleteLocalSnapshot,
};

export type Kernel = typeof kernel;
export type { FsNode, ProcessInfo, Settings } from './types';
export { KernelError } from './errors';
