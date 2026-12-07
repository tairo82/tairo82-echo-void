// URL / source validation. Every network request and every download made by the
// launcher must go through `assertAllowedUrl` so that remote configs (news,
// instances, update manifests) cannot make the launcher fetch from arbitrary hosts.

/** Official Minecraft / Mojang, Microsoft auth, and the mod/loader sources we rely on. */
export const BASE_ALLOWED_HOSTS: readonly string[] = [
  // Mojang / Minecraft (official)
  'piston-meta.mojang.com',
  'piston-data.mojang.com',
  'launchermeta.mojang.com',
  'launcher.mojang.com',
  'libraries.minecraft.net',
  'resources.download.minecraft.net',
  'textures.minecraft.net',
  // Microsoft / Xbox / Minecraft Services (official auth)
  'login.microsoftonline.com',
  'login.live.com',
  'user.auth.xboxlive.com',
  'xsts.auth.xboxlive.com',
  'api.minecraftservices.com',
  // Подтверждение аккаунта для чата игроков (как при входе на сервер в online-mode)
  'sessionserver.mojang.com',
  // Fabric loader (needed for the voice chat & emotes client components)
  'meta.fabricmc.net',
  'maven.fabricmc.net',
  // NeoForge loader
  'maven.neoforged.net',
  // Modrinth (source of Simple Voice Chat / Emotecraft)
  'api.modrinth.com',
  'cdn.modrinth.com'
];

let extraHosts = new Set<string>();

export function setTrustedHosts(hosts: string[]): void {
  extraHosts = new Set(hosts.map((h) => h.toLowerCase().trim()).filter(isValidHostname));
}

export function addTrustedHostFromUrl(url: string): void {
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' && isValidHostname(u.hostname)) extraHosts.add(u.hostname.toLowerCase());
  } catch {
    /* ignore */
  }
}

export function isValidHostname(h: string): boolean {
  return /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(h);
}

export function isAllowedHost(host: string): boolean {
  const h = host.toLowerCase();
  return BASE_ALLOWED_HOSTS.includes(h) || extraHosts.has(h);
}

export class UntrustedUrlError extends Error {}

/** Throws unless `url` is https:// on an allow-listed host, without credentials. */
export function assertAllowedUrl(url: string): URL {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new UntrustedUrlError(`Некорректный URL: ${String(url).slice(0, 200)}`);
  }
  if (u.protocol !== 'https:') throw new UntrustedUrlError(`Разрешены только HTTPS-источники: ${u.origin}`);
  if (u.username || u.password) throw new UntrustedUrlError('URL с учётными данными запрещён');
  if (!isAllowedHost(u.hostname)) throw new UntrustedUrlError(`Источник не входит в список доверенных: ${u.hostname}`);
  return u;
}

/** URL that may be opened in the user's browser: http(s) only, no credentials. */
export function isSafeExternalUrl(url: unknown): url is string {
  if (typeof url !== 'string' || url.length > 2048) return false;
  try {
    const u = new URL(url);
    return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password;
  } catch {
    return false;
  }
}

/** Images shown in the renderer: https only (rendered as <img>, never executed). */
export function sanitizeImageUrl(url: unknown): string | null {
  if (typeof url !== 'string' || url.length > 2048) return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.username && !u.password ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Ensure a relative path coming from remote metadata cannot escape its base directory. */
export function isSafeRelativePath(p: string): boolean {
  if (!p || p.length > 512) return false;
  if (p.includes('\0')) return false;
  if (/^[a-zA-Z]:/.test(p) || p.startsWith('/') || p.startsWith('\\')) return false;
  return !p.split(/[\\/]+/).some((seg) => seg === '..');
}
