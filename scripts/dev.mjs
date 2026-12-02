import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const python = fileURLToPath(new URL(process.platform === 'win32'
  ? '../.venv/Scripts/python.exe' : '../.venv/bin/python', import.meta.url));
const services = [
  {name: 'WEB', port: Number(process.env.PORT || 3000), command: process.execPath,
    args: ['server/index.mjs']},
  {name: 'VTON', port: 8001, command: python,
    args: ['-m', 'uvicorn', 'services.vton.app:app', '--host', '127.0.0.1', '--port', '8001', '--no-access-log']},
];
const children = new Set();
let stopping = false;

function portAvailable(port) {
  return new Promise((done, fail) => {
    const probe = createServer();
    probe.once('error', error => error.code === 'EADDRINUSE' ? done(false) : fail(error));
    probe.listen(port, '127.0.0.1', () => probe.close(error => error ? fail(error) : done(true)));
  });
}

function stop(signal = 'SIGTERM', code = 0) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  if (!children.size) return;
  for (const child of children) child.kill(signal);
  const force = setTimeout(() => {
    for (const child of children) child.kill('SIGKILL');
  }, 5000);
  force.unref();
}

function start(service) {
  const child = spawn(service.command, service.args, {
    cwd: root, env: process.env, stdio: ['inherit', 'pipe', 'pipe'],
  });
  children.add(child);
  for (const [stream, output] of [['stdout', process.stdout], ['stderr', process.stderr]]) {
    let pending = '';
    child[stream].setEncoding('utf8');
    child[stream].on('data', chunk => {
      pending += chunk;
      const lines = pending.split(/\r?\n/);
      pending = lines.pop();
      for (const line of lines) output.write(`[${service.name}] ${line}\n`);
    });
    child[stream].on('end', () => { if (pending) output.write(`[${service.name}] ${pending}\n`); });
  }
  child.once('error', error => {
    console.error(`[${service.name}] Không khởi động được: ${error.message}`);
    children.delete(child);
    stop('SIGTERM', 1);
  });
  child.once('exit', (code, signal) => {
    children.delete(child);
    if (!stopping) {
      console.error(`[${service.name}] Dừng ngoài dự kiến (${signal || code}).`);
      stop('SIGTERM', code || 1);
    }
  });
  console.log(`[${service.name}] Đang khởi động tại cổng ${service.port}...`);
}

process.on('SIGINT', () => stop('SIGINT'));
process.on('SIGTERM', () => stop('SIGTERM'));

if (!existsSync(python)) {
  console.error(`[VTON] Thiếu Python trong .venv (${python}). Hãy tạo môi trường theo services/vton/README.md.`);
  process.exitCode = 1;
} else {
  let available = true;
  for (const service of services) {
    try {
      if (!await portAvailable(service.port)) {
        console.error(`[${service.name}] Cổng ${service.port} đang được dùng; không dừng tiến trình hiện tại.`);
        available = false;
      }
    } catch (error) {
      console.error(`[${service.name}] Không kiểm tra được cổng ${service.port}: ${error.message}`);
      available = false;
    }
  }
  if (available) {
    for (const service of services) start(service);
    console.log('[DEV] Nhấn Ctrl+C để dừng WEB và VTON.');
  } else process.exitCode = 1;
}
