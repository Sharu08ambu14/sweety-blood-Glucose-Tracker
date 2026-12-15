import { spawn } from 'node:child_process';
import net from 'node:net';

function isListening(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: 'localhost', port });
    socket.setTimeout(1500);
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('timeout', () => { socket.destroy(); resolve(false); });
    socket.once('error', () => resolve(false));
  });
}

async function checkHttp(url, expected) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
    const body = await response.text();
    return response.ok && body.includes(expected);
  } catch {
    return false;
  }
}

const [apiPort, clientPort] = await Promise.all([isListening(4000), isListening(5173)]);
if (apiPort || clientPort) {
  const [apiReady, clientReady] = await Promise.all([
    checkHttp('http://localhost:4000/api/health', '"status":"ok"'),
    checkHttp('http://localhost:5173/', 'id="root"'),
  ]);
  if (apiReady && clientReady) {
    console.log('Sweety is already running at http://localhost:5173.');
    process.exit(0);
  }
  console.error('A process is already using port 4000 or 5173, but Sweety is not fully ready. Stop the existing dev server before starting another copy.');
  process.exit(1);
}

const command = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const child = spawn(command, ['run', 'dev:servers'], { stdio: 'inherit', shell: process.platform === 'win32' });
child.on('error', (error) => { console.error(`Could not start the development servers: ${error.message}`); process.exitCode = 1; });
child.on('exit', (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill());
}
