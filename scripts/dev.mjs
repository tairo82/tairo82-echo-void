// Development: vite dev server for the renderer + Electron pointed at it.
import { spawn } from 'node:child_process';
import { createServer } from 'vite';
import { execFileSync } from 'node:child_process';

execFileSync(process.execPath, ['scripts/build-main.mjs'], { stdio: 'inherit' });
const server = await createServer({ configFile: 'vite.config.ts' });
await server.listen();
const url = 'http://localhost:5199/';
const electronPath = (await import('electron')).default;
const child = spawn(electronPath, ['.'], { stdio: 'inherit', env: { ...process.env, ECHO_DEV_URL: url } });
child.on('exit', async (code) => { await server.close(); process.exit(code ?? 0); });
