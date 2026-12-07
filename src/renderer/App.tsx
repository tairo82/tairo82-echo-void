import { useState } from 'react';
import { useStore } from './services/store';
import { Sidebar } from './components/Sidebar';
import { TitleBar } from './components/TitleBar';
import { VoidBackground } from './components/VoidBackground';
import { Toasts } from './components/Toasts';
import { Console } from './components/Console';
import { Emblem } from './components/Logo';
import { HomePage } from './pages/Home';
import { InstancesPage } from './pages/Instances';
import { ModsPage } from './pages/Mods';
import { NewsPage } from './pages/News';
import { ChatPage } from './pages/Chat';
import { SettingsPage } from './pages/Settings';
import { AccountsPage } from './pages/Accounts';

export function App() {
  const { ready, page } = useStore();
  const [consoleOpen, setConsoleOpen] = useState(false);
  if (!ready)
    return (
      <div className="grid h-full place-items-center bg-void-950">
        <Emblem size={84} className="animate-pulse" />
      </div>
    );
  return (
    <div className="relative flex h-full">
      <VoidBackground />
      <Sidebar />
      <main className="relative z-10 flex min-w-0 flex-1 flex-col">
        <TitleBar />
        <div key={page} className="scroll-thin flex-1 overflow-y-auto px-10 pb-8 pt-2">
          {page === 'home' && <HomePage onConsole={() => setConsoleOpen((v) => !v)} />}
          {page === 'instances' && <InstancesPage />}
          {page === 'mods' && <ModsPage />}
          {page === 'news' && <NewsPage />}
          {page === 'chat' && <ChatPage />}
          {page === 'settings' && <SettingsPage />}
          {page === 'accounts' && <AccountsPage />}
        </div>
        {consoleOpen && <Console onClose={() => setConsoleOpen(false)} />}
      </main>
      <Toasts />
    </div>
  );
}
