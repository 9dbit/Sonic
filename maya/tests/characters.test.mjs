import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {loadCatalogPhotos} from '../catalog-photos.mjs';
import {characters} from '../public/characters.mjs';
import {initial, persist} from '../public/memory.js';

test('each profile names three WebP assets with release checksums and captions', async () => {
  const manifest = JSON.parse(await readFile(new URL('../catalog-manifest.json', import.meta.url), 'utf8'));
  const all = characters.flatMap(character => character.photos);
  assert.equal(new Set(all).size, 12);
  for (const character of characters) {
    assert.equal(character.photos.length, 3);
    assert.equal(character.captions.length, 3);
    for (const path of character.photos) {
      const entry = manifest[path.slice('/photos/'.length)];
      assert.ok(entry.size > 0);
      assert.match(entry.sha256, /^[0-9a-f]{64}$/);
    }
  }
});

test('Maya keeps the pilot history while other profiles save and clear independently', t => {
  const store = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: key => store.delete(key)
  }});
  const legacy = {persist: true, memory: 'Catatan Maya', provider: 'live', history: [{role: 'user', text: 'Jumat'}]};
  store.set('maya.pilot.v1', JSON.stringify(legacy));
  assert.deepEqual(initial(), legacy);
  assert.equal(initial('nara').memory, '');
  persist({...initial('nara'), persist: true, memory: 'Catatan Nara'}, 'nara');
  assert.equal(initial('nara').memory, 'Catatan Nara');
  assert.deepEqual(initial('maya'), legacy);
  persist({persist: false}, 'nara');
  assert.equal(initial('nara').memory, '');
  assert.deepEqual(initial(), legacy);
});

test('the configured photo volume has the twelve approved assets', {skip: !process.env.MAYA_CATALOG_DIR}, async () => {
  const photos = await loadCatalogPhotos(process.env.MAYA_CATALOG_DIR);
  assert.equal(photos.size, 12);
  for (const bytes of photos.values()) assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
});
