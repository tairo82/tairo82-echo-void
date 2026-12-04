// Bundles tests/integration/engine-run.ts and runs it in plain Node.
// Usage: node scripts/integration-test.mjs [gameDir] [quick|full] [runSeconds]
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';

await build({ entryPoints: ['tests/integration/engine-run.ts'], bundle: true, platform: 'node', target: 'node22', format: 'esm', outfile: '.test-tmp/engine-run.mjs', banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" } });
const r = spawnSync(process.execPath, ['.test-tmp/engine-run.mjs', ...process.argv.slice(2)], { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: process.env.HTTPS_PROXY ? '1' : process.env.NODE_USE_ENV_PROXY } });
process.exit(r.status ?? 1);
