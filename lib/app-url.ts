/** Публичный адрес сайта: APP_URL, иначе домен Railway, иначе localhost. Секретов не содержит. */
export function resolveAppUrl() {
  const railway = process.env.RAILWAY_PUBLIC_DOMAIN;
  return (process.env.APP_URL || (railway ? `https://${railway}` : "http://localhost:3000")).replace(/\/$/, "");
}
