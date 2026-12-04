// Official Microsoft -> Xbox Live -> XSTS -> Minecraft Services authentication chain.
// The interactive step is done on Microsoft's own login page (see accounts.ts); this module
// only talks to the official endpoints documented by Microsoft / Mojang.
import { createHash, randomBytes } from 'node:crypto';
import { HttpError, request } from '../services/http';

const AUTHORIZE = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize';
const TOKEN = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/token';
const XBL = 'https://user.auth.xboxlive.com/user/authenticate';
const XSTS = 'https://xsts.auth.xboxlive.com/xsts/authorize';
const MC_LOGIN = 'https://api.minecraftservices.com/authentication/login_with_xbox';
const MC_ENTITLEMENTS = 'https://api.minecraftservices.com/entitlements/mcstore';
const MC_PROFILE = 'https://api.minecraftservices.com/minecraft/profile';
export const SCOPE = 'XboxLive.signin offline_access';

export interface MsTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

export interface McSession {
  accessToken: string;
  expiresAt: number;
  xuid: string;
}

export interface McProfile {
  id: string;
  name: string;
  skins?: Array<{ state: string; url: string; variant?: string }>;
}

export class AuthError extends Error {
  constructor(
    message: string,
    public code: string
  ) {
    super(message);
  }
}

export interface Pkce {
  verifier: string;
  challenge: string;
  state: string;
}

const b64url = (b: Buffer) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function createPkce(): Pkce {
  const verifier = b64url(randomBytes(32));
  return { verifier, challenge: b64url(createHash('sha256').update(verifier).digest()), state: b64url(randomBytes(16)) };
}

export function authorizeUrl(clientId: string, redirectUri: string, pkce: Pkce): string {
  const q = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    response_mode: 'query',
    scope: SCOPE,
    state: pkce.state,
    code_challenge: pkce.challenge,
    code_challenge_method: 'S256',
    prompt: 'select_account'
  });
  return `${AUTHORIZE}?${q}`;
}

async function postForm(url: string, form: Record<string, string>) {
  const res = await request(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: new URLSearchParams(form).toString() });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text);
  } catch {
    /* non-JSON error */
  }
  if (!res.ok) throw new AuthError(`Microsoft: ${(json.error_description as string) ?? `HTTP ${res.status}`}`.split('\r\n')[0], String(json.error ?? res.status));
  return json;
}

async function postJson(url: string, body: unknown, headers: Record<string, string> = {}) {
  const res = await request(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers }, body: JSON.stringify(body) });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    /* ignore */
  }
  if (!res.ok) throw Object.assign(new HttpError(`HTTP ${res.status} от ${new URL(url).hostname}`, res.status, text.slice(0, 500)), { json });
  return json;
}

function toTokens(j: Record<string, unknown>): MsTokens {
  if (typeof j.access_token !== 'string' || typeof j.refresh_token !== 'string') throw new AuthError('Microsoft не вернул токены', 'no_tokens');
  return { accessToken: j.access_token, refreshToken: j.refresh_token, expiresAt: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
}

export async function exchangeCode(clientId: string, redirectUri: string, code: string, verifier: string): Promise<MsTokens> {
  return toTokens(await postForm(TOKEN, { client_id: clientId, grant_type: 'authorization_code', code, redirect_uri: redirectUri, code_verifier: verifier, scope: SCOPE }));
}

export async function refreshMs(clientId: string, refreshToken: string): Promise<MsTokens> {
  return toTokens(await postForm(TOKEN, { client_id: clientId, grant_type: 'refresh_token', refresh_token: refreshToken, scope: SCOPE }));
}

const XSTS_ERRORS: Record<string, string> = {
  '2148916227': 'Аккаунт Xbox заблокирован.',
  '2148916233': 'У этого аккаунта Microsoft нет профиля Xbox. Войдите один раз на minecraft.net или xbox.com.',
  '2148916235': 'Xbox Live недоступен в вашей стране.',
  '2148916236': 'Требуется подтверждение возраста на странице Xbox.',
  '2148916237': 'Требуется подтверждение возраста на странице Xbox.',
  '2148916238': 'Это детский аккаунт — добавьте его в семейную группу Microsoft.'
};

/** MS access token -> Minecraft access token. */
export async function minecraftLogin(msAccessToken: string): Promise<McSession> {
  const xbl = await postJson(XBL, {
    Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: `d=${msAccessToken}` },
    RelyingParty: 'http://auth.xboxlive.com',
    TokenType: 'JWT'
  });
  const xblToken = xbl.Token as string;
  let xsts: Record<string, unknown>;
  try {
    xsts = await postJson(XSTS, { Properties: { SandboxId: 'RETAIL', UserTokens: [xblToken] }, RelyingParty: 'rp://api.minecraftservices.com/', TokenType: 'JWT' });
  } catch (e) {
    const xerr = String((e as { json?: { XErr?: number } }).json?.XErr ?? '');
    throw new AuthError(XSTS_ERRORS[xerr] ?? `Ошибка Xbox Live (${xerr || (e as Error).message})`, 'xsts');
  }
  const uhs = (xsts.DisplayClaims as { xui: Array<{ uhs: string }> }).xui[0].uhs;
  let mc: Record<string, unknown>;
  try {
    mc = await postJson(MC_LOGIN, { identityToken: `XBL3.0 x=${uhs};${xsts.Token as string}` });
  } catch (e) {
    const status = (e as HttpError).status;
    if (status === 403)
      throw new AuthError('Minecraft Services отклонил вход: Client ID приложения Azure не одобрен Mojang для доступа к Minecraft API. См. docs/AUTH_SETUP.md.', 'app_not_approved');
    throw e;
  }
  const token = mc.access_token as string;
  return { accessToken: token, expiresAt: Date.now() + (Number(mc.expires_in) || 86400) * 1000, xuid: xuidFromJwt(token) };
}

export function xuidFromJwt(jwt: string): string {
  try {
    const payload = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString('utf8'));
    return String(payload.xuid ?? '0');
  } catch {
    return '0';
  }
}

async function getJson(url: string, token: string) {
  const res = await request(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
  const text = await res.text();
  if (!res.ok) throw new HttpError(`HTTP ${res.status} от ${new URL(url).hostname}`, res.status, text.slice(0, 500));
  return JSON.parse(text);
}

/** Verifies that the account owns Minecraft: Java Edition (licence check). */
export async function checkOwnership(mcToken: string): Promise<boolean> {
  const ent = (await getJson(MC_ENTITLEMENTS, mcToken)) as { items?: Array<{ name: string }> };
  const names = new Set((ent.items ?? []).map((i) => i.name));
  return names.has('game_minecraft') || names.has('product_minecraft');
}

export async function getProfile(mcToken: string): Promise<McProfile | null> {
  try {
    return (await getJson(MC_PROFILE, mcToken)) as McProfile;
  } catch (e) {
    if ((e as HttpError).status === 404) return null;
    throw e;
  }
}

export function dashedUuid(id: string): string {
  const s = id.replace(/-/g, '');
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
}
