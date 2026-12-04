import type { InstanceDefinition } from './types';

export function loaderLabel(loader: InstanceDefinition['loader']): string {
  if (loader.type === 'fabric') return `Fabric ${loader.version}`;
  if (loader.type === 'neoforge') return `NeoForge ${loader.version}`;
  return 'Vanilla';
}
