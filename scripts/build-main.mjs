// Bundles the Electron main process and the preload script with esbuild.
import { build } from 'esbuild';

const common = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  sourcemap: false,
  minify: false,
  external: ['electron'],
  logLevel: 'info'
};

await build({ ...common, entryPoints: ['src/main/index.ts'], outfile: 'dist/main/index.js', format: 'cjs' });
await build({ ...common, entryPoints: ['src/main/preload.ts'], outfile: 'dist/main/preload.js', format: 'cjs' });
