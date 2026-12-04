// Generates/updates release/latest.json for the launcher's own update system.
// Usage:
//   node scripts/make-update-manifest.mjs --base-url https://github.com/OWNER/REPO/releases/download/v1.0.1 \
//        [--notes "Исправлена ошибка;Новый дизайн"] [--previous path/or/url/to/old/latest.json]
// Then upload latest.json next to the .exe files (e.g. as a GitHub Release asset) and point
// config/launcher.config.json → updates.manifestUrl at it, e.g.
//   https://github.com/OWNER/REPO/releases/latest/download/latest.json
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []));
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const baseUrl = args['base-url'];
if (!baseUrl || !baseUrl.startsWith('https://')) {
  console.error('--base-url https://... is required');
  process.exit(1);
}
const file = (name) => {
  const p = join('release', name);
  if (!existsSync(p)) return undefined;
  return { url: `${baseUrl.replace(/\/$/, '')}/${encodeURIComponent(name)}`, sha256: createHash('sha256').update(readFileSync(p)).digest('hex'), size: statSync(p).size };
};

let previous = { versions: [] };
if (args.previous) {
  previous = args.previous.startsWith('https://') ? await (await fetch(args.previous)).json() : JSON.parse(readFileSync(args.previous, 'utf8'));
}
const entry = {
  version: pkg.version,
  date: new Date().toISOString(),
  notes: (args.notes ?? '').split(';').map((s) => s.trim()).filter(Boolean),
  files: { setup: file('EchoOfTheVoid-Setup.exe'), portable: file('EchoOfTheVoid-Portable.exe') }
};
const manifest = { latest: pkg.version, versions: [entry, ...previous.versions.filter((v) => v.version !== pkg.version)] };
writeFileSync('release/latest.json', JSON.stringify(manifest, null, 2));
console.log('release/latest.json written:', JSON.stringify(entry.files, null, 2));
