import "server-only";
import { hash, verify } from "@node-rs/argon2";

// Argon2id, параметры по рекомендациям OWASP (m=19 MiB, t=2, p=1).
const OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 } as const;

export function hashPassword(password: string) {
  return hash(password, OPTIONS);
}

export async function verifyPassword(hashValue: string, password: string) {
  try {
    return await verify(hashValue, password);
  } catch {
    return false;
  }
}

/** Хэш-заглушка: используется, чтобы время ответа не выдавало существование email. */
let dummyHash: string | null = null;
export async function burnPasswordCheck(password: string) {
  dummyHash ??= await hash("void-dummy-password", OPTIONS);
  await verifyPassword(dummyHash, password);
}
