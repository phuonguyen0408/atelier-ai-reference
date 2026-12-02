import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const python = fileURLToPath(new URL(process.platform === 'win32'
  ? '../.venv/Scripts/python.exe' : '../.venv/bin/python', import.meta.url));
if (!existsSync(python)) {
  console.error('Thiếu .venv. Xem services/vton/README.md để cài môi trường Python.');
  process.exitCode = 1;
} else {
  const child = spawn(python, ['-m', 'uvicorn', 'services.vton.app:app',
    '--host', '127.0.0.1', '--port', '8001', '--no-access-log'], {
    cwd: root, env: process.env, stdio: 'inherit',
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
  child.on('error', error => { console.error(error.message); process.exitCode = 1; });
  child.on('exit', code => { process.exitCode = code ?? 1; });
}
