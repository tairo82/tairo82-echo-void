// E2E чата: локальный сервер чата (тестовый режим без проверки Mojang, только 127.0.0.1)
// и ДВА экземпляра собранного лаунчера, которые переписываются через интерфейс.
// Run: NODE_PATH=$(npm root -g) xvfb-run -a node tests/e2e/chat-e2e.mjs <screenshotDir>
import { createRequire } from 'node:module';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createChatServer, insecureDevVerify } from '../../chat-server/server.mjs';

const { _electron } = createRequire(import.meta.url)('playwright');
const shots = resolve(process.argv[2] ?? '.test-tmp/shots');
mkdirSync(shots, { recursive: true });

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

const server = createChatServer({ host: '127.0.0.1', port: 0, verify: insecureDevVerify, admins: ['Alex'], log: () => {} });
const port = await server.listen();
const url = `ws://127.0.0.1:${port}`;

async function launch(name) {
  const userData = resolve(`.test-tmp/userdata-chat-${name}`);
  rmSync(userData, { recursive: true, force: true });
  mkdirSync(userData, { recursive: true });
  writeFileSync(join(userData, 'settings.json'), JSON.stringify({ gameDir: resolve('.test-tmp/game-chat'), language: 'ru' }));
  const app = await _electron.launch({
    executablePath: resolve('node_modules/electron/dist/electron'),
    args: ['.', '--no-sandbox'],
    env: { ...process.env, ECHO_USER_DATA_DIR: userData, ECHO_CHAT_URL: url, ECHO_TEST_CHAT_NAME: name }
  });
  const win = await app.firstWindow();
  const errors = [];
  win.on('pageerror', (e) => errors.push(e.message));
  win.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await win.setViewportSize({ width: 1240, height: 780 });
  await win.waitForSelector('text=ЭХО ПУСТОТЫ', { timeout: 20000 });
  return { app, win, errors };
}

const A = await launch('Alex');
const B = await launch('Steve');
try {
  await A.win.click('aside >> text=Чат');
  await A.win.waitForSelector('text=Подключено', { timeout: 10000 });
  check('лаунчер A подключился к чату', true);
  await A.win.waitForSelector('[data-testid="online-Steve"]', { timeout: 10000 });
  check('A видит Steve в сети', true);

  // Общий чат: A пишет, у B на главной появляется счётчик
  await A.win.fill('[data-testid="chat-input"]', 'Привет из лаунчера! Кто идёт исследовать руины?');
  await A.win.press('[data-testid="chat-input"]', 'Enter');
  await A.win.waitForSelector('[data-testid="chat-messages"] >> text=Кто идёт исследовать руины', { timeout: 5000 });
  check('A видит своё сообщение', true);
  await B.win.waitForSelector('[data-testid="chat-unread"]', { timeout: 5000 });
  check('у B появился значок непрочитанного', (await B.win.textContent('[data-testid="chat-unread"]'))?.trim() === '1');
  await B.win.click('aside >> text=Чат');
  await B.win.waitForSelector('[data-testid="chat-messages"] >> text=Кто идёт исследовать руины', { timeout: 5000 });
  check('B получил сообщение в общем чате', true);
  await B.win.waitForTimeout(300);
  check('значок непрочитанного исчез', !(await B.win.isVisible('[data-testid="chat-unread"]')));
  await B.win.fill('[data-testid="chat-input"]', 'Я! @Alex встречаемся у портала');
  await B.win.press('[data-testid="chat-input"]', 'Enter');
  await A.win.waitForSelector('text=встречаемся у портала', { timeout: 5000 });
  check('A получил ответ', true);

  // Личные сообщения: B → A
  await B.win.click('[data-testid="online-Alex"]');
  await B.win.waitForSelector('textarea[placeholder="Сообщение для Alex"]', { timeout: 5000 });
  await B.win.fill('[data-testid="chat-input"]', 'Это личное: координаты базы 120 64 -340');
  await B.win.click('[data-testid="chat-send"]');
  await A.win.waitForSelector('[data-testid="conv-Steve"]', { timeout: 5000 });
  check('у A появилась переписка со Steve', (await A.win.textContent('[data-testid="conv-Steve"]'))?.includes('1') ?? false);
  await A.win.screenshot({ path: join(shots, 'chat-global.png') });
  await A.win.click('[data-testid="conv-Steve"]');
  await A.win.waitForSelector('[data-testid="chat-messages"] >> text=координаты базы', { timeout: 5000 });
  check('A прочитал личное сообщение', true);
  await A.win.fill('[data-testid="chat-input"]', 'Принял, буду через 5 минут 👍');
  await A.win.press('[data-testid="chat-input"]', 'Enter');
  await B.win.waitForSelector('text=буду через 5 минут', { timeout: 5000 });
  check('B получил личный ответ', true);
  await A.win.screenshot({ path: join(shots, 'chat-direct.png') });

  // Модерация: админ A выдаёт мут Steve
  await A.win.click('[data-testid="chat-global"]');
  await A.win.fill('[data-testid="chat-input"]', '/mute Steve 10');
  await A.win.press('[data-testid="chat-input"]', 'Enter');
  await A.win.waitForSelector('text=лишён права писать на 10 мин.', { timeout: 5000 });
  await B.win.waitForSelector('text=Вам временно запрещено писать', { timeout: 5000 });
  check('мут от администратора работает', true);
  await B.win.screenshot({ path: join(shots, 'chat-muted.png') });

  check('нет ошибок в консоли A', A.errors.length === 0, A.errors.join(' | '));
  check('нет ошибок в консоли B', B.errors.length === 0, B.errors.join(' | '));
} catch (e) {
  check('сценарий', false, e.message);
  await A.win.screenshot({ path: join(shots, 'chat-fail-A.png') }).catch(() => {});
  await B.win.screenshot({ path: join(shots, 'chat-fail-B.png') }).catch(() => {});
} finally {
  await A.app.close();
  await B.app.close();
  await server.close();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
