import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { generateToken, sha256 } from "./crypto";
import { hasPermission, type PermissionKey } from "./permissions";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 дней
const REFRESH_AFTER_MS = 24 * 60 * 60 * 1000; // продлеваем раз в сутки

/** В production — префикс __Host- (только HTTPS, без домена, path=/). */
export const SESSION_COOKIE = env.isProduction ? "__Host-ev_session" : "ev_session";

export type CurrentUser = {
  id: string;
  email: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  emailVerified: boolean;
  role: { key: string; name: string; priority: number };
  permissions: Set<string>;
  sessionId: string;
};

export async function createSession(userId: string, meta: { ip?: string; userAgent?: string }) {
  const token = generateToken(32);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.session.create({
    data: { tokenHash: sha256(token), userId, expiresAt, ipAddress: meta.ip, userAgent: meta.userAgent },
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** Текущий пользователь (кэшируется на время одного запроса). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 200) return null;

  const session = await db.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: {
      user: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
    },
  });
  if (!session) return null;
  if (session.expiresAt < new Date() || session.user.bannedAt) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  if (Date.now() - session.lastSeenAt.getTime() > REFRESH_AFTER_MS) {
    await db.session
      .update({
        where: { id: session.id },
        data: { lastSeenAt: new Date(), expiresAt: new Date(Date.now() + SESSION_TTL_MS) },
      })
      .catch(() => {});
  }

  const u = session.user;
  return {
    id: u.id,
    email: u.email,
    handle: u.handle,
    displayName: u.displayName,
    avatarUrl: u.avatarUrl,
    emailVerified: !!u.emailVerifiedAt,
    role: { key: u.role.key, name: u.role.name, priority: u.role.priority },
    permissions: new Set(u.role.permissions.map((rp) => rp.permission.key)),
    sessionId: session.id,
  };
});

export async function destroyCurrentSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(SESSION_COOKIE);
}

export async function destroyAllSessions(userId: string, exceptSessionId?: string) {
  await db.session.deleteMany({ where: { userId, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) } });
}

/** Для страниц: требует вход, иначе редирект на /login. */
export async function requireUser(next?: string) {
  const user = await getCurrentUser();
  if (!user) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return user;
}

/** Для страниц админки: требует разрешение, иначе 404 (не раскрываем существование раздела). */
export async function requirePermission(permission: PermissionKey) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (!hasPermission(user.permissions, permission)) {
    const { notFound } = await import("next/navigation");
    notFound();
  }
  return user;
}

export class AuthError extends Error {}

/** Для Server Actions и API: бросает ошибку, если прав недостаточно. */
export async function assertPermission(permission: PermissionKey) {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.permissions, permission)) {
    throw new AuthError("Недостаточно прав для выполнения действия");
  }
  return user;
}

export function can(user: CurrentUser | null, permission: PermissionKey) {
  return !!user && hasPermission(user.permissions, permission);
}
