// Multi-account store. Tokens are encrypted with Electron safeStorage (DPAPI on Windows)
// and never leave the main process; the renderer only sees PublicAccount objects.
import { BrowserWindow, safeStorage, session } from 'electron';
import { promises as fsp } from 'node:fs';
import { join } from 'node:path';
import type { PublicAccount } from '../../shared/types';
import {
  AuthError,
  authorizeUrl,
  checkOwnership,
  createPkce,
  dashedUuid,
  exchangeCode,
  getProfile,
  minecraftLogin,
  refreshMs,
  type McProfile
} from './microsoft';

interface StoredAccount {
  id: string;
  username: string;
  skinUrl: string | null;
  msRefreshToken: string;
  mcAccessToken: string;
  mcExpiresAt: number;
  xuid: string;
  status: PublicAccount['status'];
  lastError?: string;
}

export interface AuthConfig {
  clientId: string;
  redirectUri: string;
}

export class AccountManager {
  private accounts: StoredAccount[] = [];
  private file: string;
  private loaded = false;
  onChange: (list: PublicAccount[]) => void = () => {};

  constructor(
    userData: string,
    private cfg: AuthConfig
  ) {
    this.file = join(userData, 'accounts.dat');
  }

  get configured(): boolean {
    return /^[0-9a-f-]{36}$/i.test(this.cfg.clientId);
  }

  private async load() {
    if (this.loaded) return;
    this.loaded = true;
    try {
      const raw = await fsp.readFile(this.file);
      if (!safeStorage.isEncryptionAvailable()) return;
      this.accounts = JSON.parse(safeStorage.decryptString(raw)) as StoredAccount[];
    } catch {
      this.accounts = [];
    }
  }

  private async save() {
    if (!safeStorage.isEncryptionAvailable()) return; // never write tokens in plain text
    await fsp.writeFile(this.file, safeStorage.encryptString(JSON.stringify(this.accounts)), { mode: 0o600 });
    this.onChange(this.publicList());
  }

  publicList(): PublicAccount[] {
    return this.accounts.map((a) => ({ id: a.id, username: a.username, uuid: dashedUuid(a.id), skinUrl: a.skinUrl, status: a.status, lastError: a.lastError }));
  }

  async list(): Promise<PublicAccount[]> {
    await this.load();
    return this.publicList();
  }

  /** Opens Microsoft's own login page in an isolated window and waits for the OAuth redirect. */
  private interactiveCode(parent: BrowserWindow | null): Promise<{ code: string; verifier: string }> {
    const pkce = createPkce();
    const url = authorizeUrl(this.cfg.clientId, this.cfg.redirectUri, pkce);
    return new Promise((resolve, reject) => {
      const partition = `auth-${Date.now()}`; // fresh cookie jar => account picker every time
      const win = new BrowserWindow({
        width: 520,
        height: 700,
        parent: parent ?? undefined,
        modal: !!parent,
        title: 'Вход через Microsoft',
        autoHideMenuBar: true,
        backgroundColor: '#0b0b12',
        webPreferences: { partition, contextIsolation: true, nodeIntegration: false, sandbox: true, javascript: true }
      });
      session.fromPartition(partition).setPermissionRequestHandler((_wc, _p, cb) => cb(false));
      let settled = false;
      const finish = (err: Error | null, code?: string) => {
        if (settled) return;
        settled = true;
        if (!win.isDestroyed()) win.close();
        if (err) reject(err);
        else resolve({ code: code!, verifier: pkce.verifier });
      };
      const check = (target: string) => {
        if (!target.startsWith(this.cfg.redirectUri)) return false;
        const u = new URL(target);
        if (u.searchParams.get('state') !== pkce.state) finish(new AuthError('Некорректный ответ авторизации (state)', 'state'));
        else if (u.searchParams.get('error')) finish(new AuthError(u.searchParams.get('error_description') ?? u.searchParams.get('error')!, 'oauth'));
        else finish(null, u.searchParams.get('code') ?? undefined);
        return true;
      };
      win.webContents.on('will-redirect', (e, target) => {
        if (check(target)) e.preventDefault();
      });
      win.webContents.on('will-navigate', (e, target) => {
        if (check(target)) e.preventDefault();
      });
      win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      win.on('closed', () => finish(new AuthError('Вход отменён', 'cancelled')));
      void win.loadURL(url);
    });
  }

  private async completeLogin(msRefresh: string, mcToken: { accessToken: string; expiresAt: number; xuid: string }): Promise<StoredAccount> {
    const profile: McProfile | null = await getProfile(mcToken.accessToken);
    let owns = false;
    try {
      owns = await checkOwnership(mcToken.accessToken);
    } catch {
      owns = false;
    }
    if (!profile) {
      throw new AuthError(
        owns
          ? 'Лицензия есть, но игровой профиль не создан. Запустите официальный лаунчер один раз и выберите никнейм.'
          : 'На этом аккаунте Microsoft нет лицензии Minecraft: Java Edition.',
        'no_license'
      );
    }
    const skin = profile.skins?.find((s) => s.state === 'ACTIVE')?.url ?? null;
    return { id: profile.id, username: profile.name, skinUrl: skin, msRefreshToken: msRefresh, mcAccessToken: mcToken.accessToken, mcExpiresAt: mcToken.expiresAt, xuid: mcToken.xuid, status: 'ok' };
  }

  async login(parent: BrowserWindow | null): Promise<PublicAccount> {
    await this.load();
    if (!this.configured) throw new AuthError('Вход через Microsoft не настроен: укажите Client ID приложения Azure в config/launcher.config.json (см. docs/AUTH_SETUP.md).', 'not_configured');
    if (!safeStorage.isEncryptionAvailable()) throw new AuthError('Защищённое хранилище ОС недоступно — токены не могут быть сохранены безопасно.', 'no_storage');
    const { code, verifier } = await this.interactiveCode(parent);
    const ms = await exchangeCode(this.cfg.clientId, this.cfg.redirectUri, code, verifier);
    const mc = await minecraftLogin(ms.accessToken);
    const acc = await this.completeLogin(ms.refreshToken, mc);
    this.accounts = [acc, ...this.accounts.filter((a) => a.id !== acc.id)];
    await this.save();
    return this.publicList().find((a) => a.id === acc.id)!;
  }

  async logout(id: string): Promise<void> {
    await this.load();
    this.accounts = this.accounts.filter((a) => a.id !== id);
    await this.save();
  }

  has(id: string): boolean {
    return this.accounts.some((a) => a.id === id);
  }

  /** Returns a valid Minecraft session for launching, refreshing tokens when needed. */
  async sessionFor(id: string): Promise<{ username: string; uuid: string; accessToken: string; xuid: string }> {
    await this.load();
    const acc = this.accounts.find((a) => a.id === id);
    if (!acc) throw new AuthError('Аккаунт не найден — войдите снова', 'missing');
    if (acc.mcExpiresAt - Date.now() < 10 * 60 * 1000) {
      try {
        const ms = await refreshMs(this.cfg.clientId, acc.msRefreshToken);
        const mc = await minecraftLogin(ms.accessToken);
        const fresh = await this.completeLogin(ms.refreshToken, mc);
        Object.assign(acc, fresh, { status: 'ok', lastError: undefined });
      } catch (e) {
        acc.status = 'error';
        acc.lastError = e instanceof Error ? e.message : String(e);
        await this.save();
        throw new AuthError(`Не удалось обновить сессию: ${acc.lastError}. Войдите в аккаунт заново.`, 'refresh');
      }
      await this.save();
    }
    return { username: acc.username, uuid: acc.id, accessToken: acc.mcAccessToken, xuid: acc.xuid };
  }
}
