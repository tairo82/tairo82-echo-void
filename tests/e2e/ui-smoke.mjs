// End-to-end test of the built application (dist/) with Playwright's Electron driver.
// Run: NODE_PATH=$(npm root -g) xvfb-run -a node tests/e2e/ui-smoke.mjs <gameDir> <screenshotDir>
import { createRequire } from 'node:module';
import { mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const { _electron } = createRequire(import.meta.url)('playwright');
const gameDir = resolve(process.argv[2] ?? '.test-tmp/game');
const shots = resolve(process.argv[3] ?? '.test-tmp/shots');
const userData = resolve('.test-tmp/userdata');
rmSync(userData, { recursive: true, force: true });
mkdirSync(userData, { recursive: true });
mkdirSync(shots, { recursive: true });
writeFileSync(join(userData, 'settings.json'), JSON.stringify({ gameDir, language: 'ru' }));

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

const app = await _electron.launch({
  executablePath: resolve('node_modules/electron/dist/electron'),
  args: ['.', '--no-sandbox'],
  env: { ...process.env, ECHO_USER_DATA_DIR: userData, NODE_USE_ENV_PROXY: '1' }
});
const win = await app.firstWindow();
const errors = [];
win.on('pageerror', (e) => errors.push(e.message));
win.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await win.setViewportSize({ width: 1240, height: 780 });
await win.waitForSelector('text=ЭХО ПУСТОТЫ', { timeout: 20000 });
await win.waitForTimeout(2500);
await win.screenshot({ path: join(shots, '1-home.png') });
check('home renders', await win.isVisible('text=Играть') || await win.isVisible('text=Войдите через Microsoft'));

// Security: renderer must not have Node.js
const nodeAccess = await win.evaluate(() => typeof window.require !== 'undefined' || typeof window.process !== 'undefined');
check('renderer has no Node.js access', !nodeAccess);
const apiKeys = await win.evaluate(() => Object.keys(window.echo));
check('preload API exposed', apiKeys.includes('launcher') && apiKeys.includes('accounts'), apiKeys.join(','));

// Server status (address not configured in this build)
check('server status shown', await win.isVisible('text=Адрес не настроен'));

// Play without account -> accounts page
await win.click('text=Войдите через Microsoft');
await win.waitForTimeout(600);
check('play without account opens Accounts', await win.isVisible('text=Вход только через официальную авторизацию Microsoft', { timeout: 3000 }));
await win.screenshot({ path: join(shots, '6-accounts.png') });

for (const [label, file, marker] of [
  ['Инстансы', '2-instances.png', 'Проверить и восстановить'],
  ['Моды', '3-mods.png', 'Simple Voice Chat'],
  ['Новости', '4-news.png', 'Добро пожаловать в Эхо Пустоты'],
  ['Чат', '7-chat-disabled.png', 'Чат ещё не настроен'],
  ['Настройки', '5-settings.png', 'Оперативная память']
]) {
  await win.click(`aside >> text=${label}`);
  try {
    await win.waitForSelector(`text=${marker}`, { timeout: 30000 });
    await win.waitForTimeout(800);
    check(`page ${label}`, true);
  } catch {
    check(`page ${label}`, false, `marker "${marker}" not found`);
  }
  await win.screenshot({ path: join(shots, file) });
}

// Mods page: compatibility + installed status from the real lock/Modrinth
await win.click('aside >> text=Моды');
await win.waitForSelector('text=Simple Voice Chat', { timeout: 30000 });
check('mods: voice chat installed', (await win.locator('text=Установлен').count()) >= 2);
check('mods: compatibility check', (await win.locator('text=Совместим').count()) >= 2);

// Settings persistence + language switch
await win.click('aside >> text=Настройки');
await win.click('text=English');
await win.waitForSelector('text=Memory', { timeout: 5000 });
const saved = JSON.parse(readFileSync(join(userData, 'settings.json'), 'utf8'));
check('settings persisted (language=en)', saved.language === 'en');
await win.screenshot({ path: join(shots, '7-settings-en.png') });
await win.click('text=Русский');
await win.waitForSelector('text=Оперативная память');

// Toggle persistence
await win.click('text=Сразу подключаться к серверу');
const saved2 = JSON.parse(readFileSync(join(userData, 'settings.json'), 'utf8'));
check('toggle persisted (autoConnect=false)', saved2.autoConnect === false);
await win.click('text=Сразу подключаться к серверу');

// Java detection (real probe of installed runtimes)
await win.click('text=Найти установленные');
await win.waitForSelector('text=/Java \\d+/', { timeout: 30000 }).catch(() => undefined);
const javaCount = await win.locator('button:has-text("Java ")').count();
check('java detection lists runtimes', javaCount > 0, `${javaCount} found`);

// Full verify & repair through the UI: corrupt one library first, expect it to be repaired.
const libs = JSON.parse(readFileSync(join(gameDir, 'instances/echo-of-the-void/mods.lock.json'), 'utf8'));
const victim = join(gameDir, 'instances/echo-of-the-void/mods', libs.mods[0].fileName);
const original = readFileSync(victim);
writeFileSync(victim, Buffer.from('corrupted'));
await win.click('aside >> text=Инстансы');
const t0 = Date.now();
await win.click('text=Проверить и восстановить');
try {
  await win.waitForSelector('text=Проверить и восстановить — OK', { timeout: 600000 });
  const repaired = readFileSync(victim);
  check('repair restores corrupted file', repaired.equals(original), `${((Date.now() - t0) / 1000).toFixed(1)}s`);
} catch {
  check('repair restores corrupted file', false, 'no success toast');
}
await win.screenshot({ path: join(shots, '8-repaired.png') });

// Console opens and shows the launcher log
await win.click('aside >> text=Главная');
await win.click('button[title="Консоль"]');
await win.waitForSelector('text=Проверка и восстановление файлов завершены', { timeout: 5000 }).then(() => check('console shows log', true), () => check('console shows log', false));
await win.screenshot({ path: join(shots, '9-console.png') });

check('no renderer errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await app.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
