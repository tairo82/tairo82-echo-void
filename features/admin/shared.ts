import "server-only";
import { AuthError } from "@/lib/auth/session";
import type { ActionState } from "@/types";

/** Единообразная обработка ошибок в server actions админки. */
export async function guard<T extends ActionState>(fn: () => Promise<T>): Promise<T | ActionState> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AuthError) return { error: e.message };
    // redirect()/notFound() из next/navigation должны пробрасываться дальше
    if (e && typeof e === "object" && "digest" in e) throw e;
    const msg = String((e as Error)?.message ?? e);
    if (msg.includes("Unique constraint")) return { error: "Запись с таким адресом/ключом уже существует" };
    console.error(e);
    return { error: "Не удалось выполнить действие" };
  }
}
