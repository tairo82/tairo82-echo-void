import { useState } from 'react';
import { CheckCircle2, LogOut, ShieldCheck, UserPlus, AlertTriangle } from 'lucide-react';
import { api, errorText, useStore } from '../services/store';
import { Avatar } from '../components/Avatar';
import { Badge, Button, Card, PageHeader, Spinner } from '../components/ui';

export function AccountsPage() {
  const { t, accounts, settings, info, reloadAccounts, toast } = useStore();
  const [busy, setBusy] = useState(false);
  const login = async () => {
    setBusy(true);
    try {
      const acc = await api().accounts.login();
      toast('success', `${acc.username} — ${t('user.signedIn')}`);
    } catch (e) {
      const msg = errorText(e);
      if (!/отмен|cancel/i.test(msg)) toast('error', msg);
    } finally {
      setBusy(false);
      await reloadAccounts();
    }
  };
  const act = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      toast('error', errorText(e));
    }
    await reloadAccounts();
  };
  return (
    <div>
      <PageHeader
        title={t('accounts.title')}
        subtitle={t('accounts.subtitle')}
        actions={<Button variant="primary" onClick={login} disabled={busy || !info?.authConfigured}>{busy ? <Spinner /> : <UserPlus size={16} />}{busy ? t('accounts.adding') : t('accounts.add')}</Button>}
      />
      {info && !info.authConfigured && (
        <div className="mb-4 flex gap-3 rounded-xl border border-amber-400/20 bg-amber-500/10 p-4 text-sm text-amber-100"><AlertTriangle size={18} className="shrink-0 text-amber-300" />{t('accounts.notConfigured')}</div>
      )}
      <div className="grid gap-3">
        {accounts.length === 0 && (
          <Card className="flex flex-col items-center p-10 text-center">
            <ShieldCheck size={36} className="text-violet-300/60" />
            <p className="mt-3 text-zinc-400">{t('accounts.empty')}</p>
          </Card>
        )}
        {accounts.map((a) => {
          const active = a.id === settings?.activeAccountId;
          return (
            <Card key={a.id} className="flex items-center gap-4 p-4 animate-fade-up">
              <Avatar skinUrl={a.skinUrl} name={a.username} size={56} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-display text-lg text-white">{a.username}</span>
                  {active && <Badge tone="teal"><CheckCircle2 size={12} />{t('accounts.active')}</Badge>}
                  {a.status === 'error' && <Badge tone="amber">{t('user.needRelogin')}</Badge>}
                </div>
                <div className="select-text font-mono text-xs text-zinc-500">UUID: {a.uuid}</div>
                {a.lastError && <div className="text-xs text-amber-300/80">{a.lastError}</div>}
              </div>
              {!active && <Button onClick={() => act(() => api().accounts.setActive(a.id))}>{t('accounts.use')}</Button>}
              <Button variant="danger" onClick={() => act(() => api().accounts.logout(a.id))}><LogOut size={15} />{t('accounts.logout')}</Button>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
