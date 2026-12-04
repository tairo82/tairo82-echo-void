import { describe, expect, it } from 'vitest';
import { compareDotted, rulesAllow, type Env } from '../src/main/launcher/rules';
import { buildArguments, mavenPath, mergeVersions, resolveLibraries, splitArgs, type VersionJson } from '../src/main/launcher/version';

const win: Env = { os: 'windows', arch: 'x64', osVersion: '10.0.22631', features: {} };
const oldWin: Env = { ...win, osVersion: '10.0.17000' };

describe('rules', () => {
  it('allows when no rules', () => expect(rulesAllow(undefined, win)).toBe(true));
  it('last matching rule wins', () => {
    const rules = [{ action: 'allow' as const }, { action: 'disallow' as const, os: { name: 'windows' } }];
    expect(rulesAllow(rules, win)).toBe(false);
    expect(rulesAllow(rules, { ...win, os: 'linux' })).toBe(true);
  });
  it('handles versionRange (26.x ZGC / G1 split)', () => {
    const zgc = [{ action: 'allow' as const, os: { name: 'windows', versionRange: { min: '10.0.17134' } } }];
    const g1 = [{ action: 'allow' as const, os: { name: 'windows', versionRange: { max: '10.0.17134' } } }];
    expect(rulesAllow(zgc, win)).toBe(true);
    expect(rulesAllow(g1, win)).toBe(false);
    expect(rulesAllow(zgc, oldWin)).toBe(false);
    expect(rulesAllow(g1, oldWin)).toBe(true);
  });
  it('features', () => {
    const r = [{ action: 'allow' as const, features: { has_custom_resolution: true } }];
    expect(rulesAllow(r, win)).toBe(false);
    expect(rulesAllow(r, { ...win, features: { has_custom_resolution: true } })).toBe(true);
  });
  it('compareDotted', () => {
    expect(compareDotted('10.0.22631', '10.0.17134')).toBeGreaterThan(0);
    expect(compareDotted('1.2', '1.2.0')).toBe(0);
  });
});

describe('version', () => {
  it('mavenPath', () => {
    expect(mavenPath('net.fabricmc:fabric-loader:0.20.1')).toBe('net/fabricmc/fabric-loader/0.20.1/fabric-loader-0.20.1.jar');
    expect(mavenPath('org.lwjgl:lwjgl:3.3.3:natives-windows')).toBe('org/lwjgl/lwjgl/3.3.3/lwjgl-3.3.3-natives-windows.jar');
    expect(mavenPath('a.b:c:1@zip')).toBe('a/b/c/1/c-1.zip');
  });

  const parent: VersionJson = {
    id: '26.3',
    mainClass: 'net.minecraft.client.main.Main',
    arguments: {
      game: ['--username', '${auth_player_name}', { rules: [{ action: 'allow', features: { is_quick_play_multiplayer: true } }], value: ['--quickPlayMultiplayer', '${quickPlayMultiplayer}'] }, { rules: [{ action: 'allow', features: { has_quick_plays_support: true } }], value: ['--quickPlayPath', '${quickPlayPath}'] }],
      jvm: ['-Djava.library.path=${natives_directory}', '-cp', '${classpath}'],
      'default-user-jvm': [{ value: ['-Xms2G', '-Xmx4G', '-XX:+UseCompactObjectHeaders'] }]
    },
    libraries: [
      { name: 'org.ow2.asm:asm:9.6', downloads: { artifact: { path: 'org/ow2/asm/asm/9.6/asm-9.6.jar', url: 'https://libraries.minecraft.net/x.jar', sha1: 'a', size: 1 } } },
      { name: 'com.mojang:jtracy:1:natives-linux', rules: [{ action: 'allow', os: { name: 'linux' } }], downloads: { artifact: { path: 'jt-linux.jar', url: 'https://libraries.minecraft.net/l.jar', sha1: 'b', size: 1 } } },
      { name: 'com.mojang:jtracy:1:natives-windows', rules: [{ action: 'allow', os: { name: 'windows' } }], downloads: { artifact: { path: 'jt-win.jar', url: 'https://libraries.minecraft.net/w.jar', sha1: 'c', size: 1 } } }
    ]
  };
  const child: VersionJson = {
    id: 'fabric-loader-0.20.1-26.3',
    inheritsFrom: '26.3',
    mainClass: 'net.fabricmc.loader.impl.launch.knot.KnotClient',
    arguments: { game: [], jvm: ['-DFabricMcEmu= net.minecraft.client.main.Main '] },
    libraries: [{ name: 'org.ow2.asm:asm:9.10.1', url: 'https://maven.fabricmc.net/', sha1: 'd', size: 2 }]
  };

  it('merges Fabric over vanilla, child libraries override parent', () => {
    const m = mergeVersions(child, parent);
    expect(m.mainClass).toBe(child.mainClass);
    expect(m.libraries.map((l) => l.name)).toEqual(['org.ow2.asm:asm:9.10.1', 'com.mojang:jtracy:1:natives-linux', 'com.mojang:jtracy:1:natives-windows']);
    expect(m.arguments?.jvm).toHaveLength(4);
  });

  it('resolves only libraries for the current OS', () => {
    const libs = resolveLibraries(mergeVersions(child, parent), '/lib', win);
    expect(libs.map((l) => l.url)).toEqual(['https://maven.fabricmc.net/org/ow2/asm/asm/9.10.1/asm-9.10.1.jar', 'https://libraries.minecraft.net/w.jar']);
    expect(libs[0].hash).toEqual({ algo: 'sha1', value: 'd' });
  });

  it('builds arguments: user RAM wins, quick play only when enabled, unset placeholders dropped', () => {
    const ctx = { auth_player_name: 'Steve', natives_directory: '/n', classpath: 'a;b', quickPlayMultiplayer: 'play.example.org:25565' };
    const args = buildArguments({ version: parent, env: { ...win, features: { is_quick_play_multiplayer: true } }, ctx, minRamMb: 1024, maxRamMb: 3072, extraJvm: ['-Xmx99G', '-XX:+Foo'] });
    expect(args.filter((a) => a.startsWith('-Xm'))).toEqual(['-Xms1024M', '-Xmx3072M']);
    expect(args).toContain('-XX:+UseCompactObjectHeaders');
    expect(args).toContain('-XX:+Foo');
    expect(args.slice(args.indexOf(parent.mainClass))).toEqual([parent.mainClass, '--username', 'Steve', '--quickPlayMultiplayer', 'play.example.org:25565']);
    const noQp = buildArguments({ version: parent, env: win, ctx, minRamMb: 1024, maxRamMb: 2048, extraJvm: [] });
    expect(noQp).not.toContain('--quickPlayMultiplayer');
  });

  it('splitArgs keeps only flags', () => {
    expect(splitArgs('-XX:+UseG1GC "-Dfoo=a b" rm -rf')).toEqual(['-XX:+UseG1GC', '-Dfoo=a b', '-rf']);
  });
});
