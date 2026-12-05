"use client";

import { useActionState, useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, ImagePlus, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { sendMessageAction, toggleBlockAction, type SendState } from "./actions";
import type { ChatMessage } from "./service";
import { LocalTime } from "./local-time";

const POLL_MS = 4000;
const MAX = 2000;
const MAX_IMAGE_MB = 8;

function merge(list: ChatMessage[], incoming: ChatMessage[]) {
  if (!incoming.length) return list;
  const seen = new Set(list.map((m) => m.id));
  const fresh = incoming.filter((m) => !seen.has(m.id));
  return fresh.length ? [...list, ...fresh].sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : list;
}

export function ChatThread({
  conversationId: initialId,
  dmHandle,
  isGroup,
  title,
  initial,
  sendDisabledReason,
  iBlocked,
}: {
  conversationId: string | null;
  /** Ник собеседника в личном диалоге: для первого сообщения и блокировки */
  dmHandle?: string;
  isGroup: boolean;
  title: string;
  initial: ChatMessage[];
  sendDisabledReason: string | null;
  iBlocked: boolean;
}) {
  const toast = useToast();
  const router = useRouter();
  const [conversationId, setConversationId] = useState(initialId);
  const [messages, setMessages] = useState(initial);
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(iBlocked);
  const [blockPending, startBlock] = useTransition();
  const target = initialId ? { conversationId: initialId } : { handle: dmHandle };
  const [state, action, pending] = useActionState(sendMessageAction.bind(null, target), {} as SendState);
  const listRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const touch = useRef(false);
  const stick = useRef(true);
  const lastAt = messages.length ? messages[messages.length - 1].createdAt : null;
  const lastAtRef = useRef(lastAt);
  lastAtRef.current = lastAt;

  const clearImage = useCallback(() => {
    setPreview((p) => {
      if (p) URL.revokeObjectURL(p);
      return null;
    });
    if (fileRef.current) fileRef.current.value = "";
  }, []);

  // Результат отправки
  useEffect(() => {
    if (state.ok && state.message) {
      setMessages((l) => merge(l, [state.message!]));
      setText("");
      clearImage();
      stick.current = true;
      if (state.conversationId && !initialId) {
        setConversationId(state.conversationId);
        router.replace(`/account/messages/${state.conversationId}`, { scroll: false });
      }
    } else if (state.error) toast(state.error, "error");
  }, [state, toast, clearImage, initialId, router]);

  // На телефоне сразу показываем чат, а не шапку профиля
  useEffect(() => {
    touch.current = window.matchMedia("(pointer: coarse)").matches;
    const wrap = panelRef.current?.closest<HTMLElement>("[data-chat-root]");
    if (wrap && window.innerWidth < 640) {
      wrap.style.scrollMarginTop = "7.75rem";
      wrap.scrollIntoView({ block: "start" });
    }
  }, []);

  // Опрос новых сообщений, пока вкладка открыта
  const poll = useCallback(async () => {
    if (document.hidden || !conversationId) return;
    try {
      const q = lastAtRef.current ? `?after=${encodeURIComponent(lastAtRef.current)}` : "";
      const res = await fetch(`/api/messages/${conversationId}${q}`, { cache: "no-store" });
      if (res.status === 404) return router.refresh(); // нас исключили из группы
      if (!res.ok) return;
      const data = (await res.json()) as { messages?: ChatMessage[] };
      if (data.messages?.length) {
        setMessages((l) => merge(l, data.messages!));
        if (data.messages.some((m) => m.system)) router.refresh(); // состав или название группы изменились
      }
    } catch {
      /* сеть недоступна — попробуем на следующем шаге */
    }
  }, [conversationId, router]);

  useEffect(() => {
    const id = setInterval(poll, POLL_MS);
    const onVisible = () => !document.hidden && poll();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [poll]);

  const scrollDown = () => {
    const el = listRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  };
  useLayoutEffect(scrollDown, [messages]);

  const onScroll = () => {
    const el = listRef.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const acceptFile = (file: File | undefined | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast("Можно отправить только изображение", "error");
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) return toast(`Фото больше ${MAX_IMAGE_MB} МБ`, "error");
    if (fileRef.current && fileRef.current.files?.[0] !== file) {
      const dt = new DataTransfer();
      dt.items.add(file);
      fileRef.current.files = dt.files;
    }
    setPreview((p) => {
      if (p) URL.revokeObjectURL(p);
      return URL.createObjectURL(file);
    });
  };

  const canSend = !pending && (!!text.trim() || !!preview);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !touch.current) {
      e.preventDefault();
      if (canSend) formRef.current?.requestSubmit();
    }
  };

  const onPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const file = Array.from(e.clipboardData.files).find((f) => f.type.startsWith("image/"));
    if (file) {
      e.preventDefault();
      acceptFile(file);
    }
  };

  const toggleBlock = () =>
    startBlock(async () => {
      if (!dmHandle) return;
      const r = await toggleBlockAction(dmHandle);
      if (r.error) return toast(r.error, "error");
      setBlocked(!!r.blocked);
      toast(r.blocked ? `${title} заблокирован` : `${title} разблокирован`, "success");
    });

  const reason = blocked ? "Вы заблокировали этого игрока. Разблокируйте, чтобы написать." : sendDisabledReason;

  return (
    <div ref={panelRef} className="panel flex h-[calc(100dvh-12.5rem)] min-h-[340px] flex-col overflow-hidden sm:h-[min(70vh,680px)] sm:min-h-[420px]">
      <div ref={listRef} onScroll={onScroll} className="flex-1 overflow-y-auto px-3 py-5 sm:px-6" role="log" aria-live="polite" aria-label={`Переписка: ${title}`}>
        {messages.length === 0 ? (
          <p className="grid h-full place-items-center text-center text-sm text-ink-muted">Сообщений пока нет. Напишите первым.</p>
        ) : (
          <div className="flex min-h-full flex-col justify-end space-y-1.5">
            {messages.map((m, i) => {
              if (m.system) {
                return (
                  <p key={m.id} className="mx-auto my-2 max-w-[90%] rounded-full bg-white/[0.04] px-3.5 py-1.5 text-center text-xs text-ink-muted">
                    {m.body}
                  </p>
                );
              }
              const prev = messages[i - 1];
              const grouped =
                prev && !prev.system && prev.mine === m.mine && prev.sender?.handle === m.sender?.handle && new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60_000;
              const showAuthor = isGroup && !m.mine && !grouped;
              return (
                <div key={m.id} className={cn("flex items-end gap-2", m.mine ? "justify-end" : "justify-start", !grouped && i > 0 && "pt-2.5")}>
                  {isGroup && !m.mine && (
                    <span className="w-8 shrink-0">{showAuthor && m.sender && <Avatar src={m.sender.avatarUrl} name={m.sender.displayName} size={32} />}</span>
                  )}
                  <div className={cn("min-w-0 max-w-[85%] sm:max-w-[70%]", m.mine && "flex flex-col items-end")}>
                    {showAuthor && m.sender && (
                      <a href={`/players/${m.sender.handle}`} className="mb-1 ml-1 block text-xs font-medium text-rift-300 hover:underline">
                        {m.sender.displayName}
                      </a>
                    )}
                    <div
                      className={cn(
                        "rounded-2xl",
                        m.image && !m.body ? "p-1" : "px-4 py-2.5",
                        m.image && m.body && "pt-1 pr-1 pl-1",
                        m.mine ? "rounded-br-md bg-rift-600/80 text-white" : "rounded-bl-md border border-line-strong bg-white/[0.04] text-ink",
                      )}
                    >
                      {m.image && (
                        <a href={m.image.url} target="_blank" rel="noopener" className="block overflow-hidden rounded-xl" aria-label="Открыть фото полностью">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={m.image.url}
                            alt="Фото"
                            width={m.image.width}
                            height={m.image.height}
                            loading="lazy"
                            onLoad={scrollDown}
                            className="block max-h-80 w-auto max-w-full bg-black/20 object-contain"
                            style={{ aspectRatio: `${m.image.width} / ${m.image.height}` }}
                          />
                        </a>
                      )}
                      {m.body && <p className={cn("text-[15px] leading-relaxed break-words whitespace-pre-wrap", m.image && "px-3 pt-2")}>{m.body}</p>}
                      <p className={cn("mt-1 text-right text-[11px]", m.image && !m.body ? "px-2 pb-1" : m.image ? "px-3 pb-1.5" : "", m.mine ? "text-white/60" : "text-ink-faint")}>
                        <LocalTime iso={m.createdAt} />
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="border-t border-line bg-void-950/60 p-3 sm:p-4">
        {reason ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-muted">{reason}</p>
            {blocked && (
              <Button variant="secondary" size="sm" onClick={toggleBlock} disabled={blockPending}>
                Разблокировать
              </Button>
            )}
          </div>
        ) : (
          <form ref={formRef} action={action} className="space-y-2">
            {preview && (
              <div className="relative inline-block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="Выбранное фото" className="h-24 max-w-48 rounded-xl border border-line-strong object-cover" />
                <button
                  type="button"
                  onClick={clearImage}
                  className="absolute -top-2 -right-2 grid size-7 place-items-center rounded-full border border-line-strong bg-void-900 text-ink hover:bg-void-800"
                  aria-label="Убрать фото"
                >
                  <X className="size-4" />
                </button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <input ref={fileRef} type="file" name="image" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="sr-only" id="dm-image" onChange={(e) => acceptFile(e.target.files?.[0])} />
              <label
                htmlFor="dm-image"
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl border border-line-strong text-ink-muted transition hover:border-rift-400/50 hover:text-ink"
                title="Прикрепить фото"
              >
                <ImagePlus className="size-5" />
                <span className="sr-only">Прикрепить фото</span>
              </label>
              <label htmlFor="dm-body" className="sr-only">
                Сообщение
              </label>
              <textarea
                id="dm-body"
                name="body"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={onKeyDown}
                onPaste={onPaste}
                maxLength={MAX}
                rows={1}
                placeholder={preview ? "Подпись к фото…" : "Сообщение…"}
                enterKeyHint="send"
                className="max-h-40 min-h-11 flex-1 resize-none rounded-xl border border-line-strong bg-void-900/70 px-4 py-2.5 text-base text-ink placeholder:text-ink-faint focus:border-rift-400/60 focus:ring-2 focus:ring-rift-500/20 focus:outline-none sm:text-[15px]"
                style={{ height: Math.min(160, 44 + Math.max(0, text.split("\n").length - 1) * 22) }}
              />
              <Button type="submit" disabled={!canSend} aria-label="Отправить" className="h-11 shrink-0 px-4">
                <Send className="size-4" />
              </Button>
            </div>
          </form>
        )}
        {!blocked && (
          <div className="mt-2 flex items-center justify-between gap-3 text-xs text-ink-faint">
            <span>
              {pending && preview ? (
                "Загружаем фото…"
              ) : text.length > MAX - 200 ? (
                `${text.length} / ${MAX}`
              ) : (
                <>
                  {isGroup ? "Видят только участники группы" : "Видите только вы и собеседник"}
                  <span className="hidden sm:inline"> · Enter — отправить, Shift+Enter — новая строка</span>
                </>
              )}
            </span>
            {!isGroup && dmHandle && (
              <button type="button" onClick={toggleBlock} disabled={blockPending} className="inline-flex items-center gap-1 hover:text-danger">
                <Ban className="size-3.5" /> Заблокировать
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
