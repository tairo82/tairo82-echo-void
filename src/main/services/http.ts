// Network helpers: allow-listed JSON fetching and verified, resumable-safe downloads.
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, promises as fsp } from 'node:fs';
import { dirname } from 'node:path';
import { assertAllowedUrl } from './security';

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

let fetchImpl: FetchFn = (input, init) => fetch(input, init);
const USER_AGENT = 'EchoOfTheVoidLauncher/1.0 (+https://github.com)';

/** Electron's main process swaps in `net.fetch` so the system proxy is honoured. */
export function setFetch(fn: FetchFn): void {
  fetchImpl = fn;
}

export class HttpError extends Error {
  constructor(
    message: string,
    public status: number,
    public body?: string
  ) {
    super(message);
  }
}

export async function request(url: string, init: RequestInit = {}, timeoutMs = 30000): Promise<Response> {
  assertAllowedUrl(url);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new Error(`Таймаут запроса: ${new URL(url).hostname}`)), timeoutMs);
  const outer = init.signal;
  const onAbort = () => ctrl.abort(outer?.reason);
  outer?.addEventListener('abort', onAbort);
  try {
    const headers = new Headers(init.headers);
    if (!headers.has('User-Agent')) headers.set('User-Agent', USER_AGENT);
    const res = await fetchImpl(url, { ...init, headers, signal: ctrl.signal, redirect: 'follow' });
    // Redirects must also land on a trusted host.
    if (res.url && res.url !== url) assertAllowedUrl(res.url);
    return res;
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', onAbort);
  }
}

export async function fetchJson<T = unknown>(url: string, init: RequestInit = {}, maxBytes = 50 * 1024 * 1024): Promise<T> {
  const res = await request(url, { ...init, headers: { Accept: 'application/json', ...(init.headers as Record<string, string>) } });
  const text = await res.text();
  if (!res.ok) throw new HttpError(`HTTP ${res.status} при запросе ${new URL(url).hostname}`, res.status, text.slice(0, 2000));
  if (text.length > maxBytes) throw new Error('Ответ слишком большой');
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Некорректный JSON от ${new URL(url).hostname}`);
  }
}

export type HashAlgo = 'sha1' | 'sha256' | 'sha512';
export interface ExpectedHash {
  algo: HashAlgo;
  value: string;
}

export async function hashFile(path: string, algo: HashAlgo): Promise<string> {
  const h = createHash(algo);
  await new Promise<void>((resolve, reject) => {
    const s = createReadStream(path);
    s.on('data', (c) => h.update(c));
    s.on('end', () => resolve());
    s.on('error', reject);
  });
  return h.digest('hex');
}

export async function fileSize(path: string): Promise<number | null> {
  try {
    return (await fsp.stat(path)).size;
  } catch {
    return null;
  }
}

/**
 * Returns true if the file exists and matches the expected size/hash.
 * In `quick` mode only the size is compared when a size is known (used for
 * thousands of asset objects); `full` mode always hashes.
 */
export async function isFileValid(path: string, size: number | undefined, hash: ExpectedHash | undefined, mode: 'quick' | 'full'): Promise<boolean> {
  const actual = await fileSize(path);
  if (actual === null) return false;
  if (size !== undefined && size > 0 && actual !== size) return false;
  if (!hash) return size !== undefined ? true : actual > 0;
  if (mode === 'quick' && size !== undefined && size > 0) return true;
  return (await hashFile(path, hash.algo)).toLowerCase() === hash.value.toLowerCase();
}

export interface DownloadOptions {
  url: string;
  dest: string;
  size?: number;
  hash?: ExpectedHash;
  signal?: AbortSignal;
  onBytes?: (delta: number) => void;
  retries?: number;
}

/** Downloads to `<dest>.part`, verifies size + hash, then atomically renames. */
export async function downloadFile(opts: DownloadOptions): Promise<void> {
  const retries = opts.retries ?? 3;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (opts.signal?.aborted) throw opts.signal.reason ?? new Error('Отменено');
    let counted = 0;
    try {
      await downloadOnce(opts, (d) => {
        counted += d;
        opts.onBytes?.(d);
      });
      return;
    } catch (e) {
      lastErr = e;
      if (counted) opts.onBytes?.(-counted); // roll back progress of the failed attempt
      if (opts.signal?.aborted || e instanceof IntegrityError && attempt >= 1) break;
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

export class IntegrityError extends Error {}

async function downloadOnce(opts: DownloadOptions, onBytes: (d: number) => void): Promise<void> {
  const res = await request(opts.url, { signal: opts.signal }, 120000);
  if (!res.ok || !res.body) throw new HttpError(`HTTP ${res.status}: ${opts.url}`, res.status);
  await fsp.mkdir(dirname(opts.dest), { recursive: true });
  const part = `${opts.dest}.part`;
  const hasher = opts.hash ? createHash(opts.hash.algo) : null;
  const out = createWriteStream(part);
  let written = 0;
  try {
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      written += value.byteLength;
      if (opts.size && written > opts.size) throw new IntegrityError(`Файл больше ожидаемого: ${opts.url}`);
      hasher?.update(value);
      if (!out.write(value)) await new Promise<void>((r) => out.once('drain', () => r()));
      onBytes(value.byteLength);
    }
    await new Promise<void>((resolve, reject) => out.end((err?: Error | null) => (err ? reject(err) : resolve())));
  } catch (e) {
    out.destroy();
    await fsp.rm(part, { force: true });
    throw e;
  }
  if (opts.size && written !== opts.size) {
    await fsp.rm(part, { force: true });
    throw new IntegrityError(`Размер не совпадает (${written} ≠ ${opts.size}): ${opts.url}`);
  }
  if (hasher && opts.hash) {
    const got = hasher.digest('hex');
    if (got.toLowerCase() !== opts.hash.value.toLowerCase()) {
      await fsp.rm(part, { force: true });
      throw new IntegrityError(`Контрольная сумма ${opts.hash.algo} не совпадает: ${opts.url}`);
    }
  }
  await fsp.rm(opts.dest, { force: true });
  await fsp.rename(part, opts.dest);
}

/** Runs async tasks with bounded concurrency; stops at the first error. */
export async function runPool<T>(items: T[], concurrency: number, worker: (item: T, index: number) => Promise<void>, signal?: AbortSignal): Promise<void> {
  let next = 0;
  let failed: unknown = null;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (failed === null && next < items.length) {
      if (signal?.aborted) throw signal.reason ?? new Error('Отменено');
      const i = next++;
      try {
        await worker(items[i], i);
      } catch (e) {
        failed = failed ?? e;
        throw e;
      }
    }
  });
  const results = await Promise.allSettled(runners);
  if (failed !== null) throw failed;
  for (const r of results) if (r.status === 'rejected') throw r.reason;
}
