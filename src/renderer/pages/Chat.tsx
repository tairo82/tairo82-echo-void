import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { AlertTriangle, Ban, Globe2, MessageCircle, RefreshCw, Send, ShieldCheck, UserRound, VolumeX } from 'lucide-react';
import type { ChatMessage, ChatUser } from '../../shared/types';
import { api, errorText, useStore } from '../services/store';
import { Avatar } from '../components/Avatar';
import { Badge, Button, Card, PageHeader, Spinner, cx } from '../components/ui';

const MAX = 500;

function timeOf(ms: number, lang: string) {
  const d = new Date(ms);
  const today = new Date().toDateString() === d.toDateString();
  const loc = lang === 'ru' ? 'ru-RU' : 'en-GB';
  return today ? d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' }) : d.toLocaleString(loc, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function ChatPage() {
  const { t, chat, settings, activeAccount, setPage, toast } = useStore();
  const lang = settings?.language ?? 'ru';
  /** null — общий чат, иначе uuid собеседника */
  const [peer, setPeer] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [, tick] = useState(0);

  // Сообщаем main-процессу, что открыто (для счётчиков непрочитанного).
  useEffect(() => {
    void api().chat.open(peer).catch(() => setPeer(null));
  }, [peer, chat?.status]);
  useEffect(() => () => void api().chat.open(false), []);
  // Обратный отсчёт до переподключения
  useEffect(() => {
    if (chat?.status !== 'offline') return;
    const i = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(i);
  }, [chat?.status]);

  const conv = peer ? chat?.conversations.find((c) => c.peer.uuid === peer) : undefined;
  const messages: ChatMessage[] = useMemo(() => (peer ? conv?.messages ?? [] : chat?.global ?? []), [peer, conv, chat?.global]);

  // Автопрокрутка вниз при новых сообщениях
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, peer]);

  const openPeer = (u: ChatUser | null) => {
    if (u && u.uuid === chat?.me?.uuid) return;
    setPeer(u ? u.uuid : null);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const submit = async () => {
    const value = text.trim();
    if (!value || sending) return;
    setSending(true);
    try {
      await api().chat.send(peer, value);
      setText('');
    } catch (e) {
      toast('error', errorText(e));
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    }
  };

  if (!chat) return <Spinner />;

  const header = (
    <PageHeader
      title={t('chat.title')}
      subtitle={t('chat.subtitle')}
      actions={
        chat.status === 'online' || chat.status === 'connecting' || chat.status === 'offline' ? (
          <div className="flex items-center gap-3">
            <Badge tone={chat.status === 'online' ? 'teal' : chat.status === 'connecting' ? 'violet' : 'amber'}>
              <span className={cx('h-1.5 w-1.5 rounded-full', chat.status === 'online' ? 'bg-teal-300' : chat.status === 'connecting' ? 'animate-pulse bg-violet-300' : 'bg-amber-300')} />
              {t(`chat.status.${chat.status}`)}
            </Badge>
            {chat.status === 'offline' && (
              <Button onClick={() => void api().chat.reconnect()}>
                <RefreshCw size={15} />
                {t('chat.retry')}
              </Button>
            )}
          </div>
        ) : undefined
      }
    />
  );

  if (chat.status === 'disabled' || chat.status === 'no-account' || chat.status === 'banned') {
    const Icon = chat.status === 'banned' ? Ban : chat.status === 'disabled' ? AlertTriangle : ShieldCheck;
    return (
      <div>
        {header}
        <Card className="flex flex-col items-center p-12 text-center animate-fade-up" >
          <Icon size={40} className={chat.status === 'banned' ? 'text-rose-300/70' : 'text-violet-300/60'} />
          <p data-testid="chat-notice" className="mt-4 max-w-md text-zinc-300">
            {chat.status === 'disabled' ? t('chat.disabled') : chat.status === 'banned' ? t('chat.banned') : t('chat.noAccount')}
          </p>
          {chat.status === 'no-account' && (
            <Button variant="primary" className="mt-5" onClick={() => setPage('accounts')}>
              {t('chat.toAccounts')}
            </Button>
          )}
        </Card>
      </div>
    );
  }

  const me = chat.me;
  const muted = chat.mutedUntil === null || (chat.mutedUntil ?? 0) > Date.now();
  const canWrite = chat.status === 'online' && !muted;
  const peerUser = conv?.peer ?? chat.online.find((u) => u.uuid === peer);
  const others = chat.online.filter((u) => u.uuid !== me?.uuid).sort((a, b) => a.name.localeCompare(b.name));
  const mention = me ? new RegExp(`(^|[^A-Za-z0-9_])@?${me.name}(?![A-Za-z0-9_])`, 'i') : null;

  return (
    <div className="flex h-full min-h-[520px] flex-col">
      {header}
      {chat.status !== 'online' && (
        <div className="mb-3 flex items-center gap-3 rounded-xl border border-amber-400/20 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-100">
          {chat.status === 'connecting' ? <Spinner /> : <AlertTriangle size={16} className="shrink-0 text-amber-300" />}
          <span className="flex-1">{chat.error ?? t(`chat.status.${chat.status}`)}</span>
          {chat.status === 'offline' && chat.retryInMs ? <span className="text-xs text-amber-200/70">{t('chat.retryIn')} {Math.max(1, Math.round(chat.retryInMs / 1000))} {t('chat.sec')}</span> : null}
        </div>
      )}
      <div className="flex min-h-0 flex-1 gap-4">
        {/* Список каналов */}
        <Card className="scroll-thin flex w-64 shrink-0 flex-col overflow-y-auto p-3">
          <button
            data-testid="chat-global"
            onClick={() => openPeer(null)}
            className={cx('flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors', peer === null ? 'bg-violet-500/20 text-white' : 'text-zinc-300 hover:bg-white/[0.05]')}
          >
            <Globe2 size={18} className="text-violet-300" />
            <span className="flex-1 font-semibold">{t('chat.global')}</span>
            {chat.unreadGlobal > 0 && <span className="rounded-full bg-violet-500 px-1.5 text-[11px] font-bold leading-5 text-white">{chat.unreadGlobal}</span>}
          </button>

          <div className="mb-1 mt-4 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{t('chat.direct')}</div>
          {chat.conversations.length === 0 && <p className="px-3 py-1 text-xs leading-relaxed text-zinc-500">{t('chat.noDirect')}</p>}
          {chat.conversations.map((c) => {
            const isOnline = chat.online.some((u) => u.uuid === c.peer.uuid);
            const last = c.messages[c.messages.length - 1];
            return (
              <button
                key={c.peer.uuid}
                data-testid={`conv-${c.peer.name}`}
                onClick={() => openPeer(c.peer)}
                className={cx('flex items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors', peer === c.peer.uuid ? 'bg-violet-500/20' : 'hover:bg-white/[0.05]')}
              >
                <div className="relative">
                  <Avatar skinUrl={null} name={c.peer.name} size={32} />
                  {isOnline && <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-void-900 bg-teal-400" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-zinc-100">{c.peer.name}</div>
                  {last && <div className="truncate text-xs text-zinc-500">{last.text}</div>}
                </div>
                {c.unread > 0 && <span className="rounded-full bg-fuchsia-500 px-1.5 text-[11px] font-bold leading-5 text-white">{c.unread}</span>}
              </button>
            );
          })}

          <div className="mb-1 mt-4 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            {t('chat.onlineList')} · {chat.online.length}
          </div>
          {me && (
            <div className="flex items-center gap-3 px-3 py-1.5">
              <Avatar skinUrl={activeAccount?.skinUrl ?? null} name={me.name} size={28} />
              <span className="truncate text-sm text-zinc-300">{me.name}</span>
              <span className="text-xs text-zinc-600">({t('chat.you')})</span>
            </div>
          )}
          {others.length === 0 && <p className="px-3 py-1 text-xs text-zinc-500">{t('chat.nobody')}</p>}
          {others.map((u) => (
            <button key={u.uuid} data-testid={`online-${u.name}`} title={t('chat.write')} onClick={() => openPeer(u)} className="group flex items-center gap-3 rounded-xl px-3 py-1.5 text-left hover:bg-white/[0.05]">
              <Avatar skinUrl={null} name={u.name} size={28} />
              <span className="flex-1 truncate text-sm text-zinc-300">{u.name}</span>
              <MessageCircle size={14} className="text-zinc-600 opacity-0 transition-opacity group-hover:opacity-100 group-hover:text-violet-300" />
            </button>
          ))}
        </Card>

        {/* Переписка */}
        <Card className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-3 border-b border-white/5 px-5 py-3">
            {peer ? <UserRound size={18} className="text-fuchsia-300" /> : <Globe2 size={18} className="text-violet-300" />}
            <span className="whitespace-nowrap font-display text-base text-white">{peer ? peerUser?.name ?? '…' : t('chat.global')}</span>
            {peer && peerUser && chat.online.some((u) => u.uuid === peer) && <Badge tone="teal">{t('server.online')}</Badge>}
            {me?.admin && !peer && <span title={t('chat.adminHint')} className="ml-auto min-w-0 truncate text-[11px] text-zinc-500">{t('chat.adminHint')}</span>}
          </div>
          <div ref={listRef} data-testid="chat-messages" className="scroll-thin flex-1 space-y-1 overflow-y-auto px-5 py-4">
            {peer && conv && !conv.loaded && chat.status === 'online' && <div className="py-6 text-center"><Spinner /></div>}
            {messages.length === 0 && (!peer || conv?.loaded || chat.status !== 'online') && <p className="py-10 text-center text-sm text-zinc-500">{t('chat.empty')}</p>}
            {messages.map((m, i) => {
              if (m.system)
                return (
                  <div key={m.id} className="py-1 text-center text-xs italic text-amber-200/80">
                    {m.text}
                  </div>
                );
              const prev = messages[i - 1];
              const grouped = prev && !prev.system && prev.from.uuid === m.from.uuid && m.time - prev.time < 5 * 60000;
              const mine = m.from.uuid === me?.uuid;
              const hl = !mine && !peer && mention?.test(m.text);
              return (
                <div key={m.id} className={cx('group flex gap-3 rounded-lg px-2', grouped ? 'py-0.5' : 'mt-2 py-1', hl && 'bg-violet-500/10 ring-1 ring-violet-400/20')}>
                  <div className="w-9 shrink-0">{!grouped && <Avatar skinUrl={mine ? activeAccount?.skinUrl ?? null : null} name={m.from.name} size={36} />}</div>
                  <div className="min-w-0 flex-1">
                    {!grouped && (
                      <div className="flex items-baseline gap-2">
                        <button
                          disabled={mine}
                          onClick={() => openPeer(m.from)}
                          className={cx('text-sm font-semibold', mine ? 'text-teal-200' : 'text-violet-200 hover:underline')}
                        >
                          {m.from.name}
                        </button>
                        <span className="text-[11px] text-zinc-600">{timeOf(m.time, lang)}</span>
                      </div>
                    )}
                    <div className="select-text whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-200">{m.text}</div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="border-t border-white/5 p-3">
            {muted && chat.status === 'online' ? (
              <div className="flex items-center gap-2 rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                <VolumeX size={16} />
                {chat.mutedUntil === null ? t('chat.mutedForever') : `${t('chat.muted')} ${t('chat.until')} ${timeOf(chat.mutedUntil, lang)}`}
              </div>
            ) : (
              <div className="flex items-end gap-2">
                <div className="relative flex-1">
                  <textarea
                    ref={inputRef}
                    data-testid="chat-input"
                    rows={1}
                    maxLength={MAX}
                    value={text}
                    disabled={!canWrite}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={onKey}
                    placeholder={peer ? `${t('chat.placeholderTo')} ${peerUser?.name ?? ''}` : t('chat.placeholder')}
                    className="scroll-thin max-h-32 min-h-[44px] w-full resize-none rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-zinc-100 outline-none transition-colors placeholder:text-zinc-600 focus:border-violet-400/50 disabled:opacity-50"
                    style={{ height: Math.min(128, 44 + Math.max(0, text.split('\n').length - 1) * 20) }}
                  />
                  {text.length > MAX - 100 && <span className="absolute bottom-1 right-3 text-[10px] text-zinc-500">{text.length}/{MAX}</span>}
                </div>
                <Button variant="primary" data-testid="chat-send" className="h-[44px]" disabled={!canWrite || !text.trim() || sending} onClick={() => void submit()}>
                  {sending ? <Spinner /> : <Send size={16} />}
                </Button>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
