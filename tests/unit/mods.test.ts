import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MOD_GROUPS, OWN_MODS, PACK } from "@/features/mods/data";

describe("Сборка модов", () => {
  it("файлы проекта лежат в public и совпадают по размеру", () => {
    expect(existsSync(`public${PACK.file}`)).toBe(true);
    for (const m of OWN_MODS) expect(statSync(`public${m.url}`).size).toBe(m.size);
  });

  it("чужие моды ведут только на Modrinth", () => {
    for (const m of MOD_GROUPS.flatMap((g) => g.mods)) expect(m.url).toMatch(/^https:\/\/cdn\.modrinth\.com\/data\//);
  });
});
