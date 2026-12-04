/**
 * Сквозной smoke-тест запущенного сайта (dev или production).
 *   BASE_URL=http://localhost:3000 OWNER_EMAIL=… OWNER_PASSWORD=… node tests/e2e/smoke.mjs
 * Требуется пакет playwright (npm i -D playwright && npx playwright install chromium).
 */
import { chromium } from "playwright";
import assert from "node:assert/strict";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const OWNER_EMAIL = process.env.OWNER_EMAIL || process.env.SEED_OWNER_EMAIL;
const OWNER_PASSWORD = process.env.OWNER_PASSWORD || process.env.SEED_OWNER_PASSWORD;
let passed = 0;
const results = [];

let current = null;
async function step(name, fn, pg) {
  current = pg;
  try {
    await fn();
    passed++;
    results.push(`  ✓ ${name}`);
  } catch (e) {
    results.push(`  ✗ ${name}\n      ${String(e.message || e).split("\n")[0]}`);
    if (current) {
      const { mkdirSync } = await import("node:fs");
      mkdirSync("tests/e2e/screenshots", { recursive: true });
      await current.screenshot({ path: `tests/e2e/screenshots/fail-${results.length}.png` }).catch(() => {});
    }
    process.exitCode = 1;
  }
}

const browser = await chromium.launch();
const ctx = await browser.newContext();
const page = await ctx.newPage();
const errors = [];
const at = (path) => (url) => url.pathname === path;
page.on("pageerror", (e) => errors.push(String(e)));

await step("публичные страницы отвечают 200", async () => {
  for (const p of ["/", "/server", "/seasons", "/lore", "/lore/category/characters", "/news", "/docs", "/docs/server-rules", "/players", "/sitemap.xml", "/robots.txt"]) {
    const r = await fetch(BASE + p);
    assert.equal(r.status, 200, `${p} → ${r.status}`);
  }
});

await step("несуществующая страница → 404", async () => {
  assert.equal((await fetch(BASE + "/no-such-page")).status, 404);
});

await step("заголовки безопасности", async () => {
  const r = await fetch(BASE + "/");
  assert.ok(r.headers.get("content-security-policy")?.includes("frame-ancestors 'none'"));
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.equal(r.headers.get("x-frame-options"), "DENY");
  assert.equal(r.headers.get("x-powered-by"), null);
});

await step("статус сервера не выдумывается", async () => {
  const s = await (await fetch(BASE + "/api/server-status")).json();
  assert.ok(["online", "offline", "unavailable"].includes(s.state));
  if (s.state !== "online") assert.equal(s.playersOnline, undefined);
});

await step("API интеграции отклоняет неподписанные запросы", async () => {
  const r = await fetch(BASE + "/api/integrations/minecraft/ping", { method: "POST", body: "{}" });
  assert.ok([401, 503].includes(r.status), `status ${r.status}`);
});

await step("закрытые разделы требуют вход", async () => {
  const r = await fetch(BASE + "/admin", { redirect: "manual" });
  assert.equal(r.status, 307);
  assert.match(r.headers.get("location") || "", /\/login/);
});

const id = Date.now().toString(36);
const email = `smoke_${id}@example.com`;
await step("регистрация нового пользователя", async () => {
  await page.goto(BASE + "/register");
  await page.fill("#email", email);
  await page.fill("#displayName", "Smoke Тест");
  await page.fill("#handle", `smoke_${id}`.slice(0, 24));
  await page.fill("#password", "SmokeTest12345");
  await page.fill("#passwordConfirm", "SmokeTest12345");
  await page.check("input[name=acceptTerms]");
  await page.click("button[type=submit]");
  await page.waitForURL(at("/account"), { timeout: 20000 });
}, page);

await step("обычный пользователь не видит админку (404)", async () => {
  const r = await page.goto(BASE + "/admin");
  assert.equal(r.status(), 404);
});

await step("выход и вход по паролю", async () => {
  await page.goto(BASE + "/account", { waitUntil: "networkidle" });
  await page.click("button:has-text('Выйти')");
  await page.waitForURL(at("/"), { timeout: 20000 });
  await page.goto(BASE + "/login");
  await page.fill("#email", email);
  await page.fill("#password", "wrong-password-1");
  await page.click("button[type=submit]");
  await page.waitForSelector("text=Неверный email или пароль");
  await page.fill("#password", "SmokeTest12345");
  await page.click("button[type=submit]");
  await page.waitForURL(at("/account"), { timeout: 20000 });
}, page);

if (OWNER_EMAIL && OWNER_PASSWORD) {
  const owner = await (await browser.newContext()).newPage();
  await step("владелец входит в админ-панель", async () => {
    await owner.goto(BASE + "/login?next=/admin");
    await owner.fill("#email", OWNER_EMAIL);
    await owner.fill("#password", OWNER_PASSWORD);
    await owner.click("button[type=submit]");
    await owner.waitForURL(at("/admin"), { timeout: 20000 });
  });
  await step("владелец создаёт черновик новости — он не виден публично", async () => {
    await owner.goto(BASE + "/admin/news/new");
    await owner.fill("#title", `Smoke ${id}`);
    await owner.fill("#slug", `smoke-${id}`);
    await owner.fill("#excerpt", "Проверочная новость smoke-теста");
    await owner.fill("#content", "Текст проверочной новости <img src=x onerror=alert(1)>");
    await owner.click("button:has-text('Сохранить')");
    await owner.waitForURL(/created=1/, { timeout: 20000 });
    assert.equal((await fetch(`${BASE}/news/smoke-${id}`)).status, 404);
  });
  await step("публикация делает новость доступной, HTML экранирован", async () => {
    await owner.check("input[name=published]");
    await owner.click("button:has-text('Сохранить')");
    await owner.waitForSelector("text=Новость сохранена");
    const html = await (await fetch(`${BASE}/news/smoke-${id}`)).text();
    assert.ok(!html.includes("<img src=x onerror"), "сырой HTML попал на страницу");
  });
  await step("удаление новости", async () => {
    owner.once("dialog", (d) => d.accept());
    await owner.click("button:has-text('Удалить')");
    await owner.waitForURL(at("/admin/news"), { timeout: 20000 });
  });
}

await browser.close();
console.log(results.join("\n"));
console.log(`\n${passed}/${results.length} проверок пройдено${errors.length ? `; ошибки страниц: ${errors.length}` : ""}`);
