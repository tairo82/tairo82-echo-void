// Minecraft launch engine: downloads/verifies everything from official sources and starts the game.
// This module is Electron-free so it can be exercised by the integration test in plain Node.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, promises as fsp } from 'node:fs';
import { join, delimiter, dirname } from 'node:path';
import yauzl from 'yauzl';
import type { InstanceDefinition, LaunchProgress, LaunchStage } from '../../shared/types';
import { downloadFile, fetchJson, isFileValid, runPool, hashFile } from '../services/http';
import { isSafeRelativePath } from '../services/security';
import { currentEnv, type Env } from './rules';
import { buildArguments, mergeVersions, resolveLibraries, splitArgs, type ResolvedFile, type VersionJson } from './version';
import { ensureMojangRuntime, probeJava } from './java';
import { installMods, resolveWithFallback } from './mods';
import {
  assertNeoForgeMatches,
  fetchNeoForgeVersions,
  neoForgePrefix,
  neoForgeProcessorOutputs,
  neoForgeVersionId,
  pickLatestNeoForge,
  runNeoForgeInstaller
} from './neoforge';

const MANIFEST_URL = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';
const FABRIC_META = 'https://meta.fabricmc.net/v2';
const ASSET_BASE = 'https://resources.download.minecraft.net';

export const LAUNCHER_NAME = 'echo-of-the-void';

export interface EngineSettings {
  gameDir: string;
  javaPath: string; // 'auto' or path
  minRamMb: number;
  maxRamMb: number;
  jvmArgs: string;
  resolutionWidth: number;
  resolutionHeight: number;
  fullscreen: boolean;
  autoConnect: boolean;
}

export interface AuthInfo {
  username: string;
  uuid: string; // no dashes
  accessToken: string;
  xuid: string;
  userType: 'msa';
}

export interface Prepared {
  version: VersionJson;
  javaPath: string;
  classpath: string[];
  nativesDir: string;
  instanceDir: string;
  assetsRoot: string;
  assetsIndexName: string;
  loggingArg?: string;
}

export interface EngineCallbacks {
  progress(p: LaunchProgress): void;
  log(level: 'info' | 'warn' | 'error', text: string): void;
}

interface AssetIndex {
  objects: Record<string, { hash: string; size: number }>;
  virtual?: boolean;
  map_to_resources?: boolean;
}

export class LaunchEngine {
  constructor(
    private settings: EngineSettings,
    private cb: EngineCallbacks,
    private env: Env = currentEnv()
  ) {}

  private dirs() {
    const g = this.settings.gameDir;
    return {
      versions: join(g, 'versions'),
      libraries: join(g, 'libraries'),
      assets: join(g, 'assets'),
      runtime: join(g, 'runtime'),
      instances: join(g, 'instances')
    };
  }

  instanceDir(id: string): string {
    if (!/^[a-z0-9][a-z0-9-_]{0,63}$/.test(id)) throw new Error('Некорректный идентификатор инстанса');
    return join(this.dirs().instances, id);
  }

  private emit(stage: LaunchStage, done: number, total: number, bytesDone = 0, bytesTotal = 0, message?: string) {
    const progress = bytesTotal > 0 ? Math.min(1, bytesDone / bytesTotal) : total > 0 ? done / total : -1;
    this.cb.progress({ stage, progress, done, total, bytesDone, bytesTotal, message });
  }

  /** Version JSON with sha1 verification; works offline if already present. */
  private async loadVanilla(id: string, mode: 'quick' | 'full', signal?: AbortSignal): Promise<VersionJson> {
    const file = join(this.dirs().versions, id, `${id}.json`);
    this.emit('manifest', 0, 1, 0, 0, 'version_manifest_v2.json');
    try {
      const manifest = await fetchJson<{ versions: Array<{ id: string; url: string; sha1: string }> }>(MANIFEST_URL, { signal });
      const entry = manifest.versions.find((v) => v.id === id);
      if (!entry) throw new Error(`Версия Minecraft ${id} не найдена в официальном манифесте`);
      if (!(await isFileValid(file, undefined, { algo: 'sha1', value: entry.sha1 }, 'full'))) {
        this.emit('version', 0, 1, 0, 0, `${id}.json`);
        await downloadFile({ url: entry.url, dest: file, hash: { algo: 'sha1', value: entry.sha1 }, signal });
      }
    } catch (e) {
      if (!existsSync(file) || mode === 'full') throw e;
      this.cb.log('warn', `Нет связи с серверами Mojang, используется локальная копия ${id}.json`);
    }
    return JSON.parse(await fsp.readFile(file, 'utf8')) as VersionJson;
  }

  private async loadFabric(mc: string, loaderVersion: string, signal?: AbortSignal): Promise<VersionJson> {
    let lv = loaderVersion;
    const cacheDir = join(this.dirs().versions, `fabric-loader-${lv}-${mc}`);
    const cached = join(cacheDir, `fabric-loader-${lv}-${mc}.json`);
    try {
      if (lv === 'latest') {
        const list = await fetchJson<Array<{ loader: { version: string; stable: boolean } }>>(`${FABRIC_META}/versions/loader/${encodeURIComponent(mc)}`, { signal });
        const stable = list.find((x) => x.loader.stable) ?? list[0];
        if (!stable) throw new Error(`Fabric не поддерживает Minecraft ${mc}`);
        lv = stable.loader.version;
      }
      const profile = await fetchJson<VersionJson>(`${FABRIC_META}/versions/loader/${encodeURIComponent(mc)}/${encodeURIComponent(lv)}/profile/json`, { signal });
      const dir = join(this.dirs().versions, profile.id);
      await fsp.mkdir(dir, { recursive: true });
      await fsp.writeFile(join(dir, `${profile.id}.json`), JSON.stringify(profile, null, 2));
      return profile;
    } catch (e) {
      if (existsSync(cached)) {
        this.cb.log('warn', 'Нет связи с Fabric Meta, используется локальная копия профиля');
        return JSON.parse(await fsp.readFile(cached, 'utf8')) as VersionJson;
      }
      throw e;
    }
  }

  /** Locally installed NeoForge builds for this Minecraft version (newest last). */
  private async installedNeoForge(mc: string): Promise<string[]> {
    const prefix = `neoforge-${neoForgePrefix(mc)}`;
    try {
      const names = (await fsp.readdir(this.dirs().versions)).filter((n) => n.startsWith(prefix) && existsSync(join(this.dirs().versions, n, `${n}.json`)));
      const found = pickLatestNeoForge(names.map((n) => n.slice('neoforge-'.length)), mc);
      return found ? [found] : [];
    } catch {
      return [];
    }
  }

  /** Runs the official NeoForge installer when needed and returns its version JSON. */
  private async loadNeoForge(mc: string, requested: string, javaPath: string, mode: 'quick' | 'full', signal?: AbortSignal): Promise<VersionJson> {
    let version = requested;
    if (version === 'latest') {
      try {
        const latest = pickLatestNeoForge(await fetchNeoForgeVersions(signal), mc);
        if (!latest) throw new Error(`Для Minecraft ${mc} нет стабильной сборки NeoForge`);
        version = latest;
      } catch (e) {
        const local = await this.installedNeoForge(mc);
        if (!local.length) throw e;
        version = local[0];
        this.cb.log('warn', `Нет связи с maven.neoforged.net, используется установленный NeoForge ${version}`);
      }
    }
    assertNeoForgeMatches(version, mc);
    const id = neoForgeVersionId(version);
    const jsonPath = join(this.dirs().versions, id, `${id}.json`);
    const readJson = async () => JSON.parse(await fsp.readFile(jsonPath, 'utf8')) as VersionJson;
    const complete = async () => existsSync(jsonPath) && neoForgeProcessorOutputs(await readJson(), this.dirs().libraries).every((f) => existsSync(f));

    if (mode === 'quick' && (await complete())) return readJson();
    this.emit('loader', 0, 0, 0, 0, `NeoForge ${version}`);
    try {
      await runNeoForgeInstaller({ gameDir: this.settings.gameDir, version, javaPath, signal, log: (l, t) => this.cb.log(l, t) });
    } catch (e) {
      if (signal?.aborted || !(await complete())) throw e;
      this.cb.log('warn', `Не удалось переустановить NeoForge (${(e as Error).message}), используется установленная копия`);
    }
    if (!(await complete())) throw new Error(`Установщик NeoForge ${version} не создал необходимые файлы`);
    return readJson();
  }

  async resolveVersion(
    inst: InstanceDefinition,
    mode: 'quick' | 'full',
    signal?: AbortSignal,
    javaFor?: (vanilla: VersionJson) => Promise<string>
  ): Promise<{ effective: VersionJson; vanilla: VersionJson }> {
    const vanilla = await this.loadVanilla(inst.minecraftVersion, mode, signal);
    if (inst.loader.type === 'fabric') {
      const fabric = await this.loadFabric(inst.minecraftVersion, inst.loader.version, signal);
      if (fabric.inheritsFrom !== vanilla.id) throw new Error('Профиль Fabric не соответствует версии Minecraft');
      return { effective: mergeVersions(fabric, vanilla), vanilla };
    }
    if (inst.loader.type === 'neoforge') {
      if (!javaFor) throw new Error('Для установки NeoForge нужна Java');
      const javaPath = await javaFor(vanilla);
      const neo = await this.loadNeoForge(inst.minecraftVersion, inst.loader.version, javaPath, mode, signal);
      if (neo.inheritsFrom !== vanilla.id) throw new Error('Профиль NeoForge не соответствует версии Minecraft');
      return { effective: mergeVersions(neo, vanilla), vanilla };
    }
    return { effective: vanilla, vanilla };
  }

  private async ensureJava(version: VersionJson, mode: 'quick' | 'full', signal?: AbortSignal): Promise<string> {
    const required = version.javaVersion?.majorVersion ?? 8;
    if (this.settings.javaPath && this.settings.javaPath !== 'auto') {
      const info = await probeJava(this.settings.javaPath);
      if (!info) throw new Error(`Указанная Java не запускается: ${this.settings.javaPath}`);
      if (info.major < required) throw new Error(`Выбрана Java ${info.major}, а для этой версии Minecraft нужна Java ${required}+. Выберите «Автоматически» в настройках.`);
      this.cb.log('info', `Java: ${this.settings.javaPath} (${info.version})`);
      return this.settings.javaPath;
    }
    const component = version.javaVersion?.component ?? 'jre-legacy';
    this.emit('java', 0, 0, 0, 0, component);
    const path = await ensureMojangRuntime(
      this.dirs().runtime,
      component,
      mode,
      (p) => this.emit('java', p.done, p.total, p.bytes, p.bytesTotal, component),
      signal
    );
    this.cb.log('info', `Java: официальная среда Mojang ${component}`);
    return path;
  }

  private async downloadAll(stage: LaunchStage, files: ResolvedFile[], mode: 'quick' | 'full', signal?: AbortSignal, concurrency = 8): Promise<void> {
    const bytesTotal = files.reduce((s, f) => s + (f.size ?? 0), 0);
    let bytes = 0;
    let done = 0;
    let lastEmit = 0;
    const tick = () => {
      const now = Date.now();
      if (now - lastEmit > 100 || done === files.length) {
        lastEmit = now;
        this.emit(stage, done, files.length, bytes, bytesTotal);
      }
    };
    await runPool(
      files,
      concurrency,
      async (f) => {
        if (await isFileValid(f.path, f.size, f.hash, mode)) bytes += f.size ?? 0;
        else await downloadFile({ url: f.url, dest: f.path, size: f.size, hash: f.hash, signal, onBytes: (d) => ((bytes += d), tick()) });
        done++;
        tick();
      },
      signal
    );
  }

  private async ensureAssets(version: VersionJson, mode: 'quick' | 'full', signal?: AbortSignal): Promise<{ root: string; name: string }> {
    const ai = version.assetIndex;
    const root = this.dirs().assets;
    if (!ai) throw new Error('В описании версии нет индекса ресурсов');
    const indexPath = join(root, 'indexes', `${ai.id}.json`);
    if (!(await isFileValid(indexPath, ai.size, { algo: 'sha1', value: ai.sha1 }, 'full'))) {
      await downloadFile({ url: ai.url, dest: indexPath, size: ai.size, hash: { algo: 'sha1', value: ai.sha1 }, signal });
    }
    const index = JSON.parse(await fsp.readFile(indexPath, 'utf8')) as AssetIndex;
    const seen = new Set<string>();
    const files: ResolvedFile[] = [];
    for (const obj of Object.values(index.objects)) {
      if (!/^[0-9a-f]{40}$/.test(obj.hash) || seen.has(obj.hash)) continue;
      seen.add(obj.hash);
      const sub = obj.hash.slice(0, 2);
      files.push({ url: `${ASSET_BASE}/${sub}/${obj.hash}`, path: join(root, 'objects', sub, obj.hash), size: obj.size, hash: { algo: 'sha1', value: obj.hash }, classpath: false });
    }
    await this.downloadAll('assets', files, mode, signal, 16);
    if (index.virtual || index.map_to_resources) {
      // Very old versions read assets from a flat folder.
      const target = index.map_to_resources ? join(this.instanceDirCurrent!, 'resources') : join(root, 'virtual', ai.id);
      for (const [name, obj] of Object.entries(index.objects)) {
        if (!isSafeRelativePath(name)) continue;
        const dest = join(target, name);
        if (!existsSync(dest)) {
          await fsp.mkdir(dirname(dest), { recursive: true });
          await fsp.copyFile(join(root, 'objects', obj.hash.slice(0, 2), obj.hash), dest);
        }
      }
    }
    return { root, name: ai.id };
  }

  private instanceDirCurrent?: string;

  private async extractNatives(files: ResolvedFile[], nativesDir: string): Promise<void> {
    await fsp.rm(nativesDir, { recursive: true, force: true });
    await fsp.mkdir(nativesDir, { recursive: true });
    for (const f of files) {
      if (!f.natives) continue;
      await extractZip(f.path, nativesDir, f.natives.exclude);
    }
  }

  /** Downloads and verifies everything needed for `inst`. `mode: 'full'` re-hashes every file (repair). */
  async prepare(inst: InstanceDefinition, mode: 'quick' | 'full', signal?: AbortSignal): Promise<Prepared> {
    const instanceDir = this.instanceDir(inst.id);
    this.instanceDirCurrent = instanceDir;
    await fsp.mkdir(instanceDir, { recursive: true });
    this.cb.log('info', `Подготовка «${inst.name}»: Minecraft ${inst.minecraftVersion}, режим проверки: ${mode === 'full' ? 'полный' : 'быстрый'}`);

    // Java is prepared from the vanilla profile first: the NeoForge installer needs it.
    let javaPath = '';
    const { effective, vanilla } = await this.resolveVersion(inst, mode, signal, async (v) => (javaPath = await this.ensureJava(v, mode, signal)));
    if (!javaPath) javaPath = await this.ensureJava(effective, mode, signal);

    // Client jar
    const client = vanilla.downloads?.client;
    if (!client) throw new Error('В описании версии нет клиента');
    const vanillaJar = join(this.dirs().versions, vanilla.id, `${vanilla.id}.jar`);
    await this.downloadAll('client', [{ url: client.url, path: vanillaJar, size: client.size, hash: client.sha1 ? { algo: 'sha1', value: client.sha1 } : undefined, classpath: true }], mode === 'quick' ? 'full' : mode, signal);
    let clientJar = vanillaJar;
    if (inst.loader.type === 'neoforge') {
      // Like the official launcher: the game jar is named after the NeoForge version, so FML's
      // -DignoreList=${version_name}.jar keeps the unpatched vanilla classes off the module path.
      clientJar = join(this.dirs().versions, effective.id, `${effective.id}.jar`);
      const same = existsSync(clientJar) && (await fsp.stat(clientJar)).size === client.size && (mode === 'quick' || (await hashFile(clientJar, 'sha1')) === client.sha1);
      if (!same) await fsp.copyFile(vanillaJar, clientJar);
    }

    // Libraries
    const libs = resolveLibraries(effective, this.dirs().libraries, this.env);
    await this.downloadAll('libraries', libs, mode, signal);

    // Assets
    const assets = await this.ensureAssets(effective, mode, signal);

    // Logging config
    let loggingArg: string | undefined;
    const log = effective.logging?.client;
    if (log && /^[\w.\-]+\.xml$/.test(log.file.id)) {
      const p = join(assets.root, 'log_configs', log.file.id);
      if (!(await isFileValid(p, log.file.size, { algo: 'sha1', value: log.file.sha1 }, 'full'))) {
        await downloadFile({ url: log.file.url, dest: p, size: log.file.size, hash: { algo: 'sha1', value: log.file.sha1 }, signal });
      }
      loggingArg = log.argument.replace('${path}', p);
    }

    // Client components (voice chat / emotes)
    if (inst.loader.type !== 'vanilla') {
      this.emit('mods', 0, 0, 0, 0);
      const { lock, source } = await resolveWithFallback(inst, instanceDir);
      if (source === 'lock') this.cb.log('warn', 'Modrinth недоступен — используется ранее установленный набор компонентов');
      const incompatible = lock.mods.filter((m) => !m.compatible);
      if (incompatible.length) throw new Error(`Несовместимые компоненты: ${incompatible.map((m) => m.title).join(', ')}`);
      await installMods(lock, instanceDir, mode, (d, t, b, bt) => this.emit('mods', d, t, b, bt), signal);
      this.cb.log('info', `Компоненты: ${lock.mods.map((m) => `${m.title} ${m.versionNumber}`).join(', ')}`);
    }

    // Natives
    this.emit('verify', 0, 0);
    const nativesDir = join(this.settings.gameDir, 'natives', effective.id);
    await this.extractNatives(libs, nativesDir);

    const classpath = [...libs.filter((l) => l.classpath).map((l) => l.path), clientJar];
    return { version: effective, javaPath, classpath, nativesDir, instanceDir, assetsRoot: assets.root, assetsIndexName: assets.name, loggingArg };
  }

  buildCommand(p: Prepared, inst: InstanceDefinition, auth: AuthInfo, launcherVersion: string): { java: string; args: string[] } {
    const s = this.settings;
    const quickPlay = s.autoConnect && inst.server.host.length > 0;
    const env: Env = {
      ...this.env,
      features: {
        is_demo_user: false,
        has_custom_resolution: !s.fullscreen && s.resolutionWidth > 0 && s.resolutionHeight > 0,
        is_quick_play_multiplayer: quickPlay
      }
    };
    const ctx = {
      auth_player_name: auth.username,
      version_name: p.version.id,
      game_directory: p.instanceDir,
      assets_root: p.assetsRoot,
      game_assets: join(p.assetsRoot, 'virtual', p.assetsIndexName),
      assets_index_name: p.assetsIndexName,
      auth_uuid: auth.uuid,
      auth_access_token: auth.accessToken,
      auth_session: auth.accessToken,
      clientid: '',
      auth_xuid: auth.xuid,
      user_type: auth.userType,
      user_properties: '{}',
      version_type: p.version.type ?? 'release',
      resolution_width: String(s.resolutionWidth),
      resolution_height: String(s.resolutionHeight),
      quickPlayMultiplayer: `${inst.server.host}:${inst.server.port}`,
      natives_directory: p.nativesDir,
      launcher_name: LAUNCHER_NAME,
      launcher_version: launcherVersion,
      classpath: p.classpath.join(delimiter),
      classpath_separator: delimiter,
      library_directory: this.dirs().libraries
    };
    const args = buildArguments({ version: p.version, env, ctx, minRamMb: s.minRamMb, maxRamMb: s.maxRamMb, extraJvm: splitArgs(s.jvmArgs), loggingArg: p.loggingArg });
    if (s.fullscreen) args.push('--fullscreen');
    return { java: p.javaPath, args };
  }

  /** Starts the game. No shell is involved; arguments are passed as an array. */
  spawn(cmd: { java: string; args: string[] }, cwd: string): ChildProcess {
    return spawn(cmd.java, cmd.args, { cwd, shell: false, windowsHide: false, detached: false, stdio: ['ignore', 'pipe', 'pipe'] });
  }
}

function extractZip(zipPath: string, dest: string, exclude: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    yauzl.open(zipPath, { lazyEntries: true }, (err, zip) => {
      if (err || !zip) return reject(err ?? new Error('zip'));
      zip.readEntry();
      zip.on('entry', (entry: yauzl.Entry) => {
        const name = entry.fileName;
        if (name.endsWith('/') || exclude.some((e) => name.startsWith(e)) || !isSafeRelativePath(name)) return zip.readEntry();
        zip.openReadStream(entry, (e2, stream) => {
          if (e2 || !stream) return reject(e2);
          const out = join(dest, name);
          fsp
            .mkdir(dirname(out), { recursive: true })
            .then(() => fsp.writeFile(out, stream))
            .then(() => zip.readEntry(), reject);
        });
      });
      zip.on('end', () => resolve());
      zip.on('error', reject);
    });
  });
}

export { hashFile };
