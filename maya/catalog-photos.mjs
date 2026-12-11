import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {characters} from './public/characters.mjs';

// The repository contains the photo checksums. The staging volume owns the photo bytes.
export async function loadCatalogPhotos(directory) {
  const manifest = JSON.parse(await readFile(new URL('./catalog-manifest.json', import.meta.url), 'utf8'));
  const files = characters.flatMap(character => character.photos);
  const entries = await Promise.all(files.map(async route => {
    const filename = route.slice('/photos/'.length);
    const expected = manifest[filename];
    const bytes = await readFile(join(directory, filename));
    if (!expected || bytes.length !== expected.size ||
        createHash('sha256').update(bytes).digest('hex') !== expected.sha256) {
      throw new Error('Catalog image does not match the release: ' + filename);
    }
    return [route, bytes];
  }));
  return new Map(entries);
}
