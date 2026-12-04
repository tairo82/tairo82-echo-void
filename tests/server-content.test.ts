import { describe, expect, it } from 'vitest';
import net from 'node:net';
import { readFileSync } from 'node:fs';
import { chatToText, pingServer, readVarInt, writeVarInt } from '../src/main/services/serverStatus';
import { sanitizeNews, validateInstances } from '../src/main/services/content';
import { GameLogParser } from '../src/main/launcher/gameLog';

describe('server list ping', () => {
  it('varint roundtrip', () => {
    for (const v of [0, 1, 127, 128, 255, 25565, 2097151, 2147483647, -1]) {
      expect(readVarInt(writeVarInt(v))![0]).toBe(v);
    }
  });
  it('chat component to text', () => {
    expect(chatToText({ text: '§5Эхо ', extra: [{ text: 'Пустоты' }] })).toBe('Эхо Пустоты');
  });
  it('talks the real protocol to a fake Minecraft server', async () => {
    const status = { version: { name: 'Paper 26.3', protocol: 790 }, players: { online: 7, max: 100 }, description: { text: 'Добро пожаловать' } };
    const srv = net.createServer((sock) => {
      let buf = Buffer.alloc(0);
      sock.on('data', (c) => {
        buf = Buffer.concat([buf, c]);
        // handshake + status request received -> reply
        const l1 = readVarInt(buf);
        if (!l1 || buf.length < l1[0] + l1[1] + 2) return;
        const json = Buffer.from(JSON.stringify(status));
        const body = Buffer.concat([writeVarInt(0), writeVarInt(json.length), json]);
        sock.write(Buffer.concat([writeVarInt(body.length), body]));
      });
    });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    const port = (srv.address() as net.AddressInfo).port;
    const s = await pingServer('127.0.0.1', port);
    srv.close();
    expect(s.online).toBe(true);
    expect(s.playersOnline).toBe(7);
    expect(s.playersMax).toBe(100);
    expect(s.versionName).toBe('Paper 26.3');
    expect(s.motd).toBe('Добро пожаловать');
  });
  it('reports offline / not configured', async () => {
    expect((await pingServer('', 25565)).configured).toBe(false);
    const s = await pingServer('127.0.0.1', 1, 2000);
    expect(s.online).toBe(false);
    expect(s.error).toBeTruthy();
  });
});

describe('remote content validation', () => {
  it('news: strips unsafe links/images, drops invalid items, sorts by date', () => {
    const items = sanitizeNews({
      items: [
        { title: 'A', date: '2026-01-01', description: '<script>alert(1)</script>', url: 'javascript:alert(1)', image: 'http://insecure/img.png' },
        { title: 'B', date: '2026-02-01', url: 'https://ok.example/b', image: 'https://cdn.example/b.png' },
        { title: 'no date' },
        'garbage'
      ]
    });
    expect(items.map((i) => i.title)).toEqual(['B', 'A']);
    expect(items[1].url).toBeNull();
    expect(items[1].image).toBeNull();
    expect(items[1].description).toBe('<script>alert(1)</script>'); // kept as plain text, rendered by React as text
    expect(items[0].url).toBe('https://ok.example/b');
  });
  it('bundled config is valid', () => {
    const list = validateInstances(JSON.parse(readFileSync('config/instances.json', 'utf8')));
    expect(list[0].id).toBe('echo-of-the-void');
    expect(list[0].minecraftVersion).toBe('1.21.1');
    expect(list[0].loader).toEqual({ type: 'neoforge', version: '21.1.268' });
    expect(list[0].mods.map((m) => m.role)).toEqual(['voice', 'emotes']);
  });
  it('instances: rejects malicious values', () => {
    const base = { id: 'x', minecraftVersion: '26.3', loader: { type: 'fabric', version: '0.20.1' }, server: { host: 'play.example.org', port: 25565 } };
    expect(() => validateInstances({ instances: [{ ...base, id: '../../etc' }] })).toThrow();
    expect(() => validateInstances({ instances: [{ ...base, server: { host: 'a;rm -rf /', port: 1 } }] })).toThrow();
    expect(() => validateInstances({ instances: [{ ...base, server: { host: 'ok.org', port: 70000 } }] })).toThrow();
    expect(() => validateInstances({ instances: [{ ...base, loader: { type: 'forge' } }] })).toThrow();
    expect(() => validateInstances({ instances: [{ ...base, mods: [{ project: 'x/../y', role: 'voice' }] }] })).toThrow();
  });
  it('instances: NeoForge build must belong to the Minecraft version', () => {
    const base = { id: 'x', minecraftVersion: '1.21.1', server: { host: '', port: 25565 } };
    expect(validateInstances({ instances: [{ ...base, loader: { type: 'neoforge', version: '21.1.268' } }] })[0].loader).toEqual({ type: 'neoforge', version: '21.1.268' });
    expect(validateInstances({ instances: [{ ...base, loader: { type: 'neoforge', version: 'latest' } }] })[0].loader.type).toBe('neoforge');
    expect(() => validateInstances({ instances: [{ ...base, loader: { type: 'neoforge', version: '21.4.10' } }] })).toThrow();
    expect(() => validateInstances({ instances: [{ ...base, loader: { type: 'neoforge', version: '21.1.268;calc' } }] })).toThrow();
    expect(() => validateInstances({ instances: [{ ...base, minecraftVersion: '26.3', loader: { type: 'neoforge', version: 'latest' } }] })).toThrow();
  });
});

describe('game log parser', () => {
  it('parses log4j XML events across chunk boundaries', () => {
    const p = new GameLogParser();
    const xml = '<log4j:Event logger="net.minecraft.client.Minecraft" timestamp="1" level="ERROR" thread="Render thread">\n  <log4j:Message><![CDATA[Failed to create backend OpenGL]]></log4j:Message>\n</log4j:Event>\n';
    expect(p.push(xml.slice(0, 50))).toEqual([]);
    expect(p.push(xml.slice(50))).toEqual([{ level: 'error', text: '[Minecraft] Failed to create backend OpenGL' }]);
    expect(p.push('plain java line\n')).toEqual([{ level: 'info', text: 'plain java line' }]);
  });
});

describe('launcher ↔ server consistency', () => {
  it('launcher instance matches the EchoOfVoid server kit (Minecraft, NeoForge, pinned mods)', () => {
    const inst = validateInstances(JSON.parse(readFileSync('config/instances.json', 'utf8')))[0];
    const server = JSON.parse(readFileSync('EchoOfVoid/tools/server-mods.json', 'utf8')) as { minecraft: string; loader: string; mods: Array<{ project: string; version: string }> };
    const settings = readFileSync('EchoOfVoid/scripts/settings.ini', 'utf8');
    expect(inst.minecraftVersion).toBe(server.minecraft);
    expect(inst.loader.type).toBe(server.loader);
    expect(inst.loader.type === 'neoforge' && inst.loader.version).toBe(/NEOFORGE_VERSION=(\S+)/.exec(settings)?.[1]);
    expect(inst.mods.map((m) => [m.project, m.version])).toEqual(server.mods.map((m) => [m.project, m.version]));
  });
});
