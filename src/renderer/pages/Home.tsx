import { useEffect, useState } from 'react';
import { ArrowRight, Box, Gem } from 'lucide-react';
import type { NewsItem } from '../../shared/types';
import { loaderLabel } from '../../shared/types';
import { api, useStore } from '../services/store';
import { Wordmark } from '../components/Logo';
import { PlayPanel } from '../components/PlayPanel';
import { ServerStatusCard } from '../components/ServerStatusCard';
import { NewsCard } from '../components/NewsCard';

export function HomePage({ onConsole }: { onConsole: () => void }) {
  const { t, activeInstance, setPage } = useStore();
  const [news, setNews] = useState<NewsItem[]>([]);
  useEffect(() => {
    void api().news.list().then(setNews).catch(() => setNews([]));
  }, []);
  const loader = activeInstance ? loaderLabel(activeInstance.loader) : 'Vanilla';
  return (
    <div className="flex h-full flex-col">
      <section className="flex flex-1 flex-col justify-center pb-6 animate-fade-up">
        <div className="mb-4 text-xs font-semibold uppercase tracking-[0.5em] text-violet-300/70">{t('home.tagline')}</div>
        <Wordmark large />
        <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-zinc-300/90">{t('home.about')}</p>
        <div className="mt-6 flex gap-2.5">
          <span className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs text-zinc-300"><Box size={14} className="text-violet-300" />{t('home.version')}: <b className="text-white">{activeInstance?.minecraftVersion ?? '—'}</b></span>
          <span className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs text-zinc-300"><Gem size={14} className="text-teal-300" />{t('home.loader')}: <b className="text-white">{loader}</b></span>
        </div>
        <div className="mt-8"><PlayPanel onConsole={onConsole} /></div>
      </section>
      <section className="grid grid-cols-[300px_1fr] items-start gap-4 pb-2 animate-fade-up [animation-delay:120ms]">
        <ServerStatusCard />
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">{t('home.latestNews')}</span>
            <button onClick={() => setPage('news')} className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 hover:text-violet-200">{t('home.allNews')} <ArrowRight size={13} /></button>
          </div>
          <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.max(1, Math.min(3, news.length))}, minmax(0, 1fr))` }}>
            {news.slice(0, 3).map((n) => <NewsCard key={n.id} item={n} compact />)}
            {news.length === 0 && <div className="glass col-span-3 rounded-2xl p-6 text-sm text-zinc-500">{t('news.empty')}</div>}
          </div>
        </div>
      </section>
    </div>
  );
}
