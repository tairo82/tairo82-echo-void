// Integration test: real download of Minecraft + mod loader (NeoForge/Fabric) + client components + Java from
// official sources, followed by a real game start. Used by scripts/integration-test.mjs.
// NOTE: launches with a dummy (offline) session token, only to verify the engine — the
// launcher UI itself never launches without a real Microsoft/Minecraft session.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LaunchEngine } from '../../src/main/launcher/engine';
import { validateInstances } from '../../src/main/services/content';
import { modsReport } from '../../src/main/launcher/mods';

const gameDir = resolve(process.argv[2] ?? '.test-tmp/game');
const mode = (process.argv[3] as 'quick' | 'full') ?? 'quick';
const runSeconds = Number(process.argv[4] ?? 90);
const inst = validateInstances(JSON.parse(readFileSync('config/instances.json', 'utf8')))[0];
// Optional 4th argument: server host[:port] to auto-connect to (quick play).
const [joinHost, joinPort] = (process.argv[5] ?? '').split(':');
inst.server.host = joinHost ?? '';
if (joinPort) inst.server.port = Number(joinPort);

let lastStage = '';
const t0 = Date.now();
const engine = new LaunchEngine(
  { gameDir, javaPath: 'auto', minRamMb: 1024, maxRamMb: 3072, jvmArgs: '', resolutionWidth: 1280, resolutionHeight: 720, fullscreen: false, autoConnect: Boolean(joinHost) },
  {
    progress: (p) => {
      if (p.stage !== lastStage) {
        console.log(`[stage] ${p.stage} ${p.message ?? ''} (+${((Date.now() - t0) / 1000).toFixed(1)}s)`);
        lastStage = p.stage;
      }
    },
    log: (l, t) => console.log(`[${l}] ${t}`)
  }
);

const prepared = await engine.prepare(inst, mode);
console.log(`[result] prepared in ${((Date.now() - t0) / 1000).toFixed(1)}s; classpath=${prepared.classpath.length} java=${prepared.javaPath}`);
const report = await modsReport(inst, prepared.instanceDir);
console.log('[mods]', JSON.stringify(report.mods.map((m) => [m.title, m.versionNumber, m.installed, m.compatible])));
if (runSeconds <= 0) process.exit(0);

const cmd = engine.buildCommand(prepared, inst, { username: 'EngineTest', uuid: '00000000000000000000000000000000', accessToken: '0', xuid: '0', userType: 'msa' }, '1.0.0');
const proc = engine.spawn(cmd, prepared.instanceDir);
const markers = { loader: false, mods: false, render: false, sound: false, joined: false };
const check = (line: string) => {
  if (/Loading \d+ mods|Launching target 'forgeclient'|ModLauncher running/.test(line)) markers.loader = true;
  if (/voicechat|emotecraft|Emotecraft/i.test(line)) markers.mods = true;
  if (/Backend library: LWJGL|OpenGL|Created: .*atlas/i.test(line)) markers.render = true;
  if (/Sound engine started|OpenAL initialized/i.test(line)) markers.sound = true;
  if (/Connecting to |joined the game|Loaded \d+ advancements|voicechat.*(Connected|Sending secret request)/i.test(line)) markers.joined = true;
};
proc.stdout!.on('data', (b) => b.toString().split('\n').forEach((l: string) => { if (l.trim()) { console.log('[game]', l); check(l); } }));
proc.stderr!.on('data', (b) => b.toString().split('\n').forEach((l: string) => { if (l.trim()) { console.log('[game:err]', l); check(l); } }));
const timer = setTimeout(() => { console.log('[result] time limit reached, stopping game'); proc.kill(); }, runSeconds * 1000);
proc.on('exit', (code) => {
  clearTimeout(timer);
  console.log(`[result] game exited code=${code} markers=${JSON.stringify(markers)}`);
});
