// Evaluation of the `rules` blocks used in Mojang version JSON files.
import os from 'node:os';

export type OsName = 'windows' | 'osx' | 'linux';

export interface Rule {
  action: 'allow' | 'disallow';
  os?: { name?: string; arch?: string; version?: string; versionRange?: { min?: string; max?: string } };
  features?: Record<string, boolean>;
}

export interface Env {
  os: OsName;
  arch: string; // 'x86' | 'x64' | 'arm64'
  osVersion: string; // e.g. 10.0.22631
  features: Record<string, boolean>;
}

/** Compares dotted numeric versions: returns <0, 0, >0 */
export function compareDotted(a: string, b: string): number {
  const pa = a.split(/[.\-+]/).map((x) => parseInt(x, 10) || 0);
  const pb = b.split(/[.\-+]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

function ruleMatches(rule: Rule, env: Env): boolean {
  if (rule.os) {
    if (rule.os.name && rule.os.name !== env.os) return false;
    if (rule.os.arch && rule.os.arch !== env.arch) return false;
    if (rule.os.version) {
      try {
        if (!new RegExp(rule.os.version).test(env.osVersion)) return false;
      } catch {
        return false;
      }
    }
    const range = rule.os.versionRange;
    if (range) {
      if (range.min && compareDotted(env.osVersion, range.min) < 0) return false;
      // Mojang ranges are half-open: [min, max)
      if (range.max && compareDotted(env.osVersion, range.max) >= 0) return false;
    }
  }
  if (rule.features) {
    for (const [k, v] of Object.entries(rule.features)) {
      if (Boolean(env.features[k]) !== v) return false;
    }
  }
  return true;
}

/** Mojang semantics: no rules => allowed; otherwise the last matching rule wins, default disallow. */
export function rulesAllow(rules: Rule[] | undefined, env: Env): boolean {
  if (!rules || rules.length === 0) return true;
  let allowed = false;
  for (const r of rules) if (ruleMatches(r, env)) allowed = r.action === 'allow';
  return allowed;
}

export function currentEnv(features: Record<string, boolean> = {}): Env {
  const p = process.platform;
  const name: OsName = p === 'win32' ? 'windows' : p === 'darwin' ? 'osx' : 'linux';
  const arch = process.arch === 'ia32' ? 'x86' : process.arch;
  return { os: name, arch, osVersion: os.release(), features };
}
