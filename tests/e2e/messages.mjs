import { chromium } from "playwright";
/**
 * E2E-проверка личных сообщений: два новых игрока переписываются, проверяются
 * непрочитанные, опрос новых сообщений, экранирование HTML, доступ гостя и блокировка.
 *
 *   node tests/e2e/messages.mjs [папка-для-скриншотов]
 */
import { mkdirSync } from "node:fs";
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
await a.p.waitForURL(u => new URL(u).pathname === `/account/messages/${b.handle}`);
await a.p.waitForSelector("#dm-body");
await a.p.fill("#dm-body", "Привет! <b>не жирный</b>\nвторая строка");
await a.p.keyboard.press("Enter");
await a.p.waitForSelector("[role=log] >> text=вторая строка");
ok(await a.p.locator("b:has-text('не жирный')").count() === 0, "HTML в сообщении экранирован");
// B sees unread
await b.p.goto(B + "/", { waitUntil: "networkidle" });
const badge = b.p.locator("a[href='/account/messages'] span");
ok(await badge.first().innerText({ timeout: 5000 }) === "1", "у получателя значок непрочитанного = 1");
await b.p.goto(B + "/account/messages", { waitUntil: "networkidle" });
ok(await b.p.locator("text=Alisa").count() > 0, "диалог появился в списке");
await b.p.click(`a[href='/account/messages/${a.handle}']`);
await b.p.waitForSelector("[role=log] >> text=вторая строка");
await b.p.fill("#dm-body", "Привет, Алиса!");
await b.p.click("button[aria-label='Отправить']");
await b.p.waitForSelector("[role=log] >> text=Привет, Алиса!");
// A receives via polling
await a.p.waitForSelector("[role=log] >> text=Привет, Алиса!", { timeout: 12000 });
ok(true, "ответ пришёл без перезагрузки (опрос)");
await a.p.screenshot({ path: `${OUT}/chat-a.png` });
// unread cleared for B
await b.p.goto(B + "/", { waitUntil: "networkidle" });
ok(await b.p.locator("a[href='/account/messages'] span").count() === 0, "после прочтения значок исчез");
// API cannot read others' chats: guest
const g = await (await browser.newContext()).newPage();
const res = await g.request.get(`${B}/api/messages/${a.handle}`);
ok(res.status() === 401, "гость не может читать сообщения (401)");
// block
await b.p.goto(`${B}/account/messages/${a.handle}`, { waitUntil: "networkidle" });
await b.p.click("button:has-text('Заблокировать')");
await b.p.waitForSelector("button:has-text('Разблокировать')");
await a.p.goto(`${B}/account/messages/${b.handle}`, { waitUntil: "networkidle" });
ok(await a.p.locator("text=Игрок ограничил отправку ему сообщений").count() === 1, "заблокированный не может писать");
await b.p.click("button:has-text('Разблокировать')");
await b.p.waitForSelector("#dm-body");
// self-message page → 404
const self = await a.p.goto(`${B}/account/messages/${a.handle}`);
ok(self.status() === 404, "написать самому себе нельзя (404)");
// mobile screenshot
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, storageState: await b.ctx.storageState() });
const mp = await m.newPage(); await mp.goto(`${B}/account/messages/${a.handle}`, { waitUntil: "networkidle" });
await mp.locator("#dm-body").scrollIntoViewIfNeeded(); await mp.screenshot({ path: `${OUT}/chat-mobile.png` });
await b.p.goto(B + "/account/messages", { waitUntil: "networkidle" }); await b.p.screenshot({ path: `${OUT}/list.png` });
await browser.close();
console.log("\nЛичные сообщения: все проверки пройдены");
