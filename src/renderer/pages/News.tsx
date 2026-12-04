import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { NewsItem } from '../../shared/types';
import { api, useStore } from '../services/store';
import { NewsCard } from '../components/NewsCard';
import { Button, PageHeader, Spinner } from '../components/ui';

export function NewsPage() {
  const { t, info } = useStore();
  const [news, setNews] = useState<NewsItem[] | null>(null);
  const load = () => {
    setNews(null);
    void api().news.list().then(setNews).catch(() => setNews([]));
  };
  useEffect(load, []);
  return (
    <div>
      <PageHeader title={t('news.title')} subtitle={info && !info.newsConfigured ? t('news.remoteOff') : undefined} actions={<Button onClick={load}><RefreshCw size={15} /></Button>} />
      {!news ? <Spinner /> : news.length === 0 ? <p className="text-zinc-500">{t('news.empty')}</p> : (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
          {news.map((n, i) => <div key={n.id} className="animate-fade-up" style={{ animationDelay: `${i * 50}ms` }}><NewsCard item={n} /></div>)}
        </div>
      )}
    </div>
  );
}
