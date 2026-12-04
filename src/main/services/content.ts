// Remote content: news feed and instance definitions. Both are plain JSON that is
// validated field by field; nothing from them is ever executed or rendered as HTML.
import type { InstanceDefinition, ModSpec, NewsItem } from '../../shared/types';
import { fetchJson } from './http';
import { isSafeExternalUrl, sanitizeImageUrl } from './security';
import { assertNeoForgeMatches, isValidNeoForgeVersion, neoForgePrefix } from '../launcher/neoforge';

const str = (v: unknown, max: number): string | null => (typeof v === 'string' ? v.trim().slice(0, max) : null);

export function sanitizeNews(raw: unknown): NewsItem[] {
  const items = (raw as { items?: unknown })?.items;
  if (!Array.isArray(items)) throw new Error('Некорректный формат новостей: ожидается { "items": [...] }');
  const out: NewsItem[] = [];
  for (const it of items.slice(0, 50)) {
    if (!it || typeof it !== 'object') continue;
    const o = it as Record<string, unknown>;
    const title = str(o.title, 160);
    const date = str(o.date, 40);
    if (!title || !date || Number.isNaN(Date.parse(date))) continue;
    out.push({
      id: (str(o.id, 80) || `${date}-${title}`).replace(/[^\w\-.:]/g, '_'),
      title,
      date: new Date(date).toISOString(),
      description: str(o.description, 4000) ?? '',
      image: sanitizeImageUrl(o.image),
      url: isSafeExternalUrl(o.url) ? (o.url as string) : null,
      tag: str(o.tag, 32)
    });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

export async function loadNews(url: string, fallback: unknown): Promise<NewsItem[]> {
  if (url) {
    try {
      return sanitizeNews(await fetchJson(url, {}, 2 * 1024 * 1024));
    } catch {
      /* fall through to bundled news */
    }
  }
  return sanitizeNews(fallback);
}

const ID_RE = /^[a-z0-9][a-z0-9-_]{0,63}$/;
const VERSION_RE = /^[\w.\-+ ]{1,64}$/;
const HOST_RE = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i;

function validateMod(m: unknown): ModSpec {
  const o = m as Record<string, unknown>;
  const project = str(o?.project, 64);
  if (!project || !/^[\w-]+$/.test(project)) throw new Error('mods[].project');
  const role = o.role === 'voice' || o.role === 'emotes' || o.role === 'library' ? o.role : null;
  if (!role) throw new Error('mods[].role');
  const version = str(o.version, 64) ?? 'latest';
  if (!VERSION_RE.test(version)) throw new Error('mods[].version');
  return { project, role, version, required: o.required !== false };
}

export function validateInstances(raw: unknown): InstanceDefinition[] {
  const list = (raw as { instances?: unknown })?.instances;
  if (!Array.isArray(list) || list.length === 0) throw new Error('instances: ожидается непустой массив');
  return list.slice(0, 20).map((i, idx) => {
    const o = i as Record<string, unknown>;
    const fail = (f: string) => new Error(`instances[${idx}].${f}: некорректное значение`);
    const id = str(o.id, 64);
    if (!id || !ID_RE.test(id)) throw fail('id');
    const mc = str(o.minecraftVersion, 32);
    if (!mc || !VERSION_RE.test(mc)) throw fail('minecraftVersion');
    const lo = o.loader as Record<string, unknown> | undefined;
    let loader: InstanceDefinition['loader'];
    if (lo?.type === 'vanilla') loader = { type: 'vanilla' };
    else if (lo?.type === 'fabric' && typeof lo.version === 'string' && VERSION_RE.test(lo.version)) loader = { type: 'fabric', version: lo.version };
    else if (lo?.type === 'neoforge' && typeof lo.version === 'string' && (lo.version === 'latest' || isValidNeoForgeVersion(lo.version))) {
      try {
        if (lo.version !== 'latest') assertNeoForgeMatches(lo.version, mc);
        else neoForgePrefix(mc);
      } catch {
        throw fail('loader');
      }
      loader = { type: 'neoforge', version: lo.version };
    }
    else throw fail('loader');
    const srv = o.server as Record<string, unknown> | undefined;
    const host = str(srv?.host, 253) ?? '';
    if (host && !HOST_RE.test(host)) throw fail('server.host');
    const port = Number(srv?.port ?? 25565);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw fail('server.port');
    const channels: InstanceDefinition['modChannels'] = Array.isArray(o.modChannels) ? o.modChannels.filter((c): c is 'release' | 'beta' | 'alpha' => c === 'release' || c === 'beta' || c === 'alpha') : ['release'];
    const accent = typeof o.accent === 'string' && /^#[0-9a-f]{6}$/i.test(o.accent) ? o.accent : undefined;
    return {
      id,
      name: str(o.name, 64) || id,
      description: str(o.description, 600) ?? '',
      minecraftVersion: mc,
      loader,
      server: { host, port },
      mods: Array.isArray(o.mods) ? o.mods.slice(0, 16).map(validateMod) : [],
      modChannels: channels.length ? channels : ['release' as const],
      accent
    } satisfies InstanceDefinition;
  });
}

export async function loadInstances(remoteUrl: string, bundled: unknown, cached: unknown): Promise<{ list: InstanceDefinition[]; remote?: unknown }> {
  if (remoteUrl) {
    try {
      const remote = await fetchJson(remoteUrl, {}, 512 * 1024);
      return { list: validateInstances(remote), remote };
    } catch {
      /* offline or invalid: fall back */
    }
  }
  if (cached) {
    try {
      return { list: validateInstances(cached) };
    } catch {
      /* ignore */
    }
  }
  return { list: validateInstances(bundled) };
}
