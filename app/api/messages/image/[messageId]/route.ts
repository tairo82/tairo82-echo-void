import { readFile } from "node:fs/promises";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { resolvePrivatePath } from "@/lib/uploads";

export const dynamic = "force-dynamic";

/** Фото из личных сообщений: отдаётся только участникам беседы. */
export async function GET(_req: Request, ctx: { params: Promise<{ messageId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { messageId } = await ctx.params;
  if (!/^[a-z0-9]{20,40}$/.test(messageId)) return new Response("Not found", { status: 404 });

  const msg = await db.directMessage.findFirst({
    where: { id: messageId, imagePath: { not: null }, conversation: { participants: { some: { userId: user.id } } } },
    select: { imagePath: true },
  });
  const full = msg?.imagePath ? resolvePrivatePath(msg.imagePath) : null;
  if (!full) return new Response("Not found", { status: 404 });
  try {
    const data = await readFile(full);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "image/webp",
        // private: не кэшируется общими прокси, только браузером участника
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
