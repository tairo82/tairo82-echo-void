import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { assertNeoForgeMatches, consoleJava, neoForgePrefix, neoForgeProcessorOutputs, pickLatestNeoForge } from '../src/main/launcher/neoforge';
import { buildArguments, mergeVersions, resolveLibraries, type VersionJson } from '../src/main/launcher/version';
import { assertAllowedUrl } from '../src/main/services/security';
import type { Env } from '../src/main/launcher/rules';

const win: Env = { os: 'windows', arch: 'x64', osVersion: '10.0.22631', features: {} };

// Shape of the real neoforge-21.1.268.json produced by the official installer (trimmed).
const neo: VersionJson = {
  id: 'neoforge-21.1.268',
  inheritsFrom: '1.21.1',
  type: 'release',
  mainClass: 'cpw.mods.bootstraplauncher.BootstrapLauncher',
  arguments: {
    game: ['--fml.neoForgeVersion', '21.1.268', '--fml.fmlVersion', '4.0.45', '--fml.mcVersion', '1.21.1', '--fml.neoFormVersion', '20240808.144430', '--launchTarget', 'forgeclient'],
    jvm: ['-DignoreList=client-extra,${version_name}.jar', '-DlibraryDirectory=${library_directory}', '-p', '${library_directory}/cpw/mods/bootstraplauncher/2.0.2/bootstraplauncher-2.0.2.jar${classpath_separator}${library_directory}/x.jar', '--add-modules', 'ALL-MODULE-PATH']
  },
  libraries: [
    { name: 'org.ow2.asm:asm:9.10.1', downloads: { artifact: { path: 'org/ow2/asm/asm/9.10.1/asm-9.10.1.jar', url: 'https://maven.neoforged.net/releases/org/ow2/asm/asm/9.10.1/asm-9.10.1.jar', sha1: 'a', size: 1 } } }
  ]
};
const vanilla: VersionJson = {
  id: '1.21.1',
  type: 'release',
  mainClass: 'net.minecraft.client.main.Main',
  arguments: { game: ['--username', '${auth_player_name}', '--version', '${version_name}'], jvm: ['-cp', '${classpath}'] },
  javaVersion: { component: 'java-runtime-delta', majorVersion: 21 },
  libraries: [
    { name: 'org.ow2.asm:asm:9.6', downloads: { artifact: { path: 'org/ow2/asm/asm/9.6/asm-9.6.jar', url: 'https://libraries.minecraft.net/asm.jar', sha1: 'b', size: 1 } } },
    { name: 'com.mojang:brigadier:1.3.10', downloads: { artifact: { path: 'com/mojang/brigadier/1.3.10/brigadier-1.3.10.jar', url: 'https://libraries.minecraft.net/b.jar', sha1: 'c', size: 1 } } }
  ]
};

describe('neoforge', () => {
  it('maps Minecraft versions to NeoForge prefixes', () => {
    expect(neoForgePrefix('1.21.1')).toBe('21.1.');
    expect(neoForgePrefix('1.21')).toBe('21.0.');
    expect(() => neoForgePrefix('26.3')).toThrow();
    expect(() => neoForgePrefix('1.19.2')).toThrow();
  });
  it('picks the newest stable build for the Minecraft version only', () => {
    const list = ['21.1.9', '21.1.268', '21.1.30', '21.1.300-beta', '21.4.150', '21.0.167'];
    expect(pickLatestNeoForge(list, '1.21.1')).toBe('21.1.268');
    expect(pickLatestNeoForge(list, '1.21')).toBe('21.0.167');
    expect(pickLatestNeoForge(list, '1.21.3')).toBeUndefined();
  });
  it('rejects builds for another Minecraft version', () => {
    expect(() => assertNeoForgeMatches('21.1.268', '1.21.1')).not.toThrow();
    expect(() => assertNeoForgeMatches('21.4.150', '1.21.1')).toThrow();
    expect(() => assertNeoForgeMatches('../21.1.1', '1.21.1')).toThrow();
  });
  it('knows the files the installer processors must produce', () => {
    expect(neoForgeProcessorOutputs(neo, 'L')).toEqual([
      join('L', 'net', 'neoforged', 'neoforge', '21.1.268', 'neoforge-21.1.268-client.jar'),
      join('L', 'net', 'minecraft', 'client', '1.21.1-20240808.144430', 'client-1.21.1-20240808.144430-srg.jar'),
      join('L', 'net', 'minecraft', 'client', '1.21.1-20240808.144430', 'client-1.21.1-20240808.144430-extra.jar')
    ]);
    expect(() => neoForgeProcessorOutputs({ ...neo, arguments: { game: [] } }, 'L')).toThrow();
  });
  it('merges over vanilla and builds a BootstrapLauncher command', () => {
    const eff = mergeVersions(neo, vanilla);
    expect(eff.id).toBe('neoforge-21.1.268');
    expect(eff.javaVersion?.majorVersion).toBe(21);
    const libs = resolveLibraries(eff, 'C:\\libs', win);
    expect(libs.map((l) => l.url)).toEqual(['https://maven.neoforged.net/releases/org/ow2/asm/asm/9.10.1/asm-9.10.1.jar', 'https://libraries.minecraft.net/b.jar']);
    const args = buildArguments({
      version: eff,
      env: win,
      ctx: { version_name: eff.id, library_directory: 'C:/libs', classpath_separator: ';', classpath: 'cp', auth_player_name: 'P' },
      minRamMb: 1024,
      maxRamMb: 4096,
      extraJvm: []
    });
    expect(args).toContain('-DignoreList=client-extra,neoforge-21.1.268.jar');
    expect(args).toContain('C:/libs/cpw/mods/bootstraplauncher/2.0.2/bootstraplauncher-2.0.2.jar;C:/libs/x.jar');
    expect(args[args.indexOf('cpw.mods.bootstraplauncher.BootstrapLauncher') + 1]).toBe('--username');
    expect(args).toContain('forgeclient');
  });
  it('uses console java for the installer', () => {
    expect(consoleJava('/opt/java/bin/java')).toBe('/opt/java/bin/java');
  });
  it('allows the official NeoForge maven only', () => {
    expect(() => assertAllowedUrl('https://maven.neoforged.net/releases/net/neoforged/neoforge/21.1.268/neoforge-21.1.268-installer.jar')).not.toThrow();
    expect(() => assertAllowedUrl('https://maven.neoforged.net.evil.example/x.jar')).toThrow();
    expect(() => assertAllowedUrl('http://maven.neoforged.net/x.jar')).toThrow();
  });
});
