"use client";

import { useActionState, useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { Ban, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { sendMessageAction, toggleBlockAction, type SendState } from "./actions";
import type { ChatMessage } from "./service";
import { LocalTime } from "./local-time";

const POLL_MS = 4000;
const MAX = 2000;

function merge(list: ChatMessage[], incoming: ChatMessage[]) {
  if (!incoming.length) return list;
  const seen = new Set(list.map((m) => m.id));
  const fresh = incoming.filter((m) => !seen.has(m.id));
  return fresh.length ? [...list, ...fresh].sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : list;
}

export function ChatThread({
  handle,
  peerName,
  initial,
  sendDisabledReason,
  iBlocked,
}: {
  handle: string;
  peerName: string;
  initial: ChatMessage[];
  sendDisabledReason: string | null;
  iBlocked: boolean;
}) {
  const toast = useToast();
  const [messages, setMessages] = useState(initial);
  const [text, setText] = useState("");
  const [blocked, setBlocked] = useState(iBlocked);
  const [blockPending, startBlock] = useTransition();
  const [state, action, pending] = useActionState(sendMessageAction.bind(null, handle), {} as SendState);
  const listRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const touch = useRef(false);
  const stick = useRef(true);
  const lastAt = messages.length ? messages[messages.length - 1].createdAt : null;
  const lastAtRef = useRef(lastAt);
  lastAtRef.current = lastAt;

  // Результат отправки: добавляем сообщение и очищаем поле
  useEffect(() => {
    if (state.ok && state.message) {
      setMessages((l) => merge(l, [state.message!]));
      setText("");
      stick.current = true;
    } else if (state.error) toast(state.error, "error");
  }, [state, toast]);

  // На телефоне сразу показываем чат, а не шапку профиля
  useEffect(() => {
    touch.current = window.matchMedia("(pointer: coarse)").matches;
    const wrap = panelRef.current?.parentElement;
    if (wrap && window.innerWidth < 640) {
      wrap.style.scrollMarginTop = "7.75rem";
      wrap.scrollIntoView({ block: "start" });
    }
  }, []);

  // Опрос новых сообщений, пока вкладка открыта
  const poll = useCallback(async () => {
    if (document.hidden) return;
    try {
      const q = lastAtRef.current ? `?after=${encodeURIComponent(lastAtRef.current)}` : "";
      const res = await fetch(`/api/messages/${encodeURIComponent(handle)}${q}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { messages?: ChatMessage[] };
      if (data.messages?.length) setMessages((l) => merge(l, data.messages!));
    } catch {
      /* сеть недоступна — попробуем на следующем шаге */
    }
  }, [handle]);

  useEffect(() => {
    const id = setInterval(poll, POLL_MS);
    const onVisible = () => !document.hidden && poll();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [poll]);

  // Прокрутка вниз при новых сообщениях, если пользователь и так был внизу
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const onScroll = () => {
    const el = listRef.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !touch.current) {
      e.preventDefault();
      if (text.trim() && !pending) formRef.current?.requestSubmit();
    }
  };

  const toggleBlock = () =>
    startBlock(async () => {
      const r = await toggleBlockAction(handle);
      if (r.error) return toast(r.error, "error");
      setBlocked(!!r.blocked);
      toast(r.blocked ? `${peerName} заблокирован` : `${peerName} разблокирован`, "success");
    });

  const reason = blocked ? "Вы заблокировали этого игрока. Разблокируйте, чтобы написать." : sendDisabledReason;

  return (
    <div ref={panelRef} className="panel flex h-[calc(100dvh-12.5rem)] min-h-[340px] flex-col overflow-hidden sm:h-[min(70vh,680px)] sm:min-h-[420px]">
      <div
        ref={listRef}
        onScroll={onScroll}
        className="flex-1 overflow-y-auto px-4 py-5 sm:px-6"
        role="log"
        aria-live="polite"
        aria-label={`Переписка с ${peerName}`}
      >
        {messages.length === 0 ? (
          <p className="grid h-full place-items-center text-center text-sm text-ink-muted">Сообщений пока нет. Напишите первым.</p>
        ) : (
          <div className="flex min-h-full flex-col justify-end space-y-2">
          {messages.map((m, i) => {
            const prev = messages[i - 1];
            const grouped = prev && prev.mine === m.mine && new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60_000;
            return (
              <div key={m.id} className={cn("flex", m.mine ? "justify-end" : "justify-start", !grouped && i > 0 && "pt-3")}>
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-4 py-2.5 sm:max-w-[70%]",
                    m.mine ? "rounded-br-md bg-rift-600/80 text-white" : "rounded-bl-md border border-line-strong bg-white/[0.04] text-ink",
                  )}
                >
                  <p className="text-[15px] leading-relaxed break-words whitespace-pre-wrap">{m.body}</p>
                  <p className={cn("mt-1 text-right text-[11px]", m.mine ? "text-white/60" : "text-ink-faint")}>
                    <LocalTime iso={m.createdAt} />
                  </p>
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
          <form ref={formRef} action={action} className="flex items-end gap-2">
            <label htmlFor="dm-body" className="sr-only">
              Сообщение
            </label>
            <textarea
              id="dm-body"
              name="body"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              maxLength={MAX}
              rows={1}
              placeholder="Сообщение…"
              enterKeyHint="send"
              className="max-h-40 min-h-11 flex-1 resize-none rounded-xl border border-line-strong bg-void-900/70 px-4 py-2.5 text-base text-ink sm:text-[15px] placeholder:text-ink-faint focus:border-rift-400/60 focus:ring-2 focus:ring-rift-500/20 focus:outline-none"
              style={{ height: Math.min(160, 44 + Math.max(0, text.split("\n").length - 1) * 22) }}
            />
            <Button type="submit" disabled={pending || !text.trim()} aria-label="Отправить" className="h-11 shrink-0 px-4">
              <Send className="size-4" />
            </Button>
          </form>
        )}
        {!blocked && (
          <div className="mt-2 flex items-center justify-between gap-3 text-xs text-ink-faint">
            <span>
              {text.length > MAX - 200 ? (
                `${text.length} / ${MAX}`
              ) : (
                <>
                  Видите только вы и собеседник<span className="hidden sm:inline"> · Enter — отправить, Shift+Enter — новая строка</span>
                </>
              )}
            </span>
            <button type="button" onClick={toggleBlock} disabled={blockPending} className="inline-flex items-center gap-1 hover:text-danger">
              <Ban className="size-3.5" /> Заблокировать
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
