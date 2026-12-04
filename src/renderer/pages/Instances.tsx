import { useState } from 'react';
import { CheckCircle2, FolderOpen, Server, Sparkles, Wrench } from 'lucide-react';
import { api, errorText, useStore } from '../services/store';
import { loaderLabel } from '../../shared/format';
import { Emblem } from '../components/Logo';
import { Badge, Button, Card, PageHeader } from '../components/ui';
import { ProgressLine } from '../components/ProgressLine';

export function InstancesPage() {
  const { t, instances, activeInstance, updateSettings, toast, game } = useStore();
  const [repairing, setRepairing] = useState<string | null>(null);
  const repair = async (id: string) => {
    setRepairing(id);
    try {
      await api().launcher.repair(id);
      toast('success', t('instances.repair') + ' — OK');
    } catch (e) {
      toast('error', errorText(e));
    } finally {
      setRepairing(null);
    }
  };
  return (
    <div>
      <PageHeader title={t('instances.title')} subtitle={t('instances.subtitle')} />
      <div className="grid gap-4">
        {instances.map((inst) => {
          const active = inst.id === activeInstance?.id;
          return (
            <Card key={inst.id} className="relative overflow-hidden p-6 animate-fade-up">
              <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-violet-600/20 blur-3xl" />
              <div className="relative flex gap-6">
                <div className="grid h-24 w-24 shrink-0 place-items-center rounded-2xl border border-violet-400/20 bg-void-950/60"><Emblem size={68} /></div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-3">
                    <h2 className="font-display text-2xl text-white">{inst.name}</h2>
                    {active && <Badge tone="teal"><CheckCircle2 size={12} /> {t('instances.active')}</Badge>}
                  </div>
                  <p className="mt-2 max-w-2xl text-sm text-zinc-400">{inst.description}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Badge tone="zinc">Minecraft {inst.minecraftVersion}</Badge>
                    <Badge tone="zinc">{loaderLabel(inst.loader)}</Badge>
                    <Badge tone="zinc"><Server size={11} /> {inst.server.host ? `${inst.server.host}:${inst.server.port}` : '—'}</Badge>
                  </div>
                  <div className="mt-5 flex gap-2">
                    {!active && <Button variant="primary" onClick={() => updateSettings({ activeInstanceId: inst.id })}>{t('instances.select')}</Button>}
                    <Button onClick={() => repair(inst.id)} disabled={!!repairing || game.running}><Wrench size={15} className={repairing === inst.id ? 'animate-spin' : ''} />{t('instances.repair')}</Button>
                    <Button onClick={() => api().app.openFolder('instance', inst.id)}><FolderOpen size={15} />{t('instances.openFolder')}</Button>
                  </div>
                  {repairing === inst.id && <ProgressLine />}
                </div>
              </div>
            </Card>
          );
        })}
        <div className="rounded-2xl border border-dashed border-white/10 p-6 text-center animate-fade-up [animation-delay:100ms]">
          <Sparkles className="mx-auto text-violet-300/60" />
          <div className="mt-2 font-display text-white/80">{t('instances.soon')}</div>
          <p className="mx-auto mt-1 max-w-lg text-sm text-zinc-500">{t('instances.soonText')}</p>
        </div>
      </div>
    </div>
  );
}
