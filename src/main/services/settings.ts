// Local settings persisted as JSON in the user data directory (kept across updates/reinstalls).
import { promises as fsp, readFileSync } from 'node:fs';
import { join, isAbsolute } from 'node:path';
import os from 'node:os';
import type { Settings } from '../../shared/types';

export function defaultSettings(defaultGameDir: string, locale = 'ru'): Settings {
  const totalMb = Math.floor(os.totalmem() / 1024 / 1024);
  const maxRam = totalMb >= 16384 ? 6144 : totalMb >= 8192 ? 4096 : 2048;
  return {
    language: locale.startsWith('ru') || locale.startsWith('uk') || locale.startsWith('be') || locale.startsWith('kk') ? 'ru' : 'en',
    minRamMb: 1024,
    maxRamMb: maxRam,
    javaPath: 'auto',
    gameDir: defaultGameDir,
    autoUpdate: true,
    checkUpdatesOnStart: true,
    launchOnStartup: false,
    minimizeToTray: true,
    hideOnLaunch: true,
    jvmArgs: '',
    resolutionWidth: 1280,
    resolutionHeight: 720,
    fullscreen: false,
    autoConnect: true,
    activeAccountId: null,
    activeInstanceId: 'echo-of-the-void'
  };
}

/** Validates a partial update coming from the renderer. Unknown keys / bad values are rejected. */
export function validatePatch(patch: unknown, current: Settings): Partial<Settings> {
  if (!patch || typeof patch !== 'object') throw new Error('Некорректные настройки');
  const p = patch as Record<string, unknown>;
  const out: Partial<Settings> = {};
  const totalMb = Math.floor(os.totalmem() / 1024 / 1024);
  const int = (k: string, min: number, max: number) => {
    const v = p[k];
    if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) throw new Error(`Некорректное значение ${k}`);
    return v;
  };
  const bool = (k: string) => {
    if (typeof p[k] !== 'boolean') throw new Error(`Некорректное значение ${k}`);
    return p[k] as boolean;
  };
  for (const k of Object.keys(p)) {
    switch (k) {
      case 'language':
        if (p.language !== 'ru' && p.language !== 'en') throw new Error('language');
        out.language = p.language;
        break;
      case 'minRamMb':
        out.minRamMb = int(k, 512, totalMb);
        break;
      case 'maxRamMb':
        out.maxRamMb = int(k, 1024, totalMb);
        break;
      case 'resolutionWidth':
        out.resolutionWidth = int(k, 640, 7680);
        break;
      case 'resolutionHeight':
        out.resolutionHeight = int(k, 480, 4320);
        break;
      case 'javaPath': {
        const v = p.javaPath;
        if (typeof v !== 'string' || (v !== 'auto' && (!isAbsolute(v) || !/java(w)?(\.exe)?$/i.test(v)))) throw new Error('Укажите путь к java.exe / javaw.exe');
        out.javaPath = v;
        break;
      }
      case 'gameDir': {
        const v = p.gameDir;
        if (typeof v !== 'string' || !isAbsolute(v) || v.length > 260) throw new Error('Некорректная папка игры');
        out.gameDir = v;
        break;
      }
      case 'jvmArgs':
        if (typeof p.jvmArgs !== 'string' || p.jvmArgs.length > 1000) throw new Error('jvmArgs');
        out.jvmArgs = p.jvmArgs;
        break;
      case 'activeAccountId':
        if (p.activeAccountId !== null && (typeof p.activeAccountId !== 'string' || !/^[0-9a-f]{32}$/i.test(p.activeAccountId))) throw new Error('activeAccountId');
        out.activeAccountId = p.activeAccountId as string | null;
        break;
      case 'activeInstanceId':
        if (typeof p.activeInstanceId !== 'string' || !/^[a-z0-9][a-z0-9-_]{0,63}$/.test(p.activeInstanceId)) throw new Error('activeInstanceId');
        out.activeInstanceId = p.activeInstanceId;
        break;
      case 'autoUpdate':
      case 'checkUpdatesOnStart':
      case 'launchOnStartup':
      case 'minimizeToTray':
      case 'hideOnLaunch':
      case 'fullscreen':
      case 'autoConnect':
        (out as Record<string, boolean>)[k] = bool(k);
        break;
      default:
        throw new Error(`Неизвестная настройка: ${k}`);
    }
  }
  const min = out.minRamMb ?? current.minRamMb;
  const max = out.maxRamMb ?? current.maxRamMb;
  if (min > max) throw new Error('Минимальная память не может быть больше максимальной');
  return out;
}

export class SettingsStore {
  private file: string;
  private data: Settings;

  constructor(userData: string, defaults: Settings) {
    this.file = join(userData, 'settings.json');
    let loaded: Partial<Settings> = {};
    try {
      loaded = JSON.parse(readFileSync(this.file, 'utf8'));
    } catch {
      /* first run */
    }
    this.data = { ...defaults };
    // Re-validate what was stored so a hand-edited/corrupt file cannot inject bad values.
    for (const [k, v] of Object.entries(loaded)) {
      try {
        Object.assign(this.data, validatePatch({ [k]: v }, { ...this.data, minRamMb: 512, maxRamMb: 1 << 20 }));
      } catch {
        /* drop invalid key */
      }
    }
    if (this.data.minRamMb > this.data.maxRamMb) this.data.minRamMb = Math.min(1024, this.data.maxRamMb);
  }

  get(): Settings {
    return { ...this.data };
  }

  async set(patch: unknown): Promise<Settings> {
    const valid = validatePatch(patch, this.data);
    this.data = { ...this.data, ...valid };
    await fsp.writeFile(this.file, JSON.stringify(this.data, null, 2));
    return this.get();
  }
}
