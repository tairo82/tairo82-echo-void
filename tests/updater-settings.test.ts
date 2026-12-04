import { describe, expect, it } from 'vitest';
import { compareSemver, parseManifest } from '../src/main/updater/updater';
import { defaultSettings, validatePatch } from '../src/main/services/settings';
import { xuidFromJwt, dashedUuid, authorizeUrl, createPkce } from '../src/main/auth/microsoft';
import { createHash } from 'node:crypto';

describe('updater', () => {
  it('compares semver', () => {
    expect(compareSemver('1.0.1', '1.0.0')).toBeGreaterThan(0);
    expect(compareSemver('1.10.0', '1.9.9')).toBeGreaterThan(0);
    expect(compareSemver('1.0.0', '1.0.0-beta.1')).toBeGreaterThan(0);
    expect(compareSemver('v2.0.0', '2.0.0')).toBe(0);
  });
  it('parses manifest and drops invalid files', () => {
    const m = parseManifest({
      latest: '1.1.0',
      versions: [
        { version: '1.0.0', date: '2026-12-01', notes: ['Первый релиз'], files: { setup: { url: 'https://github.com/a/b/x.exe', sha256: 'a'.repeat(64), size: 10 } } },
        { version: '1.1.0', notes: ['Fix'], files: { setup: { url: 'http://insecure/x.exe', sha256: 'a'.repeat(64), size: 10 }, portable: { url: 'https://github.com/p.exe', sha256: 'bad', size: 1 } } },
        { version: 'not-a-version' }
      ]
    });
    expect(m.versions.map((v) => v.version)).toEqual(['1.1.0', '1.0.0']);
    expect(m.versions[0].files.setup).toBeUndefined();
    expect(m.versions[0].files.portable).toBeUndefined();
    expect(m.versions[1].files.setup?.size).toBe(10);
    expect(() => parseManifest({ latest: 'x', versions: [] })).toThrow();
  });
});

describe('settings validation', () => {
  const cur = defaultSettings('C:\\Users\\a\\AppData\\Roaming\\.echoofthevoid');
  it('accepts valid values', () => {
    expect(validatePatch({ maxRamMb: 2048, language: 'en', autoUpdate: false }, cur)).toEqual({ maxRamMb: 2048, language: 'en', autoUpdate: false });
  });
  it('rejects bad values and unknown keys', () => {
    expect(() => validatePatch({ maxRamMb: 'lots' }, cur)).toThrow();
    expect(() => validatePatch({ minRamMb: 4096, maxRamMb: 2048 }, cur)).toThrow();
    expect(() => validatePatch({ javaPath: 'calc.exe' }, cur)).toThrow();
    expect(() => validatePatch({ gameDir: 'relative/dir' }, cur)).toThrow();
    expect(() => validatePatch({ __proto__: 1, evil: true }, cur)).toThrow();
  });
});

describe('auth helpers', () => {
  it('PKCE challenge is S256 of the verifier', () => {
    const p = createPkce();
    const expected = createHash('sha256').update(p.verifier).digest('base64url');
    expect(p.challenge).toBe(expected);
    const u = new URL(authorizeUrl('00000000-0000-0000-0000-000000000000', 'https://login.microsoftonline.com/common/oauth2/nativeclient', p));
    expect(u.hostname).toBe('login.microsoftonline.com');
    expect(u.searchParams.get('code_challenge_method')).toBe('S256');
    expect(u.searchParams.get('scope')).toBe('XboxLive.signin offline_access');
  });
  it('extracts xuid from token and formats uuid', () => {
    const payload = Buffer.from(JSON.stringify({ xuid: '2535412345678901' })).toString('base64url');
    expect(xuidFromJwt(`h.${payload}.s`)).toBe('2535412345678901');
    expect(xuidFromJwt('garbage')).toBe('0');
    expect(dashedUuid('069a79f444e94726a5befca90e38aaf5')).toBe('069a79f4-44e9-4726-a5be-fca90e38aaf5');
  });
});
