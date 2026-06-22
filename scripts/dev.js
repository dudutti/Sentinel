// Concurrent dev launcher: runs server (nodemon) + client (vite) in one terminal.
import { spawn } from 'node:child_process';

const procs = [
  { name: 'server', cmd: 'npm', args: ['run', 'dev'], cwd: 'server', color: '\x1b[36m' },
  { name: 'client', cmd: 'npm', args: ['run', 'dev'], cwd: 'client', color: '\x1b[35m' },
];

const RESET = '\x1b[0m';
const children = [];

for (const p of procs) {
  const child = spawn(p.cmd, p.args, {
    cwd: p.cwd,
    shell: true,
    env: { ...process.env, FORCE_COLOR: '1' },
  });
  children.push(child);

  const prefix = `${p.color}[${p.name}]${RESET} `;
  child.stdout.on('data', (d) => process.stdout.write(prefix + d.toString().replace(/\n(?!$)/g, '\n' + prefix)));
  child.stderr.on('data', (d) => process.stderr.write(prefix + d.toString().replace(/\n(?!$)/g, '\n' + prefix)));
  child.on('exit', (code) => {
    console.log(`${prefix}exited with code ${code}`);
    children.forEach((c) => { if (c !== child) c.kill(); });
    process.exit(code ?? 0);
  });
}

process.on('SIGINT', () => { children.forEach((c) => c.kill()); process.exit(0); });
process.on('SIGTERM', () => { children.forEach((c) => c.kill()); process.exit(0); });
