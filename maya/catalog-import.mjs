import {createHash, randomUUID, timingSafeEqual} from 'node:crypto';
import {readFile, writeFile, link, unlink, mkdir, chown} from 'node:fs/promises';
import {join} from 'node:path';

const directory = process.env.MAYA_CATALOG_DIR || '/data/ruang-temu-photo-v1';
const files = JSON.parse(await readFile(new URL('./catalog-manifest.json', import.meta.url), 'utf8'));
const key = process.env.MAYA_CATALOG_IMPORT_KEY;
const expires = Date.now() + 60 * 60 * 1000;
const digest = value => createHash('sha256').update(value).digest();
const expects = key ? digest('Bearer ' + key) : null;

export async function prepareCatalogDirectory() {
  await mkdir(directory, {recursive:true, mode:0o750});
  if (process.getuid() === 0) {
    await chown(directory, 1000, 1000);
    process.setgroups([]);
    process.setgid(1000);
    process.setuid(1000);
  }
}

export async function importCatalogPhoto(req, res, path) {
  if (req.method !== 'PUT' || !path.startsWith('/_catalog-import/')) return false;
  const name = path.slice('/_catalog-import/'.length);
  const entry = Object.hasOwn(files, name) && files[name];
  if (!entry || !expects || Date.now() >= expires ||
      !timingSafeEqual(digest(req.headers.authorization || ''), expects)) {
    res.writeHead(404); res.end(); return true;
  }
  if (req.headers['content-type'] !== 'image/webp' || Number(req.headers['content-length']) !== entry.size) {
    res.writeHead(422); res.end(); return true;
  }
  const chunks = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > entry.size) { res.writeHead(413); res.end(); return true; }
    chunks.push(part);
  }
  const bytes = Buffer.concat(chunks);
  if (size !== entry.size || digest(bytes).toString('hex') !== entry.sha256) {
    res.writeHead(422); res.end(); return true;
  }
  const final = join(directory, name);
  const temporary = join(directory, randomUUID() + '.partial');
  await writeFile(temporary, bytes, {flag:'wx',mode:0o640});
  try {
    await link(temporary, final);
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
    if (digest(await readFile(final)).toString('hex') !== entry.sha256) {
      res.writeHead(409); res.end(); return true;
    }
  } finally {
    await unlink(temporary);
  }
  res.writeHead(204); res.end(); return true;
}
