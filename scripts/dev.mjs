import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const nodeBin = process.execPath;

const processes = [
  {
    name: 'API',
    cwd: path.join(rootDir, 'server'),
    args: ['--watch', 'src/server.js'],
    color: '\x1b[36m',
  },
  {
    name: 'WEB',
    cwd: path.join(rootDir, 'client'),
    args: ['node_modules/vite/bin/vite.js'],
    color: '\x1b[32m',
  },
];

const reset = '\x1b[0m';
const children = processes.map(({ name, cwd, args, color }) => {
  const child = spawn(nodeBin, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });

  const prefix = `${color}[${name}]${reset} `;
  child.stdout.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line) process.stdout.write(`${prefix}${line}\n`);
    }
  });
  child.stderr.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line) process.stderr.write(`${prefix}${line}\n`);
    }
  });
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`${prefix}exited with code ${code}`);
    }
  });
  return child;
});

function shutdown() {
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
