import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assertAllowedUrl, isSafeExternalUrl, isSafeRelativePath, sanitizeImageUrl } from '../src/main/services/security';
import { downloadFile, setFetch, IntegrityError, runPool } from '../src/main/services/http';

describe('security', () => {
  it('allows only https on trusted hosts', () => {
    expect(() => assertAllowedUrl('https://piston-data.mojang.com/v1/objects/x')).not.toThrow();
    expect(() => assertAllowedUrl('http://piston-data.mojang.com/x')).toThrow();
    expect(() => assertAllowedUrl('https://evil.example.com/x')).toThrow();
    expect(() => assertAllowedUrl('https://user:pw@piston-data.mojang.com/x')).toThrow();
    expect(() => assertAllowedUrl('https://piston-data.mojang.com.evil.com/x')).toThrow();
  });
  it('external links and images', () => {
    expect(isSafeExternalUrl('https://example.com')).toBe(true);
    expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeExternalUrl('file:///C:/Windows')).toBe(false);
    expect(sanitizeImageUrl('http://x.com/a.png')).toBeNull();
    expect(sanitizeImageUrl('https://x.com/a.png')).toBe('https://x.com/a.png');
  });
  it('relative paths cannot escape', () => {
    expect(isSafeRelativePath('bin/java.exe')).toBe(true);
    expect(isSafeRelativePath('../evil')).toBe(false);
    expect(isSafeRelativePath('a/../../b')).toBe(false);
    expect(isSafeRelativePath('C:\\Windows')).toBe(false);
    expect(isSafeRelativePath('/etc/passwd')).toBe(false);
  });
});

describe('downloadFile', () => {
  const body = Buffer.from('hello void '.repeat(1000));
  const sha1 = createHash('sha1').update(body).digest('hex');
  let server: Server;
  let port = 0;
  beforeAll(async () => {
    server = createServer((req, res) => res.end(req.url === '/bad' ? Buffer.from('tampered') : body));
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    port = (server.address() as { port: number }).port;
    // Route the trusted hostname to the local test server.
    // Re-wrap the response so its final URL is not the local address (the redirect check would reject it).
    setFetch(async (input, init) => {
      const r = await fetch(input.replace('https://libraries.minecraft.net', `http://127.0.0.1:${port}`), init);
      return new Response(r.body, { status: r.status, headers: r.headers });
    });
  });
  afterAll(() => server.close());

  it('downloads and verifies sha1 + size', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'eotv-'));
    const dest = join(dir, 'a', 'file.bin');
    let bytes = 0;
    await downloadFile({ url: 'https://libraries.minecraft.net/ok', dest, size: body.length, hash: { algo: 'sha1', value: sha1 }, onBytes: (d) => (bytes += d) });
    expect(readFileSync(dest).equals(body)).toBe(true);
    expect(bytes).toBe(body.length);
  });

  it('rejects a file whose hash does not match and leaves nothing behind', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'eotv-'));
    const dest = join(dir, 'f');
    await expect(downloadFile({ url: 'https://libraries.minecraft.net/bad', dest, hash: { algo: 'sha1', value: sha1 }, retries: 1 })).rejects.toBeInstanceOf(IntegrityError);
    expect(existsSync(dest)).toBe(false);
    expect(existsSync(dest + '.part')).toBe(false);
  });

  it('refuses untrusted hosts', async () => {
    await expect(downloadFile({ url: 'https://evil.example.com/x', dest: join(tmpdir(), 'x'), retries: 0 })).rejects.toThrow(/доверенных/);
  });

  it('runPool respects concurrency', async () => {
    let active = 0, peak = 0;
    await runPool([...Array(20).keys()], 4, async () => {
      active++; peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
    });
    expect(peak).toBe(4);
  });
});
