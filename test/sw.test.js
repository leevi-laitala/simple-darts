import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

test('the offline copy includes every file of the app', () => {
  const root = new URL('../public/', import.meta.url);
  const source = readFileSync(new URL('sw.js', root), 'utf8');
  const listed = [...source.match(/const FILES = \[(.*?)\]/s)[1].matchAll(/'(.+?)'/g)].map((m) => m[1]);
  const files = readdirSync(root).filter((f) => f !== 'sw.js' && !f.startsWith('.'));
  assert.deepEqual(listed.sort(), files.map((f) => (f === 'index.html' ? './' : f)).sort());
});
