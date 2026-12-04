// NeoForge client support. The official NeoForge installer is downloaded from maven.neoforged.net,
// verified against the published SHA-256 and run headless (`--install-client`). It produces the
// version JSON (inheriting from vanilla) and the patched client jars via its processors; the engine
// then merges that JSON with vanilla exactly like the official Minecraft launcher does.
import { spawn } from 'node:child_process';
import { existsSync, promises as fsp } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { downloadFile, request } from '../services/http';
import type { VersionJson } from './version';

export const NEOFORGE_MAVEN = 'https://maven.neoforged.net/releases/net/neoforged/neoforge';
export const NEOFORGE_VERSIONS_API = 'https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge';

const NEOFORGE_VERSION_RE = /^\d+\.\d+\.\d+(-beta)?$/;

/** Minecraft 1.X.Y => NeoForge version prefix "X.Y." (1.21 => "21.0."). */
export function neoForgePrefix(mc: string): string {
  const m = /^1\.(\d+)(?:\.(\d+))?$/.exec(mc);
  if (!m || Number(m[1]) < 20) throw new Error(`NeoForge не поддерживает Minecraft ${mc}`);
  return `${m[1]}.${m[2] ?? '0'}.`;
}

export function isValidNeoForgeVersion(v: string): boolean {
  return NEOFORGE_VERSION_RE.test(v);
}

/** Newest stable (non-beta) NeoForge build for the given Minecraft version. */
export function pickLatestNeoForge(versions: string[], mc: string): string | undefined {
  const prefix = neoForgePrefix(mc);
  const num = (v: string) => v.split('.').map(Number);
  return versions
    .filter((v) => v.startsWith(prefix) && /^\d+\.\d+\.\d+$/.test(v))
    .sort((a, b) => {
      const x = num(a);
      const y = num(b);
      return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
    })
    .pop();
}

export function assertNeoForgeMatches(version: string, mc: string): void {
  if (!isValidNeoForgeVersion(version)) throw new Error(`Некорректная версия NeoForge: ${version}`);
  if (!version.startsWith(neoForgePrefix(mc))) throw new Error(`NeoForge ${version} не предназначен для Minecraft ${mc}`);
}

function gameArg(json: VersionJson, name: string): string | undefined {
  const game = json.arguments?.game ?? [];
  for (let i = 0; i < game.length - 1; i++) if (game[i] === name && typeof game[i + 1] === 'string') return game[i + 1] as string;
  return undefined;
}

/** Files the installer's processors must have produced; without them FML cannot start. */
export function neoForgeProcessorOutputs(json: VersionJson, librariesDir: string): string[] {
  const nf = gameArg(json, '--fml.neoForgeVersion');
  const mc = gameArg(json, '--fml.mcVersion');
  const nform = gameArg(json, '--fml.neoFormVersion');
  if (!nf || !mc || !nform) throw new Error('Профиль NeoForge не содержит версий FML');
  const mcv = `${mc}-${nform}`;
  return [
    join(librariesDir, 'net', 'neoforged', 'neoforge', nf, `neoforge-${nf}-client.jar`),
    join(librariesDir, 'net', 'minecraft', 'client', mcv, `client-${mcv}-srg.jar`),
    join(librariesDir, 'net', 'minecraft', 'client', mcv, `client-${mcv}-extra.jar`)
  ];
}

export function neoForgeVersionId(version: string): string {
  return `neoforge-${version}`;
}

export async function fetchNeoForgeVersions(signal?: AbortSignal): Promise<string[]> {
  const res = await request(NEOFORGE_VERSIONS_API, { signal });
  if (!res.ok) throw new Error(`maven.neoforged.net: HTTP ${res.status}`);
  const body = (await res.json()) as { versions?: unknown };
  return Array.isArray(body.versions) ? body.versions.filter((v): v is string => typeof v === 'string') : [];
}

async function fetchSha256(url: string, signal?: AbortSignal): Promise<string> {
  const res = await request(url, { signal });
  if (!res.ok) throw new Error(`Не удалось получить контрольную сумму установщика NeoForge (HTTP ${res.status})`);
  const text = (await res.text()).trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  if (!/^[0-9a-f]{64}$/.test(text)) throw new Error('Некорректная контрольная сумма установщика NeoForge');
  return text;
}

/** The installer wants a console java; Mojang runtimes on Windows give us javaw.exe. */
export function consoleJava(javaPath: string): string {
  if (/javaw\.exe$/i.test(javaPath)) {
    const alt = join(dirname(javaPath), 'java.exe');
    if (existsSync(alt)) return alt;
  }
  return javaPath;
}

export interface InstallerRun {
  gameDir: string;
  version: string;
  javaPath: string;
  signal?: AbortSignal;
  log: (level: 'info' | 'warn' | 'error', text: string) => void;
}

/** Downloads (SHA-256 verified) and runs the official installer into `gameDir`. */
export async function runNeoForgeInstaller(o: InstallerRun): Promise<void> {
  const file = `neoforge-${o.version}-installer.jar`;
  const url = `${NEOFORGE_MAVEN}/${o.version}/${file}`;
  const cacheDir = join(o.gameDir, 'cache', 'neoforge');
  const installer = join(cacheDir, file);
  await fsp.mkdir(cacheDir, { recursive: true });
  const sha256 = await fetchSha256(`${url}.sha256`, o.signal);
  await downloadFile({ url, dest: installer, hash: { algo: 'sha256', value: sha256 }, signal: o.signal });
  o.log('info', `Установщик NeoForge ${o.version} загружен, SHA-256 совпадает`);

  // The installer refuses to install a client without a launcher profile file.
  const profiles = join(o.gameDir, 'launcher_profiles.json');
  if (!existsSync(profiles)) await fsp.writeFile(profiles, JSON.stringify({ profiles: {} }, null, 2));

  const tail: string[] = [];
  const code = await new Promise<number | null>((resolve, reject) => {
    const proc = spawn(consoleJava(o.javaPath), ['-jar', installer, '--install-client', o.gameDir], {
      cwd: cacheDir,
      shell: false,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    const onLine = (b: Buffer) => {
      for (const line of b.toString().split(/\r?\n/)) {
        if (!line.trim()) continue;
        tail.push(line);
        if (tail.length > 40) tail.shift();
      }
    };
    proc.stdout.on('data', onLine);
    proc.stderr.on('data', onLine);
    const abort = () => proc.kill();
    o.signal?.addEventListener('abort', abort);
    proc.on('error', reject);
    proc.on('exit', (c) => {
      o.signal?.removeEventListener('abort', abort);
      resolve(c);
    });
  });
  if (o.signal?.aborted) throw new Error('Установка NeoForge отменена');
  if (code !== 0) {
    o.log('error', tail.join('\n'));
    throw new Error(`Установщик NeoForge завершился с кодом ${code}. Журнал: ${join(cacheDir, basename(installer))}.log`);
  }
  o.log('info', `NeoForge ${o.version} установлен`);
}
