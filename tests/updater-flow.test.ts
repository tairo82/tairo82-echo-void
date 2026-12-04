import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Updater } from '../src/main/updater/updater';
import { setFetch } from '../src/main/services/http';
import { setTrustedHosts } from '../src/main/services/security';
import type { UpdateState } from '../src/shared/types';

describe('self-update flow (check → download → verify)', () => {
  const exe = Buffer.from('MZ fake installer '.repeat(5000));
  const sha = createHash('sha256').update(exe).digest('hex');
  let server: Server;
  beforeAll(async () => {
    server = createServer((req, res) => {
      if (req.url === '/latest.json')
        return res.end(JSON.stringify({ latest: '1.2.0', versions: [
          { version: '1.2.0', date: '2026-12-10', notes: ['Новое'], files: { setup: { url: 'https://updates.echo.example/Setup.exe', sha256: sha, size: exe.length } } },
          { version: '1.0.0', date: '2026-12-01', notes: ['Первый релиз'], files: {} }
        ] }));
      res.end(exe);
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    const port = (server.address() as { port: number }).port;
    setTrustedHosts(['updates.echo.example']);
    setFetch(async (input, init) => {
      const r = await fetch(input.replace('https://updates.echo.example', `http://127.0.0.1:${port}`), init);
      return new Response(r.body, { status: r.status, headers: r.headers });
    });
  });
  afterAll(() => server.close());

  it('detects, downloads, verifies and refuses a tampered file at install time', async () => {
    const states: UpdateState['status'][] = [];
    let quitCalled = false;
    const dir = mkdtempSync(join(tmpdir(), 'eotv-upd-'));
    const u = new Updater({ manifestUrl: 'https://updates.echo.example/latest.json', currentVersion: '1.0.0', portable: false, downloadDir: dir, onState: (s) => states.push(s.status), quit: () => (quitCalled = true) });
    const checked = await u.check();
    expect(checked.status).toBe('available');
    expect(checked.latest).toBe('1.2.0');
    expect(checked.history.map((v) => v.version)).toEqual(['1.2.0', '1.0.0']);
    const dl = await u.download();
    expect(dl.status).toBe('ready');
    // Tamper with the downloaded installer: install must refuse and delete it.
    writeFileSync(join(dir, 'EchoOfTheVoid-1.2.0-Setup.exe'), 'evil');
    await expect(u.install()).rejects.toThrow();
    expect(quitCalled).toBe(false);
    expect(u.getState().status).toBe('error');
    expect(states).toContain('downloading');
  });

  it('is up to date when versions match; disabled without manifest', async () => {
    const u = new Updater({ manifestUrl: 'https://updates.echo.example/latest.json', currentVersion: '1.2.0', portable: false, downloadDir: tmpdir(), onState: () => {}, quit: () => {} });
    expect((await u.check()).status).toBe('up-to-date');
    const off = new Updater({ manifestUrl: '', currentVersion: '1.0.0', portable: false, downloadDir: tmpdir(), onState: () => {}, quit: () => {} });
    expect(off.getState().status).toBe('disabled');
  });
});
