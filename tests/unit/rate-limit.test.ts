import { beforeEach, describe, expect, it } from "vitest";
import { rateLimit, resetRateLimits } from "@/lib/rate-limit";

describe("rateLimit", () => {
  beforeEach(() => resetRateLimits());

  it("пропускает запросы в пределах лимита и блокирует сверх", () => {
    const now = 1_000_000;
    for (let i = 0; i < 3; i++) expect(rateLimit("k", 3, 60_000, now + i).ok).toBe(true);
    const r = rateLimit("k", 3, 60_000, now + 10);
    expect(r.ok).toBe(false);
    expect(r.retryAfterSec).toBeGreaterThan(0);
  });

  it("окно скользит: после истечения снова разрешает", () => {
    const now = 2_000_000;
    for (let i = 0; i < 3; i++) rateLimit("w", 3, 1000, now);
    expect(rateLimit("w", 3, 1000, now + 500).ok).toBe(false);
    expect(rateLimit("w", 3, 1000, now + 1001).ok).toBe(true);
  });

  it("ключи независимы", () => {
    rateLimit("a", 1, 1000, 0);
    expect(rateLimit("a", 1, 1000, 1).ok).toBe(false);
    expect(rateLimit("b", 1, 1000, 1).ok).toBe(true);
  });
});
