import { useEffect, useState, type ReactNode } from 'react';
import { Cpu, Download, FolderOpen, Gamepad2, HardDrive, RefreshCw, Rocket, Search, FileText, MonitorCog } from 'lucide-react';
import type { JavaInstall } from '../../shared/types';
import { api, errorText, formatDate, useStore } from '../services/store';
import { Badge, Button, Card, PageHeader, Spinner, Toggle, cx } from '../components/ui';

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <Card className="p-6 animate-fade-up">
      <div className="mb-4 flex items-center gap-2.5 font-display text-base text-white">{icon}{title}</div>
      {children}
    </Card>
  );
}

export function SettingsPage() {
  const { t, settings: s, updateSettings, info, update, toast } = useStore();
  const [java, setJava] = useState<JavaInstall[] | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [jvm, setJvm] = useState(s?.jvmArgs ?? '');
  const [ram, setRam] = useState({ min: s?.minRamMb ?? 1024, max: s?.maxRamMb ?? 4096 });
  useEffect(() => {
    if (s) setRam({ min: s.minRamMb, max: s.maxRamMb });
  }, [s?.minRamMb, s?.maxRamMb]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!s || !info) return <Spinner />;
  const total = info.totalMemoryMb;
  const maxSlider = Math.max(2048, Math.floor((total * 0.85) / 256) * 256);

  const detect = async () => {
    setDetecting(true);
    try {
      setJava(await api().java.detect());
    } finally {
      setDetecting(false);
    }
  };
  const browseJava = async () => {
    const p = await api().app.chooseJava();
    if (p) await updateSettings({ javaPath: p });
  };
  const chooseDir = async () => {
    const p = await api().app.chooseFolder();
    if (p) await updateSettings({ gameDir: p });
  };
  const commitRam = () => updateSettings({ minRamMb: Math.min(ram.min, ram.max), maxRamMb: ram.max });
  const upd = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (e) {
      toast('error', errorText(e));
    }
  };

  return (
    <div>
      <PageHeader title={t('settings.title')} />
      <div className="grid grid-cols-2 gap-4 pb-6">
        <Section icon={<Cpu size={18} className="text-violet-300" />} title={t('settings.memory')}>
          {(['min', 'max'] as const).map((k) => (
            <div key={k} className="mb-4">
              <div className="mb-2 flex justify-between text-sm">
                <span className="text-zinc-300">{k === 'min' ? t('settings.minRam') : t('settings.maxRam')}</span>
                <span className="font-display text-white">{(ram[k] / 1024).toFixed(1)} GB <span className="text-xs text-zinc-500">{t('settings.ofTotal')} {(total / 1024).toFixed(0)} GB</span></span>
              </div>
              <input
                type="range"
                className="void-range w-full"
                min={k === 'min' ? 512 : 1024}
                max={maxSlider}
                step={256}
                value={ram[k]}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setRam((r) => (k === 'min' ? { min: v, max: Math.max(r.max, v) } : { max: v, min: Math.min(r.min, v) }));
                }}
                onMouseUp={commitRam}
                onKeyUp={commitRam}
              />
            </div>
          ))}
          {ram.max > total * 0.75 && <p className="text-xs text-amber-300/80">⚠ &gt;75% RAM</p>}
        </Section>

        <Section icon={<Rocket size={18} className="text-teal-300" />} title={t('settings.java')}>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/5 bg-white/[0.02] p-3 text-sm">
            <input type="radio" checked={s.javaPath === 'auto'} onChange={() => updateSettings({ javaPath: 'auto' })} className="accent-violet-500" />
            {t('settings.javaAuto')}
          </label>
          {s.javaPath !== 'auto' && <div className="mt-2 break-all rounded-xl border border-violet-400/30 bg-violet-500/10 p-3 text-xs text-violet-100">{s.javaPath}</div>}
          <div className="mt-3 flex gap-2">
            <Button onClick={detect} disabled={detecting}>{detecting ? <Spinner /> : <Search size={15} />}{t('settings.javaDetect')}</Button>
            <Button onClick={browseJava}><FolderOpen size={15} />{t('settings.javaBrowse')}</Button>
          </div>
          {java && (
            <div className="scroll-thin mt-3 max-h-40 space-y-1.5 overflow-auto">
              {java.length === 0 && <p className="text-xs text-zinc-500">—</p>}
              {java.map((j) => (
                <button key={j.path} onClick={() => updateSettings({ javaPath: j.path })} className={cx('flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-white/5', s.javaPath === j.path && 'bg-violet-500/15')}>
                  <Badge tone={j.source === 'mojang' ? 'teal' : 'zinc'}>Java {j.major}</Badge>
                  <span className="truncate text-zinc-400">{j.path}</span>
                </button>
              ))}
            </div>
          )}
        </Section>

        <Section icon={<HardDrive size={18} className="text-violet-300" />} title={t('settings.gameDir')}>
          <div className="break-all rounded-xl border border-white/5 bg-white/[0.02] p-3 font-mono text-xs text-zinc-300">{s.gameDir}</div>
          <div className="mt-3 flex gap-2">
            <Button onClick={chooseDir}>{t('settings.change')}</Button>
            <Button onClick={() => api().app.openFolder('game')}><FolderOpen size={15} />{t('settings.open')}</Button>
            {s.gameDir !== info.defaultGameDir && <Button onClick={() => updateSettings({ gameDir: info.defaultGameDir })}>{t('settings.reset')}</Button>}
          </div>
        </Section>

        <Section icon={<Gamepad2 size={18} className="text-teal-300" />} title={t('settings.game')}>
          <div className="mb-2 flex items-center justify-between gap-4 text-sm">
            <span className="text-zinc-200">{t('settings.resolution')}</span>
            <div className="flex items-center gap-1.5">
              {(['resolutionWidth', 'resolutionHeight'] as const).map((k, i) => (
                <span key={k} className="flex items-center gap-1.5">
                  {i === 1 && <span className="text-zinc-500">×</span>}
                  <input type="number" defaultValue={s[k]} disabled={s.fullscreen} onBlur={(e) => updateSettings({ [k]: Number(e.target.value) })} className="w-20 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-center text-white outline-none focus:border-violet-400/60 disabled:opacity-40" />
                </span>
              ))}
            </div>
          </div>
          <Toggle label={t('settings.fullscreen')} checked={s.fullscreen} onChange={(v) => updateSettings({ fullscreen: v })} />
          <Toggle label={t('settings.autoConnect')} checked={s.autoConnect} onChange={(v) => updateSettings({ autoConnect: v })} />
          <div className="mt-2 text-sm text-zinc-200">{t('settings.jvmArgs')}</div>
          <input value={jvm} onChange={(e) => setJvm(e.target.value)} onBlur={() => jvm !== s.jvmArgs && updateSettings({ jvmArgs: jvm })} placeholder="-XX:+UseZGC" className="mt-1.5 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 font-mono text-xs text-white outline-none focus:border-violet-400/60" />
        </Section>

        <Section icon={<MonitorCog size={18} className="text-violet-300" />} title={t('settings.launcher')}>
          <div className="flex items-center justify-between py-2 text-sm">
            <span className="text-zinc-200">{t('settings.language')}</span>
            <div className="flex rounded-xl border border-white/10 p-0.5">
              {(['ru', 'en'] as const).map((l) => (
                <button key={l} onClick={() => updateSettings({ language: l })} className={cx('rounded-lg px-3 py-1 text-xs font-semibold uppercase', s.language === l ? 'bg-violet-500/30 text-white' : 'text-zinc-400 hover:text-white')}>{l === 'ru' ? 'Русский' : 'English'}</button>
              ))}
            </div>
          </div>
          <Toggle label={t('settings.tray')} checked={s.minimizeToTray} onChange={(v) => updateSettings({ minimizeToTray: v })} />
          <Toggle label={t('settings.hideOnLaunch')} checked={s.hideOnLaunch} onChange={(v) => updateSettings({ hideOnLaunch: v })} />
          <Toggle label={t('settings.startup')} checked={s.launchOnStartup} onChange={(v) => updateSettings({ launchOnStartup: v })} />
          <Toggle label={t('settings.checkUpdates')} checked={s.checkUpdatesOnStart} onChange={(v) => updateSettings({ checkUpdatesOnStart: v })} />
          <Toggle label={t('settings.autoUpdate')} checked={s.autoUpdate} onChange={(v) => updateSettings({ autoUpdate: v })} />
          <div className="mt-3 flex gap-2 border-t border-white/5 pt-3">
            <Button onClick={() => api().app.openFolder('logs')}><FileText size={15} />{t('settings.openLogs')}</Button>
            <Button onClick={() => api().app.openFolder('userData')}><FolderOpen size={15} />userData</Button>
          </div>
        </Section>

        <Section icon={<Download size={18} className="text-teal-300" />} title={t('settings.updates')}>
          <div className="flex items-center justify-between text-sm">
            <span className="text-zinc-400">v{info.version}{info.portable ? ' (portable)' : ''}</span>
            {update?.status === 'available' && <Badge tone="teal">{t('settings.available')} {update.latest}</Badge>}
            {update?.status === 'up-to-date' && <Badge tone="violet">{t('settings.upToDate')}</Badge>}
          </div>
          {update?.status === 'disabled' && <p className="mt-2 text-xs text-zinc-500">{t('settings.updatesOff')}</p>}
          {update?.status === 'error' && <p className="mt-2 text-xs text-rose-300">{update.error}</p>}
          {update?.status === 'downloading' && (
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/5"><div className="h-full bg-gradient-to-r from-violet-500 to-teal-400" style={{ width: `${Math.round((update.progress ?? 0) * 100)}%` }} /></div>
          )}
          <div className="mt-3 flex gap-2">
            <Button onClick={() => upd(() => api().updater.check())} disabled={update?.status === 'disabled' || update?.status === 'checking' || update?.status === 'downloading'}><RefreshCw size={15} className={update?.status === 'checking' ? 'animate-spin' : ''} />{t('settings.checkNow')}</Button>
            {update?.status === 'available' && <Button variant="teal" onClick={() => upd(() => api().updater.download())}><Download size={15} />{t('settings.download')}</Button>}
            {update?.status === 'ready' && <Button variant="primary" onClick={() => upd(() => api().updater.install())}>{t('settings.install')}</Button>}
          </div>
          {update && update.history.length > 0 && (
            <div className="scroll-thin mt-4 max-h-48 overflow-auto border-t border-white/5 pt-3">
              <div className="mb-2 text-xs uppercase tracking-wider text-zinc-500">{t('settings.history')}</div>
              {update.history.map((v) => (
                <div key={v.version} className="mb-3">
                  <div className="text-sm text-white">v{v.version} <span className="text-xs text-zinc-500">{v.date && formatDate(v.date, s.language)}</span></div>
                  <ul className="mt-0.5 text-xs text-zinc-400">{v.notes.map((n, i) => <li key={i}>• {n}</li>)}</ul>
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
