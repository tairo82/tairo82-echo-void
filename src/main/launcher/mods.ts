// Client components (voice chat, emotes) resolved from Modrinth with dependency resolution,
// compatibility checks and sha512 verification. Only mods declared in the instance definition
// (plus their *required* dependencies) are ever installed.
import { existsSync, promises as fsp } from 'node:fs';
import { join } from 'node:path';
import type { InstanceDefinition, ModSpec, ModStatus, ModsReport } from '../../shared/types';
import { downloadFile, fetchJson, isFileValid } from '../services/http';

const API = 'https://api.modrinth.com/v2';

interface MrFile {
  url: string;
  filename: string;
  primary: boolean;
  size: number;
  hashes: { sha1: string; sha512: string };
}
interface MrVersion {
  id: string;
  project_id: string;
  version_number: string;
  version_type: 'release' | 'beta' | 'alpha';
  game_versions: string[];
  loaders: string[];
  files: MrFile[];
  dependencies: Array<{ project_id: string | null; version_id: string | null; dependency_type: 'required' | 'optional' | 'incompatible' | 'embedded' }>;
  date_published: string;
}
interface MrProject {
  id: string;
  slug: string;
  title: string;
}

export interface LockedMod {
  project: string;
  projectId: string;
  title: string;
  role: ModSpec['role'];
  versionId: string;
  versionNumber: string;
  fileName: string;
  url: string;
  size: number;
  sha512: string;
  compatible: boolean;
  dependencyOf?: string;
}

export interface ModLock {
  minecraftVersion: string;
  loader: string;
  resolvedAt: string;
  mods: LockedMod[];
}

function pickFile(v: MrVersion): MrFile {
  const f = v.files.find((x) => x.primary) ?? v.files[0];
  if (!f) throw new Error(`У версии ${v.version_number} нет файлов`);
  if (!/^[\w.+\-() ]+\.jar$/i.test(f.filename)) throw new Error(`Недопустимое имя файла мода: ${f.filename}`);
  return f;
}

async function versionsFor(project: string, mc: string, loader: string): Promise<MrVersion[]> {
  const q = new URLSearchParams({ loaders: JSON.stringify([loader]), game_versions: JSON.stringify([mc]) });
  return fetchJson<MrVersion[]>(`${API}/project/${encodeURIComponent(project)}/version?${q}`);
}

export async function resolveMods(inst: InstanceDefinition): Promise<ModLock> {
  if (inst.loader.type === 'vanilla') return { minecraftVersion: inst.minecraftVersion, loader: 'vanilla', resolvedAt: new Date().toISOString(), mods: [] };
  const loader = inst.loader.type;
  const mc = inst.minecraftVersion;
  const result = new Map<string, LockedMod>();
  const queue: Array<{ project: string; role: ModSpec['role']; version: string; dependencyOf?: string }> = inst.mods.map((m) => ({ project: m.project, role: m.role, version: m.version }));

  while (queue.length) {
    const item = queue.shift()!;
    const project = await fetchJson<MrProject>(`${API}/project/${encodeURIComponent(item.project)}`);
    if (result.has(project.id)) continue;
    let chosen: MrVersion | undefined;
    if (item.version !== 'latest') {
      // Pinned: by version id or by version number.
      const all = await fetchJson<MrVersion[]>(`${API}/project/${project.id}/version`);
      chosen = all.find((v) => v.id === item.version || v.version_number === item.version);
      if (!chosen) throw new Error(`Версия ${item.version} мода ${project.title} не найдена`);
    } else {
      const list = await versionsFor(project.id, mc, loader);
      const allowed = list.filter((v) => inst.modChannels.includes(v.version_type));
      chosen = allowed.sort((a, b) => b.date_published.localeCompare(a.date_published))[0];
      if (!chosen) throw new Error(`Нет совместимой версии «${project.title}» для Minecraft ${mc} (${loader})`);
    }
    const file = pickFile(chosen);
    result.set(project.id, {
      project: project.slug,
      projectId: project.id,
      title: project.title,
      role: item.role,
      versionId: chosen.id,
      versionNumber: chosen.version_number,
      fileName: file.filename,
      url: file.url,
      size: file.size,
      sha512: file.hashes.sha512,
      compatible: chosen.game_versions.includes(mc) && chosen.loaders.includes(loader),
      dependencyOf: item.dependencyOf
    });
    for (const dep of chosen.dependencies) {
      if (dep.dependency_type !== 'required' || !dep.project_id || result.has(dep.project_id)) continue;
      queue.push({ project: dep.project_id, role: 'library', version: dep.version_id ?? 'latest', dependencyOf: project.title });
    }
  }
  return { minecraftVersion: mc, loader, resolvedAt: new Date().toISOString(), mods: [...result.values()] };
}

const LOCK = 'mods.lock.json';

export async function readLock(instanceDir: string): Promise<ModLock | null> {
  try {
    return JSON.parse(await fsp.readFile(join(instanceDir, LOCK), 'utf8')) as ModLock;
  } catch {
    return null;
  }
}

/** Resolve online, fall back to the last lock file when offline. */
export async function resolveWithFallback(inst: InstanceDefinition, instanceDir: string): Promise<{ lock: ModLock; source: 'online' | 'lock' }> {
  try {
    return { lock: await resolveMods(inst), source: 'online' };
  } catch (e) {
    const lock = await readLock(instanceDir);
    if (lock && lock.minecraftVersion === inst.minecraftVersion) return { lock, source: 'lock' };
    throw e;
  }
}

/** Installs/updates mods in `<instanceDir>/mods`, removing only files previously installed by the launcher. */
export async function installMods(
  lock: ModLock,
  instanceDir: string,
  mode: 'quick' | 'full',
  onProgress: (done: number, total: number, bytes: number, bytesTotal: number) => void,
  signal?: AbortSignal
): Promise<void> {
  const modsDir = join(instanceDir, 'mods');
  await fsp.mkdir(modsDir, { recursive: true });
  const previous = await readLock(instanceDir);
  const keep = new Set(lock.mods.map((m) => m.fileName));
  for (const old of previous?.mods ?? []) {
    if (!keep.has(old.fileName)) await fsp.rm(join(modsDir, old.fileName), { force: true });
  }
  const bytesTotal = lock.mods.reduce((s, m) => s + m.size, 0);
  let bytes = 0;
  let done = 0;
  for (const m of lock.mods) {
    const dest = join(modsDir, m.fileName);
    if (!(await isFileValid(dest, m.size, { algo: 'sha512', value: m.sha512 }, mode === 'quick' ? 'full' : mode))) {
      await downloadFile({ url: m.url, dest, size: m.size, hash: { algo: 'sha512', value: m.sha512 }, signal, onBytes: (d) => (bytes += d) });
    } else bytes += m.size;
    done++;
    onProgress(done, lock.mods.length, bytes, bytesTotal);
  }
  await fsp.writeFile(join(instanceDir, LOCK), JSON.stringify(lock, null, 2));
}

export async function modsReport(inst: InstanceDefinition, instanceDir: string): Promise<ModsReport> {
  const modsDir = join(instanceDir, 'mods');
  let files: string[] = [];
  try {
    files = (await fsp.readdir(modsDir)).filter((f) => f.toLowerCase().endsWith('.jar'));
  } catch {
    /* no mods dir yet */
  }
  const loader = inst.loader.type === 'fabric' ? `Fabric ${inst.loader.version}` : 'Vanilla';
  let lock: ModLock;
  let source: 'online' | 'lock';
  try {
    ({ lock, source } = await resolveWithFallback(inst, instanceDir));
  } catch (e) {
    const err = e instanceof Error ? e.message : String(e);
    const mods: ModStatus[] = inst.mods.map((m) => ({ project: m.project, projectId: null, title: m.project, role: m.role, versionNumber: null, fileName: null, installed: false, compatible: false, error: err }));
    return { instanceId: inst.id, minecraftVersion: inst.minecraftVersion, loader, mods, foreignFiles: files, source: 'lock' };
  }
  const mods: ModStatus[] = [];
  for (const m of lock.mods) {
    const p = join(modsDir, m.fileName);
    const installed = existsSync(p) && (await isFileValid(p, m.size, { algo: 'sha512', value: m.sha512 }, 'full'));
    mods.push({ project: m.project, projectId: m.projectId, title: m.title, role: m.role, versionNumber: m.versionNumber, fileName: m.fileName, installed, compatible: m.compatible, dependencyOf: m.dependencyOf });
  }
  const managed = new Set(lock.mods.map((m) => m.fileName));
  return { instanceId: inst.id, minecraftVersion: inst.minecraftVersion, loader, mods, foreignFiles: files.filter((f) => !managed.has(f)), source };
}
