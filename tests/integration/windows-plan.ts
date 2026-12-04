// Verifies the Windows download plan against the real official metadata, from any OS:
// every library/runtime file the launcher would fetch on Windows x64 must exist (HTTP HEAD).
import { readFileSync } from 'node:fs';
import { resolveLibraries, mergeVersions, type VersionJson } from '../../src/main/launcher/version';
import { fetchJson, request } from '../../src/main/services/http';
import { validateInstances } from '../../src/main/services/content';

const inst = validateInstances(JSON.parse(readFileSync('config/instances.json', 'utf8')))[0];
const win = { os: 'windows' as const, arch: 'x64', osVersion: '10.0.22631', features: {} };
const manifest = await fetchJson<{ versions: Array<{ id: string; url: string }> }>('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
const vanilla = await fetchJson<VersionJson>(manifest.versions.find((v) => v.id === inst.minecraftVersion)!.url);
const loader = inst.loader.type === 'fabric' ? inst.loader.version : '';
const fabric = await fetchJson<VersionJson>(`https://meta.fabricmc.net/v2/versions/loader/${inst.minecraftVersion}/${loader}/profile/json`);
const libs = resolveLibraries(mergeVersions(fabric, vanilla), 'C:\\libs', win);
const winNatives = libs.filter((l) => /natives-windows/.test(l.url));
const otherNatives = libs.filter((l) => /natives-(linux|macos)/.test(l.url));
console.log(winNatives.map((l) => l.url.split('/').pop()).join(' '));
console.log(`windows libraries: ${libs.length}, windows natives: ${winNatives.length}, foreign natives: ${otherNatives.length}`);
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
