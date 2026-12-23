const { spawn } = require('node:child_process');
const path = require('node:path');

const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
const agents = [
  ['node', 'agents/dom-playwright.js'],
  ['node', 'agents/screenshot-cua.js'],
  ['node', 'agents/live-video.js']
];

async function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: path.join(__dirname, '..'),
      env: { ...process.env, BASE_URL: baseUrl },
      stdio: 'inherit'
    });
    child.on('error', reject);
    child.on('exit', (code) => code === 0 ? resolve() : reject(new Error(`${args.join(' ')} exited ${code}`)));
  });
}

(async () => {
  for (const [command, script] of agents) {
    await run(command, [script]);
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
