import { ExternalLink } from 'lucide-react';
import type { NewsItem } from '../../shared/types';
import { api, formatDate, useStore } from '../services/store';
import { Badge, cx } from './ui';

export function NewsCard({ item, compact }: { item: NewsItem; compact?: boolean }) {
  const { t, settings } = useStore();
  const open = () => item.url && void api().app.openExternal(item.url);
  return (
    <article className={cx('glass glass-hover group overflow-hidden rounded-2xl', item.url && 'cursor-pointer')} onClick={open}>
      <div className={cx('relative overflow-hidden', compact ? 'h-24' : 'h-44')}>
        {item.image ? (
          <img src={item.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')} />
        ) : null}
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_70%_30%,rgba(139,92,246,0.45),transparent_60%),radial-gradient(circle_at_20%_80%,rgba(45,212,191,0.3),transparent_55%)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-void-900 via-void-900/20 to-transparent" />
        {item.tag && <div className="absolute left-3 top-3"><Badge>{item.tag}</Badge></div>}
      </div>
      <div className={compact ? 'p-3.5' : 'p-5'}>
        <div className="text-[11px] uppercase tracking-wider text-teal-300/70">{formatDate(item.date, settings?.language ?? 'ru')}</div>
        <h3 className={cx('mt-1 font-display font-medium text-white', compact ? 'line-clamp-1 text-sm' : 'text-lg')}>{item.title}</h3>
        <p className={cx('mt-1.5 whitespace-pre-line text-zinc-400', compact ? 'line-clamp-2 text-xs' : 'line-clamp-4 text-sm leading-relaxed')}>{item.description}</p>
        {item.url && !compact && (
          <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-violet-300 group-hover:text-violet-200">{t('news.readMore')} <ExternalLink size={14} /></span>
        )}
      </div>
    </article>
  );
}
