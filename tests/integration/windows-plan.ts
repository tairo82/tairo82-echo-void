// Verifies the Windows download plan against the real official metadata, from any OS:
// every library/runtime file the launcher would fetch on Windows x64 must exist (HTTP HEAD).
import { readFileSync } from 'node:fs';
import yauzl from 'yauzl';
import { resolveLibraries, mergeVersions, type VersionJson, type Library } from '../../src/main/launcher/version';
import { fetchJson, request } from '../../src/main/services/http';
import { validateInstances } from '../../src/main/services/content';
import { NEOFORGE_MAVEN } from '../../src/main/launcher/neoforge';

/** Reads one JSON entry from a zip held in memory. */
function zipJson<T>(buf: Buffer, name: string): Promise<T> {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(buf, { lazyEntries: true }, (err, zip) => {
      if (err || !zip) return reject(err);
      zip.readEntry();
      zip.on('entry', (e: yauzl.Entry) => {
        if (e.fileName !== name) return zip.readEntry();
        zip.openReadStream(e, (e2, st) => {
          if (e2 || !st) return reject(e2);
          const chunks: Buffer[] = [];
          st.on('data', (c: Buffer) => chunks.push(c));
          st.on('end', () => resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')) as T));
        });
      });
      zip.on('end', () => reject(new Error(`${name} not found`)));
    });
  });
}

const inst = validateInstances(JSON.parse(readFileSync('config/instances.json', 'utf8')))[0];
const win = { os: 'windows' as const, arch: 'x64', osVersion: '10.0.22631', features: {} };
const manifest = await fetchJson<{ versions: Array<{ id: string; url: string }> }>('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
const vanilla = await fetchJson<VersionJson>(manifest.versions.find((v) => v.id === inst.minecraftVersion)!.url);
let child: VersionJson;
let installerLibs: Library[] = [];
if (inst.loader.type === 'neoforge') {
  // The NeoForge profile ships inside the official installer; the installer itself also downloads
  // the libraries listed in install_profile.json (processors), so those must resolve too.
  const v = inst.loader.version;
  const res = await request(`${NEOFORGE_MAVEN}/${v}/neoforge-${v}-installer.jar`);
  if (!res.ok) throw new Error(`installer HTTP ${res.status}`);
  const jar = Buffer.from(await res.arrayBuffer());
  child = await zipJson<VersionJson>(jar, 'version.json');
  installerLibs = (await zipJson<{ libraries: Library[] }>(jar, 'install_profile.json')).libraries;
  console.log(`NeoForge ${v}: profile ${child.id}, installer libraries: ${installerLibs.length}`);
} else if (inst.loader.type === 'fabric') {
  child = await fetchJson<VersionJson>(`https://meta.fabricmc.net/v2/versions/loader/${inst.minecraftVersion}/${inst.loader.version}/profile/json`);
} else {
  child = { ...vanilla, libraries: [] };
}
const libs = [
  ...resolveLibraries(mergeVersions(child, vanilla), 'C:\\libs', win),
  ...resolveLibraries({ ...vanilla, libraries: installerLibs }, 'C:\\libs', win)
];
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
console.log(`java runtime ${comp} ${entry.version.name} for windows-x64: ${Object.keys(files).length} entries, javaw.exe=${'bin/javaw.exe' in files}, java.exe=${'bin/java.exe' in files}`);
if (!('bin/javaw.exe' in files)) throw new Error('javaw.exe missing in runtime');
if (!('bin/java.exe' in files)) throw new Error('java.exe (needed by the NeoForge installer) missing in runtime');
console.log(missing === 0 ? 'RESULT: all Windows downloads resolvable' : `RESULT: ${missing} missing`);
process.exit(missing ? 1 : 0);
