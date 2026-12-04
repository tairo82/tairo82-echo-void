// Java management: official Mojang Java runtimes + detection of installed Java.
import { execFile } from 'node:child_process';
import { existsSync, promises as fsp } from 'node:fs';
import { join, dirname, delimiter } from 'node:path';
import type { JavaInstall } from '../../shared/types';
import { downloadFile, fetchJson, isFileValid, runPool } from '../services/http';
import { isSafeRelativePath } from '../services/security';

const RUNTIME_INDEX =
  'https://launchermeta.mojang.com/v1/products/java-runtime/2ec0cc96c44e5a76b9c8b7c39df7210883d12871/all.json';

export function runtimePlatform(): string {
  const a = process.arch;
  if (process.platform === 'win32') return a === 'arm64' ? 'windows-arm64' : a === 'ia32' ? 'windows-x86' : 'windows-x64';
  if (process.platform === 'darwin') return a === 'arm64' ? 'mac-os-arm64' : 'mac-os';
  return a === 'ia32' ? 'linux-i386' : 'linux';
}

export function javaBinaryName(console = false): string {
  return process.platform === 'win32' ? (console ? 'java.exe' : 'javaw.exe') : 'java';
}

interface RuntimeEntry {
  version: { name: string };
  manifest: { sha1: string; size: number; url: string };
}

interface RuntimeManifest {
  files: Record<
    string,
    | { type: 'directory' }
    | { type: 'file'; executable?: boolean; downloads: { raw: { sha1: string; size: number; url: string } } }
    | { type: 'link'; target: string }
  >;
}

export function runtimeJavaPath(runtimeRoot: string, component: string): string {
  const base = join(runtimeRoot, component, runtimePlatform(), component);
  if (process.platform === 'darwin') return join(base, 'jre.bundle', 'Contents', 'Home', 'bin', 'java');
  return join(base, 'bin', javaBinaryName());
}

export interface RuntimeProgress {
  done: number;
  total: number;
  bytes: number;
  bytesTotal: number;
}

/** Downloads (or verifies) the Mojang Java runtime `component`. Returns the java executable path. */
export async function ensureMojangRuntime(
  runtimeRoot: string,
  component: string,
  mode: 'quick' | 'full',
  onProgress: (p: RuntimeProgress) => void,
  signal?: AbortSignal
): Promise<string> {
  const index = await fetchJson<Record<string, Record<string, RuntimeEntry[]>>>(RUNTIME_INDEX);
  const entries = index[runtimePlatform()]?.[component];
  if (!entries || entries.length === 0) throw new Error(`Mojang не предоставляет Java «${component}» для ${runtimePlatform()}`);
  const entry = entries[0];
  const manifest = await fetchJson<RuntimeManifest>(entry.manifest.url);
  const root = join(runtimeRoot, component, runtimePlatform(), component);
  const files = Object.entries(manifest.files);
  for (const [rel] of files) if (!isSafeRelativePath(rel)) throw new Error(`Недопустимый путь в манифесте Java: ${rel}`);

  for (const [rel, f] of files) if (f.type === 'directory') await fsp.mkdir(join(root, rel), { recursive: true });

  const toCheck = files.filter(([, f]) => f.type === 'file') as Array<[string, Extract<RuntimeManifest['files'][string], { type: 'file' }>]>;
  const bytesTotal = toCheck.reduce((s, [, f]) => s + f.downloads.raw.size, 0);
  let done = 0;
  let bytes = 0;
  await runPool(
    toCheck,
    8,
    async ([rel, f]) => {
      const dest = join(root, rel);
      const raw = f.downloads.raw;
      if (!(await isFileValid(dest, raw.size, { algo: 'sha1', value: raw.sha1 }, mode))) {
        await downloadFile({ url: raw.url, dest, size: raw.size, hash: { algo: 'sha1', value: raw.sha1 }, signal, onBytes: (d) => (bytes += d) });
      } else bytes += raw.size;
      if (f.executable && process.platform !== 'win32') await fsp.chmod(dest, 0o755);
      done++;
      onProgress({ done, total: toCheck.length, bytes, bytesTotal });
    },
    signal
  );
  if (process.platform !== 'win32') {
    for (const [rel, f] of files) {
      if (f.type !== 'link') continue;
      const p = join(root, rel);
      await fsp.rm(p, { force: true });
      await fsp.mkdir(dirname(p), { recursive: true });
      await fsp.symlink(f.target, p).catch(() => undefined);
    }
  }
  await fsp.writeFile(join(runtimeRoot, component, '.version'), entry.version.name);
  const javaPath = runtimeJavaPath(runtimeRoot, component);
  if (!existsSync(javaPath)) throw new Error('Java не найдена после установки');
  return javaPath;
}

/** Runs `java -version` (no shell) and parses the result. */
export function probeJava(javaPath: string): Promise<{ version: string; major: number; arch?: string } | null> {
  // `-version` prints to stderr. For javaw.exe on Windows there is no console output, so probe java.exe next to it.
  let probe = javaPath;
  if (process.platform === 'win32' && /javaw\.exe$/i.test(javaPath)) {
    const alt = javaPath.replace(/javaw\.exe$/i, 'java.exe');
    if (existsSync(alt)) probe = alt;
  }
  return new Promise((resolve) => {
    execFile(probe, ['-XshowSettings:properties', '-version'], { timeout: 15000, windowsHide: true, shell: false }, (err, stdout, stderr) => {
      const text = `${stderr}\n${stdout}`;
      const m = /version "([^"]+)"/.exec(text);
      if (!m) return resolve(null);
      const v = m[1];
      const major = v.startsWith('1.') ? parseInt(v.split('.')[1], 10) : parseInt(v, 10);
      const arch = /os\.arch = (\S+)/.exec(text)?.[1];
      resolve(err && !m ? null : { version: v, major, arch });
    });
  });
}

async function listDirs(p: string): Promise<string[]> {
  try {
    return (await fsp.readdir(p, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => join(p, d.name));
  } catch {
    return [];
  }
}

/** Finds Java installations on the machine (JAVA_HOME, PATH, common vendor folders, Mojang runtimes). */
export async function detectJava(runtimeRoot: string): Promise<JavaInstall[]> {
  const candidates = new Map<string, JavaInstall['source']>();
  const bin = javaBinaryName();
  const add = (home: string, src: JavaInstall['source']) => {
    const p = join(home, 'bin', bin);
    if (existsSync(p) && !candidates.has(p)) candidates.set(p, src);
  };
  for (const comp of await listDirs(runtimeRoot)) {
    for (const plat of await listDirs(comp)) for (const inner of await listDirs(plat)) add(inner, 'mojang');
  }
  if (process.env.JAVA_HOME) add(process.env.JAVA_HOME, 'system');
  for (const dir of (process.env.PATH ?? '').split(delimiter)) {
    if (dir && existsSync(join(dir, bin))) {
      const p = join(dir, bin);
      if (!candidates.has(p)) candidates.set(p, 'system');
    }
  }
  if (process.platform === 'win32') {
    const roots = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Programs')].filter(Boolean) as string[];
    const vendors = ['Java', 'Eclipse Adoptium', 'Eclipse Foundation', 'Microsoft', 'Zulu', 'BellSoft', 'Amazon Corretto', 'AdoptOpenJDK', 'Semeru'];
    for (const r of roots) for (const v of vendors) for (const home of await listDirs(join(r, v))) add(home, 'system');
  } else {
    for (const home of await listDirs('/usr/lib/jvm')) add(home, 'system');
  }
  const out: JavaInstall[] = [];
  await Promise.all(
    [...candidates.entries()].map(async ([p, source]) => {
      const info = await probeJava(p);
      if (info) out.push({ path: p, version: info.version, major: info.major, source, arch: info.arch });
    })
  );
  return out.sort((a, b) => b.major - a.major);
}
