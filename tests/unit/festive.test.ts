import { describe, expect, it } from "vitest";
import { festiveActive, isFestiveSeason, newYearTarget } from "@/lib/festive";

describe("новогоднее оформление", () => {
  it("сезон: с 1 декабря по 14 января по Москве", () => {
    expect(isFestiveSeason(new Date("2026-11-30T20:59:00Z"))).toBe(false); // 23:59 МСК 30 ноября
    expect(isFestiveSeason(new Date("2026-11-30T21:00:00Z"))).toBe(true); // 00:00 МСК 1 декабря
    expect(isFestiveSeason(new Date("2027-01-14T20:59:00Z"))).toBe(true);
    expect(isFestiveSeason(new Date("2027-01-14T21:00:00Z"))).toBe(false); // 15 января МСК
    expect(isFestiveSeason(new Date("2027-07-01T12:00:00Z"))).toBe(false);
  });
  it("режимы on/off перекрывают даты", () => {
    const summer = new Date("2027-07-01T12:00:00Z");
    expect(festiveActive("on", summer)).toBe(true);
    expect(festiveActive("off", new Date("2026-12-31T12:00:00Z"))).toBe(false);
    expect(festiveActive("auto", summer)).toBe(false);
  });
  it("отсчёт до полуночи 1 января по Москве", () => {
    const t = newYearTarget(new Date("2026-12-07T10:00:00Z"));
    expect(t.year).toBe(2027);
    expect(t.at.toISOString()).toBe("2026-12-31T21:00:00.000Z");
    expect(newYearTarget(new Date("2027-01-03T10:00:00Z")).year).toBe(2027);
  });
});
