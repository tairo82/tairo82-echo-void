// NeoForge client installation, done the same way as the official NeoForge installer:
//  1. download the installer jar from maven.neoforged.net (sha1 verified);
//  2. read install_profile.json + version.json from it;
//  3. download every library of the profile (processor tools, universal jar, …);
//  4. run the client-side processors with Java (no shell) to produce the patched client.
// The result is cached: processors only re-run when an output is missing or in repair mode.
import { spawn } from 'node:child_process';
import { existsSync, promises as fsp } from 'node:fs';
import { dirname, join, delimiter } from 'node:path';
import yauzl from 'yauzl';
import type { VersionJson, Library } from './version';
import { mavenPath, resolveLibraries } from './version';
import type { Env } from './rules';
import { downloadFile, isFileValid, request } from '../services/http';
import { isSafeRelativePath } from '../services/security';

export const NEOFORGE_MAVEN = 'https://maven.neoforged.net/releases';

interface Processor {
  sides?: string[];
  jar: string;
  classpath: string[];
  args: string[];
  outputs?: Record<string, string>;
}

export interface InstallProfile {
  version: string;
  minecraft: string;
  data: Record<string, { client: string; server: string }>;
  processors: Processor[];
  libraries: Library[];
}

/** 1.21.1 -> "21.1.", 1.21 -> "21.0." (NeoForge version scheme). */
export function neoForgePrefix(mc: string): string {
  const [, minor, patch] = mc.split('.');
  if (!minor) throw new Error(`Неподдерживаемая версия Minecraft для NeoForge: ${mc}`);
  return `${minor}.${patch ?? '0'}.`;
}

export async function latestNeoForge(mc: string): Promise<string> {
  const res = await request(`${NEOFORGE_MAVEN}/net/neoforged/neoforge/maven-metadata.xml`);
  if (!res.ok) throw new Error(`NeoForge Maven: HTTP ${res.status}`);
  const xml = await res.text();
  const prefix = neoForgePrefix(mc);
  const versions = [...xml.matchAll(/<version>([^<]+)<\/version>/g)].map((m) => m[1]).filter((v) => v.startsWith(prefix) && !/beta|alpha/i.test(v));
  if (!versions.length) throw new Error(`NeoForge для Minecraft ${mc} не найден`);
  return versions.sort((a, b) => Number(a.split('.')[2]) - Number(b.split('.')[2])).pop()!;
}

export function readZipEntry(zipPath: string, name: string): Promise<Buffer | null> {
  return new Promise((resolve, reject) => {
    yauzl.open(zipPath, { lazyEntries: true }, (err, zip) => {
      if (err || !zip) return reject(err ?? new Error('zip'));
      let found = false;
      zip.on('entry', (e: yauzl.Entry) => {
        if (e.fileName !== name) return zip.readEntry();
        found = true;
        zip.openReadStream(e, (e2, s) => {
          if (e2 || !s) return reject(e2);
          const chunks: Buffer[] = [];
          s.on('data', (c: Buffer) => chunks.push(c));
          s.on('end', () => {
            zip.close();
            resolve(Buffer.concat(chunks));
          });
          s.on('error', reject);
        });
      });
      zip.on('end', () => !found && resolve(null));
      zip.on('error', reject);
      zip.readEntry();
    });
  });
}

function mainClassOf(manifest: string): string {
  const m = /^Main-Class:\s*(\S+)/m.exec(manifest.replace(/\r?\n /g, ''));
  if (!m) throw new Error('В процессоре NeoForge нет Main-Class');
  return m[1];
}

export interface NeoForgeContext {
  librariesDir: string;
  versionsDir: string;
  vanilla: VersionJson;
  vanillaJar: string;
  javaPath: string;
  env: Env;
  mode: 'quick' | 'full';
  signal?: AbortSignal;
  log: (level: 'info' | 'warn' | 'error', text: string) => void;
  downloadLibraries: (files: ReturnType<typeof resolveLibraries>) => Promise<void>;
}

export interface InstallerData {
  installerPath: string;
  profile: InstallProfile;
  version: VersionJson;
}

/** Downloads the installer jar and reads its metadata. Works offline once cached. */
export async function loadInstaller(neoVersion: string, librariesDir: string, signal?: AbortSignal): Promise<InstallerData> {
  if (!/^[\d.]+(-beta)?$/.test(neoVersion)) throw new Error('Некорректная версия NeoForge');
  const rel = mavenPath(`net.neoforged:neoforge:${neoVersion}:installer`);
  const installerPath = join(librariesDir, rel);
  const url = `${NEOFORGE_MAVEN}/${rel}`;
  try {
    const sha1Res = await request(`${url}.sha1`, { signal });
    if (!sha1Res.ok) throw new Error(`HTTP ${sha1Res.status}`);
    const sha1 = (await sha1Res.text()).trim().slice(0, 40);
    if (!/^[0-9a-f]{40}$/i.test(sha1)) throw new Error('Некорректная контрольная сумма установщика NeoForge');
    if (!(await isFileValid(installerPath, undefined, { algo: 'sha1', value: sha1 }, 'full'))) {
      await downloadFile({ url, dest: installerPath, hash: { algo: 'sha1', value: sha1 }, signal });
    }
  } catch (e) {
    if (!existsSync(installerPath)) throw e;
  }
  const profileBuf = await readZipEntry(installerPath, 'install_profile.json');
  const versionBuf = await readZipEntry(installerPath, 'version.json');
  if (!profileBuf || !versionBuf) throw new Error('Повреждённый установщик NeoForge');
  return { installerPath, profile: JSON.parse(profileBuf.toString('utf8')), version: JSON.parse(versionBuf.toString('utf8')) };
}

/** Resolves "[maven:coords]" to a library path, "'literal'" to its text. */
function resolveToken(value: string, librariesDir: string): string {
  if (value.startsWith('[') && value.endsWith(']')) return join(librariesDir, mavenPath(value.slice(1, -1)));
  if (value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1);
  return value;
}

export async function installNeoForge(data: InstallerData, ctx: NeoForgeContext): Promise<void> {
  const { profile, installerPath } = data;
  // 1. Libraries needed by the processors and by FML at runtime (universal jar, …)
  const libs = resolveLibraries({ ...data.version, libraries: profile.libraries }, ctx.librariesDir, ctx.env);
  // Libraries without URL are shipped inside the installer under maven/.
  for (const l of profile.libraries) {
    const art = l.downloads?.artifact;
    if (art && !art.url) {
      const rel = art.path ?? mavenPath(l.name);
      const dest = join(ctx.librariesDir, rel);
      if (!existsSync(dest)) {
        const buf = await readZipEntry(installerPath, `maven/${rel}`);
        if (!buf) throw new Error(`В установщике NeoForge нет ${rel}`);
        await fsp.mkdir(dirname(dest), { recursive: true });
        await fsp.writeFile(dest, buf);
      }
    }
  }
  await ctx.downloadLibraries(libs);

  // 2. Data variables
  const tmp = join(ctx.versionsDir, data.version.id, '.installer-tmp');
  await fsp.mkdir(tmp, { recursive: true });
  const vars: Record<string, string> = {
    SIDE: 'client',
    MINECRAFT_JAR: ctx.vanillaJar,
    MINECRAFT_VERSION: profile.minecraft,
    ROOT: dirname(ctx.versionsDir),
    INSTALLER: installerPath,
    LIBRARY_DIR: ctx.librariesDir
  };
  for (const [key, v] of Object.entries(profile.data)) {
    const val = v.client;
    if (val.startsWith('/')) {
      // File inside the installer (e.g. /data/client.lzma) -> extract to temp
      const entry = val.slice(1);
      if (!isSafeRelativePath(entry)) throw new Error('Недопустимый путь в профиле NeoForge');
      const dest = join(tmp, entry);
      const buf = await readZipEntry(installerPath, entry);
      if (!buf) throw new Error(`В установщике NeoForge нет ${entry}`);
      await fsp.mkdir(dirname(dest), { recursive: true });
      await fsp.writeFile(dest, buf);
      vars[key] = dest;
    } else vars[key] = resolveToken(val, ctx.librariesDir);
  }
  const sub = (a: string) => {
    if (a.startsWith('[') && a.endsWith(']')) return resolveToken(a, ctx.librariesDir);
    return a.replace(/\{([A-Z_]+)\}/g, (m, k: string) => vars[k] ?? m);
  };

  // 3. Already installed? (the patched client jar is the final output)
  const marker = join(ctx.versionsDir, data.version.id, '.neoforge-installed');
  const patched = vars.PATCHED;
  if (ctx.mode === 'quick' && existsSync(marker) && patched && existsSync(patched)) {
    await fsp.rm(tmp, { recursive: true, force: true });
    return;
  }

  // 4. Processors (client side)
  const procs = profile.processors.filter((p) => !p.sides || p.sides.includes('client'));
  ctx.log('info', `NeoForge ${profile.version}: установка клиента (${procs.length} шагов)…`);
  for (const p of procs) {
    if (ctx.signal?.aborted) throw ctx.signal.reason ?? new Error('Отменено');
    const args = p.args.map(sub);
    const task = args[args.indexOf('--task') + 1];
    if (task === 'DOWNLOAD_MOJMAPS') {
      // Done here (official Mojang file, sha1 verified) instead of letting Java access the network.
      const m = (ctx.vanilla.downloads as Record<string, { url: string; sha1: string; size: number }> | undefined)?.client_mappings;
      if (!m) throw new Error('В описании версии нет client_mappings');
      const out = args[args.indexOf('--output') + 1];
      if (!(await isFileValid(out, m.size, { algo: 'sha1', value: m.sha1 }, 'full'))) {
        await downloadFile({ url: m.url, dest: out, size: m.size, hash: { algo: 'sha1', value: m.sha1 }, signal: ctx.signal });
      }
      continue;
    }
    if (p.outputs && ctx.mode === 'quick') {
      let ok = true;
      for (const [file, sha] of Object.entries(p.outputs)) {
        if (!(await isFileValid(sub(file), undefined, { algo: 'sha1', value: sub(sha).replace(/'/g, '') }, 'full'))) ok = false;
      }
      if (ok) continue;
    }
    const jar = join(ctx.librariesDir, mavenPath(p.jar));
    const manifest = await readZipEntry(jar, 'META-INF/MANIFEST.MF');
    if (!manifest) throw new Error(`Нет манифеста в ${p.jar}`);
    const cp = [jar, ...p.classpath.map((c) => join(ctx.librariesDir, mavenPath(c)))].join(delimiter);
    await runJava(ctx.javaPath, ['-cp', cp, mainClassOf(manifest.toString('utf8')), ...args], ctx);
  }
  if (!patched || !existsSync(patched)) throw new Error('Установка NeoForge не создала пропатченный клиент');
  await fsp.writeFile(marker, profile.version);
  await fsp.rm(tmp, { recursive: true, force: true });
}

function runJava(java: string, args: string[], ctx: NeoForgeContext): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(java, args, { shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const tail: string[] = [];
    const onData = (b: Buffer) => {
      for (const l of b.toString('utf8').split(/\r?\n/)) {
        if (!l.trim()) continue;
        tail.push(l);
        if (tail.length > 30) tail.shift();
      }
    };
    proc.stdout.on('data', onData);
    proc.stderr.on('data', onData);
    const abort = () => proc.kill();
    ctx.signal?.addEventListener('abort', abort);
    proc.on('error', reject);
    proc.on('exit', (code) => {
      ctx.signal?.removeEventListener('abort', abort);
      if (code === 0) resolve();
      else {
        ctx.log('error', tail.join('\n'));
        reject(new Error(`Процессор NeoForge завершился с кодом ${code}`));
      }
    });
  });
}
