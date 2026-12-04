// Minecraft (with Mojang's log4j config) writes log events as XML to stdout.
// This incremental parser turns them into plain lines for the launcher console.

export interface ParsedLine {
  level: 'info' | 'warn' | 'error';
  text: string;
}

const LEVELS: Record<string, ParsedLine['level']> = { WARN: 'warn', ERROR: 'error', FATAL: 'error' };

function cdata(block: string, tag: string): string | null {
  const m = new RegExp(`<log4j:${tag}><!\\[CDATA\\[([\\s\\S]*?)\\]\\]></log4j:${tag}>`).exec(block);
  return m ? m[1] : null;
}

export class GameLogParser {
  private buf = '';

  push(chunk: string): ParsedLine[] {
    this.buf += chunk;
    const out: ParsedLine[] = [];
    for (;;) {
      const start = this.buf.indexOf('<log4j:Event');
      if (start === -1) {
        // Plain text (non-XML output, e.g. from Java itself) — emit complete lines.
        const nl = this.buf.lastIndexOf('\n');
        if (nl >= 0) {
          for (const l of this.buf.slice(0, nl).split(/\r?\n/)) if (l.trim()) out.push({ level: /exception|error/i.test(l) ? 'error' : 'info', text: l });
          this.buf = this.buf.slice(nl + 1);
        }
        break;
      }
      if (start > 0) {
        for (const l of this.buf.slice(0, start).split(/\r?\n/)) if (l.trim()) out.push({ level: 'info', text: l.trim() });
        this.buf = this.buf.slice(start);
      }
      const end = this.buf.indexOf('</log4j:Event>');
      if (end === -1) break;
      const block = this.buf.slice(0, end);
      this.buf = this.buf.slice(end + '</log4j:Event>'.length);
      const level = LEVELS[/level="([A-Z]+)"/.exec(block)?.[1] ?? ''] ?? 'info';
      const logger = /logger="([^"]*)"/.exec(block)?.[1] ?? '';
      const msg = cdata(block, 'Message') ?? '';
      const thr = cdata(block, 'Throwable');
      const shortLogger = logger.split('.').pop();
      out.push({ level, text: `${shortLogger ? `[${shortLogger}] ` : ''}${msg}` });
      if (thr) out.push({ level, text: thr.split(/\r?\n/).slice(0, 6).join('\n') });
    }
    if (this.buf.length > 1024 * 1024) this.buf = '';
    return out;
  }
}
