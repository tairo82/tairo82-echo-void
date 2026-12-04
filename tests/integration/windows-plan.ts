// Verifies the Windows download plan against the real official metadata, from any OS:
// every library/runtime file the launcher would fetch on Windows x64 must exist (HTTP HEAD).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resolveLibraries } from '../../src/main/launcher/version';
import { LaunchEngine } from '../../src/main/launcher/engine';
import { fetchJson, request } from '../../src/main/services/http';
import { validateInstances } from '../../src/main/services/content';

const inst = validateInstances(JSON.parse(readFileSync('config/instances.json', 'utf8')))[0];
const win = { os: 'windows' as const, arch: 'x64', osVersion: '10.0.22631', features: {} };
const engine = new LaunchEngine(
  { gameDir: resolve('.test-tmp/plan'), javaPath: 'auto', minRamMb: 1024, maxRamMb: 2048, jvmArgs: '', resolutionWidth: 1, resolutionHeight: 1, fullscreen: false, autoConnect: false },
  { progress: () => {}, log: () => {} },
  win
);
const { effective, vanilla, neoforge } = await engine.resolveVersion(inst, 'quick');
const libs = resolveLibraries(effective, 'C:\\libs', win);
if (neoforge) libs.push(...resolveLibraries({ ...neoforge.version, libraries: neoforge.profile.libraries }, 'C:\\libs', win));
const winNatives = libs.filter((l) => /natives-windows/.test(l.url));
const otherNatives = libs.filter((l) => /natives-(linux|macos|osx)/.test(l.url));
console.log(`${effective.id}: windows libraries ${libs.length}, windows natives ${winNatives.length}, foreign natives ${otherNatives.length}`);
if (otherNatives.length) throw new Error('foreign natives selected for Windows');
let missing = 0;
for (let i = 0; i < libs.length; i += 10) {
  await Promise.all(libs.slice(i, i + 10).map(async (l) => {
    const r = await request(l.url, { method: 'HEAD' });
    if (!r.ok) { missing++; console.log('MISSING', r.status, l.url); }
  }));
}
const rt = await fetchJson<Record<string, Record<string, Array<{ manifest: { url: string }; version: { name: string } }>>>>('https://launchermeta.mojang.com/v1/products/java-runtime/2ec0cc96c44e5a76b9c8b7c39df7210883d12871/all.json');
const comp = vanilla.javaVersion!.component;
const entry = rt['windows-x64'][comp][0];
const files = (await fetchJson<{ files: Record<string, { type: string }> }>(entry.manifest.url)).files;
console.log(`java runtime ${comp} ${entry.version.name} for windows-x64: ${Object.keys(files).length} entries, javaw.exe=${'bin/javaw.exe' in files}`);
if (!('bin/javaw.exe' in files)) throw new Error('javaw.exe missing in runtime');
console.log(missing === 0 ? 'RESULT: all Windows downloads resolvable' : `RESULT: ${missing} missing`);
process.exit(missing ? 1 : 0);
