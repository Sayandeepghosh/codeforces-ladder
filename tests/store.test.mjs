import test from 'node:test';
import assert from 'node:assert/strict';
import { load, save, remove } from '../js/store.js';

// Keep browser state isolated even on Node versions with built-in Web Storage.
function useStorage(t, storage) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
}

test('drafts round-trip without touching unrelated keys on the same origin', (t) => {
  const data = new Map([['draft', 'other app']]);
  useStorage(t, {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  });
  const draft = { code: 'int main() {}', notes: ['try a smaller input'] };
  assert.equal(save('draft', draft), true);
  assert.deepEqual(load('draft'), draft);
  assert.equal(data.get('ll:draft'), JSON.stringify(draft));
  remove('draft');
  assert.equal(load('draft', 'empty'), 'empty');
  assert.equal(data.get('draft'), 'other app');
});

test('malformed cached JSON falls back to the supplied default', (t) => {
  useStorage(t, { getItem: () => '{"unfinished":' });
  assert.deepEqual(load('plan', []), []);
});

test('blocked storage reports failed writes and allows reads and cleanup', (t) => {
  const blocked = () => { throw new Error('Storage disabled'); };
  useStorage(t, { getItem: blocked, setItem: blocked, removeItem: blocked });
  assert.equal(save('draft', 'text'), false);
  assert.equal(load('draft'), null);
  assert.doesNotThrow(() => remove('draft'));
});
