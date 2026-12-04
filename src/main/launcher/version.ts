// Version JSON model, inheritance merging, library resolution and argument building.
import { join } from 'node:path';
import type { Env, Rule } from './rules';
import { rulesAllow } from './rules';
import type { ExpectedHash } from '../services/http';

export interface Artifact {
  path?: string;
  sha1?: string;
  size?: number;
  url: string;
}

export interface Library {
  name: string;
  url?: string; // maven repo base (Fabric style)
  sha1?: string;
  sha256?: string;
  sha512?: string;
  size?: number;
  downloads?: { artifact?: Artifact; classifiers?: Record<string, Artifact> };
  natives?: Record<string, string>;
  extract?: { exclude?: string[] };
  rules?: Rule[];
}

export type ArgValue = string | { rules?: Rule[]; value: string | string[] };

export interface VersionJson {
  id: string;
  inheritsFrom?: string;
  type?: string;
  mainClass: string;
  minecraftArguments?: string; // legacy (< 1.13)
  arguments?: { game?: ArgValue[]; jvm?: ArgValue[]; 'default-user-jvm'?: ArgValue[] };
  assetIndex?: { id: string; sha1: string; size: number; totalSize?: number; url: string };
  assets?: string;
  downloads?: { client?: Artifact; server?: Artifact };
  javaVersion?: { component: string; majorVersion: number };
  libraries: Library[];
  logging?: { client?: { argument: string; file: { id: string; sha1: string; size: number; url: string }; type: string } };
  releaseTime?: string;
}

/** Fabric/Quilt style child + Mojang parent => single effective version. */
export function mergeVersions(child: VersionJson, parent: VersionJson): VersionJson {
  const key = (l: Library) => {
    const [g, a, , c] = l.name.split(':');
    return `${g}:${a}${c ? ':' + c : ''}`;
  };
  const childKeys = new Set(child.libraries.map(key));
  return {
    ...parent,
    ...child,
    id: child.id,
    mainClass: child.mainClass || parent.mainClass,
    libraries: [...child.libraries, ...parent.libraries.filter((l) => !childKeys.has(key(l)))],
    arguments: {
      game: [...(parent.arguments?.game ?? []), ...(child.arguments?.game ?? [])],
      jvm: [...(parent.arguments?.jvm ?? []), ...(child.arguments?.jvm ?? [])],
      'default-user-jvm': [...(parent.arguments?.['default-user-jvm'] ?? []), ...(child.arguments?.['default-user-jvm'] ?? [])]
    },
    minecraftArguments: child.minecraftArguments ?? parent.minecraftArguments,
    assetIndex: child.assetIndex ?? parent.assetIndex,
    assets: child.assets ?? parent.assets,
    downloads: child.downloads ?? parent.downloads,
    javaVersion: child.javaVersion ?? parent.javaVersion,
    logging: child.logging ?? parent.logging,
    inheritsFrom: undefined
  };
}

/** "group:artifact:version[:classifier][@ext]" => relative maven path */
export function mavenPath(name: string): string {
  let ext = 'jar';
  let coords = name;
  const at = name.indexOf('@');
  if (at >= 0) {
    ext = name.slice(at + 1);
    coords = name.slice(0, at);
  }
  const parts = coords.split(':');
  if (parts.length < 3) throw new Error(`Некорректное имя библиотеки: ${name}`);
  const [group, artifact, version, classifier] = parts;
  const file = `${artifact}-${version}${classifier ? '-' + classifier : ''}.${ext}`;
  return [...group.split('.'), artifact, version, file].join('/');
}

export interface ResolvedFile {
  url: string;
  path: string; // absolute
  size?: number;
  hash?: ExpectedHash;
  /** true when the jar contains legacy natives that must be extracted */
  natives?: { exclude: string[] };
  classpath: boolean;
}

function bestHash(l: { sha1?: string; sha256?: string; sha512?: string }): ExpectedHash | undefined {
  if (l.sha512) return { algo: 'sha512', value: l.sha512 };
  if (l.sha256) return { algo: 'sha256', value: l.sha256 };
  if (l.sha1) return { algo: 'sha1', value: l.sha1 };
  return undefined;
}

export function resolveLibraries(version: VersionJson, librariesDir: string, env: Env): ResolvedFile[] {
  const out: ResolvedFile[] = [];
  const seen = new Set<string>();
  for (const lib of version.libraries) {
    if (!rulesAllow(lib.rules, env)) continue;
    const art = lib.downloads?.artifact;
    if (art?.url) {
      const rel = art.path ?? mavenPath(lib.name);
      if (!seen.has(rel)) {
        seen.add(rel);
        out.push({ url: art.url, path: join(librariesDir, rel), size: art.size, hash: art.sha1 ? { algo: 'sha1', value: art.sha1 } : undefined, classpath: true });
      }
    } else if (!lib.downloads && lib.url) {
      const rel = mavenPath(lib.name);
      const base = lib.url.endsWith('/') ? lib.url : lib.url + '/';
      if (!seen.has(rel)) {
        seen.add(rel);
        out.push({ url: base + rel, path: join(librariesDir, rel), size: lib.size, hash: bestHash(lib), classpath: true });
      }
    }
    // Legacy natives (pre-1.19 style): separate classifier jar that has to be extracted.
    if (lib.natives) {
      const classifierTpl = lib.natives[env.os];
      if (classifierTpl) {
        const classifier = classifierTpl.replace('${arch}', env.arch === 'x86' ? '32' : '64');
        const nat = lib.downloads?.classifiers?.[classifier];
        if (nat?.url) {
          const rel = nat.path ?? mavenPath(`${lib.name}:${classifier}`);
          out.push({ url: nat.url, path: join(librariesDir, rel), size: nat.size, hash: nat.sha1 ? { algo: 'sha1', value: nat.sha1 } : undefined, natives: { exclude: lib.extract?.exclude ?? ['META-INF/'] }, classpath: false });
        }
      }
    }
  }
  return out;
}

export interface ArgContext {
  [key: string]: string;
}

export function substitute(s: string, ctx: ArgContext): string {
  return s.replace(/\$\{([a-zA-Z0-9_]+)\}/g, (m, k: string) => (k in ctx ? ctx[k] : m));
}

export function evalArgs(list: ArgValue[] | undefined, env: Env, ctx: ArgContext): string[] {
  const out: string[] = [];
  for (const a of list ?? []) {
    if (typeof a === 'string') out.push(substitute(a, ctx));
    else if (rulesAllow(a.rules, env)) {
      const vals = Array.isArray(a.value) ? a.value : [a.value];
      for (const v of vals) out.push(substitute(v, ctx));
    }
  }
  return out;
}

export interface BuildArgsInput {
  version: VersionJson;
  env: Env;
  ctx: ArgContext;
  minRamMb: number;
  maxRamMb: number;
  extraJvm: string[];
  loggingArg?: string;
}

/** Produces the final argv (without the java executable). */
export function buildArguments(input: BuildArgsInput): string[] {
  const { version, env, ctx } = input;
  const isHeap = (a: string) => /^-Xm[sx]/.test(a);
  const jvm: string[] = [];
  jvm.push(`-Xms${input.minRamMb}M`, `-Xmx${input.maxRamMb}M`);
  if (version.arguments?.jvm) {
    jvm.push(...evalArgs(version.arguments['default-user-jvm'], env, ctx).filter((a) => !isHeap(a)));
    jvm.push(...evalArgs(version.arguments.jvm, env, ctx));
  } else {
    // Legacy versions have no jvm section.
    jvm.push(`-Djava.library.path=${ctx.natives_directory}`, '-cp', ctx.classpath);
  }
  if (input.loggingArg) jvm.push(input.loggingArg);
  jvm.push(...input.extraJvm.filter((a) => !isHeap(a)));

  let game: string[];
  if (version.arguments?.game) game = evalArgs(version.arguments.game, env, ctx);
  else game = (version.minecraftArguments ?? '').split(' ').filter(Boolean).map((a) => substitute(a, ctx));

  // Remove a dangling flag whose value could not be substituted (e.g. quickPlayPath when unset).
  const cleaned: string[] = [];
  for (let i = 0; i < game.length; i++) {
    const next = game[i + 1];
    if (game[i].startsWith('--') && next !== undefined && /\$\{[^}]+\}/.test(next)) {
      i++;
      continue;
    }
    cleaned.push(game[i]);
  }
  return [...jvm, version.mainClass, ...cleaned];
}

/** Splits a user-provided JVM args string safely (no shell involved). */
export function splitArgs(s: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) out.push(m[1] ?? m[2]);
  return out.filter((a) => a.startsWith('-')).slice(0, 64);
}
