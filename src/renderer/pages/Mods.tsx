import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Mic, RefreshCw, Smile, Package, XCircle, FolderOpen } from 'lucide-react';
import type { ModsReport } from '../../shared/types';
import { api, errorText, useStore } from '../services/store';
import { Badge, Button, Card, PageHeader, Spinner } from '../components/ui';
import { ProgressLine } from '../components/ProgressLine';

export function ModsPage() {
  const { t, activeInstance, toast, game } = useStore();
  const [report, setReport] = useState<ModsReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [installing, setInstalling] = useState(false);
  const load = async () => {
    if (!activeInstance) return;
    setLoading(true);
    try {
      setReport(await api().mods.report(activeInstance.id));
    } catch (e) {
      toast('error', errorText(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeInstance?.id]);
  const install = async () => {
    if (!activeInstance) return;
    setInstalling(true);
    try {
      await api().launcher.repair(activeInstance.id);
      toast('success', t('mods.installed'));
    } catch (e) {
      toast('error', errorText(e));
    } finally {
      setInstalling(false);
      void load();
    }
  };
  const icon = (role: string) => (role === 'voice' ? <Mic size={22} className="text-teal-300" /> : role === 'emotes' ? <Smile size={22} className="text-violet-300" /> : <Package size={20} className="text-zinc-400" />);
  const roleName = (role: string) => (role === 'voice' ? t('mods.voice') : role === 'emotes' ? t('mods.emotes') : t('mods.library'));
  const main = report?.mods.filter((m) => m.role !== 'library') ?? [];
  const libs = report?.mods.filter((m) => m.role === 'library') ?? [];
  return (
    <div>
      <PageHeader
        title={t('mods.title')}
        subtitle={t('mods.subtitle')}
        actions={
          <>
            <Button onClick={load} disabled={loading}><RefreshCw size={15} className={loading ? 'animate-spin' : ''} />{t('mods.refresh')}</Button>
            <Button variant="primary" onClick={install} disabled={installing || game.running}><Download size={15} />{t('mods.install')}</Button>
          </>
        }
      />
      {installing && <ProgressLine />}
      {report?.source === 'lock' && <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-500/10 p-3 text-sm text-amber-200"><AlertTriangle size={16} />{t('mods.offline')}</div>}
      {!report ? <Spinner /> : (
        <>
          <div className="mb-3 flex gap-2 text-xs text-zinc-400"><Badge tone="zinc">Minecraft {report.minecraftVersion}</Badge><Badge tone="zinc">{report.loader}</Badge></div>
          <div className="grid grid-cols-2 gap-4">
            {main.map((m) => (
              <Card key={m.project} className="glass-hover p-5 animate-fade-up">
                <div className="flex items-start gap-4">
                  <div className="grid h-12 w-12 place-items-center rounded-xl bg-white/5">{icon(m.role)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] uppercase tracking-wider text-zinc-500">{roleName(m.role)}</div>
                    <div className="font-display text-lg text-white">{m.title}</div>
                    <div className="mt-1 truncate text-xs text-zinc-500">{t('mods.version')}: {m.versionNumber ?? '—'}</div>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {m.installed ? <Badge tone="teal"><CheckCircle2 size={12} />{t('mods.installed')}</Badge> : <Badge tone="amber"><Download size={12} />{t('mods.notInstalled')}</Badge>}
                  {m.error ? <Badge tone="rose"><XCircle size={12} />{m.error}</Badge> : m.compatible ? <Badge tone="violet"><CheckCircle2 size={12} />{t('mods.compatible')} · {report.minecraftVersion}</Badge> : <Badge tone="rose"><XCircle size={12} />{t('mods.incompatible')}</Badge>}
                </div>
              </Card>
            ))}
          </div>
          {libs.length > 0 && (
            <Card className="mt-4 divide-y divide-white/5 animate-fade-up">
              {libs.map((m) => (
                <div key={m.project} className="flex items-center gap-4 px-5 py-3">
                  {icon(m.role)}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-white">{m.title} <span className="text-zinc-500">{m.versionNumber}</span></div>
                    {m.dependencyOf && <div className="text-xs text-zinc-500">{t('mods.requiredBy')}: {m.dependencyOf}</div>}
                  </div>
                  {m.installed ? <CheckCircle2 size={16} className="text-teal-300" /> : <Download size={16} className="text-amber-300" />}
                </div>
              ))}
            </Card>
          )}
          {report.foreignFiles.length > 0 && (
            <Card className="mt-4 border-amber-400/20 p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-amber-200"><AlertTriangle size={16} />{t('mods.foreign')}</div>
                <Button onClick={() => api().app.openFolder('instance', report.instanceId)}><FolderOpen size={14} /></Button>
              </div>
              <p className="mt-1 text-xs text-zinc-400">{t('mods.foreignText')}</p>
              <ul className="mt-2 text-xs text-zinc-300">{report.foreignFiles.map((f) => <li key={f}>• {f}</li>)}</ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
