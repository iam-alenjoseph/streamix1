import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const processes = [];

function start(name, cmd, args) {
  const proc = spawn(cmd, args, {
    cwd: rootDir,
    stdio: 'inherit',
  });
  proc.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  processes.push(proc);
  return proc;
}

const viteBin = path.join(rootDir, 'node_modules', '.bin', process.platform === 'win32' ? 'vite.cmd' : 'vite');

start('api', process.execPath, [path.join(rootDir, 'server', 'index.js')]);
start('web', viteBin, []);

function shutdown() {
  for (const p of processes) {
    try {
      p.kill();
    } catch {
      // ignore
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
