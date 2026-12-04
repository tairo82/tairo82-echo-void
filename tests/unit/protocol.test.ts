import { describe, expect, it } from "vitest";
import { decodeVarInt, encodeVarInt, handshakePacket, motdToText, parseStatusJson } from "@/lib/minecraft/protocol";

describe("Minecraft protocol: VarInt", () => {
  it.each([0, 1, 127, 128, 255, 25565, 2097151, 2147483647, -1])("кодирует и декодирует %i", (n) => {
    const buf = encodeVarInt(n);
    expect(decodeVarInt(buf)).toEqual({ value: n, size: buf.length });
  });

  it("возвращает null при неполных данных", () => {
    expect(decodeVarInt(Buffer.from([0x80]))).toBeNull();
  });

  it("собирает корректный handshake-пакет", () => {
    const p = handshakePacket("localhost", 25565);
    const len = decodeVarInt(p)!;
    expect(p.length).toBe(len.size + len.value);
    expect(p[len.size]).toBe(0x00); // packet id
  });
});

describe("Minecraft protocol: разбор ответа", () => {
  it("извлекает онлайн, версию и MOTD", () => {
    const s = parseStatusJson(
      JSON.stringify({ version: { name: "Paper 1.21.4", protocol: 769 }, players: { online: 12, max: 100 }, description: { text: "§5Эхо ", extra: [{ text: "Пустоты" }] } }),
    );
    expect(s).toMatchObject({ versionName: "Paper 1.21.4", protocol: 769, playersOnline: 12, playersMax: 100, motd: "Эхо Пустоты" });
  });

  it("не принимает favicon не-PNG и отрицательный онлайн", () => {
    const s = parseStatusJson(JSON.stringify({ players: { online: -5, max: 10 }, favicon: "javascript:alert(1)" }));
    expect(s.playersOnline).toBe(0);
    expect(s.favicon).toBeNull();
  });

  it("MOTD из строки с цветовыми кодами", () => {
    expect(motdToText("§aПривет §lмир")).toBe("Привет мир");
  });
});
