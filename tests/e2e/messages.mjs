import { chromium } from "playwright";
/**
 * E2E-проверка личных сообщений: два новых игрока переписываются, проверяются
 * непрочитанные, опрос новых сообщений, экранирование HTML, доступ гостя и блокировка,
 * отправка фото (видно только участникам) и групповой чат.
 *
 *   node tests/e2e/messages.mjs [папка-для-скриншотов]
 */
import { mkdirSync } from "node:fs";
import sharp from "sharp";
const B = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const OUT = process.argv[2] || "tests/e2e/screenshots";
mkdirSync(OUT, { recursive: true });
const r = Math.floor(Math.random() * 1e6);
const browser = await chromium.launch();
async function register(name) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const p = await ctx.newPage();
  await p.goto(B + "/register", { waitUntil: "networkidle" });
  const handle = `${name.toLowerCase()}${r}`;
  await p.fill("#email", `${handle}@example.com`);
  await p.fill("#displayName", name);
  await p.fill("#handle", handle);
  await p.fill("#password", "DmTest123456");
  await p.fill("#passwordConfirm", "DmTest123456");
  await p.check("input[name=acceptTerms]");
  await p.click("button[type=submit]");
  await p.waitForURL(u => !new URL(u).pathname.startsWith("/register"), { timeout: 20000 });
  return { ctx, p, handle };
}
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const a = await register("Alisa"), b = await register("Boris");
// A → profile of B → Написать
await a.p.goto(`${B}/players/${b.handle}`, { waitUntil: "networkidle" });
await a.p.click("a:has-text('Написать')");
await a.p.waitForURL(u => new URL(u).pathname === `/account/messages/to/${b.handle}`);
await a.p.waitForSelector("#dm-body");
await a.p.fill("#dm-body", "Привет! <b>не жирный</b>\nвторая строка");
await a.p.keyboard.press("Enter");
await a.p.waitForSelector("[role=log] >> text=вторая строка");
ok(await a.p.locator("b:has-text('не жирный')").count() === 0, "HTML в сообщении экранирован");
await a.p.waitForURL(u => /^\/account\/messages\/[a-z0-9]{20,}$/.test(new URL(u).pathname));
const convId = new URL(a.p.url()).pathname.split("/").pop();
ok(true, "после первого сообщения адрес сменился на беседу");
// B sees unread
await b.p.goto(B + "/", { waitUntil: "networkidle" });
const badge = b.p.locator("a[href='/account/messages'] span");
ok(await badge.first().innerText({ timeout: 5000 }) === "1", "у получателя значок непрочитанного = 1");
await b.p.goto(B + "/account/messages", { waitUntil: "networkidle" });
ok(await b.p.locator("text=Alisa").count() > 0, "диалог появился в списке");
await b.p.click(`a[href='/account/messages/${convId}']`);
await b.p.waitForSelector("[role=log] >> text=вторая строка");
await b.p.fill("#dm-body", "Привет, Алиса!");
await b.p.click("button[aria-label='Отправить']");
await b.p.waitForSelector("[role=log] >> text=Привет, Алиса!");
// A receives via polling
await a.p.waitForSelector("[role=log] >> text=Привет, Алиса!", { timeout: 12000 });
ok(true, "ответ пришёл без перезагрузки (опрос)");
await a.p.screenshot({ path: `${OUT}/chat-a.png` });
// photo
const png = await sharp({ create: { width: 640, height: 400, channels: 3, background: { r: 120, g: 60, b: 200 } } }).png().toBuffer();
await a.p.setInputFiles("input[name=image]", { name: "rift.png", mimeType: "image/png", buffer: png });
await a.p.waitForSelector("img[alt='Выбранное фото']");
await a.p.fill("#dm-body", "Смотри, разлом");
await a.p.click("button[aria-label='Отправить']");
await a.p.waitForSelector("[role=log] img[alt='Фото']");
const imgSrc = await a.p.locator("[role=log] img[alt='Фото']").first().getAttribute("src");
ok(/^\/api\/messages\/image\/[a-z0-9]+$/.test(imgSrc), "фото отправлено");
await b.p.waitForSelector("[role=log] img[alt='Фото']", { timeout: 12000 });
const bi = await b.p.request.get(B + imgSrc);
ok(bi.status() === 200 && bi.headers()["content-type"] === "image/webp", "собеседник видит фото (WebP)");
// unread cleared for B
await b.p.goto(B + "/", { waitUntil: "networkidle" });
ok(await b.p.locator("a[href='/account/messages'] span").count() === 0, "после прочтения значок исчез");
// API cannot read others' chats: guest
const g = await (await browser.newContext()).newPage();
const res = await g.request.get(`${B}/api/messages/${convId}`);
ok(res.status() === 401, "гость не может читать сообщения (401)");
ok([401, 404].includes((await g.request.get(B + imgSrc)).status()), "гость не может открыть фото");
const c = await register("Vera");
ok((await c.p.request.get(B + imgSrc)).status() === 404, "чужой игрок не может открыть фото (404)");
ok((await c.p.request.get(`${B}/api/messages/${convId}`)).status() === 404, "чужой игрок не может читать беседу (404)");
// block
await b.p.goto(`${B}/account/messages/${convId}`, { waitUntil: "networkidle" });
await b.p.click("button:has-text('Заблокировать')");
await b.p.waitForSelector("button:has-text('Разблокировать')");
await a.p.goto(`${B}/account/messages/${b.handle}`, { waitUntil: "networkidle" });
ok(new URL(a.p.url()).pathname === `/account/messages/${convId}`, "старая ссылка по нику ведёт в беседу");
ok(await a.p.locator("text=Игрок ограничил отправку ему сообщений").count() === 1, "заблокированный не может писать");
await b.p.click("button:has-text('Разблокировать')");
await b.p.waitForSelector("#dm-body");
// self-message page → 404
const self = await a.p.goto(`${B}/account/messages/${a.handle}`);
ok(self.status() === 404, "написать самому себе нельзя (404)");
// mobile screenshot
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, storageState: await b.ctx.storageState() });
const mp = await m.newPage(); await mp.goto(`${B}/account/messages/${convId}`, { waitUntil: "networkidle" });
await mp.locator("#dm-body").scrollIntoViewIfNeeded(); await mp.screenshot({ path: `${OUT}/chat-mobile.png` });
// group: A creates with B and C
await a.p.goto(B + "/account/messages/new", { waitUntil: "networkidle" });
await a.p.fill("#title", "Экспедиция в Пустоту");
for (const h of [b.handle, c.handle]) {
  await a.p.fill("input[aria-label='Найти игрока']", h);
  await a.p.click(`button:has-text('@${h}')`);
}
await a.p.click("button:has-text('Создать группу')");
await a.p.waitForURL(u => /^\/account\/messages\/[a-z0-9]{20,}$/.test(new URL(u).pathname) && !u.pathname.endsWith(convId));
const gid = new URL(a.p.url()).pathname.split("/").pop();
await a.p.waitForSelector("[role=log] >> text=создаёт группу");
ok(true, "группа создана, служебное сообщение видно");
await a.p.fill("#dm-body", "Всем привет в группе");
await a.p.keyboard.press("Enter");
await c.p.goto(`${B}/account/messages/${gid}`, { waitUntil: "networkidle" });
await c.p.waitForSelector("[role=log] >> text=Всем привет в группе");
ok(await c.p.locator("[role=log] a:has-text('Alisa')").count() > 0, "в группе подписан автор сообщения");
await c.p.fill("#dm-body", "Вера на связи");
await c.p.keyboard.press("Enter");
await b.p.goto(`${B}/account/messages/${gid}`, { waitUntil: "networkidle" });
await b.p.waitForSelector("[role=log] >> text=Вера на связи");
ok(true, "третий участник видит сообщения всех");
await a.p.waitForSelector("[role=log] >> text=Вера на связи", { timeout: 12000 });
await a.p.screenshot({ path: `${OUT}/group.png` });
// owner removes C
a.p.once("dialog", d => d.accept());
await a.p.click("aside button[aria-label='Исключить Vera']:visible");
await a.p.waitForSelector("[role=log] >> text=исключает из группы: Vera");
ok((await c.p.request.get(`${B}/api/messages/${gid}`)).status() === 404, "исключённый больше не читает группу");
// B leaves
await b.p.goto(`${B}/account/messages/${gid}`, { waitUntil: "networkidle" });
b.p.once("dialog", d => d.accept());
await b.p.click("aside button:has-text('Покинуть группу'):visible");
await b.p.waitForURL(u => new URL(u).pathname === "/account/messages");
ok((await b.p.request.get(`${B}/api/messages/${gid}`)).status() === 404, "покинувший группу больше её не видит");
await a.p.goto(B + "/account/messages", { waitUntil: "networkidle" }); await a.p.screenshot({ path: `${OUT}/list.png` });
await browser.close();
console.log("\nЛичные сообщения: все проверки пройдены");
