#!/usr/bin/env node
/**
 * Эталонный клиент API интеграции «Эхо Пустоты» для игрового сервера.
 * Показывает, как подписывать запросы. Используется для отладки и как образец для плагина.
 *
 *   node scripts/minecraft-api-client.mjs <action> '<json>'
 *   node scripts/minecraft-api-client.mjs ping '{}'
 *   node scripts/minecraft-api-client.mjs link '{"code":"ABCD2345","uuid":"069a79f4-44e9-4726-a5be-fca90e38aaf5","nickname":"Notch"}'
 *
 * Переменные: APP_URL, MINECRAFT_INTEGRATION_SECRET (читаются из .env, если установлен dotenv)
 */
import { createHmac, randomBytes } from "node:crypto";
try { await import("dotenv/config"); } catch {}

const [action, json = "{}"] = process.argv.slice(2);
if (!action) {
  console.error("Использование: node scripts/minecraft-api-client.mjs <action> '<json>'");
  process.exit(1);
}
const secret = process.env.MINECRAFT_INTEGRATION_SECRET;
if (!secret) {
  console.error("MINECRAFT_INTEGRATION_SECRET не задан");
  process.exit(1);
}
const base = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
const body = JSON.stringify(JSON.parse(json));
const timestamp = Math.floor(Date.now() / 1000).toString();
const nonce = randomBytes(16).toString("hex");
const signature = createHmac("sha256", secret).update(`${timestamp}.${nonce}.${body}`).digest("hex");

const res = await fetch(`${base}/api/integrations/minecraft/${action}`, {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-EV-Timestamp": timestamp, "X-EV-Nonce": nonce, "X-EV-Signature": signature },
  body,
});
console.log(res.status, await res.text());
