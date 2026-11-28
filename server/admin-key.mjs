import {randomBytes, createHash, timingSafeEqual} from 'node:crypto';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const filename = fileURLToPath(new URL('../data/admin.key', import.meta.url));
export function localAdminKey() {
  mkdirSync(dirname(filename), {recursive:true});
  try { writeFileSync(filename, randomBytes(32).toString('base64url'), {flag:'wx', mode:0o600}); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  return readFileSync(filename,'utf8').trim();
}
export function authenticated(header, expected) {
  if (!expected || !header?.startsWith('Bearer ')) return false;
  const digest = value => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(header.slice(7)), digest(expected));
}
