import { describe, expect, it } from 'vitest';
import { neoForgePrefix } from '../src/main/launcher/neoforge';
import { validateInstances } from '../src/main/services/content';
import { loaderLabel } from '../src/shared/format';

describe('neoforge', () => {
  it('maps Minecraft versions to NeoForge version prefixes', () => {
    expect(neoForgePrefix('1.21.1')).toBe('21.1.');
    expect(neoForgePrefix('1.21')).toBe('21.0.');
    expect(neoForgePrefix('1.20.4')).toBe('20.4.');
  });
  it('accepts neoforge loader in instance config', () => {
    const [i] = validateInstances({ instances: [{ id: 'x', minecraftVersion: '1.21.1', loader: { type: 'neoforge', version: '21.1.268' }, server: { host: '', port: 25565 } }] });
    expect(i.loader).toEqual({ type: 'neoforge', version: '21.1.268' });
    expect(loaderLabel(i.loader)).toBe('NeoForge 21.1.268');
  });
});
